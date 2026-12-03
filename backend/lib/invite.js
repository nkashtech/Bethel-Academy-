const crypto = require('crypto');
const prisma = require('./prisma');
const { layout, deliver, esc, site } = require('./email');
const { sha256, hashPassword } = require('./auth');

// Joining Edubridge by invitation: the school creates the account, and the person chooses their own password from
// a link in their email. Nobody has to pass a password around. The link lasts a week; the admin can send a fresh one.
const INVITE_DAYS = 7;

// A password nobody knows, until the invitation is used.
const unusablePassword = () => hashPassword(crypto.randomBytes(24).toString('hex'));

const WHAT = {
  LEARNER: 'Your timetable, live classes, attendance and messages to your teachers are all in one place.',
  PARENT: "You can follow your child's timetable, attendance and class reports, and message their teachers.",
  TEACHER: 'You can plan your lessons, teach live classes, take registers and message learners and parents.',
  ADMIN: 'You can manage admissions, people, the master timetable and attendance.',
};

// Starts (or restarts) an invitation and emails it. Returns the link, so the admin can also share it themselves.
async function invite(user, { note } = {}) {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.user.update({
    where: { id: user.id },
    data: { resetTokenHash: sha256(token), resetExpiresAt: new Date(Date.now() + INVITE_DAYS * 86400000), invitedAt: new Date() },
  });
  const link = `${site()}/reset-password?token=${token}&welcome=1`;
  deliver({
    to: user.email,
    subject: 'Welcome to Edubridge | Bethel House of God Academy',
    html: layout('Welcome to Edubridge', `<p>Dear ${esc(user.name)},</p>
      ${note ? `<p>${note}</p>` : ''}
      <p>Bethel House of God Academy has set up your Edubridge account for <b>${esc(user.email)}</b>. ${WHAT[user.role] || ''}</p>
      <p>Choose your password to sign in. The link works for ${INVITE_DAYS} days.</p>
      <p><a href="${esc(link)}" style="display:inline-block;background:#D4A853;color:#0F2438;padding:12px 22px;border-radius:99px;font-weight:bold;text-decoration:none">Choose my password</a></p>
      <p style="color:#7A8592;font-size:13px">After that, sign in any time at ${esc(site())}/login. If the link has expired, ask the school to send a new one.</p>`),
  });
  return { link, expiresAt: new Date(Date.now() + INVITE_DAYS * 86400000) };
}

// Where someone is with joining: invited and waiting, joined, or added with a password by an admin.
function joinState(user) {
  if (user.lastLoginAt) return 'joined';
  if (user.invitedAt) return user.resetExpiresAt && user.resetExpiresAt > new Date() ? 'invited' : 'expired';
  return 'never';
}

module.exports = { INVITE_DAYS, invite, unusablePassword, joinState };
