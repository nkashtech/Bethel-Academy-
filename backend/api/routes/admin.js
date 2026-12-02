const crypto = require('crypto');
const express = require('express');
const prisma = require('../../lib/prisma');
const { getSignedDownloadUrl } = require('../../lib/storage');
const v = require('../middleware/validation');

const router = express.Router();

const MODELS = { enquiries: 'enquiry', applications: 'application', consultations: 'consultation' };
const STATUSES = ['NEW', 'CONTACTED', 'ENROLLED', 'CLOSED'];

// One shared key from ADMIN_API_KEY, compared in constant time.
router.use((req, res, next) => {
  const expected = process.env.ADMIN_API_KEY || '';
  const given = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (expected.length < 16 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return next(new v.HttpError(401, 'Not authorised.'));
  next();
});

// Full application detail (including uploaded documents metadata)
router.get('/applications/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) throw new v.HttpError(404, 'Not found.');
    const row = await prisma.application.findUnique({
      where: { id },
      include: {
        documents: {
          orderBy: { uploadedAt: 'asc' },
          select: { id: true, docType: true, originalName: true, mimeType: true, sizeBytes: true, uploadedAt: true },
        },
      },
    });
    if (!row) throw new v.HttpError(404, 'Not found.');
    res.json(row);
  } catch (err) { next(err); }
});

// Generate a short-lived signed R2 download URL for one uploaded document (?download=1 forces file download)
router.get('/applications/:id/documents/:docId', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const docId = Number(req.params.docId);
    if (!Number.isInteger(id) || !Number.isInteger(docId)) throw new v.HttpError(404, 'Not found.');
    const doc = await prisma.applicationDocument.findFirst({ where: { id: docId, applicationId: id } });
    if (!doc) throw new v.HttpError(404, 'Document not found.');
    const download = req.query.download === '1' || req.query.download === 'true';
    const url = await getSignedDownloadUrl(doc.storageKey, doc.originalName, 300, { download });
    res.json({ ok: true, url, originalName: doc.originalName, mimeType: doc.mimeType });
  } catch (err) { next(err); }
});

router.get('/:type', async (req, res, next) => {
  try {
    const model = MODELS[req.params.type];
    if (!model) throw new v.HttpError(404, 'Not found.');
    if (model === 'application') {
      return res.json(await prisma.application.findMany({
        orderBy: { createdAt: 'desc' },
        take: 500,
        include: {
          documents: {
            orderBy: { uploadedAt: 'asc' },
            select: { id: true, docType: true, originalName: true, mimeType: true, sizeBytes: true, uploadedAt: true },
          },
        },
      }));
    }
    res.json(await prisma[model].findMany({ orderBy: { createdAt: 'desc' }, take: 500 }));
  } catch (err) { next(err); }
});

router.patch('/:type/:id', async (req, res, next) => {
  try {
    const model = MODELS[req.params.type];
    const id = Number(req.params.id);
    if (!model || !Number.isInteger(id)) throw new v.HttpError(404, 'Not found.');
    if (!STATUSES.includes(req.body?.status)) throw new v.HttpError(400, 'Unknown status.');
    res.json(await prisma[model].update({ where: { id }, data: { status: req.body.status } }));
  } catch (err) {
    if (err.code === 'P2025') return next(new v.HttpError(404, 'Not found.'));
    next(err);
  }
});

module.exports = router;
