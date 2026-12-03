const express = require('express');
const prisma = require('../../lib/prisma');
const { authenticate, requireRole, h, userView } = require('../../lib/auth');
const inbox = require('../../lib/submissions');
const { invite, unusablePassword, joinState } = require('../../lib/invite');
const { PATHWAYS, GRADES } = require('../../lib/options');
const { layout, deliver, esc, site } = require('../../lib/email');
const v = require('../middleware/validation');

// The admissions inbox inside the admin portal: same data as /api/admin, but for an admin signed in to Edubridge
// instead of the shared key.
const router = express.Router();
router.use('/admissions', authenticate, requireRole('ADMIN'));

const download = (q) => q.download === '1' || q.download === 'true';

router.get('/admissions/counts', h(async (req, res) => res.json(await inbox.counts())));
router.get('/admissions/applications/:id', h(async (req, res) => res.json(await inbox.application(Number(req.params.id)))));
router.get('/admissions/applications/:id/documents/:docId', h(async (req, res) => res.json(await inbox.documentUrl(Number(req.params.id), Number(req.params.docId), download(req.query)))));
// Enrol: turn an application into Edubridge accounts. The parent account is the application's primary guardian
// (reused if the family already has one, e.g. for an older sibling); the learner account is linked to it through
// guardianEmail, which is how parents see their children. Both get an invitation to choose a password.
router.post('/admissions/applications/:id/enrol', h(async (req, res) => {
  const app = await inbox.application(Number(req.params.id));
  if (app.enrolledAt) throw new v.HttpError(409, 'This learner is already enrolled.');
  const b = req.body || {};
  const learnerEmail = v.email(b, 'learnerEmail', "Learner's email");
  const parentEmail = app.email.toLowerCase();
  if (learnerEmail === parentEmail) throw new v.HttpError(400, "The learner needs their own email address, different from the parent's.");
  const phase = b.phase || app.pathway;
  if (!PATHWAYS[phase]) throw new v.HttpError(400, 'Choose the academic track.');
  const grade = b.grade || app.targetGrade;
  if (!GRADES.includes(grade)) throw new v.HttpError(400, 'Choose the grade.');

  if (await prisma.user.findUnique({ where: { email: learnerEmail } })) throw new v.HttpError(409, 'Someone already has an account with the learner email.');
  let parent = await prisma.user.findUnique({ where: { email: parentEmail } });
  if (parent && parent.role !== 'PARENT') throw new v.HttpError(409, `The parent's email belongs to a ${parent.role.toLowerCase()} account. Use another email for the learner's guardian under People.`);
  const parentIsNew = !parent;

  const [learner] = await prisma.$transaction(async (tx) => {
    if (!parent) parent = await tx.user.create({ data: { role: 'PARENT', name: app.parentName, email: parentEmail, passwordHash: await unusablePassword() } });
    const l = await tx.user.create({ data: { role: 'LEARNER', name: app.studentName, email: learnerEmail, phase, grade, guardianEmail: parent.email, passwordHash: await unusablePassword() } });
    await tx.application.update({ where: { id: app.id }, data: { status: 'ENROLLED', enrolledAt: new Date(), learnerUserId: l.id, parentUserId: parent.id } });
    return [l];
  });

  const child = esc(app.studentName);
  const learnerInvite = await invite(learner, { note: `Welcome to Bethel House of God Academy! You are enrolled in <b>${esc(grade)}</b>.` });
  let parentInvite = null;
  if (parentIsNew || joinState(parent) !== 'joined') {
    parentInvite = await invite(parent, { note: `${child} has been enrolled at Bethel House of God Academy (${esc(grade)}, reference ${esc(app.referenceCode || String(app.id))}). Your parent account shows ${child}'s timetable, attendance and teachers.` });
  } else {
    deliver({
      to: parent.email,
      subject: `${app.studentName} is enrolled | Bethel House of God Academy`,
      html: layout(`${child} is enrolled`, `<p>Dear ${esc(parent.name)},</p><p>${child} has been enrolled in <b>${esc(grade)}</b> and now appears in your Edubridge parent account. ${child} has been sent an invitation to ${esc(learnerEmail)} to choose a password.</p><p><a href="${esc(site())}/portal">Open Edubridge</a></p>`),
    });
  }
  const fresh = await prisma.user.findMany({ where: { id: { in: [learner.id, parent.id] } } });
  const view = (u) => ({ ...userView(u), join: joinState(u) });
  res.status(201).json({
    learner: view(fresh.find((u) => u.id === learner.id)),
    parent: view(fresh.find((u) => u.id === parent.id)),
    parentIsNew,
    invites: { learner: learnerInvite, parent: parentInvite },
    application: await inbox.application(app.id),
  });
}));

router.get('/admissions/:type', h(async (req, res) => res.json(await inbox.list(req.params.type))));
router.patch('/admissions/:type/:id', h(async (req, res) => res.json(await inbox.setStatus(req.params.type, Number(req.params.id), req.body?.status))));

module.exports = router;
