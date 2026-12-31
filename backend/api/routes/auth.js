const crypto = require('crypto');
const express = require('express');
const prisma = require('../../lib/prisma');
const { PATHWAYS, GRADES } = require('../../lib/options');
const { layout, deliver, esc, site } = require('../../lib/email');
const a = require('../../lib/auth');
const { tellNamedParent } = require('../../lib/invite');
const v = require('../middleware/validation');

const router = express.Router();
const RESET_MINUTES = 30;

// Self-registration is for learners and guardians. Teachers and admins are added by an admin.
router.post('/register', a.h(async (req, res) => {
  const b = req.body || {};
  const role = b.role === 'PARENT' ? 'PARENT' : b.role === 'LEARNER' ? 'LEARNER' : null;
  if (!role) throw new v.HttpError(400, 'Choose learner or parent / guardian.');
  if (b.acceptConduct !== true || b.acceptPrivacy !== true) throw new v.HttpError(400, 'Please accept the code of conduct and the privacy terms.');
  const data = {
    role,
    name: v.text(b, 'name', 'Full name', { max: 120 }),
    email: v.email(b),
    passwordHash: await a.hashPassword(a.password(b)),
    language: b.language === 'fr' ? 'fr' : 'en',
    conductAcceptedAt: new Date(),
    // Registering signs them in, so they have joined: not "never signed in" until a second visit.
    lastLoginAt: new Date(),
  };
  if (role === 'LEARNER') {
    data.phase = v.text(b, 'phase', 'Academic track', { max: 30 });
    if (!PATHWAYS[data.phase]) throw new v.HttpError(400, 'Choose your academic track.');
    data.grade = v.oneOf(b, 'grade', 'Grade', GRADES);
    data.guardianEmail = v.email(b, 'guardianEmail', "Parent / guardian's email");
    if (data.guardianEmail === data.email) throw new v.HttpError(400, "Use your parent or guardian's own email, not yours.");
  }
  if (await prisma.user.findUnique({ where: { email: data.email } })) throw new v.HttpError(409, 'An account with this email already exists. Sign in instead.');
  const user = await prisma.user.create({ data });
  // The account exists now, so a problem telling the parent must not look like a failed registration.
  if (role === 'LEARNER') await tellNamedParent(user).catch((err) => console.error('[email]', err.message));
  res.status(201).json({ token: a.signToken(user), user: a.userView(user) });
}));

router.post('/login', a.h(async (req, res) => {
  const email = v.email(req.body);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const user = await prisma.user.findUnique({ where: { email } });
  // The same answer for a wrong email and a wrong password.
  if (!user || !user.active || !(await a.checkPassword(password, user.passwordHash))) throw new v.HttpError(401, 'That email and password do not match an account.');
  if (req.body.role && req.body.role !== user.role) {
    const label = { LEARNER: 'Learner', TEACHER: 'Teacher', PARENT: 'Parent', ADMIN: 'Admin' }[user.role];
    throw new v.HttpError(400, `This is a ${label} account. Choose ${label} and sign in again.`);
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  res.json({ token: a.signToken(user), user: a.userView(user) });
}));

// Always the same reply, so nobody can test which emails have accounts.
router.post('/forgot', a.h(async (req, res) => {
  const email = v.email(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  // Save the link and send the email before replying: on Vercel the function can stop once it has answered.
  if (user && user.active) await sendReset(user);
  res.json({ ok: true });
}));

async function sendReset(user) {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.user.update({ where: { id: user.id }, data: { resetTokenHash: a.sha256(token), resetExpiresAt: new Date(Date.now() + RESET_MINUTES * 60000) } });
  const link = `${site()}/reset-password?token=${token}`;
  await deliver({
    to: user.email,
    subject: 'Reset your Edubridge password | Bethel House of God Academy',
    html: layout('Reset your password', `<p>Dear ${esc(user.name)},</p><p>Someone asked to reset the password for your Edubridge account. The link below works for ${RESET_MINUTES} minutes.</p><p><a href="${esc(link)}" style="display:inline-block;background:#D4A853;color:#0F2438;padding:12px 22px;border-radius:99px;font-weight:bold;text-decoration:none">Choose a new password</a></p><p style="color:#7A8592;font-size:13px">If this was not you, ignore this email: your password stays the same.</p>`),
  });
}

router.post('/reset', a.h(async (req, res) => {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const user = token && await prisma.user.findFirst({ where: { resetTokenHash: a.sha256(token), resetExpiresAt: { gt: new Date() } } });
  if (!user) throw new v.HttpError(400, req.body?.welcome ? 'This invitation link has expired or was already used. Ask the school to send a new one, or sign in if you already chose a password.' : 'This reset link has expired. Ask for a new one.');
  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await a.hashPassword(a.password(req.body)), resetTokenHash: null, resetExpiresAt: null, tokenVersion: { increment: 1 }, lastLoginAt: new Date() },
  });
  res.json({ token: a.signToken(updated), user: a.userView(updated) });
}));

// Someone opening the portal on a saved sign-in has joined, even if their account predates lastLoginAt being set.
router.get('/me', a.authenticate, a.h(async (req, res) => {
  if (!req.user.lastLoginAt) await prisma.user.update({ where: { id: req.user.id }, data: { lastLoginAt: new Date() } });
  res.json({ user: a.userView(req.user) });
}));

// Profile and the defaults the live room starts with (language, low-data mode, captions).
router.patch('/me', a.authenticate, a.h(async (req, res) => {
  const b = req.body || {};
  const data = {};
  if (b.name !== undefined) data.name = v.text(b, 'name', 'Full name', { max: 120 });
  if (b.language !== undefined) data.language = b.language === 'fr' ? 'fr' : 'en';
  if (b.lowData !== undefined) data.lowData = Boolean(b.lowData);
  if (b.captions !== undefined) data.captions = Boolean(b.captions);
  if (b.acceptConduct === true) data.conductAcceptedAt = new Date();
  if (b.newPassword !== undefined) {
    if (!(await a.checkPassword(String(b.currentPassword || ''), req.user.passwordHash))) throw new v.HttpError(400, 'Your current password is not right.');
    data.passwordHash = await a.hashPassword(a.password(b, 'newPassword'));
    data.tokenVersion = { increment: 1 };
  }
  const user = await prisma.user.update({ where: { id: req.user.id }, data });
  res.json({ user: a.userView(user), ...(data.passwordHash ? { token: a.signToken(user) } : {}) });
}));

module.exports = router;
