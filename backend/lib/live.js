const crypto = require('crypto');
const prisma = require('./prisma');

// Learners can wait in the room this long before the start, and are late if they arrive this long after it.
const WAITING_MIN = 15;
const LATE_MIN = 10;
// A browser that stopped checking in this long ago has left the room.
const STALE_MS = 20000;
// A live class whose teacher has been gone this long is closed.
const AUTO_END_MIN = 30;
// The teacher counts as away (learners see "reconnecting") after this long without checking in.
const HOST_AWAY_MS = 8000;

const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from(crypto.randomBytes(6), (b) => CODE_LETTERS[b % CODE_LETTERS.length]).join('');

async function uniqueCode() {
  for (;;) {
    const code = newCode();
    if (!(await prisma.liveClass.findUnique({ where: { code } }))) return code;
  }
}

const endOf = (c) => new Date(c.startsAt.getTime() + c.durationMin * 60000);

// live | waiting (learners may come in) | scheduled | missed (never started) | ended | cancelled
function stateOf(c, now = new Date()) {
  if (c.status === 'CANCELLED') return 'cancelled';
  if (c.status === 'ENDED') return 'ended';
  if (c.status === 'LIVE') return 'live';
  if (now > endOf(c)) return 'missed';
  if (now >= new Date(c.startsAt.getTime() - WAITING_MIN * 60000)) return 'waiting';
  return 'scheduled';
}

function classView(c, { withCode = true } = {}) {
  return {
    id: c.id, title: c.title, subject: c.subject, syllabusCode: c.syllabusCode, phase: c.phase, description: c.description,
    startsAt: c.startsAt, durationMin: c.durationMin, endsAt: endOf(c), status: c.status, state: stateOf(c), startedAt: c.startedAt, endedAt: c.endedAt,
    chatOpen: c.chatOpen, attendancePublishedAt: c.attendancePublishedAt,
    teacher: c.teacher ? { id: c.teacher.id, name: c.teacher.name } : undefined, teacherId: c.teacherId,
    ...(withCode ? { code: c.code } : {}),
  };
}

const isHost = (user, c) => user.id === c.teacherId;
const isStaff = (user) => user.role === 'TEACHER' || user.role === 'ADMIN';
const canManage = (user, c) => user.role === 'ADMIN' || isHost(user, c);

// Who sees a class: staff see all of them, learners their own phase (or any they joined), parents their children's.
async function canSee(user, c) {
  if (isStaff(user)) return true;
  if (user.role === 'LEARNER') return c.phase === user.phase || Boolean(await prisma.liveParticipant.findUnique({ where: { liveClassId_userId: { liveClassId: c.id, userId: user.id } } }));
  if (user.role === 'PARENT') return (await childrenOf(user)).some((k) => k.phase === c.phase);
  return false;
}

const childrenOf = (parent) => prisma.user.findMany({ where: { role: 'LEARNER', active: true, guardianEmail: parent.email }, orderBy: { name: 'asc' } });

// Closes classes the teacher left without ending: once the teacher has been gone 30 minutes (or never came back after
// starting it). On Vercel nothing runs between requests, so lists and rooms tidy up as they are read.
async function closeAbandoned() {
  const cutoff = new Date(Date.now() - AUTO_END_MIN * 60000);
  const running = await prisma.liveClass.findMany({ where: { status: 'LIVE', OR: [{ startedAt: { lt: cutoff } }, { startedAt: null, startsAt: { lt: cutoff } }] } });
  for (const c of running) {
    const host = await prisma.liveParticipant.findUnique({ where: { liveClassId_userId: { liveClassId: c.id, userId: c.teacherId } } });
    const lastSeen = host?.lastSeenAt || c.startedAt || c.startsAt;
    if (lastSeen > cutoff) continue;
    await endClass(c);
  }
}

async function endClass(c) {
  const { count } = await prisma.liveClass.updateMany({ where: { id: c.id, status: 'LIVE' }, data: { status: 'ENDED', endedAt: new Date() } });
  if (!count) return;
  await prisma.liveParticipant.updateMany({ where: { liveClassId: c.id, leftAt: null, joinedAt: { not: null } }, data: { leftAt: new Date(), handRaisedAt: null, canSpeak: false } });
  await prisma.liveSignal.deleteMany({ where: { liveClassId: c.id } });
}

// Late counts from the planned start, or from when the teacher opened the room if that was later.
function autoMark(c, part) {
  if (!part?.firstJoinAt) return 'ABSENT';
  const from = Math.max(c.startsAt.getTime(), c.startedAt?.getTime() || 0) + LATE_MIN * 60000;
  return part.firstJoinAt.getTime() > from ? 'LATE' : 'PRESENT';
}

// The register for one class: every learner of its phase plus anyone else who joined, with a mark worked out
// from when they arrived. A mark the teacher set wins.
async function register(c) {
  const [learners, parts] = await Promise.all([
    // Learners who had an account by the end of the class; anyone added later wasn't expected there.
    prisma.user.findMany({ where: { role: 'LEARNER', active: true, phase: c.phase, createdAt: { lte: endOf(c) } }, select: { id: true, name: true, grade: true, email: true, guardianEmail: true } }),
    prisma.liveParticipant.findMany({ where: { liveClassId: c.id }, include: { user: { select: { id: true, name: true, role: true, grade: true, email: true, guardianEmail: true } } } }),
  ]);
  const rows = new Map(learners.map((u) => [u.id, { user: u, part: null }]));
  parts.filter((p) => p.user.role === 'LEARNER').forEach((p) => rows.set(p.userId, { user: p.user, part: p }));
  return [...rows.values()].map(({ user, part }) => {
    const auto = autoMark(c, part);
    return {
      userId: user.id, name: user.name, grade: user.grade, guardianEmail: user.guardianEmail,
      // marked: a teacher chose this mark. Publishing freezes automatic marks too, but they stay "auto".
      joinedAt: part?.firstJoinAt || null, minutes: Math.round((part?.seconds || 0) / 60), auto, status: part?.status || auto, marked: Boolean(part?.status && part?.markedById),
    };
  }).sort((x, y) => x.name.localeCompare(y.name));
}

// One learner's attendance over past classes. Parents only see registers the teacher published.
async function history(learner, { publishedOnly = false, days = 90 } = {}) {
  const since = new Date(Date.now() - days * 86400000);
  const parts = await prisma.liveParticipant.findMany({ where: { userId: learner.id } });
  const mine = new Map(parts.map((p) => [p.liveClassId, p]));
  const classes = await prisma.liveClass.findMany({
    where: {
      // Their phase's classes since they had an account (a learner is not absent from a class held before they
      // joined), plus any other class they actually came to.
      status: 'ENDED', startsAt: { gte: since }, OR: [{ phase: learner.phase || '-', ...(learner.createdAt ? { startsAt: { gte: learner.createdAt } } : {}) }, { id: { in: parts.map((p) => p.liveClassId) } }],
      ...(publishedOnly ? { attendancePublishedAt: { not: null } } : {}),
    },
    include: { teacher: { select: { id: true, name: true } } },
    orderBy: { startsAt: 'desc' },
    take: 200,
  });
  const out = classes.map((c) => {
    const part = mine.get(c.id);
    return { class: classView(c, { withCode: false }), status: part?.status || autoMark(c, part), minutes: Math.round((part?.seconds || 0) / 60) };
  });
  const attended = out.filter((r) => r.status !== 'ABSENT').length;
  return { rows: out, rate: out.length ? Math.round((attended / out.length) * 100) : null, late: out.filter((r) => r.status === 'LATE').length };
}

module.exports = { WAITING_MIN, LATE_MIN, STALE_MS, HOST_AWAY_MS, uniqueCode, stateOf, autoMark, endOf, classView, isHost, isStaff, canManage, canSee, childrenOf, closeAbandoned, endClass, register, history };
