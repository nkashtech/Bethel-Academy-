const express = require('express');
const prisma = require('../../lib/prisma');
const { PATHWAYS, GRADES } = require('../../lib/options');
const a = require('../../lib/auth');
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
    ...(q ? { OR: [{ name: { contains: q } }, { email: { contains: q } }, ...(/^\d+$/.test(q) ? [{ id: Number(q) }] : [])] } : {}),
  };
  const people = await prisma.user.findMany({ where, orderBy: [{ role: 'asc' }, { name: 'asc' }], take: 500 });
  res.json({ people: people.map(a.userView) });
}));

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
  const user = await prisma.user.create({
    // Staff accept the code of conduct as part of their contract; families accept it themselves on first join.
    data: { role, email, ...profile(b, role), passwordHash: await a.hashPassword(a.password(b)), conductAcceptedAt: role === 'TEACHER' || role === 'ADMIN' ? new Date() : null },
  });
  res.status(201).json({ person: a.userView(user) });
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
  const updated = await prisma.user.update({ where: { id: user.id }, data });
  res.json({ person: a.userView(updated) });
}));

module.exports = router;
