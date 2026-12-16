const express = require('express');
const prisma = require('../../lib/prisma');
const { authenticate, requireRole, h } = require('../../lib/auth');
const live = require('../../lib/live');
const { joinState } = require('../../lib/invite');

// The admin dashboard: the whole school on one page. Everything is worked out from the live tables when asked,
// so there is nothing to keep in step (the school is small enough for that).
const router = express.Router();
router.use('/overview', authenticate, requireRole('ADMIN'));

const DAY = 86400000;
const SAST_MS = 2 * 3600000;
const AT_RISK = 75; // attendance below this, over at least 3 classes, needs a look
const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : null);

// Monday 00:00 in South Africa, this week.
function mondaySast(now = Date.now()) {
  const local = now + SAST_MS;
  const day = (new Date(local).getUTCDay() + 6) % 7;
  return new Date(Math.floor(local / DAY) * DAY - day * DAY - SAST_MS);
}

router.get('/overview', h(async (req, res) => {
  await live.closeAbandoned();
  const now = new Date();
  const since30 = new Date(now - 30 * DAY);
  const weekStart = mondaySast(now.getTime());
  const weekEnd = new Date(weekStart.getTime() + 7 * DAY);

  const [users, apps, enquiriesNew, consultationsNew, weekClasses, ended30, unpublished, upcoming] = await Promise.all([
    prisma.user.findMany({ select: { id: true, name: true, email: true, role: true, phase: true, grade: true, guardianEmail: true, active: true, createdAt: true, lastLoginAt: true, invitedAt: true, resetExpiresAt: true } }),
    prisma.application.findMany({ select: { id: true, referenceCode: true, studentName: true, parentName: true, targetGrade: true, pathway: true, status: true, createdAt: true, enrolledAt: true, formVersion: true }, orderBy: { createdAt: 'desc' } }),
    prisma.enquiry.count({ where: { status: 'NEW' } }),
    prisma.consultation.count({ where: { status: 'NEW' } }),
    prisma.liveClass.findMany({ where: { startsAt: { gte: weekStart, lt: weekEnd } }, select: { id: true, status: true, startsAt: true, durationMin: true, startedAt: true, endedAt: true } }),
    prisma.liveClass.findMany({ where: { status: 'ENDED', startsAt: { gte: since30 } }, select: { id: true, phase: true, startsAt: true, startedAt: true, teacherId: true } }),
    prisma.liveClass.findMany({ where: { status: 'ENDED', attendancePublishedAt: null }, include: { teacher: { select: { id: true, name: true } } }, orderBy: { startsAt: 'desc' }, take: 20 }),
    prisma.liveClass.findMany({ where: { status: { in: ['SCHEDULED', 'LIVE'] }, startsAt: { gte: new Date(now - 3 * 3600000) } }, include: { teacher: { select: { id: true, name: true } } }, orderBy: { startsAt: 'asc' }, take: 8 }),
  ]);

  // People
  const active = users.filter((u) => u.active);
  const count = (role) => active.filter((u) => u.role === role).length;
  const states = active.map((u) => ({ u, s: joinState(u) }));
  const learners = active.filter((u) => u.role === 'LEARNER');
  const parentEmails = new Set(active.filter((u) => u.role === 'PARENT').map((u) => u.email.toLowerCase()));
  const people = {
    LEARNER: count('LEARNER'), PARENT: count('PARENT'), TEACHER: count('TEACHER'), ADMIN: count('ADMIN'),
    invited: states.filter((x) => x.s === 'invited').length,
    expired: states.filter((x) => x.s === 'expired').map(({ u }) => ({ id: u.id, name: u.name, role: u.role, email: u.email })).slice(0, 10),
    expiredCount: states.filter((x) => x.s === 'expired').length,
    signedInWeek: active.filter((u) => u.lastLoginAt && u.lastLoginAt > new Date(now - 7 * DAY)).length,
    learnersWithoutParent: learners.filter((u) => !u.guardianEmail || !parentEmails.has(u.guardianEmail.toLowerCase())).length,
    off: users.length - active.length,
  };

  // Attendance over the last 30 days, per learner, from the same marks the registers use.
  const parts = ended30.length
    ? await prisma.liveParticipant.findMany({ where: { liveClassId: { in: ended30.map((c) => c.id) } }, select: { userId: true, liveClassId: true, status: true, firstJoinAt: true } })
    : [];
  const partOf = new Map(parts.map((p) => [`${p.liveClassId}:${p.userId}`, p]));
  const phases = {};
  let attendedAll = 0;
  let totalAll = 0;
  const perLearner = learners.map((l) => {
    const mine = ended30.filter((c) => (c.phase === l.phase && c.startsAt >= l.createdAt) || partOf.has(`${c.id}:${l.id}`));
    let attended = 0;
    let late = 0;
    for (const c of mine) {
      const p = partOf.get(`${c.id}:${l.id}`);
      const mark = p?.status || live.autoMark(c, p);
      if (mark !== 'ABSENT') attended += 1;
      if (mark === 'LATE') late += 1;
    }
    const ph = (phases[l.phase || 'none'] ||= { phase: l.phase, learners: 0, attended: 0, total: 0 });
    ph.learners += 1;
    ph.attended += attended;
    ph.total += mine.length;
    attendedAll += attended;
    totalAll += mine.length;
    return { id: l.id, name: l.name, grade: l.grade, phase: l.phase, guardianEmail: l.guardianEmail, classes: mine.length, attended, late, missed: mine.length - attended, rate: pct(attended, mine.length) };
  });
  const attendance = {
    rate: pct(attendedAll, totalAll),
    classes: ended30.length,
    byPhase: Object.values(phases).map((p) => ({ phase: p.phase, learners: p.learners, classes: ended30.filter((c) => c.phase === p.phase).length, rate: pct(p.attended, p.total) })).sort((x, y) => String(x.phase).localeCompare(String(y.phase))),
    atRisk: perLearner.filter((l) => l.classes >= 3 && l.rate < AT_RISK).sort((x, y) => x.rate - y.rate).slice(0, 12),
    atRiskThreshold: AT_RISK,
  };

  // Admissions pipeline
  const byStatus = { NEW: 0, CONTACTED: 0, ENROLLED: 0, CLOSED: 0 };
  apps.forEach((x) => { byStatus[x.status] += 1; });
  const grades = {};
  apps.forEach((x) => {
    const g = x.targetGrade || 'Grade not given';
    const row = (grades[g] ||= { grade: g, applications: 0, enrolled: 0, open: 0 });
    row.applications += 1;
    if (x.status === 'ENROLLED') row.enrolled += 1;
    if (x.status === 'NEW' || x.status === 'CONTACTED') row.open += 1;
  });
  const gradeOrder = (g) => (g === 'Grade R' ? 0 : Number((g.match(/\d+/) || [99])[0]));
  const admissions = {
    byStatus,
    total: apps.length,
    thisWeek: apps.filter((x) => x.createdAt >= weekStart).length,
    waitingToEnrol: apps.filter((x) => x.status !== 'CLOSED' && !x.enrolledAt).length,
    byGrade: Object.values(grades).sort((x, y) => gradeOrder(x.grade) - gradeOrder(y.grade)),
    latest: apps.slice(0, 6),
    enquiriesNew,
    consultationsNew,
  };

  // Classes this week, as the timetable shows them (it adds Sunday when a class is on Sunday). Cancelled ones are
  // shown there labelled Cancelled, and counted here on their own rather than in the total.
  const states7 = weekClasses.map((c) => live.stateOf(c));
  const classes = {
    week: {
      total: states7.filter((s) => s !== 'cancelled').length,
      held: states7.filter((s) => s === 'ended').length,
      live: states7.filter((s) => s === 'live').length,
      upcoming: states7.filter((s) => s === 'scheduled' || s === 'waiting').length,
      missed: states7.filter((s) => s === 'missed').length,
      cancelled: states7.filter((s) => s === 'cancelled').length,
    },
    upcoming: upcoming.map((c) => live.classView(c)),
    unpublished: unpublished.map((c) => live.classView(c)),
  };

  // Teachers
  const teachers = active.filter((u) => u.role === 'TEACHER').map((t) => ({
    id: t.id, name: t.name, lastLoginAt: t.lastLoginAt, join: joinState(t),
    held30: ended30.filter((c) => c.teacherId === t.id).length,
    unpublished: unpublished.filter((c) => c.teacherId === t.id).length,
  })).sort((x, y) => y.held30 - x.held30);
  const nextWeek = await prisma.liveClass.groupBy({ by: ['teacherId'], where: { status: 'SCHEDULED', startsAt: { gte: now, lt: new Date(now.getTime() + 7 * DAY) } }, _count: { _all: true } });
  teachers.forEach((t) => { t.upcoming7 = nextWeek.find((x) => x.teacherId === t.id)?._count._all || 0; });

  res.json({ people, learnersByPhase: attendance.byPhase.map(({ phase, learners: n }) => ({ phase, learners: n })), attendance, admissions, classes, teachers, weekStart });
}));

module.exports = router;
