const prisma = require('./prisma');
const { getSignedDownloadUrl } = require('./storage');
const { HttpError } = require('../api/middleware/validation');

// The admissions inbox: applications, enquiries and consultations from the website. Shared by the key-protected
// /api/admin routes and the admin portal's /api/admissions routes, so both show exactly the same thing.
const MODELS = { enquiries: 'enquiry', applications: 'application', consultations: 'consultation' };
const STATUSES = ['NEW', 'CONTACTED', 'ENROLLED', 'CLOSED'];
const DOCS = { orderBy: { uploadedAt: 'asc' }, select: { id: true, docType: true, originalName: true, mimeType: true, sizeBytes: true, uploadedAt: true } };

function modelFor(type) {
  const model = MODELS[type];
  if (!model) throw new HttpError(404, 'Not found.');
  return model;
}

async function list(type) {
  const model = modelFor(type);
  const args = { orderBy: { createdAt: 'desc' }, take: 500 };
  if (model === 'application') args.include = { documents: DOCS };
  return prisma[model].findMany(args);
}

async function application(id) {
  const row = Number.isInteger(id) && await prisma.application.findUnique({ where: { id }, include: { documents: DOCS } });
  if (!row) throw new HttpError(404, 'Not found.');
  return row;
}

// A link to one document that works for five minutes.
async function documentUrl(id, docId, download) {
  const doc = Number.isInteger(id) && Number.isInteger(docId) && await prisma.applicationDocument.findFirst({ where: { id: docId, applicationId: id } });
  if (!doc) throw new HttpError(404, 'Document not found.');
  const url = await getSignedDownloadUrl(doc.storageKey, doc.originalName, 300, { download });
  return { ok: true, url, originalName: doc.originalName, mimeType: doc.mimeType };
}

async function setStatus(type, id, status) {
  const model = modelFor(type);
  if (!Number.isInteger(id)) throw new HttpError(404, 'Not found.');
  if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status.');
  try {
    return await prisma[model].update({ where: { id }, data: { status } });
  } catch (err) {
    if (err.code === 'P2025') throw new HttpError(404, 'Not found.');
    throw err;
  }
}

// New (unanswered) submissions of each kind, for the admin's menu badge and dashboard.
async function counts() {
  const count = (type) => prisma[MODELS[type]].count({ where: { status: 'NEW' } });
  const [applications, enquiries, consultations] = await Promise.all([count('applications'), count('enquiries'), count('consultations')]);
  return { applications, enquiries, consultations, total: applications + enquiries + consultations };
}

module.exports = { MODELS, STATUSES, list, application, documentUrl, setStatus, counts };
