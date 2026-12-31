const crypto = require('crypto');
const prisma = require('./prisma');
const { layout, deliver, esc, site } = require('./email');
const { sha256, hashPassword } = require('./auth');
const { HttpError } = require('../api/middleware/validation');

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

// Starts (or restarts) an invitation and emails it. Returns the link, so the admin can also share it themselves, and
// whether the email was sent.
async function invite(user, { note } = {}) {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.user.update({
    where: { id: user.id },
    data: { resetTokenHash: sha256(token), resetExpiresAt: new Date(Date.now() + INVITE_DAYS * 86400000), invitedAt: new Date() },
  });
  const link = `${site()}/reset-password?token=${token}&welcome=1`;
  const emailed = await deliver({
    to: user.email,
    subject: 'Welcome to Edubridge | Bethel House of God Academy',
    html: layout('Welcome to Edubridge', `<p>Dear ${esc(user.name)},</p>
      ${note ? `<p>${note}</p>` : ''}
      <p>Bethel House of God Academy has set up your Edubridge account for <b>${esc(user.email)}</b>. ${WHAT[user.role] || ''}</p>
      <p>Choose your password to sign in. The link works for ${INVITE_DAYS} days.</p>
      <p><a href="${esc(link)}" style="display:inline-block;background:#D4A853;color:#0F2438;padding:12px 22px;border-radius:99px;font-weight:bold;text-decoration:none">Choose my password</a></p>
      <p style="color:#7A8592;font-size:13px">After that, sign in any time at ${esc(site())}/login. If the link has expired, ask the school to send a new one.</p>`),
  });
  return { emailed, link, expiresAt: new Date(Date.now() + INVITE_DAYS * 86400000) };
}

// Where someone is with joining: invited and waiting, joined, or added with a password by an admin.
function joinState(user) {
  if (user.lastLoginAt) return 'joined';
  if (user.invitedAt) return user.resetExpiresAt && user.resetExpiresAt > new Date() ? 'invited' : 'expired';
  return 'never';
}

// The parent account behind a learner's "Parent's email", or null when there is none yet. Refuses an email that cannot
// be a parent's, because the link would never work. `db` is a transaction when the learner is being created in one.
async function parentAccount(guardianEmail, learnerEmail, db = prisma) {
  if (guardianEmail === learnerEmail) throw new HttpError(400, "The learner needs their own email address, different from the parent's.");
  const parent = await db.user.findUnique({ where: { email: guardianEmail } });
  if (parent && parent.role !== 'PARENT') throw new HttpError(409, `The parent's email belongs to a ${parent.role.toLowerCase()} account. Use another email for the parent.`);
  return parent;
}

const createParent = async (db, learner, name) => db.user.create({
  data: { role: 'PARENT', name: name || `Parent of ${learner.name}`.slice(0, 120), email: learner.guardianEmail, passwordHash: await unusablePassword() },
});

const linkedEmail = (parent, learner) => ({
  to: parent.email,
  subject: `${learner.name} is linked to your account | Bethel House of God Academy`,
  html: layout(`${learner.name} is linked to your account`, `<p>Dear ${esc(parent.name)},</p>
    <p><b>${esc(learner.name)}</b> (${esc(learner.grade)}) now appears in your Edubridge parent account, with their timetable, attendance and teachers.</p>
    <p><a href="${esc(site())}/portal">Open Edubridge</a></p>
    <p style="color:#7A8592;font-size:13px">If you do not know this learner, please tell the school at ${esc(process.env.ADMISSIONS_EMAIL || '')}.</p>`),
});

// Tells a parent that a learner was linked to them: an invitation if they have not joined yet, a notice if they have.
async function tellParent(parent, learner) {
  const about = { name: parent.name, email: parent.email };
  if (!parent.active) return { ...about, kind: 'off', emailed: false };
  if (joinState(parent) === 'joined') return { ...about, kind: 'linked', emailed: await deliver(linkedEmail(parent, learner)) };
  const sent = await invite(parent, { note: `<b>${esc(learner.name)}</b> (${esc(learner.grade)}) has been added to Edubridge at Bethel House of God Academy, with you as their parent or guardian.` });
  return { ...about, kind: 'invited', ...sent };
}

// A learner who registered themselves named this parent. Nobody at the school has checked the address, so no account is
// made for it: a parent who has none is asked to create one. Limited per address, so it cannot be used to flood anyone.
const SELF_REGISTERED_A_DAY = 5;
async function tellNamedParent(learner) {
  const to = learner.guardianEmail;
  const recent = await prisma.user.count({ where: { guardianEmail: to, createdAt: { gte: new Date(Date.now() - 86400000) } } });
  if (recent > SELF_REGISTERED_A_DAY) return;
  const parent = await prisma.user.findUnique({ where: { email: to } });
  if (parent && (parent.role !== 'PARENT' || !parent.active)) return;
  await deliver(parent ? linkedEmail(parent, learner) : {
    to,
    subject: `${learner.name} has joined Edubridge | Bethel House of God Academy`,
    html: layout(`${learner.name} has joined Edubridge`, `<p>Dear parent or guardian,</p>
      <p><b>${esc(learner.name)}</b> (${esc(learner.grade)}) has registered on Edubridge, the learning portal of Bethel House of God Academy, and gave this address as their parent or guardian's.</p>
      <p>Create your own parent account with <b>${esc(to)}</b> to follow their timetable, attendance and class reports.</p>
      <p><a href="${esc(site())}/register?role=parent" style="display:inline-block;background:#D4A853;color:#0F2438;padding:12px 22px;border-radius:99px;font-weight:bold;text-decoration:none">Create my parent account</a></p>
      <p style="color:#7A8592;font-size:13px">If you do not know this learner, please tell the school at ${esc(process.env.ADMISSIONS_EMAIL || '')}.</p>`),
  });
}

module.exports = { INVITE_DAYS, invite, unusablePassword, joinState, parentAccount, createParent, tellParent, tellNamedParent };
