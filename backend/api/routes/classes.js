const express = require('express');
const prisma = require('../../lib/prisma');
const { PATHWAYS } = require('../../lib/options');
const { layout, rows: emailRows, deliver, esc } = require('../../lib/email');
const { authenticate, requireRole, h } = require('../../lib/auth');
const live = require('../../lib/live');
const v = require('../middleware/validation');

const router = express.Router();
const DAY = 86400000;
const SAST_MS = 2 * 3600000;
const withTeacher = { teacher: { select: { id: true, name: true } } };
const sast = (d) => new Date(d).toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg', dateStyle: 'medium', timeStyle: 'short' });

// The landing page: what is on today and this week, without class codes.
router.get('/live/public', h(async (req, res) => {
  await live.closeAbandoned();
  const now = Date.now();
  const classes = await prisma.liveClass.findMany({
    where: { status: { not: 'CANCELLED' }, startsAt: { gte: new Date(now - DAY / 2), lte: new Date(now + 7 * DAY) } },
    include: withTeacher, orderBy: { startsAt: 'asc' }, take: 40,
  });
  res.json({ classes: classes.map((c) => live.classView(c, { withCode: false })).filter((c) => c.state !== 'ended' && c.state !== 'missed') });
}));

router.use('/classes', authenticate);
router.use('/dashboard', authenticate);

async function load(req, { manage = false } = {}) {
  const id = Number(req.params.id);
  const c = Number.isInteger(id) && await prisma.liveClass.findUnique({ where: { id }, include: withTeacher });
  if (!c || !(await live.canSee(req.user, c))) throw new v.HttpError(404, 'Class not found.');
  if (manage && !live.canManage(req.user, c)) throw new v.HttpError(403, 'Only the class teacher or an admin can change this class.');
  return c;
}

// The fields a teacher or admin fills in. Times arrive as full ISO strings (the browser adds the SAST offset).
async function fields(req, { partial = false } = {}) {
  const b = req.body || {};
  const data = {};
  const has = (k) => !partial || b[k] !== undefined;
  if (has('title')) data.title = v.text(b, 'title', 'Lesson title', { max: 160 });
  if (has('subject')) data.subject = v.text(b, 'subject', 'Subject', { max: 80 });
  if (has('syllabusCode')) data.syllabusCode = v.text(b, 'syllabusCode', 'Syllabus code', { max: 10, required: false });
  if (has('description')) data.description = v.text(b, 'description', 'Objectives', { max: 2000, required: false });
  if (has('phase')) {
    data.phase = typeof b.phase === 'string' ? b.phase.trim() : '';
    if (!PATHWAYS[data.phase]) throw new v.HttpError(400, 'Choose the phase this class is for.');
  }
  if (has('startsAt')) {
    const d = new Date(b.startsAt);
    if (!b.startsAt || Number.isNaN(d.getTime())) throw new v.HttpError(400, 'Choose a date and time.');
    if (d < new Date(Date.now() - DAY) || d > new Date(Date.now() + 366 * DAY)) throw new v.HttpError(400, 'Choose a date within the next year.');
    data.startsAt = d;
  }
  if (has('durationMin')) {
    data.durationMin = Number(b.durationMin);
    if (!Number.isInteger(data.durationMin) || data.durationMin < 15 || data.durationMin > 240) throw new v.HttpError(400, 'Lessons run from 15 to 240 minutes.');
  }
  if (b.teacherId !== undefined && req.user.role === 'ADMIN') {
    const t = await prisma.user.findFirst({ where: { id: Number(b.teacherId), role: { in: ['TEACHER', 'ADMIN'] }, active: true } });
    if (!t) throw new v.HttpError(400, 'Choose the educator who teaches this class.');
    data.teacherId = t.id;
  }
  return data;
}

// The classes this person sees between two dates: learners their phase, parents their children's, teachers their own
// (or everyone's with ?all=1), admins all.
router.get('/classes', h(async (req, res) => {
  await live.closeAbandoned();
  const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 7 * DAY);
  const to = req.query.to ? new Date(req.query.to) : new Date(Date.now() + 28 * DAY);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to - from > 120 * DAY) throw new v.HttpError(400, 'Choose a shorter date range.');
  const where = { startsAt: { gte: from, lte: to } };
  const u = req.user;
  if (u.role === 'LEARNER') where.phase = u.phase || '-';
  const kidPhases = u.role === 'PARENT' ? [...new Set((await live.childrenOf(u)).map((k) => k.phase).filter(Boolean))] : [];
  if (u.role === 'PARENT') where.phase = { in: kidPhases };
  if (u.role === 'TEACHER' && req.query.all !== '1') where.teacherId = u.id;
  // Parents may narrow to one child's phase, never widen to another family's.
  if (req.query.phase && PATHWAYS[req.query.phase] && u.role !== 'LEARNER' && (u.role !== 'PARENT' || kidPhases.includes(req.query.phase))) where.phase = req.query.phase;
  const classes = await prisma.liveClass.findMany({ where, include: withTeacher, orderBy: { startsAt: 'asc' }, take: 500 });
  res.json({ classes: classes.map((c) => live.classView(c, { withCode: u.role !== 'PARENT' })) });
}));

// A class code (or magic link) leads here. Any active learner with the code may join.
router.get('/classes/code/:code', h(async (req, res) => {
  const c = await prisma.liveClass.findUnique({ where: { code: String(req.params.code).toUpperCase().slice(0, 8) }, include: withTeacher });
  if (!c || c.status === 'CANCELLED') throw new v.HttpError(404, 'No class has this code. Check it with your teacher.');
  if (req.user.role === 'PARENT') throw new v.HttpError(403, "Parents follow classes from the Parent portal. Sign in with your child's learner account to join.");
  res.json({ class: live.classView(c) });
}));

router.get('/classes/:id', h(async (req, res) => {
  const c = await load(req);
  res.json({ class: live.classView(c, { withCode: req.user.role !== 'PARENT' }) });
}));

// Schedule one lesson, or the same slot for several weeks (repeatWeeks).
router.post('/classes', requireRole('TEACHER', 'ADMIN'), h(async (req, res) => {
  const data = await fields(req);
  if (!data.teacherId) data.teacherId = req.user.id;
  const weeks = Math.min(Math.max(Number(req.body.repeatWeeks) || 1, 1), 16);
  const created = [];
  for (let w = 0; w < weeks; w++) {
    created.push(await prisma.liveClass.create({
      data: { ...data, startsAt: new Date(data.startsAt.getTime() + w * 7 * DAY), code: await live.uniqueCode() }, include: withTeacher,
    }));
  }
  res.status(201).json({ classes: created.map((c) => live.classView(c)) });
}));

router.patch('/classes/:id', h(async (req, res) => {
  const c = await load(req, { manage: true });
  if (c.status === 'ENDED' || c.status === 'CANCELLED') throw new v.HttpError(409, 'This class is over and can no longer be changed.');
  const b = req.body || {};
  const data = await fields(req, { partial: true });
  if (b.chatOpen !== undefined) data.chatOpen = Boolean(b.chatOpen);
  const updated = await prisma.liveClass.update({ where: { id: c.id }, data, include: withTeacher });
  res.json({ class: live.classView(updated) });
}));

router.post('/classes/:id/cancel', h(async (req, res) => {
  const c = await load(req, { manage: true });
  if (c.status !== 'SCHEDULED') throw new v.HttpError(409, 'Only a class that has not started can be cancelled.');
  const updated = await prisma.liveClass.update({ where: { id: c.id }, data: { status: 'CANCELLED' }, include: withTeacher });
  res.json({ class: live.classView(updated) });
}));

router.get('/classes/:id/attendance', h(async (req, res) => {
  const c = await load(req, { manage: true });
  res.json({ class: live.classView(c), rows: await live.register(c) });
}));

// Teacher's marks: [{ userId, status }]. Clearing a mark (status null) goes back to the automatic one.
router.put('/classes/:id/attendance', h(async (req, res) => {
  const c = await load(req, { manage: true });
  const marks = Array.isArray(req.body?.marks) ? req.body.marks.slice(0, 500) : [];
  const learners = new Map((await live.register(c)).map((r) => [r.userId, r]));
  for (const m of marks) {
    const row = learners.get(Number(m.userId));
    if (!row) continue;
    const status = ['PRESENT', 'LATE', 'ABSENT'].includes(m.status) ? m.status : null;
    await prisma.liveParticipant.upsert({
      where: { liveClassId_userId: { liveClassId: c.id, userId: row.userId } },
      create: { liveClassId: c.id, userId: row.userId, displayName: row.name, status, markedById: status ? req.user.id : null },
      update: { status, markedById: status ? req.user.id : null },
    });
  }
  res.json({ rows: await live.register(c) });
}));

// Publishing shows the register in the Parent portal. The first time, guardians of absent learners are emailed.
router.post('/classes/:id/attendance/publish', h(async (req, res) => {
  const c = await load(req, { manage: true });
  if (c.status === 'SCHEDULED' && c.startsAt > new Date()) throw new v.HttpError(409, 'Publish the register once the class has taken place.');
  const register = await live.register(c);
  for (const r of register) {
    await prisma.liveParticipant.upsert({
      where: { liveClassId_userId: { liveClassId: c.id, userId: r.userId } },
      create: { liveClassId: c.id, userId: r.userId, displayName: r.name, status: r.status },
      update: { status: r.status },
    });
  }
  const first = !c.attendancePublishedAt;
  const updated = await prisma.liveClass.update({ where: { id: c.id }, data: { attendancePublishedAt: new Date() }, include: withTeacher });
  res.json({ class: live.classView(updated), rows: await live.register(updated) });
  if (!first) return;
  const absent = register.filter((r) => r.status === 'ABSENT' && r.guardianEmail);
  deliver(...absent.map((r) => ({
    to: r.guardianEmail,
    subject: `${r.name} missed ${c.subject} today | Bethel House of God Academy`,
    html: layout(`${r.name} was absent`, `<p>Dear parent / guardian,</p><p>${esc(r.name)} did not join this live class. If there is a reason we should know about, please reply to the school or message the teacher from the Parent portal.</p>${emailRows([
      ['Class', c.title], ['Subject', `${c.subject}${c.syllabusCode ? ` (${c.syllabusCode})` : ''}`], ['When', `${sast(c.startsAt)} SAST`], ['Educator', c.teacher?.name],
    ])}<p>The recording and study pack for this lesson are on the Edubridge learner portal.</p>`),
  })));
}));

// One call for each portal's home screen.
router.get('/dashboard', h(async (req, res) => {
  await live.closeAbandoned();
  const u = req.user;
  const now = new Date();
  // Midnight in South Africa, which is UTC+2 all year.
  const today = new Date(Math.floor((now.getTime() + SAST_MS) / DAY) * DAY - SAST_MS);
  const tomorrow = new Date(today.getTime() + DAY);
  const view = (list, opts) => list.map((c) => live.classView(c, opts));

  if (u.role === 'LEARNER') {
    const [todayList, upcoming, past] = await Promise.all([
      prisma.liveClass.findMany({ where: { phase: u.phase || '-', status: { not: 'CANCELLED' }, startsAt: { gte: today, lt: tomorrow } }, include: withTeacher, orderBy: { startsAt: 'asc' } }),
      prisma.liveClass.findMany({ where: { phase: u.phase || '-', status: 'SCHEDULED', startsAt: { gte: tomorrow, lt: new Date(today.getTime() + 8 * DAY) } }, include: withTeacher, orderBy: { startsAt: 'asc' }, take: 10 }),
      live.history(u, { days: 60 }),
    ]);
    return res.json({ today: view(todayList), upcoming: view(upcoming), attendance: { rate: past.rate, late: past.late, recent: past.rows.slice(0, 8) } });
  }

  if (u.role === 'PARENT') {
    const kids = await live.childrenOf(u);
    const children = [];
    for (const k of kids) {
      const [past, next] = await Promise.all([
        live.history(k, { publishedOnly: true, days: 90 }),
        prisma.liveClass.findMany({ where: { phase: k.phase || '-', status: { in: ['SCHEDULED', 'LIVE'] }, startsAt: { gte: today, lt: new Date(today.getTime() + 8 * DAY) } }, include: withTeacher, orderBy: { startsAt: 'asc' }, take: 12 }),
      ]);
      children.push({ id: k.id, name: k.name, grade: k.grade, phase: k.phase, attendance: past, upcoming: view(next, { withCode: false }).filter((c) => c.state !== 'missed') });
    }
    return res.json({ children });
  }

  const mine = u.role === 'TEACHER' ? { teacherId: u.id } : {};
  const [todayList, toPublish] = await Promise.all([
    prisma.liveClass.findMany({ where: { ...mine, status: { not: 'CANCELLED' }, startsAt: { gte: today, lt: tomorrow } }, include: withTeacher, orderBy: { startsAt: 'asc' } }),
    prisma.liveClass.findMany({ where: { ...mine, status: 'ENDED', attendancePublishedAt: null, startsAt: { gte: new Date(now.getTime() - 14 * DAY) } }, include: withTeacher, orderBy: { startsAt: 'desc' }, take: 10 }),
  ]);
  const soon = await prisma.liveClass.findMany({ where: { ...mine, status: { in: ['SCHEDULED', 'LIVE'] }, startsAt: { gte: new Date(now.getTime() - 4 * 3600000) } }, include: withTeacher, orderBy: { startsAt: 'asc' }, take: 20 });
  const next = soon.find((c) => live.stateOf(c, now) !== 'missed');
  // The admin dashboard works attendance out itself (/overview), so skip the per-class registers for admins.
  const recent = u.role === 'ADMIN' ? [] : await prisma.liveClass.findMany({ where: { ...mine, status: 'ENDED', startsAt: { gte: new Date(now.getTime() - 30 * DAY) } }, include: withTeacher });
  let marks = 0;
  let attended = 0;
  for (const c of recent) {
    const r = await live.register(c);
    marks += r.length;
    attended += r.filter((x) => x.status !== 'ABSENT').length;
  }
  const out = { today: view(todayList), next: next && live.classView(next), toPublish: view(toPublish), attendanceRate: marks ? Math.round((attended / marks) * 100) : null, classesHeld: recent.length };
  if (u.role === 'ADMIN') {
    const counts = await prisma.user.groupBy({ by: ['role'], where: { active: true }, _count: true });
    out.people = Object.fromEntries(counts.map((c) => [c.role, c._count]));
    out.liveNow = todayList.filter((c) => c.status === 'LIVE').length;
  }
  res.json(out);
}));

module.exports = router;
