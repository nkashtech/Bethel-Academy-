const express = require('express');
const prisma = require('../../lib/prisma');
const { PATHWAYS, GRADES } = require('../../lib/options');
const a = require('../../lib/auth');
const live = require('../../lib/live');
const { invite, unusablePassword, joinState, parentAccount, createParent, tellParent } = require('../../lib/invite');
const v = require('../middleware/validation');

// Admin: the people directory. Admins add teachers and other admins here (they cannot self-register),
// and can add learners and parents for families who need help signing up.
const router = express.Router();
router.use('/people', a.authenticate);

const ROLES = ['LEARNER', 'TEACHER', 'PARENT', 'ADMIN'];

// Teachers may read the educator list too, so they can see who teaches what.
router.get('/people', a.h(async (req, res) => {
  const role = ROLES.includes(req.query.role) ? req.query.role : undefined;
  if (req.user.role !== 'ADMIN' && role !== 'TEACHER') throw new v.HttpError(403, 'Only an admin can see the directory.');
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const where = {
    ...(role ? { role } : {}),
    ...(req.query.phase && PATHWAYS[req.query.phase] ? { phase: req.query.phase } : {}),
    ...(req.user.role !== 'ADMIN' ? { active: true } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, ...(/^\d+$/.test(q) ? [{ id: Number(q) }] : [])] } : {}),
  };
  const people = await prisma.user.findMany({ where, orderBy: [{ role: 'asc' }, { name: 'asc' }], take: 500 });
  res.json({ people: people.map(req.user.role === 'ADMIN' ? listView : a.userView) });
}));

// For the admin's directory: whether they have joined yet, and when they last signed in.
const listView = (u) => ({ ...a.userView(u), lastLoginAt: u.lastLoginAt, invitedAt: u.invitedAt, join: joinState(u) });

function profile(b, role, { partial = false } = {}) {
  const data = {};
  const has = (k) => !partial || b[k] !== undefined;
  if (has('name')) data.name = v.text(b, 'name', 'Full name', { max: 120 });
  if (role === 'LEARNER') {
    if (has('phase')) {
      data.phase = v.text(b, 'phase', 'Academic track', { max: 30 });
      if (!PATHWAYS[data.phase]) throw new v.HttpError(400, 'Choose the academic track.');
    }
    if (has('grade')) data.grade = v.oneOf(b, 'grade', 'Grade', GRADES);
    if (has('guardianEmail')) data.guardianEmail = b.guardianEmail ? v.email(b, 'guardianEmail', "Guardian's email") : null;
  }
  return data;
}

router.post('/people', a.requireRole('ADMIN'), a.h(async (req, res) => {
  const b = req.body || {};
  const role = ROLES.includes(b.role) ? b.role : null;
  if (!role) throw new v.HttpError(400, 'Choose a role.');
  const email = v.email(b);
  if (await prisma.user.findUnique({ where: { email } })) throw new v.HttpError(409, 'Someone already has an account with this email.');
  // No password: email an invitation to choose one (the usual way). A password: the admin shares it themselves.
  const withPassword = typeof b.password === 'string' && b.password !== '';
  // Staff accept the code of conduct as part of their contract; families accept it themselves on first join.
  const data = { role, email, ...profile(b, role), passwordHash: withPassword ? await a.hashPassword(a.password(b)) : await unusablePassword(), conductAcceptedAt: role === 'TEACHER' || role === 'ADMIN' ? new Date() : null };
  const parentName = v.text(b, 'parentName', "Parent's name", { max: 120, required: false });
  const [user, parent] = await prisma.$transaction(async (tx) => {
    const found = data.guardianEmail ? await parentAccount(data.guardianEmail, email, tx) : null;
    const u = await tx.user.create({ data });
    return [u, data.guardianEmail ? found || await createParent(tx, u, parentName) : null];
  });
  const [sent, parentSent] = await Promise.all([withPassword ? null : invite(user), parent ? tellParent(parent, user) : null]);
  res.status(201).json({ person: listView(await prisma.user.findUnique({ where: { id: user.id } })), invite: sent, parent: parentSent });
}));

// A fresh invitation (the last one expired, or the email never arrived). Also how an admin resets someone's password.
router.post('/people/:id/invite', a.requireRole('ADMIN'), a.h(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: Number(req.params.id) || 0 } });
  if (!user) throw new v.HttpError(404, 'Person not found.');
  if (!user.active) throw new v.HttpError(400, 'Switch the account on first.');
  const sent = await invite(user);
  res.json({ invite: sent, person: listView(await prisma.user.findUnique({ where: { id: user.id } })) });
}));

// Tells a learner's parent about the link (again): for learners added before parents were emailed, or a lost email.
router.post('/people/:id/parent', a.requireRole('ADMIN'), a.h(async (req, res) => {
  const learner = await prisma.user.findUnique({ where: { id: Number(req.params.id) || 0 } });
  if (!learner || learner.role !== 'LEARNER') throw new v.HttpError(404, 'Learner not found.');
  if (!learner.guardianEmail) throw new v.HttpError(400, "Add the parent's email first.");
  const parent = await parentAccount(learner.guardianEmail, learner.email) || await createParent(prisma, learner);
  res.json({ parent: await tellParent(parent, learner) });
}));

// Everything about one person, for the admin's profile view.
router.get('/people/:id', a.requireRole('ADMIN'), a.h(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: Number(req.params.id) || 0 } });
  if (!user) throw new v.HttpError(404, 'Person not found.');
  const out = { person: listView(user) };
  const appSelect = { id: true, referenceCode: true, studentName: true, targetGrade: true, status: true, createdAt: true, enrolledAt: true };
  if (user.role === 'LEARNER') {
    const [h, guardian, application] = await Promise.all([
      live.history(user, { days: 90 }),
      user.guardianEmail ? prisma.user.findUnique({ where: { email: user.guardianEmail } }) : null,
      prisma.application.findFirst({ where: { learnerUserId: user.id }, select: appSelect }),
    ]);
    out.attendance = { rate: h.rate, late: h.late, classes: h.rows.length, absent: h.rows.filter((r) => r.status === 'ABSENT').length, recent: h.rows.slice(0, 12) };
    out.guardian = guardian ? listView(guardian) : user.guardianEmail ? { email: user.guardianEmail, noAccount: true } : null;
    out.application = application;
  }
  if (user.role === 'PARENT') {
    const kids = await live.childrenOf(user);
    out.children = await Promise.all(kids.map(async (k) => {
      const h = await live.history(k, { days: 90 });
      return { ...listView(k), attendance: { rate: h.rate, classes: h.rows.length, late: h.late } };
    }));
    out.applications = await prisma.application.findMany({ where: { OR: [{ parentUserId: user.id }, { email: user.email }] }, select: appSelect, orderBy: { createdAt: 'desc' } });
  }
  if (user.role === 'TEACHER' || user.role === 'ADMIN') {
    const now = new Date();
    const since = new Date(Date.now() - 30 * 86400000);
    const [upcoming, recent, held, unpublished] = await Promise.all([
      prisma.liveClass.findMany({ where: { teacherId: user.id, status: { in: ['SCHEDULED', 'LIVE'] }, startsAt: { gte: new Date(now - 3600000) } }, orderBy: { startsAt: 'asc' }, take: 8 }),
      prisma.liveClass.findMany({ where: { teacherId: user.id, status: 'ENDED' }, orderBy: { startsAt: 'desc' }, take: 8 }),
      prisma.liveClass.count({ where: { teacherId: user.id, status: 'ENDED', startsAt: { gte: since } } }),
      prisma.liveClass.count({ where: { teacherId: user.id, status: 'ENDED', attendancePublishedAt: null } }),
    ]);
    out.teaching = { upcoming: upcoming.map((c) => live.classView(c)), recent: recent.map((c) => live.classView(c)), held30: held, unpublished };
  }
  res.json(out);
}));

router.patch('/people/:id', a.requireRole('ADMIN'), a.h(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: Number(req.params.id) } });
  if (!user) throw new v.HttpError(404, 'Person not found.');
  const b = req.body || {};
  const data = profile(b, user.role, { partial: true });
  if (b.active !== undefined) {
    if (user.id === req.user.id && !b.active) throw new v.HttpError(400, 'You cannot switch off your own account.');
    data.active = Boolean(b.active);
    if (!data.active) data.tokenVersion = { increment: 1 };
  }
  if (b.password) Object.assign(data, { passwordHash: await a.hashPassword(a.password(b)), tokenVersion: { increment: 1 } });
  // A new parent's email: that parent is told, and gets an account if they have none.
  const linking = data.guardianEmail && data.guardianEmail !== user.guardianEmail?.toLowerCase();
  const [updated, parent] = await prisma.$transaction(async (tx) => {
    const found = linking ? await parentAccount(data.guardianEmail, user.email, tx) : null;
    const u = await tx.user.update({ where: { id: user.id }, data });
    return [u, linking ? found || await createParent(tx, u) : null];
  });
  res.json({ person: listView(updated), parent: parent ? await tellParent(parent, updated) : null });
}));

module.exports = router;
