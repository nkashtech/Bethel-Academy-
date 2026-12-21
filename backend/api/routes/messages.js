const express = require('express');
const prisma = require('../../lib/prisma');
const { authenticate, h } = require('../../lib/auth');
const v = require('../middleware/validation');

// One-to-one messages between learners, parents and staff. Fetched by polling, like the live room (Vercel).
//
// Who may write to whom (safeguarding):
//   teachers and admins → anyone
//   learners            → teachers, admins, and their own parent / guardian
//   parents             → teachers, admins, and their own children
// Learners never message other learners or other families. Admins can read every conversation a learner is in.
const router = express.Router();
router.use('/messages', authenticate);

const PAGE = 50;
const isStaff = (u) => u.role === 'TEACHER' || u.role === 'ADMIN';
const sameEmail = (a, b) => Boolean(a && b) && a.toLowerCase() === b.toLowerCase();

function canMessage(me, other) {
  if (!other || !other.active || other.id === me.id) return false;
  if (isStaff(me) || isStaff(other)) return true;
  if (me.role === 'LEARNER' && other.role === 'PARENT') return sameEmail(me.guardianEmail, other.email);
  if (me.role === 'PARENT' && other.role === 'LEARNER') return sameEmail(other.guardianEmail, me.email);
  return false;
}

// Where the people you can message come from, as a database filter.
function contactsWhere(me) {
  const base = { active: true, id: { not: me.id } };
  if (isStaff(me)) return base;
  const family = me.role === 'LEARNER'
    ? (me.guardianEmail ? [{ role: 'PARENT', email: me.guardianEmail }] : [])
    : [{ role: 'LEARNER', guardianEmail: me.email }];
  return { ...base, OR: [{ role: { in: ['TEACHER', 'ADMIN'] } }, ...family] };
}

// Name, role and a line that says who they are: a learner's grade, a parent's children.
async function people(ids) {
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(ids)] } } });
  const parents = users.filter((u) => u.role === 'PARENT');
  const kids = parents.length ? await prisma.user.findMany({ where: { role: 'LEARNER', active: true, guardianEmail: { in: parents.map((p) => p.email) } }, select: { name: true, guardianEmail: true } }) : [];
  return new Map(users.map((u) => [u.id, {
    id: u.id, name: u.name, role: u.role, active: u.active,
    detail: u.role === 'LEARNER' ? u.grade : u.role === 'PARENT' ? kids.filter((k) => sameEmail(k.guardianEmail, u.email)).map((k) => k.name.split(' ')[0]).join(', ') : null,
  }]));
}

const side = (c, userId) => (c.aId === userId ? 'a' : c.bId === userId ? 'b' : null);
const messageView = (m) => ({ id: m.id, senderId: m.senderId, body: m.deletedAt ? null : m.body, deleted: Boolean(m.deletedAt), at: m.createdAt });

async function unreadIn(c, userId) {
  const s = side(c, userId);
  return prisma.message.count({ where: { conversationId: c.id, senderId: { not: userId }, deletedAt: null, id: { gt: s === 'a' ? c.aReadId : c.bReadId } } });
}

async function listView(convs, me) {
  const map = await people(convs.flatMap((c) => [c.aId, c.bId]));
  const lasts = await Promise.all(convs.map((c) => prisma.message.findFirst({ where: { conversationId: c.id }, orderBy: { id: 'desc' } })));
  const unread = await Promise.all(convs.map((c) => (side(c, me.id) ? unreadIn(c, me.id) : 0)));
  return convs.map((c, i) => {
    const mine = side(c, me.id);
    const last = lasts[i];
    return {
      id: c.id, lastMessageAt: c.lastMessageAt, unread: unread[i], member: Boolean(mine),
      // For a member: the other person. For an admin reviewing: both.
      other: mine ? map.get(mine === 'a' ? c.bId : c.aId) : null,
      people: mine ? undefined : [map.get(c.aId), map.get(c.bId)],
      last: last && { body: last.deletedAt ? null : last.body.slice(0, 120), deleted: Boolean(last.deletedAt), mine: last.senderId === me.id, at: last.createdAt },
    };
  });
}

async function loadConversation(req) {
  const c = await prisma.conversation.findUnique({ where: { id: Number(req.params.id) || 0 } });
  if (!c) throw new v.HttpError(404, 'Conversation not found.');
  const mine = side(c, req.user.id);
  if (mine) return { c, mine };
  // Safeguarding review: an admin may read (not write in) any conversation that includes a learner.
  if (req.user.role === 'ADMIN') {
    const learner = await prisma.user.count({ where: { id: { in: [c.aId, c.bId] }, role: 'LEARNER' } });
    if (learner) return { c, mine: null };
  }
  throw new v.HttpError(404, 'Conversation not found.');
}

router.get('/messages/contacts', h(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
  const where = contactsWhere(req.user);
  const users = await prisma.user.findMany({
    // Only staff may search by email: otherwise learners and parents could work out teachers' addresses.
    where: q ? { AND: [where, isStaff(req.user) ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }] } : { name: { contains: q, mode: 'insensitive' } }] } : where,
    orderBy: [{ role: 'asc' }, { name: 'asc' }], take: 60, select: { id: true },
  });
  const map = await people(users.map((u) => u.id));
  res.json({ contacts: users.map((u) => map.get(u.id)) });
}));

router.get('/messages/conversations', h(async (req, res) => {
  const convs = await prisma.conversation.findMany({ where: { OR: [{ aId: req.user.id }, { bId: req.user.id }] }, orderBy: { lastMessageAt: 'desc' }, take: 100 });
  // A conversation someone opened but never wrote in stays out of the list (theirs and the other person's).
  res.json({ conversations: (await listView(convs, req.user)).filter((c) => c.last) });
}));

// The number on the Messages menu item.
router.get('/messages/unread', h(async (req, res) => {
  const convs = await prisma.conversation.findMany({ where: { OR: [{ aId: req.user.id }, { bId: req.user.id }] }, orderBy: { lastMessageAt: 'desc' }, take: 100 });
  const counts = await Promise.all(convs.map((c) => unreadIn(c, req.user.id)));
  res.json({ count: counts.reduce((a, b) => a + b, 0) });
}));

// Admin: every conversation that includes a learner, newest first.
router.get('/messages/review', h(async (req, res) => {
  if (req.user.role !== 'ADMIN') throw new v.HttpError(403, 'Only an admin can review conversations.');
  const learners = await prisma.user.findMany({ where: { role: 'LEARNER' }, select: { id: true } });
  const ids = learners.map((l) => l.id);
  const convs = await prisma.conversation.findMany({ where: { OR: [{ aId: { in: ids } }, { bId: { in: ids } }] }, orderBy: { lastMessageAt: 'desc' }, take: 200 });
  res.json({ conversations: (await listView(convs, req.user)).filter((c) => c.last) });
}));

// Open (or start) the conversation with one person.
router.post('/messages/conversations', h(async (req, res) => {
  const other = await prisma.user.findUnique({ where: { id: Number(req.body?.userId) || 0 } });
  if (!canMessage(req.user, other)) throw new v.HttpError(403, 'You cannot message this person.');
  const [aId, bId] = [req.user.id, other.id].sort((x, y) => x - y);
  const c = await prisma.conversation.upsert({ where: { aId_bId: { aId, bId } }, create: { aId, bId }, update: {} })
    .catch((err) => { if (err.code === 'P2002') return prisma.conversation.findUnique({ where: { aId_bId: { aId, bId } } }); throw err; });
  res.status(201).json({ conversation: (await listView([c], req.user))[0] });
}));

// Messages, newest 50 first time; then ?after=<last id> for new ones, ?before=<first id> for older ones.
router.get('/messages/conversations/:id', h(async (req, res) => {
  const { c, mine } = await loadConversation(req);
  const after = Number(req.query.after) || 0;
  const before = Number(req.query.before) || 0;
  const rows = after
    ? await prisma.message.findMany({ where: { conversationId: c.id, id: { gt: after } }, orderBy: { id: 'asc' }, take: 200 })
    : (await prisma.message.findMany({ where: { conversationId: c.id, ...(before ? { id: { lt: before } } : {}) }, orderBy: { id: 'desc' }, take: PAGE })).reverse();
  const deleted = await prisma.message.findMany({ where: { conversationId: c.id, deletedAt: { not: null } }, select: { id: true } });
  const newest = await prisma.message.findFirst({ where: { conversationId: c.id }, orderBy: { id: 'desc' }, select: { id: true } });
  // Reading marks the conversation as read (an admin's review does not).
  if (mine && newest) await prisma.conversation.update({ where: { id: c.id }, data: { [`${mine}ReadId`]: Math.max(newest.id, c[`${mine}ReadId`]) } });
  const map = await people([c.aId, c.bId]);
  const other = mine ? map.get(mine === 'a' ? c.bId : c.aId) : null;
  res.json({
    conversation: { id: c.id, member: Boolean(mine), other, people: mine ? undefined : [map.get(c.aId), map.get(c.bId)], canWrite: Boolean(mine) && canMessage(req.user, await prisma.user.findUnique({ where: { id: other.id } })) },
    // An admin reviewing still sees what a deleted message said.
    messages: rows.map((m) => ({ ...messageView(m), ...(mine ? {} : { body: m.body }) })),
    deletedIds: deleted.map((m) => m.id),
    otherReadId: mine ? c[mine === 'a' ? 'bReadId' : 'aReadId'] : null,
    more: !after && rows.length === PAGE,
  });
}));

router.post('/messages/conversations/:id', h(async (req, res) => {
  const { c, mine } = await loadConversation(req);
  if (!mine) throw new v.HttpError(403, 'Conversations under review are read-only.');
  const other = await prisma.user.findUnique({ where: { id: mine === 'a' ? c.bId : c.aId } });
  if (!canMessage(req.user, other)) throw new v.HttpError(403, 'You can no longer message this person.');
  const body = v.text(req.body || {}, 'body', 'Message', { max: 2000 });
  const m = await prisma.message.create({ data: { conversationId: c.id, senderId: req.user.id, body } });
  await prisma.conversation.update({ where: { id: c.id }, data: { lastMessageAt: m.createdAt, [`${mine}ReadId`]: m.id } });
  res.status(201).json({ message: messageView(m) });
}));

// Your own message only. It shows as "Message deleted" (the school keeps the text for safeguarding).
router.delete('/messages/:messageId', h(async (req, res) => {
  const m = await prisma.message.findUnique({ where: { id: Number(req.params.messageId) || 0 } });
  if (!m || m.senderId !== req.user.id) throw new v.HttpError(404, 'Message not found.');
  await prisma.message.update({ where: { id: m.id }, data: { deletedAt: new Date() } });
  res.json({ ok: true });
}));

module.exports = router;
module.exports.canMessage = canMessage;
