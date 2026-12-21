const express = require('express');
const multer = require('multer');
const prisma = require('../../lib/prisma');
const { PATHWAYS } = require('../../lib/options');
const { authenticate, requireRole, h } = require('../../lib/auth');
const live = require('../../lib/live');
const { MAX_FILE_BYTES, uploadFile, presignMediaUpload, presignFileUpload, confirmFileUpload, verifyUploadToken, getSignedDownloadUrl, deleteDocument } = require('../../lib/storage');
const v = require('../middleware/validation');

// Recordings, study packs and past papers; homework, marking and the gradebook; mock exams and practice quizzes;
// and each learner's progress. Learners see what is set for their phase, parents what is set for their children,
// teachers manage their own work and admins everyone's.
const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_FILE_BYTES, files: 1 } });
const PATHS = ['/uploads', '/resources', '/assignments', '/submissions', '/marking', '/gradebook', '/quizzes', '/progress'];
PATHS.forEach((p) => router.use(p, authenticate));
const staff = requireRole('TEACHER', 'ADMIN');

const DAY = 86400000;
const withTeacher = { teacher: { select: { id: true, name: true } } };
const KINDS = ['RECORDING', 'STUDY_PACK', 'PAST_PAPER'];
const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : null);
const owns = (user, row) => user.role === 'ADMIN' || row.teacherId === user.id;
const id = (req, key = 'id') => {
  const n = Number(req.params[key]);
  if (!Number.isInteger(n) || n < 1) throw new v.HttpError(404, 'Not found.');
  return n;
};

// The phases a person may see: a learner's own, a parent's children's, everything for staff (null).
async function phasesFor(user) {
  if (user.role === 'LEARNER') return [user.phase || '-'];
  if (user.role === 'PARENT') return [...new Set((await live.childrenOf(user)).map((k) => k.phase || '-'))];
  return null;
}
async function canSeePhase(user, phase) {
  const phases = await phasesFor(user);
  return !phases || phases.includes(phase);
}

// What every piece of work has: a title, subject, syllabus code and the phase it is for.
function basics(b, { partial = false } = {}) {
  const data = {};
  const has = (k) => !partial || b[k] !== undefined;
  if (has('title')) data.title = v.text(b, 'title', 'Title', { max: 160 });
  if (has('subject')) data.subject = v.text(b, 'subject', 'Subject', { max: 80 });
  if (has('syllabusCode')) data.syllabusCode = v.text(b, 'syllabusCode', 'Syllabus code', { max: 10, required: false });
  if (has('phase')) {
    data.phase = v.text(b, 'phase', 'Phase', { max: 30 });
    if (!PATHWAYS[data.phase]) throw new v.HttpError(400, 'Choose the phase this is for.');
  }
  return data;
}

// A file the browser uploaded through /uploads, checked against the signature the server gave it.
function takeFile(file, folders, label = 'file') {
  if (!file) return null;
  if (!verifyUploadToken(file) || !folders.includes(file.docType)) throw new v.HttpError(400, `The ${label} could not be verified. Please upload it again.`);
  return { storageKey: file.storageKey, fileName: file.originalName, mimeType: file.mimeType, sizeBytes: file.sizeBytes };
}

const httpsUrl = (b, key, label) => {
  const u = v.text(b, key, label, { max: 500, required: false });
  if (u && !/^https:\/\/[^\s]+$/i.test(u)) throw new v.HttpError(400, `${label} must start with https://`);
  return u;
};

const signed = async (key, name, download) => ({ url: await getSignedDownloadUrl(key, name || 'file', 600, { download }) });
const removeFiles = (...keys) => Promise.all(keys.filter(Boolean).map((k) => deleteDocument(k).catch(() => {})));

// ---------------------------------------------------------------------------
// Uploads. Small files (PDF and images, 4 MB) pass through here; bigger ones (to 20 MB) and recordings go straight to storage.
// ---------------------------------------------------------------------------
const FOLDERS = { submissions: ['LEARNER'], homework: ['TEACHER', 'ADMIN'], resources: ['TEACHER', 'ADMIN'] };
router.post('/uploads', upload.single('file'), h(async (req, res) => {
  const folder = String(req.query.folder || '');
  if (!FOLDERS[folder]?.includes(req.user.role)) throw new v.HttpError(403, 'Your account cannot upload here.');
  if (!req.file) throw new v.HttpError(400, 'Please choose a file to upload.');
  const file = await uploadFile({ buffer: req.file.buffer, mimeType: req.file.mimetype, originalName: req.file.originalname, folder });
  res.status(201).json({ file });
}));

// A PDF or picture over 4 MB: an address to send it to, then a check of what arrived.
router.post('/uploads/presign', h(async (req, res) => {
  const folder = String(req.query.folder || '');
  if (!FOLDERS[folder]?.includes(req.user.role)) throw new v.HttpError(403, 'Your account cannot upload here.');
  res.status(201).json(await presignFileUpload({ ...(req.body || {}), folder }));
}));
router.post('/uploads/confirm', h(async (req, res) => {
  const folder = String(req.body?.file?.docType || '').replace(/^pending:/, '');
  if (!FOLDERS[folder]?.includes(req.user.role)) throw new v.HttpError(403, 'Your account cannot upload here.');
  res.json({ file: await confirmFileUpload(req.body.file) });
}));

router.post('/uploads/recording', staff, h(async (req, res) => {
  res.status(201).json(await presignMediaUpload(req.body || {}));
}));

// ---------------------------------------------------------------------------
// Recordings, study packs and past papers.
// ---------------------------------------------------------------------------
function chapters(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  if (!Array.isArray(raw)) throw new v.HttpError(400, 'Chapters must be a list.');
  return raw.slice(0, 40).map((c) => {
    const at = String(c?.at || '').trim();
    const title = String(c?.title || '').trim().slice(0, 120);
    if (!/^(\d{1,2}:)?\d{1,2}:\d{2}$/.test(at)) throw new v.HttpError(400, `Write chapter times as mm:ss or h:mm:ss ("${at}").`);
    if (!title) throw new v.HttpError(400, 'Give every chapter a title.');
    return { at, title };
  });
}

function resourceView(r, user) {
  return {
    id: r.id, kind: r.kind, title: r.title, subject: r.subject, syllabusCode: r.syllabusCode, phase: r.phase, description: r.description,
    url: r.url, hasFile: Boolean(r.storageKey), fileName: r.fileName, mimeType: r.mimeType, sizeBytes: r.sizeBytes, chapters: r.chapters || [],
    session: r.session, paper: r.paper, markScheme: r.markScheme, hasMarkScheme: Boolean(r.msStorageKey), msFileName: r.msFileName,
    liveClassId: r.liveClassId, liveClass: r.liveClass, createdAt: r.createdAt, teacher: r.teacher, teacherId: r.teacherId, mine: owns(user, r),
  };
}

async function resourceFields(req, { partial = false } = {}) {
  const b = req.body || {};
  const data = basics(b, { partial });
  const has = (k) => !partial || b[k] !== undefined;
  if (!partial) {
    if (!KINDS.includes(b.kind)) throw new v.HttpError(400, 'Choose recording, study pack or past paper.');
    data.kind = b.kind;
  }
  if (has('description')) data.description = v.text(b, 'description', 'Description', { max: 4000, required: false });
  if (has('url')) data.url = httpsUrl(b, 'url', 'Link');
  if (b.file !== undefined) Object.assign(data, b.file ? takeFile(b.file, ['resources', 'recordings']) : { storageKey: null, fileName: null, mimeType: null, sizeBytes: null });
  if (b.msFile !== undefined) {
    const f = b.msFile ? takeFile(b.msFile, ['resources'], 'mark scheme') : null;
    Object.assign(data, { msStorageKey: f?.storageKey || null, msFileName: f?.fileName || null, msMimeType: f?.mimeType || null });
  }
  if (has('chapters')) data.chapters = chapters(b.chapters);
  if (has('session')) data.session = v.text(b, 'session', 'Exam session', { max: 40, required: false });
  if (has('paper')) data.paper = v.text(b, 'paper', 'Paper / variant', { max: 60, required: false });
  if (has('markScheme')) data.markScheme = v.text(b, 'markScheme', 'Mark scheme notes', { max: 8000, required: false });
  if (b.liveClassId !== undefined) {
    const cid = Number(b.liveClassId) || null;
    if (cid && !(await prisma.liveClass.findUnique({ where: { id: cid } }))) throw new v.HttpError(400, 'That class no longer exists.');
    data.liveClassId = cid;
  }
  return data;
}

async function classTitles(rows) {
  const ids = [...new Set(rows.map((r) => r.liveClassId).filter(Boolean))];
  if (!ids.length) return rows;
  const classes = await prisma.liveClass.findMany({ where: { id: { in: ids } }, select: { id: true, title: true, startsAt: true } });
  const byId = new Map(classes.map((c) => [c.id, c]));
  return rows.map((r) => ({ ...r, liveClass: byId.get(r.liveClassId) || null }));
}

router.get('/resources', h(async (req, res) => {
  const where = {};
  if (KINDS.includes(req.query.kind)) where.kind = req.query.kind;
  const phases = await phasesFor(req.user);
  if (phases) where.phase = { in: phases };
  else if (req.query.phase && PATHWAYS[req.query.phase]) where.phase = req.query.phase;
  if (req.query.mine === '1' && req.user.role === 'TEACHER') where.teacherId = req.user.id;
  if (req.query.liveClassId) where.liveClassId = Number(req.query.liveClassId) || -1;
  const rows = await prisma.resource.findMany({ where, include: withTeacher, orderBy: { createdAt: 'desc' }, take: 500 });
  res.json({ resources: (await classTitles(rows)).map((r) => resourceView(r, req.user)) });
}));

router.post('/resources', staff, h(async (req, res) => {
  const data = await resourceFields(req);
  if (!data.url && !data.storageKey) throw new v.HttpError(400, data.kind === 'RECORDING' ? 'Upload the recording or paste a link to it.' : 'Upload the file or paste a link to it.');
  const r = await prisma.resource.create({ data: { ...data, teacherId: req.user.id }, include: withTeacher });
  res.status(201).json({ resource: resourceView((await classTitles([r]))[0], req.user) });
}));

async function loadResource(req, { manage = false } = {}) {
  const r = await prisma.resource.findUnique({ where: { id: id(req) }, include: withTeacher });
  if (!r || !(await canSeePhase(req.user, r.phase))) throw new v.HttpError(404, 'Not found.');
  if (manage && !owns(req.user, r)) throw new v.HttpError(403, 'Only the teacher who added this, or an admin, can change it.');
  return r;
}

router.patch('/resources/:id', staff, h(async (req, res) => {
  const r = await loadResource(req, { manage: true });
  const data = await resourceFields(req, { partial: true });
  const updated = await prisma.resource.update({ where: { id: r.id }, data, include: withTeacher });
  if (data.storageKey !== undefined && r.storageKey !== data.storageKey) removeFiles(r.storageKey);
  if (data.msStorageKey !== undefined && r.msStorageKey !== data.msStorageKey) removeFiles(r.msStorageKey);
  res.json({ resource: resourceView((await classTitles([updated]))[0], req.user) });
}));

router.delete('/resources/:id', staff, h(async (req, res) => {
  const r = await loadResource(req, { manage: true });
  await prisma.resource.delete({ where: { id: r.id } });
  removeFiles(r.storageKey, r.msStorageKey);
  res.json({ ok: true });
}));

router.get('/resources/:id/file', h(async (req, res) => {
  const r = await loadResource(req);
  const ms = req.query.which === 'ms';
  const key = ms ? r.msStorageKey : r.storageKey;
  if (!key) throw new v.HttpError(404, 'There is no file to open.');
  res.json(await signed(key, ms ? r.msFileName : r.fileName, req.query.download === '1'));
}));

// ---------------------------------------------------------------------------
// Homework: teachers set it, learners hand it in, teachers mark it.
// ---------------------------------------------------------------------------
async function assignmentFields(req, { partial = false } = {}) {
  const b = req.body || {};
  const data = basics(b, { partial });
  const has = (k) => !partial || b[k] !== undefined;
  if (has('instructions')) data.instructions = v.text(b, 'instructions', 'Instructions', { max: 8000, required: false });
  if (has('dueAt')) {
    const d = new Date(b.dueAt);
    if (!b.dueAt || Number.isNaN(d.getTime())) throw new v.HttpError(400, 'Choose when it is due.');
    if (d > new Date(Date.now() + 400 * DAY)) throw new v.HttpError(400, 'Choose a due date within the next year.');
    data.dueAt = d;
  }
  if (has('maxMarks')) {
    data.maxMarks = Number(b.maxMarks);
    if (!Number.isInteger(data.maxMarks) || data.maxMarks < 1 || data.maxMarks > 500) throw new v.HttpError(400, 'Total marks must be a whole number from 1 to 500.');
  }
  if (b.file !== undefined) Object.assign(data, b.file ? (({ storageKey, fileName, mimeType }) => ({ storageKey, fileName, mimeType }))(takeFile(b.file, ['homework'], 'worksheet')) : { storageKey: null, fileName: null, mimeType: null });
  if (b.liveClassId !== undefined) data.liveClassId = Number(b.liveClassId) || null;
  return data;
}

// due | overdue | submitted | late (handed in after the due time) | marked
function homeworkState(a, s, now = new Date()) {
  if (s?.markedAt) return 'marked';
  if (s) return s.submittedAt > a.dueAt ? 'late' : 'submitted';
  return now > a.dueAt ? 'overdue' : 'due';
}

const submissionView = (s, { files = true } = {}) => s && ({
  id: s.id, body: s.body, fileName: files ? s.fileName : undefined, hasFile: Boolean(s.storageKey), submittedAt: s.submittedAt,
  score: s.score, feedback: s.feedback, markedAt: s.markedAt,
});

function assignmentView(a, user, extra = {}) {
  return {
    id: a.id, title: a.title, subject: a.subject, syllabusCode: a.syllabusCode, phase: a.phase, instructions: a.instructions, dueAt: a.dueAt, maxMarks: a.maxMarks,
    hasFile: Boolean(a.storageKey), fileName: a.fileName, liveClassId: a.liveClassId, createdAt: a.createdAt, teacher: a.teacher, teacherId: a.teacherId, mine: owns(user, a), ...extra,
  };
}

// The learners expected to hand in an assignment: everyone in its phase who had an account before it was due.
const expectedLearners = (a) => prisma.user.findMany({ where: { role: 'LEARNER', active: true, phase: a.phase, createdAt: { lte: a.dueAt } }, select: { id: true, name: true, grade: true }, orderBy: { name: 'asc' } });

router.get('/assignments', h(async (req, res) => {
  const u = req.user;
  if (u.role === 'LEARNER') {
    const list = await prisma.assignment.findMany({ where: { phase: u.phase || '-' }, include: { ...withTeacher, submissions: { where: { learnerId: u.id } } }, orderBy: { dueAt: 'desc' }, take: 300 });
    return res.json({ assignments: list.map((a) => assignmentView(a, u, { submission: submissionView(a.submissions[0]), state: homeworkState(a, a.submissions[0]) })) });
  }
  if (u.role === 'PARENT') throw new v.HttpError(403, "Parents see homework under each child's progress.");
  const where = u.role === 'TEACHER' && req.query.all !== '1' ? { teacherId: u.id } : {};
  const list = await prisma.assignment.findMany({ where, include: { ...withTeacher, submissions: { select: { id: true, markedAt: true } } }, orderBy: { dueAt: 'desc' }, take: 300 });
  const counts = await prisma.user.groupBy({ by: ['phase'], where: { role: 'LEARNER', active: true }, _count: { _all: true } });
  const inPhase = Object.fromEntries(counts.map((c) => [c.phase, c._count._all]));
  res.json({
    assignments: list.map((a) => assignmentView(a, u, {
      submitted: a.submissions.length, marked: a.submissions.filter((s) => s.markedAt).length, learners: inPhase[a.phase] || 0,
    })),
  });
}));

router.post('/assignments', staff, h(async (req, res) => {
  const data = await assignmentFields(req);
  const a = await prisma.assignment.create({ data: { ...data, teacherId: req.user.id }, include: withTeacher });
  res.status(201).json({ assignment: assignmentView(a, req.user) });
}));

async function loadAssignment(req, { manage = false } = {}) {
  const a = await prisma.assignment.findUnique({ where: { id: id(req) }, include: withTeacher });
  if (!a || !(await canSeePhase(req.user, a.phase))) throw new v.HttpError(404, 'Not found.');
  if (manage && !owns(req.user, a)) throw new v.HttpError(403, 'Only the teacher who set this, or an admin, can change it.');
  return a;
}

// Staff: the assignment and every learner's hand-in. Learners: the assignment and their own.
router.get('/assignments/:id', h(async (req, res) => {
  const a = await loadAssignment(req);
  const u = req.user;
  if (u.role === 'LEARNER') {
    const s = await prisma.submission.findUnique({ where: { assignmentId_learnerId: { assignmentId: a.id, learnerId: u.id } } });
    return res.json({ assignment: assignmentView(a, u, { submission: submissionView(s), state: homeworkState(a, s) }) });
  }
  if (u.role === 'PARENT') throw new v.HttpError(403, "Parents see homework under each child's progress.");
  const [learners, subs] = await Promise.all([expectedLearners(a), prisma.submission.findMany({ where: { assignmentId: a.id }, include: { learner: { select: { id: true, name: true, grade: true } } } })]);
  const rows = new Map(learners.map((l) => [l.id, { learner: l, submission: null }]));
  subs.forEach((s) => rows.set(s.learnerId, { learner: s.learner, submission: s }));
  res.json({
    assignment: assignmentView(a, u),
    rows: [...rows.values()].map(({ learner, submission }) => ({ learner, submission: submissionView(submission), state: homeworkState(a, submission) })).sort((x, y) => x.learner.name.localeCompare(y.learner.name)),
  });
}));

router.patch('/assignments/:id', staff, h(async (req, res) => {
  const a = await loadAssignment(req, { manage: true });
  const data = await assignmentFields(req, { partial: true });
  const updated = await prisma.assignment.update({ where: { id: a.id }, data, include: withTeacher });
  if (data.storageKey !== undefined && a.storageKey !== data.storageKey) removeFiles(a.storageKey);
  res.json({ assignment: assignmentView(updated, req.user) });
}));

router.delete('/assignments/:id', staff, h(async (req, res) => {
  const a = await loadAssignment(req, { manage: true });
  const subs = await prisma.submission.findMany({ where: { assignmentId: a.id }, select: { storageKey: true } });
  await prisma.assignment.delete({ where: { id: a.id } });
  removeFiles(a.storageKey, ...subs.map((s) => s.storageKey));
  res.json({ ok: true });
}));

router.get('/assignments/:id/file', h(async (req, res) => {
  const a = await loadAssignment(req);
  if (!a.storageKey) throw new v.HttpError(404, 'There is no worksheet to open.');
  res.json(await signed(a.storageKey, a.fileName, req.query.download === '1'));
}));

router.post('/assignments/:id/submit', requireRole('LEARNER'), h(async (req, res) => {
  const a = await loadAssignment(req);
  const b = req.body || {};
  const body = v.text(b, 'body', 'Your answer', { max: 20000, required: false });
  const file = takeFile(b.file, ['submissions'], 'file');
  const old = await prisma.submission.findUnique({ where: { assignmentId_learnerId: { assignmentId: a.id, learnerId: req.user.id } } });
  if (old?.markedAt) throw new v.HttpError(409, 'Your teacher has already marked this. Message them if you need to send it again.');
  if (!body && !file && !old?.storageKey) throw new v.HttpError(400, 'Write your answer or attach your work.');
  const data = { body, submittedAt: new Date(), ...(file ? { storageKey: file.storageKey, fileName: file.fileName, mimeType: file.mimeType } : {}) };
  const s = await prisma.submission.upsert({
    where: { assignmentId_learnerId: { assignmentId: a.id, learnerId: req.user.id } },
    create: { ...data, assignmentId: a.id, learnerId: req.user.id }, update: data,
  });
  if (file && old?.storageKey && old.storageKey !== file.storageKey) removeFiles(old.storageKey);
  res.json({ submission: submissionView(s), state: homeworkState(a, s) });
}));

// A learner's own work, their parent, or staff.
async function loadSubmission(req) {
  const s = await prisma.submission.findUnique({ where: { id: id(req) }, include: { assignment: true, learner: true } });
  if (!s) throw new v.HttpError(404, 'Not found.');
  const u = req.user;
  const ok = u.role === 'ADMIN' || (u.role === 'TEACHER') || s.learnerId === u.id
    || (u.role === 'PARENT' && s.learner.guardianEmail?.toLowerCase() === u.email.toLowerCase());
  if (!ok) throw new v.HttpError(404, 'Not found.');
  return s;
}

router.get('/submissions/:id/file', h(async (req, res) => {
  const s = await loadSubmission(req);
  if (!s.storageKey) throw new v.HttpError(404, 'No file was attached.');
  res.json(await signed(s.storageKey, s.fileName, req.query.download === '1'));
}));

router.put('/submissions/:id/mark', staff, h(async (req, res) => {
  const s = await loadSubmission(req);
  if (!owns(req.user, s.assignment)) throw new v.HttpError(403, 'Only the teacher who set this homework, or an admin, can mark it.');
  const score = Number(req.body?.score);
  if (!Number.isInteger(score) || score < 0 || score > s.assignment.maxMarks) throw new v.HttpError(400, `Give a whole mark from 0 to ${s.assignment.maxMarks}.`);
  const feedback = v.text(req.body || {}, 'feedback', 'Feedback', { max: 4000, required: false });
  const updated = await prisma.submission.update({ where: { id: s.id }, data: { score, feedback, markedAt: new Date(), markedById: req.user.id } });
  res.json({ submission: submissionView(updated) });
}));

// Hand-ins waiting for marks (or already marked) on this teacher's homework.
router.get('/marking', staff, h(async (req, res) => {
  const marked = req.query.status === 'marked';
  const mine = req.user.role === 'TEACHER' ? { assignment: { teacherId: req.user.id } } : {};
  const where = { markedAt: marked ? { not: null } : null, ...mine };
  if (req.query.count === '1') return res.json({ counts: { pending: await prisma.submission.count({ where: { ...mine, markedAt: null } }) } });
  const [rows, pending, done] = await Promise.all([
    prisma.submission.findMany({
      where, include: { assignment: { include: withTeacher }, learner: { select: { id: true, name: true, grade: true, phase: true } } },
      orderBy: marked ? { markedAt: 'desc' } : { submittedAt: 'asc' }, take: marked ? 100 : 300,
    }),
    prisma.submission.count({ where: { ...mine, markedAt: null } }),
    prisma.submission.count({ where: { ...mine, markedAt: { not: null } } }),
  ]);
  res.json({
    counts: { pending, marked: done },
    rows: rows.map((s) => ({ ...submissionView(s), late: s.submittedAt > s.assignment.dueAt, learner: s.learner, assignment: assignmentView(s.assignment, req.user) })),
  });
}));

// ---------------------------------------------------------------------------
// Mock exams and practice quizzes.
// ---------------------------------------------------------------------------
// Questions are multiple choice (marked at once) or written (typed, with photos of working, marked by the teacher).
// A question can carry a picture or PDF (a diagram). A "question paper" is one written question carrying the paper:
// learners answer on paper and upload their answer sheets.
// [{ type: 'choice', prompt, options, correct, marks, explain, file? } | { type: 'written', prompt, marks, answer, file?, paper? }]
const QUESTION_FILE = ['homework', 'resources'];
const isWritten = (x) => x?.type === 'written';
function questions(raw) {
  if (!Array.isArray(raw) || !raw.length) throw new v.HttpError(400, 'Add at least one question.');
  if (raw.length > 100) throw new v.HttpError(400, 'A quiz can have up to 100 questions.');
  const paper = raw.some((q) => q?.paper);
  if (paper && raw.length !== 1) throw new v.HttpError(400, 'A question paper is set on its own, as the only question.');
  return raw.map((q, i) => {
    const prompt = String(q?.prompt || '').trim().slice(0, 2000);
    const marks = Number(q?.marks) || 1;
    const maxMarks = q?.paper ? 300 : 50;
    // A file already stored on this question (editing a copy) is kept as it is; a new one must carry its upload signature.
    const file = q?.file?.storageKey && !q.file.token ? pickFile(q.file) : (q?.file ? { ...takeFile(q.file, QUESTION_FILE, 'question file'), name: q.file.originalName } : null);
    if (!prompt) throw new v.HttpError(400, q?.paper ? 'Write the instructions for the question paper.' : `Question ${i + 1} needs a question.`);
    if (!Number.isInteger(marks) || marks < 1 || marks > maxMarks) throw new v.HttpError(400, q?.paper ? 'The question paper is out of 1 to 300 marks.' : `Question ${i + 1}: marks run from 1 to ${maxMarks}.`);
    if (q?.paper && !file) throw new v.HttpError(400, 'Attach the question paper.');
    if (isWritten(q)) {
      return { type: 'written', prompt, marks, answer: String(q?.answer || '').trim().slice(0, 4000), ...(file ? { file } : {}), ...(q?.paper ? { paper: true } : {}) };
    }
    const options = (Array.isArray(q?.options) ? q.options : []).map((o) => String(o || '').trim().slice(0, 500)).filter(Boolean);
    const correct = Number(q?.correct);
    if (options.length < 2 || options.length > 6) throw new v.HttpError(400, `Question ${i + 1} needs 2 to 6 answers.`);
    if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) throw new v.HttpError(400, `Choose the right answer for question ${i + 1}.`);
    return { type: 'choice', prompt, options, correct, marks, explain: String(q?.explain || '').trim().slice(0, 2000), ...(file ? { file } : {}) };
  });
}
// A stored question file, as saved before: only its own fields.
function pickFile(f) {
  if (typeof f.storageKey !== 'string' || !QUESTION_FILE.some((d) => f.storageKey.startsWith(`edubridge/${d}/`))) throw new v.HttpError(400, 'Please attach the question file again.');
  return { storageKey: f.storageKey, fileName: String(f.fileName || f.name || 'file').slice(0, 200), mimeType: String(f.mimeType || '').slice(0, 100), sizeBytes: Number(f.sizeBytes) || null, name: String(f.name || f.fileName || 'file').slice(0, 200) };
}

// A learner's answer: a choice index, or { text, files } for a written question. The teacher adds { awarded, comment }.
const ANSWER_FILES = 10;
function takeAnswer(x, raw) {
  if (!isWritten(x)) return Number.isInteger(raw) && raw >= 0 && raw < x.options.length ? raw : null;
  const text = typeof raw?.text === 'string' ? raw.text.trim().slice(0, 20000) : '';
  const files = (Array.isArray(raw?.files) ? raw.files : []).slice(0, ANSWER_FILES).map((f) => takeFile(f, ['submissions'], 'answer sheet'));
  return text || files.length ? { text, files } : null;
}
const autoScore = (qs, answers) => qs.reduce((n, x, i) => n + (!isWritten(x) && answers[i] === x.correct ? x.marks || 1 : 0), 0);
const writtenScore = (qs, answers) => qs.reduce((n, x, i) => n + (isWritten(x) ? Number(answers[i]?.awarded) || 0 : 0), 0);
// Handed in, but a written answer still waits for the teacher.
const toMark = (qs, a) => Boolean(a?.finishedAt) && (qs || []).some((x, i) => isWritten(x) && a.answers?.[i] && !Number.isInteger(a.answers[i].awarded));
const markedAttempt = (qs, a) => Boolean(a?.finishedAt) && !toMark(qs, a);

function quizFields(req, { partial = false } = {}) {
  const b = req.body || {};
  const data = basics(b, { partial });
  const has = (k) => !partial || b[k] !== undefined;
  if (has('kind')) data.kind = b.kind === 'MOCK' ? 'MOCK' : 'PRACTICE';
  if (has('durationMin')) {
    data.durationMin = Number(b.durationMin);
    if (!Number.isInteger(data.durationMin) || data.durationMin < 1 || data.durationMin > 240) throw new v.HttpError(400, 'Time allowed runs from 1 to 240 minutes.');
  }
  const when = (k, label) => {
    if (!b[k]) return null;
    const d = new Date(b[k]);
    if (Number.isNaN(d.getTime())) throw new v.HttpError(400, `${label} is not a valid date.`);
    return d;
  };
  if (has('opensAt')) data.opensAt = when('opensAt', 'Opens');
  if (has('closesAt')) data.closesAt = when('closesAt', 'Closes');
  if (data.opensAt && data.closesAt && data.closesAt <= data.opensAt) throw new v.HttpError(400, 'It must close after it opens.');
  if (has('questions')) data.questions = questions(b.questions);
  return data;
}

const totalOf = (qs) => qs.reduce((n, q) => n + (q.marks || 1), 0);
// upcoming | open | closed
function quizState(q, now = new Date()) {
  if (q.opensAt && now < q.opensAt) return 'upcoming';
  if (q.closesAt && now > q.closesAt) return 'closed';
  return 'open';
}
// Answers come back without their storage keys: files open through /quizzes/:id/attempts/:attempt/files.
const answerView = (ans) => (Array.isArray(ans) ? ans.map((x) => (x && typeof x === 'object' ? { ...x, files: (x.files || []).map((f) => ({ fileName: f.fileName, mimeType: f.mimeType, sizeBytes: f.sizeBytes })) } : x)) : ans);
const attemptView = (a, qs = []) => a && ({ id: a.id, score: a.score, total: a.total, startedAt: a.startedAt, finishedAt: a.finishedAt, answers: a.finishedAt ? answerView(a.answers) : undefined, toMark: toMark(qs, a) });
// What learners see of a question: no right answer or marking notes until they have finished; never a storage key.
function questionView(x, reveal, staff) {
  // Staff get the storage key back so editing or copying keeps the file.
  const file = x.file ? { name: x.file.name || x.file.fileName, mimeType: x.file.mimeType, sizeBytes: x.file.sizeBytes, ...(staff ? { storageKey: x.file.storageKey, fileName: x.file.fileName } : {}) } : undefined;
  const base = { type: x.type || 'choice', prompt: x.prompt, marks: x.marks, ...(x.paper ? { paper: true } : {}), ...(file ? { file } : {}) };
  if (isWritten(x)) return { ...base, ...(reveal ? { answer: x.answer } : {}) };
  return { ...base, options: x.options, ...(reveal ? { correct: x.correct, explain: x.explain } : {}) };
}

function quizView(q, user, { full = false, reveal = false, attempt, extra = {} } = {}) {
  const qs = q.questions || [];
  return {
    id: q.id, title: q.title, subject: q.subject, syllabusCode: q.syllabusCode, phase: q.phase, kind: q.kind, durationMin: q.durationMin,
    opensAt: q.opensAt, closesAt: q.closesAt, state: quizState(q), count: qs.length, total: totalOf(qs), createdAt: q.createdAt,
    teacher: q.teacher, teacherId: q.teacherId, mine: owns(user, q),
    written: qs.some(isWritten), paper: qs.some((x) => x.paper),
    ...(full ? { questions: qs.map((x) => questionView(x, reveal, live.isStaff(user))) } : {}),
    ...(attempt !== undefined ? { attempt: attemptView(attempt, qs) } : {}),
    ...extra,
  };
}

router.get('/quizzes', h(async (req, res) => {
  const u = req.user;
  if (u.role === 'LEARNER') {
    const list = await prisma.quiz.findMany({ where: { phase: u.phase || '-' }, include: { ...withTeacher, attempts: { where: { learnerId: u.id } } }, orderBy: [{ opensAt: 'desc' }, { createdAt: 'desc' }], take: 200 });
    return res.json({ quizzes: list.map((q) => quizView(q, u, { attempt: q.attempts[0] || null })) });
  }
  if (u.role === 'PARENT') throw new v.HttpError(403, "Parents see results under each child's progress.");
  const where = u.role === 'TEACHER' && req.query.all !== '1' ? { teacherId: u.id } : {};
  const list = await prisma.quiz.findMany({ where, include: { ...withTeacher, attempts: { where: { finishedAt: { not: null } }, select: { score: true, total: true, answers: true, finishedAt: true } } }, orderBy: { createdAt: 'desc' }, take: 200 });
  res.json({
    quizzes: list.map((q) => {
      const marked = q.attempts.filter((a) => markedAttempt(q.questions, a));
      return quizView(q, u, { extra: { attempts: q.attempts.length, toMark: q.attempts.length - marked.length, average: pct(marked.reduce((n, a) => n + a.score, 0), marked.reduce((n, a) => n + a.total, 0)) } });
    }),
  });
}));

router.post('/quizzes', staff, h(async (req, res) => {
  const data = quizFields(req);
  const q = await prisma.quiz.create({ data: { ...data, teacherId: req.user.id }, include: withTeacher });
  res.status(201).json({ quiz: quizView(q, req.user, { full: true, reveal: true }) });
}));

async function loadQuiz(req, { manage = false } = {}) {
  const q = await prisma.quiz.findUnique({ where: { id: id(req) }, include: withTeacher });
  if (!q || !(await canSeePhase(req.user, q.phase))) throw new v.HttpError(404, 'Not found.');
  if (manage && !owns(req.user, q)) throw new v.HttpError(403, 'Only the teacher who wrote this, or an admin, can change it.');
  return q;
}

// Learners get the questions without answers until they have finished; staff get everything.
router.get('/quizzes/:id', h(async (req, res) => {
  const q = await loadQuiz(req);
  const u = req.user;
  if (u.role === 'LEARNER') {
    const a = await prisma.quizAttempt.findUnique({ where: { quizId_learnerId: { quizId: q.id, learnerId: u.id } } });
    return res.json({ quiz: quizView(q, u, { full: Boolean(a), reveal: Boolean(a?.finishedAt), attempt: a || null }) });
  }
  if (u.role === 'PARENT') throw new v.HttpError(403, "Parents see results under each child's progress.");
  res.json({ quiz: quizView(q, u, { full: true, reveal: true }) });
}));

router.patch('/quizzes/:id', staff, h(async (req, res) => {
  const q = await loadQuiz(req, { manage: true });
  const data = quizFields(req, { partial: true });
  if (data.questions && await prisma.quizAttempt.count({ where: { quizId: q.id } })) throw new v.HttpError(409, 'Learners have already started this, so its questions can no longer change. Make a copy instead.');
  const updated = await prisma.quiz.update({ where: { id: q.id }, data, include: withTeacher });
  res.json({ quiz: quizView(updated, req.user, { full: true, reveal: true }) });
}));

router.delete('/quizzes/:id', staff, h(async (req, res) => {
  const q = await loadQuiz(req, { manage: true });
  await prisma.quiz.delete({ where: { id: q.id } });
  res.json({ ok: true });
}));

// Starting a mock exam starts its clock, once. A practice quiz starts afresh every time.
router.post('/quizzes/:id/start', requireRole('LEARNER'), h(async (req, res) => {
  const q = await loadQuiz(req);
  const state = quizState(q);
  if (state === 'upcoming') throw new v.HttpError(409, 'This has not opened yet.');
  const key = { quizId_learnerId: { quizId: q.id, learnerId: req.user.id } };
  let a = await prisma.quizAttempt.findUnique({ where: key });
  if (q.kind === 'MOCK') {
    if (a?.finishedAt) throw new v.HttpError(409, 'You have already sat this mock exam.');
    if (state === 'closed') throw new v.HttpError(409, 'This mock exam has closed.');
    if (!a) a = await prisma.quizAttempt.create({ data: { quizId: q.id, learnerId: req.user.id, answers: [], total: totalOf(q.questions) } });
  } else {
    const fresh = { answers: [], score: 0, total: totalOf(q.questions), startedAt: new Date(), finishedAt: null };
    a = await prisma.quizAttempt.upsert({ where: key, create: { quizId: q.id, learnerId: req.user.id, ...fresh }, update: fresh });
  }
  res.json({ quiz: quizView(q, req.user, { full: true, attempt: a }) });
}));

// Marks the answers and returns the right ones with explanations. Mock exams allow two minutes' grace for the network.
router.post('/quizzes/:id/submit', requireRole('LEARNER'), h(async (req, res) => {
  const q = await loadQuiz(req);
  const key = { quizId_learnerId: { quizId: q.id, learnerId: req.user.id } };
  const a = await prisma.quizAttempt.findUnique({ where: key });
  if (!a) throw new v.HttpError(409, 'Start it first.');
  if (a.finishedAt) throw new v.HttpError(409, 'You have already handed this in.');
  const raw = Array.isArray(req.body?.answers) ? req.body.answers : [];
  const qs = q.questions;
  const answers = qs.map((x, i) => takeAnswer(x, raw[i]));
  const score = autoScore(qs, answers);
  const overtime = q.kind === 'MOCK' && Date.now() > a.startedAt.getTime() + (q.durationMin + 2) * 60000;
  const done = await prisma.quizAttempt.update({ where: key, data: { answers, score, total: totalOf(qs), finishedAt: new Date() } });
  res.json({ quiz: quizView(q, req.user, { full: true, reveal: true, attempt: done }), overtime });
}));

router.get('/quizzes/:id/results', staff, h(async (req, res) => {
  const q = await loadQuiz(req);
  const attempts = await prisma.quizAttempt.findMany({ where: { quizId: q.id }, include: { learner: { select: { id: true, name: true, grade: true } } }, orderBy: { score: 'desc' } });
  const qs = q.questions;
  const finished = attempts.filter((a) => a.finishedAt);
  const marked = finished.filter((a) => markedAttempt(qs, a));
  // How each question went: shows which topics need teaching again. Written questions: the average mark given.
  const perQuestion = qs.map((x, i) => {
    if (!isWritten(x)) return { prompt: x.prompt, right: finished.filter((a) => a.answers?.[i] === x.correct).length };
    const given = finished.map((a) => a.answers?.[i]?.awarded).filter(Number.isInteger);
    return { prompt: x.prompt, marked: given.length, average: given.length ? Math.round((given.reduce((n, g) => n + g, 0) / given.length) * 10) / 10 : null };
  });
  res.json({
    quiz: quizView(q, req.user, { full: true, reveal: true }),
    attempts: attempts.map((a) => ({ ...attemptView(a, qs), learner: a.learner, percent: markedAttempt(qs, a) ? pct(a.score, a.total) : null })),
    perQuestion, finished: finished.length, toMark: finished.length - marked.length, average: pct(marked.reduce((n, a) => n + a.score, 0), marked.reduce((n, a) => n + a.total, 0)),
  });
}));

// The teacher marks the written answers of one attempt: { marks: { [question]: { awarded, comment } } }.
router.patch('/quizzes/:id/attempts/:attempt/mark', staff, h(async (req, res) => {
  const q = await loadQuiz(req, { manage: true });
  const a = await prisma.quizAttempt.findFirst({ where: { id: Number(req.params.attempt), quizId: q.id } });
  if (!a?.finishedAt) throw new v.HttpError(404, 'That learner has not handed this in.');
  const qs = q.questions;
  const marks = req.body?.marks && typeof req.body.marks === 'object' ? req.body.marks : {};
  const answers = qs.map((x, i) => {
    const cur = a.answers?.[i] ?? null;
    if (!isWritten(x) || marks[i] === undefined) return cur;
    const awarded = marks[i].awarded === '' || marks[i].awarded === null ? null : Number(marks[i].awarded);
    if (awarded !== null && (!Number.isInteger(awarded) || awarded < 0 || awarded > x.marks)) throw new v.HttpError(400, `Question ${i + 1} is out of ${x.marks}.`);
    const comment = String(marks[i].comment || '').trim().slice(0, 2000);
    return { ...(cur || { text: '', files: [] }), awarded, comment };
  });
  const score = autoScore(qs, answers) + writtenScore(qs, answers);
  const done = await prisma.quizAttempt.update({ where: { id: a.id }, data: { answers, score } });
  res.json({ attempt: attemptView(done, qs) });
}));

// Files: a question's picture or paper (staff, or a learner who has started), and a learner's answer sheets
// (staff, or that learner). Links last 10 minutes.
router.get('/quizzes/:id/questions/:n/file', h(async (req, res) => {
  const q = await loadQuiz(req);
  const x = q.questions[Number(req.params.n)];
  if (!x?.file) throw new v.HttpError(404, 'No file.');
  if (req.user.role === 'PARENT') throw new v.HttpError(403, 'Not available.');
  if (req.user.role === 'LEARNER' && !(await prisma.quizAttempt.findUnique({ where: { quizId_learnerId: { quizId: q.id, learnerId: req.user.id } } }))) throw new v.HttpError(403, 'Start it first: the paper opens when the clock starts.');
  res.json(await signed(x.file.storageKey, x.file.name || x.file.fileName, req.query.download === '1'));
}));
router.get('/quizzes/:id/attempts/:attempt/files/:n/:f', h(async (req, res) => {
  const q = await loadQuiz(req);
  const a = await prisma.quizAttempt.findFirst({ where: { id: Number(req.params.attempt), quizId: q.id } });
  if (!a || !(live.isStaff(req.user) || a.learnerId === req.user.id)) throw new v.HttpError(404, 'Not found.');
  const file = a.answers?.[Number(req.params.n)]?.files?.[Number(req.params.f)];
  if (!file) throw new v.HttpError(404, 'Not found.');
  res.json(await signed(file.storageKey, file.fileName, req.query.download === '1'));
}));

// ---------------------------------------------------------------------------
// Gradebook and progress: worked out from marked homework, finished quizzes and attendance.
// ---------------------------------------------------------------------------
const WEIGHTS = { homework: 0.4, tests: 0.6 };
function band(p) {
  if (p === null) return null;
  if (p >= 90) return 'A*';
  if (p >= 80) return 'A';
  if (p >= 70) return 'B';
  if (p >= 60) return 'C';
  if (p >= 50) return 'D';
  if (p >= 40) return 'E';
  return 'U';
}
function weighted(hw, tests) {
  if (hw === null) return tests;
  if (tests === null) return hw;
  return Math.round(hw * WEIGHTS.homework + tests * WEIGHTS.tests);
}

// Every score one learner has for a set of assignments and quizzes. Homework past its due date that was never
// handed in counts as zero; homework not yet due or not yet marked doesn't count.
function scoresFor(learner, assignments, quizzes, now = new Date()) {
  let hwGot = 0;
  let hwMax = 0;
  let missing = 0;
  const cells = {};
  for (const a of assignments) {
    if (learner.createdAt > a.dueAt) continue;
    const s = a.submissions.find((x) => x.learnerId === learner.id);
    if (s?.markedAt) { hwGot += s.score; hwMax += a.maxMarks; cells[`a${a.id}`] = s.score; } else if (!s && now > a.dueAt) { hwMax += a.maxMarks; missing += 1; cells[`a${a.id}`] = 'missing'; } else if (s) cells[`a${a.id}`] = 'to mark';
  }
  let tGot = 0;
  let tMax = 0;
  for (const q of quizzes) {
    const at = q.attempts.find((x) => x.learnerId === learner.id && x.finishedAt);
    if (at && toMark(q.questions, at)) cells[`q${q.id}`] = 'to mark';
    else if (at) { tGot += at.score; tMax += at.total; cells[`q${q.id}`] = at.score; }
  }
  const homework = pct(hwGot, hwMax);
  const tests = pct(tGot, tMax);
  const overall = weighted(homework, tests);
  return { homework, tests, overall, band: band(overall), missing, cells };
}

router.get('/gradebook', staff, h(async (req, res) => {
  const phase = PATHWAYS[req.query.phase] ? req.query.phase : 'igcse';
  const subject = String(req.query.subject || '').slice(0, 80);
  const [allA, allQ, classSubjects] = await Promise.all([
    prisma.assignment.findMany({ where: { phase }, select: { subject: true, teacherId: true }, orderBy: { dueAt: 'desc' } }),
    prisma.quiz.findMany({ where: { phase }, select: { subject: true, teacherId: true }, orderBy: { createdAt: 'desc' } }),
    prisma.liveClass.findMany({ where: { phase, startsAt: { gte: new Date(Date.now() - 120 * DAY) } }, select: { subject: true }, distinct: ['subject'] }),
  ]);
  const subjects = [...new Set([...allA, ...allQ, ...classSubjects].map((x) => x.subject))].sort();
  // Opens on the teacher's own subject, then any subject with marked work, then the first.
  const work = [...allA, ...allQ];
  const pick = (subjects.includes(subject) && subject) || work.find((x) => x.teacherId === req.user.id)?.subject || work[0]?.subject || subjects[0] || '';
  const [learners, assignments, quizzes, classes] = await Promise.all([
    prisma.user.findMany({ where: { role: 'LEARNER', active: true, phase }, select: { id: true, name: true, grade: true, email: true, createdAt: true }, orderBy: { name: 'asc' } }),
    prisma.assignment.findMany({ where: { phase, subject: pick }, include: { submissions: true }, orderBy: { dueAt: 'asc' } }),
    prisma.quiz.findMany({ where: { phase, subject: pick }, include: { attempts: true }, orderBy: { createdAt: 'asc' } }),
    prisma.liveClass.findMany({ where: { phase, subject: pick, status: 'ENDED', startsAt: { gte: new Date(Date.now() - 120 * DAY) } }, include: { participants: true } }),
  ]);
  const rows = learners.map((l) => {
    const mine = classes.filter((c) => c.startsAt >= l.createdAt || c.participants.some((p) => p.userId === l.id));
    const attended = mine.filter((c) => (c.participants.find((p) => p.userId === l.id)?.status || live.autoMark(c, c.participants.find((p) => p.userId === l.id))) !== 'ABSENT').length;
    return { learner: { id: l.id, name: l.name, grade: l.grade, email: l.email }, attendance: pct(attended, mine.length), ...scoresFor(l, assignments, quizzes) };
  });
  const items = [
    ...assignments.map((a) => ({ key: `a${a.id}`, kind: 'homework', title: a.title, max: a.maxMarks, date: a.dueAt })),
    ...quizzes.map((q) => ({ key: `q${q.id}`, kind: q.kind === 'MOCK' ? 'mock' : 'quiz', title: q.title, max: totalOf(q.questions), date: q.opensAt || q.createdAt })),
  ];
  const avg = (k) => { const xs = rows.map((r) => r[k]).filter((x) => x !== null); return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null; };
  res.json({ phase, subject: pick, subjects, weights: WEIGHTS, items, rows, averages: { homework: avg('homework'), tests: avg('tests'), overall: avg('overall'), attendance: avg('attendance') } });
}));

// One learner's progress: the learner themself, their parent, or staff.
router.get('/progress', h(async (req, res) => {
  const u = req.user;
  let learner;
  if (u.role === 'LEARNER') learner = u;
  else {
    const lid = Number(req.query.learnerId);
    if (u.role === 'PARENT') {
      const kids = await live.childrenOf(u);
      learner = kids.find((k) => k.id === lid) || kids[0];
      if (!learner) return res.json({ learner: null, children: [] });
    } else {
      learner = Number.isInteger(lid) && await prisma.user.findFirst({ where: { id: lid, role: 'LEARNER' } });
      if (!learner) throw new v.HttpError(404, 'Choose a learner.');
    }
  }
  const now = new Date();
  const [assignments, quizzes, history] = await Promise.all([
    prisma.assignment.findMany({ where: { phase: learner.phase || '-', dueAt: { gte: learner.createdAt } }, include: { ...withTeacher, submissions: { where: { learnerId: learner.id } } }, orderBy: { dueAt: 'desc' } }),
    prisma.quiz.findMany({ where: { phase: learner.phase || '-' }, include: { attempts: { where: { learnerId: learner.id } } }, orderBy: { createdAt: 'desc' } }),
    live.history(learner, { publishedOnly: u.role === 'PARENT', days: 120 }),
  ]);
  const subjects = [...new Set([...assignments.map((a) => a.subject), ...quizzes.map((q) => q.subject), ...history.rows.map((r) => r.class.subject)])].sort();
  const bySubject = subjects.map((s) => {
    const sc = scoresFor(learner, assignments.filter((a) => a.subject === s), quizzes.filter((q) => q.subject === s), now);
    const att = history.rows.filter((r) => r.class.subject === s);
    return { subject: s, homework: sc.homework, tests: sc.tests, overall: sc.overall, band: sc.band, missing: sc.missing, attendance: pct(att.filter((r) => r.status !== 'ABSENT').length, att.length) };
  });
  const all = scoresFor(learner, assignments, quizzes, now);
  const homework = assignments.map((a) => ({ id: a.id, title: a.title, subject: a.subject, dueAt: a.dueAt, maxMarks: a.maxMarks, teacher: a.teacher, state: homeworkState(a, a.submissions[0], now), submission: submissionView(a.submissions[0], { files: false }) }));
  const finished = quizzes.filter((q) => q.attempts[0]?.finishedAt);
  res.json({
    learner: { id: learner.id, name: learner.name, grade: learner.grade, phase: learner.phase },
    ...(u.role === 'PARENT' ? { children: (await live.childrenOf(u)).map((k) => ({ id: k.id, name: k.name })) } : {}),
    attendance: { rate: history.rate, late: history.late, classes: history.rows.length },
    overall: { homework: all.homework, tests: all.tests, overall: all.overall, band: all.band },
    homework: {
      set: homework.length,
      handedIn: homework.filter((x) => x.submission).length,
      due: homework.filter((x) => x.state === 'due').length,
      overdue: homework.filter((x) => x.state === 'overdue').length,
      items: homework.slice(0, 40),
    },
    quizzes: finished.slice(0, 20).map((q) => {
      const a = q.attempts[0];
      const waiting = toMark(q.questions, a);
      return { id: q.id, title: q.title, subject: q.subject, kind: q.kind, score: a.score, total: a.total, percent: waiting ? null : pct(a.score, a.total), toMark: waiting, finishedAt: a.finishedAt };
    }),
    subjects: bySubject,
    feedback: homework.filter((x) => x.submission?.markedAt).sort((x, y) => new Date(y.submission.markedAt) - new Date(x.submission.markedAt)).slice(0, 8),
  });
}));

module.exports = router;
module.exports.band = band;
module.exports.weighted = weighted;
module.exports.scoresFor = scoresFor;
module.exports.homeworkState = homeworkState;
module.exports.questions = questions;
module.exports.takeAnswer = takeAnswer;
module.exports.toMark = toMark;
module.exports.autoScore = autoScore;
