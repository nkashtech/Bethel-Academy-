const crypto = require('crypto');
const express = require('express');
const prisma = require('../../lib/prisma');
const { authenticate, h } = require('../../lib/auth');
const live = require('../../lib/live');
const v = require('../middleware/validation');

// The live room. Browsers send video to each other directly (WebRTC); this API passes the connection details
// between them and keeps chat, hands, polls and captions. Everything is fetched by polling, because the API runs
// on Vercel, which keeps no live connections open (the same approach NkashHeaven-HR uses there).
//
// Shape: the teacher's browser connects to each learner. Learners never connect to each other, so they only
// see and hear the teacher (and a classmate the teacher lets speak, mixed into the teacher's sound).
const router = express.Router();
router.use(['/live/ice-servers', '/classes'], authenticate);

// A teacher's upload is shared by every learner, so the room has a ceiling.
const MAX_LEARNERS = 40;
const CHAT_PAGE = 100;

async function load(req) {
  const id = Number(req.params.id);
  const c = Number.isInteger(id) && await prisma.liveClass.findUnique({ where: { id }, include: { teacher: { select: { id: true, name: true } } } });
  if (!c) throw new v.HttpError(404, 'Class not found.');
  return c;
}

const me = (c, userId) => prisma.liveParticipant.findUnique({ where: { liveClassId_userId: { liveClassId: c.id, userId } } });
const fresh = () => new Date(Date.now() - live.STALE_MS);
const roleIn = (user, c) => (live.isHost(user, c) ? 'host' : live.isStaff(user) ? 'staff' : 'learner');

async function inRoom(req, c) {
  const p = await me(c, req.user.id);
  // Removing someone also marks them as left, so check for removal first or they would be told to join again.
  if (p?.removed) throw new v.HttpError(403, 'The teacher removed you from this class.');
  if (!p || !p.joinedAt || p.leftAt) throw new v.HttpError(409, 'You are not in this class. Join it again.');
  return p;
}

function hostOnly(req, c) {
  if (!live.canManage(req.user, c)) throw new v.HttpError(403, 'Only the teacher can do this.');
}

// Who has stopped checking in is marked as gone.
async function sweep(c) {
  await prisma.liveParticipant.updateMany({ where: { liveClassId: c.id, joinedAt: { not: null }, leftAt: null, lastSeenAt: { lt: fresh() } }, data: { leftAt: new Date(), handRaisedAt: null } });
}

// Same relay setup as NkashHeaven-HR: Cloudflare's TURN when its key is set, else a coturn server, else STUN only.
router.get('/live/ice-servers', h(async (req, res) => {
  const servers = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
  if (process.env.CLOUDFLARE_TURN_KEY_ID && process.env.CLOUDFLARE_TURN_API_TOKEN) {
    try {
      const reply = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${process.env.CLOUDFLARE_TURN_KEY_ID}/credentials/generate-ice-servers`, {
        method: 'POST', headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_TURN_API_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: 86400 }),
      });
      if (!reply.ok) throw new Error(`Cloudflare TURN answered ${reply.status}`);
      const { iceServers } = await reply.json();
      return res.json({ iceServers: [...servers, ...[].concat(iceServers)], relay: true });
    } catch (err) {
      console.warn('TURN credentials failed:', err.message);
    }
  }
  const urls = (process.env.TURN_URLS || '').split(',').map((u) => u.trim()).filter(Boolean);
  if (urls.length && process.env.TURN_SECRET) {
    const username = `${Math.floor(Date.now() / 1000) + 24 * 3600}:${req.user.id}`;
    servers.push({ urls, username, credential: crypto.createHmac('sha1', process.env.TURN_SECRET).update(username).digest('base64') });
  } else if (urls.length) {
    servers.push({ urls, username: process.env.TURN_USERNAME || '', credential: process.env.TURN_CREDENTIAL || '' });
  }
  res.json({ iceServers: servers, relay: urls.length > 0 });
}));

// Teacher (or admin) opens the room for learners.
router.post('/classes/:id/start', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  if (c.status === 'CANCELLED' || c.status === 'ENDED') throw new v.HttpError(409, 'This class is over. Schedule a new one to teach again.');
  if (c.status === 'SCHEDULED') await prisma.liveClass.update({ where: { id: c.id }, data: { status: 'LIVE', startedAt: new Date() } });
  res.json({ ok: true });
}));

router.post('/classes/:id/end', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  await live.endClass(c);
  res.json({ ok: true });
}));

// Entering the room. Learners may wait from 15 minutes before the start; the teacher's browser connects to them once it starts.
router.post('/classes/:id/join', h(async (req, res) => {
  const c = await load(req);
  const u = req.user;
  if (u.role === 'PARENT') throw new v.HttpError(403, "Parents follow classes from the Parent portal. Sign in with your child's learner account to join.");
  const role = roleIn(u, c);
  const state = live.stateOf(c);
  if (state === 'cancelled') throw new v.HttpError(409, 'This class was cancelled.');
  if (state === 'ended' || state === 'missed') throw new v.HttpError(409, 'This class has finished. Look for the recording and study pack.');
  if (role === 'learner') {
    if (state === 'scheduled') throw new v.HttpError(409, `The waiting room opens ${live.WAITING_MIN} minutes before the class starts.`);
    if (!u.conductAcceptedAt) throw new v.HttpError(428, 'Please read and accept the code of conduct before joining.');
  }
  await sweep(c);
  const existing = await me(c, u.id);
  if (existing?.removed) throw new v.HttpError(403, 'The teacher removed you from this class.');
  // A learner may enter their own phase's classes, or another one with the code their teacher gave them.
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  if (role === 'learner' && c.phase !== u.phase && !existing?.joinedAt && code !== c.code) throw new v.HttpError(404, 'Class not found. Use the class code your teacher gave you.');
  if (role === 'learner' && !(existing && !existing.leftAt)) {
    const count = await prisma.liveParticipant.count({ where: { liveClassId: c.id, leftAt: null, joinedAt: { not: null }, user: { role: 'LEARNER' } } });
    if (count >= MAX_LEARNERS) throw new v.HttpError(409, `This class is full (${MAX_LEARNERS} learners).`);
  }
  const now = new Date();
  const displayName = v.text(req.body || {}, 'displayName', 'Display name', { max: 60, required: false }) || u.name;
  const audioOnly = Boolean(req.body?.audioOnly);
  // A new joinedAt tells the teacher's browser to connect afresh (after a reload, say).
  const data = { displayName, joinedAt: now, lastSeenAt: now, leftAt: null, handRaisedAt: null, audioOnly, canSpeak: role !== 'learner' };
  const where = { liveClassId_userId: { liveClassId: c.id, userId: u.id } };
  // Two tabs (or a double click) joining at once both try to create the row; the loser updates it instead.
  const p = await prisma.liveParticipant.upsert({ where, create: { liveClassId: c.id, userId: u.id, firstJoinAt: role === 'learner' && state === 'live' ? now : null, ...data }, update: data })
    .catch((err) => { if (err.code === 'P2002') return prisma.liveParticipant.update({ where, data }); throw err; });
  // A learner who waited is counted from when class began, not from when they sat down.
  if (role === 'learner' && !p.firstJoinAt && state === 'live') await prisma.liveParticipant.update({ where: { id: p.id }, data: { firstJoinAt: now } });
  await prisma.liveSignal.deleteMany({ where: { liveClassId: c.id, OR: [{ toId: u.id }, { fromId: u.id }] } });
  res.json({ class: live.classView(c), role, me: { userId: u.id, name: displayName } });
}));

// Everything that changed since the browser last asked. ?signal, ?chat and ?caption are the last ids it has.
router.get('/classes/:id/room', h(async (req, res) => {
  let c = await load(req);
  const u = req.user;
  // Once the teacher ends the class everyone's next check says so.
  if (c.status === 'ENDED' || c.status === 'CANCELLED') {
    if (!live.isStaff(u) && !(await me(c, u.id))) throw new v.HttpError(404, 'Class not found.');
    return res.json({ class: live.classView(c, { withCode: live.isStaff(u) }), over: true });
  }
  const p = await inRoom(req, c);
  const now = new Date();
  const role = roleIn(u, c);
  // Time in class grows by the gap since the last check, capped so a sleeping laptop does not count.
  const gap = Math.min(10, Math.max(0, Math.round((now - p.lastSeenAt) / 1000)));
  const counting = c.status === 'LIVE';
  await prisma.liveParticipant.update({
    where: { id: p.id },
    data: { lastSeenAt: now, ...(counting ? { seconds: { increment: gap } } : {}), ...(counting && role === 'learner' && !p.firstJoinAt ? { firstJoinAt: now } : {}) },
  });
  await sweep(c);
  if (c.status === 'LIVE' && role !== 'host') {
    await live.closeAbandoned();
    c = await load(req);
    if (c.status === 'ENDED') return res.json({ class: live.classView(c, { withCode: role !== 'learner' }), over: true });
  }

  const after = { signal: Number(req.query.signal) || 0, chat: Number(req.query.chat) || 0, caption: Number(req.query.caption) || 0 };
  const staffView = role !== 'learner';
  const [people, signals, messages, deleted, captions, poll] = await Promise.all([
    prisma.liveParticipant.findMany({ where: { liveClassId: c.id, joinedAt: { not: null }, leftAt: null, removed: false }, include: { user: { select: { role: true } } }, orderBy: { joinedAt: 'asc' } }),
    prisma.liveSignal.findMany({ where: { liveClassId: c.id, toId: u.id, id: { gt: after.signal } }, orderBy: { id: 'asc' }, take: 50 }),
    prisma.liveMessage.findMany({
      where: { liveClassId: c.id, id: { gt: after.chat }, deletedAt: null, ...(staffView ? {} : { OR: [{ private: false }, { userId: u.id }] }) },
      orderBy: { id: after.chat ? 'asc' : 'desc' }, take: CHAT_PAGE,
    }),
    prisma.liveMessage.findMany({ where: { liveClassId: c.id, deletedAt: { not: null } }, select: { id: true } }),
    prisma.liveCaption.findMany({ where: { liveClassId: c.id, id: { gt: after.caption } }, orderBy: { id: after.caption ? 'asc' : 'desc' }, take: 20 }),
    prisma.livePoll.findFirst({ where: { liveClassId: c.id }, orderBy: { id: 'desc' }, include: { votes: true } }),
  ]);
  const mine = people.find((x) => x.userId === u.id) || p;
  const pollView = poll && (poll.open || now - poll.createdAt < 3 * 3600000) && (() => {
    const myVote = poll.votes.find((x) => x.userId === u.id);
    const showResults = staffView || !poll.open || Boolean(myVote);
    const counts = (poll.options || []).map((_, i) => poll.votes.filter((x) => x.choice === i).length);
    return {
      id: poll.id, question: poll.question, options: poll.options, open: poll.open, myVote: myVote ? myVote.choice : null,
      counts: showResults ? counts : null, total: poll.votes.length, correct: !poll.open || staffView ? poll.correct : null,
    };
  })();

  res.json({
    class: live.classView(c),
    role,
    me: { canSpeak: mine.canSpeak, handRaised: Boolean(mine.handRaisedAt), audioOnly: mine.audioOnly },
    // Quicker than the 20-second sweep, so a short Wi-Fi drop on the teacher's side shows straight away.
    hostPresent: people.some((x) => x.userId === c.teacherId && now - x.lastSeenAt < live.HOST_AWAY_MS),
    people: people.map((x) => ({
      userId: x.userId, name: x.displayName, role: x.userId === c.teacherId ? 'host' : x.user.role === 'LEARNER' ? 'learner' : 'staff',
      joinedAt: x.joinedAt, handRaisedAt: x.handRaisedAt, canSpeak: x.canSpeak, audioOnly: x.audioOnly,
    })),
    signals: signals.map((s) => ({ id: s.id, fromId: s.fromId, kind: s.kind, payload: s.payload })),
    messages: (after.chat ? messages : messages.reverse()).map((m) => ({ id: m.id, userId: m.userId, name: m.name, body: m.body, private: m.private, at: m.createdAt })),
    deletedIds: deleted.map((m) => m.id),
    captions: (after.caption ? captions : captions.reverse()).map((x) => ({ id: x.id, text: x.text, at: x.createdAt })),
    poll: pollView || null,
  });
}));

router.post('/classes/:id/signal', h(async (req, res) => {
  const c = await load(req);
  await inRoom(req, c);
  const b = req.body || {};
  if (!['offer', 'answer'].includes(b.kind)) throw new v.HttpError(400, 'Unknown signal.');
  const toId = Number(b.toId);
  // Learners only ever talk to the teacher; the teacher to anyone in the room.
  if (roleIn(req.user, c) !== 'host' && toId !== c.teacherId) throw new v.HttpError(403, 'Learners connect to the teacher only.');
  await prisma.liveSignal.create({ data: { liveClassId: c.id, fromId: req.user.id, toId, kind: b.kind, payload: String(b.payload || '').slice(0, 200000) } });
  res.status(201).json({ ok: true });
}));

router.post('/classes/:id/leave', h(async (req, res) => {
  const c = await load(req);
  await prisma.liveParticipant.updateMany({ where: { liveClassId: c.id, userId: req.user.id, leftAt: null }, data: { leftAt: new Date(), handRaisedAt: null } });
  res.json({ ok: true });
}));

// The learner's own switches: raise or lower a hand, audio-only (low-data) mode.
router.post('/classes/:id/me', h(async (req, res) => {
  const c = await load(req);
  const p = await inRoom(req, c);
  const b = req.body || {};
  const data = {};
  if (b.handRaised !== undefined) data.handRaisedAt = b.handRaised ? (p.handRaisedAt || new Date()) : null;
  if (b.audioOnly !== undefined) data.audioOnly = Boolean(b.audioOnly);
  await prisma.liveParticipant.update({ where: { id: p.id }, data });
  res.json({ ok: true });
}));

// Teacher's controls over one person: let them speak (which lowers their hand), mute them, lower their hand, or remove them.
router.post('/classes/:id/people/:userId', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  const target = await me(c, Number(req.params.userId));
  if (!target || target.userId === c.teacherId) throw new v.HttpError(404, 'That person is not in this class.');
  const b = req.body || {};
  const data = {};
  if (b.canSpeak !== undefined) { data.canSpeak = Boolean(b.canSpeak); data.handRaisedAt = null; }
  if (b.lowerHand) data.handRaisedAt = null;
  if (b.remove) Object.assign(data, { removed: true, leftAt: new Date(), canSpeak: false, handRaisedAt: null });
  await prisma.liveParticipant.update({ where: { id: target.id }, data });
  res.json({ ok: true });
}));

router.post('/classes/:id/hands/lower', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  await prisma.liveParticipant.updateMany({ where: { liveClassId: c.id }, data: { handRaisedAt: null } });
  res.json({ ok: true });
}));

router.post('/classes/:id/mute-all', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  await prisma.liveParticipant.updateMany({ where: { liveClassId: c.id, userId: { not: c.teacherId }, user: { role: 'LEARNER' } }, data: { canSpeak: false } });
  res.json({ ok: true });
}));

// Lets every learner in the room speak, as Let speak does for one: it answers their raised hands too. Each learner
// still turns on their own microphone, and anyone who joins later starts muted.
router.post('/classes/:id/unmute-all', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  await prisma.liveParticipant.updateMany({
    where: { liveClassId: c.id, userId: { not: c.teacherId }, user: { role: 'LEARNER' }, joinedAt: { not: null }, leftAt: null, removed: false },
    data: { canSpeak: true, handRaisedAt: null },
  });
  res.json({ ok: true });
}));

// Moderated chat: the teacher can close it, delete any message; learners can send a private question.
router.post('/classes/:id/chat', h(async (req, res) => {
  const c = await load(req);
  const p = await inRoom(req, c);
  const role = roleIn(req.user, c);
  if (role === 'learner' && !c.chatOpen) throw new v.HttpError(403, 'The teacher has paused the chat.');
  const body = v.text(req.body || {}, 'body', 'Message', { max: 500 });
  const m = await prisma.liveMessage.create({ data: { liveClassId: c.id, userId: req.user.id, name: p.displayName, body, private: role === 'learner' && Boolean(req.body.private) } });
  res.status(201).json({ message: { id: m.id, userId: m.userId, name: m.name, body: m.body, private: m.private, at: m.createdAt } });
}));

router.delete('/classes/:id/chat/:messageId', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  await prisma.liveMessage.updateMany({ where: { id: Number(req.params.messageId), liveClassId: c.id }, data: { deletedAt: new Date() } });
  res.json({ ok: true });
}));

router.post('/classes/:id/chat-open', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  await prisma.liveClass.update({ where: { id: c.id }, data: { chatOpen: Boolean(req.body?.open) } });
  res.json({ ok: true });
}));

// Live polls: one open at a time. Learners see the results once they vote, everyone once it closes.
router.post('/classes/:id/polls', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  const b = req.body || {};
  const question = v.text(b, 'question', 'Question', { max: 300 });
  const options = (Array.isArray(b.options) ? b.options : []).map((o) => String(o || '').trim().slice(0, 120)).filter(Boolean);
  if (options.length < 2 || options.length > 6) throw new v.HttpError(400, 'A poll needs 2 to 6 answers.');
  const correct = Number.isInteger(b.correct) && b.correct >= 0 && b.correct < options.length ? b.correct : null;
  await prisma.livePoll.updateMany({ where: { liveClassId: c.id, open: true }, data: { open: false } });
  const poll = await prisma.livePoll.create({ data: { liveClassId: c.id, question, options, correct } });
  res.status(201).json({ id: poll.id });
}));

router.post('/classes/:id/polls/:pollId/vote', h(async (req, res) => {
  const c = await load(req);
  await inRoom(req, c);
  const poll = await prisma.livePoll.findFirst({ where: { id: Number(req.params.pollId), liveClassId: c.id } });
  if (!poll || !poll.open) throw new v.HttpError(409, 'This poll has closed.');
  const choice = Number(req.body?.choice);
  if (!Number.isInteger(choice) || choice < 0 || choice >= poll.options.length) throw new v.HttpError(400, 'Choose one of the answers.');
  // One answer each: it cannot be changed once given.
  await prisma.liveVote.create({ data: { pollId: poll.id, userId: req.user.id, choice } })
    .catch((err) => { if (err.code === 'P2002') throw new v.HttpError(409, 'You have already answered this poll.'); throw err; });
  res.json({ ok: true });
}));

router.post('/classes/:id/polls/:pollId/close', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  await prisma.livePoll.updateMany({ where: { id: Number(req.params.pollId), liveClassId: c.id }, data: { open: false } });
  res.json({ ok: true });
}));

// Captions from the teacher's browser speech recognition, kept as the transcript.
router.post('/classes/:id/captions', h(async (req, res) => {
  const c = await load(req);
  hostOnly(req, c);
  await inRoom(req, c);
  const text = v.text(req.body || {}, 'text', 'Caption', { max: 1000 });
  await prisma.liveCaption.create({ data: { liveClassId: c.id, text } });
  res.status(201).json({ ok: true });
}));

router.get('/classes/:id/transcript', h(async (req, res) => {
  const c = await load(req);
  if (!(await live.canSee(req.user, c))) throw new v.HttpError(404, 'Class not found.');
  const lines = await prisma.liveCaption.findMany({ where: { liveClassId: c.id }, orderBy: { id: 'asc' }, take: 5000 });
  res.json({ class: live.classView(c, { withCode: false }), lines: lines.map((x) => ({ at: x.createdAt, text: x.text })) });
}));

module.exports = router;
