const crypto = require('crypto');
const express = require('express');
const inbox = require('../../lib/submissions');
const v = require('../middleware/validation');

const router = express.Router();

// One shared key from ADMIN_API_KEY, compared in constant time.
router.use((req, res, next) => {
  const expected = process.env.ADMIN_API_KEY || '';
  const given = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (expected.length < 16 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return next(new v.HttpError(401, 'Not authorised.'));
  next();
});

// The admissions inbox, for the shared admin key. Admins signed in to the portal use /api/admissions instead.
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const download = (q) => q.download === '1' || q.download === 'true';

router.get('/applications/:id', h(async (req, res) => res.json(await inbox.application(Number(req.params.id)))));
router.get('/applications/:id/documents/:docId', h(async (req, res) => res.json(await inbox.documentUrl(Number(req.params.id), Number(req.params.docId), download(req.query)))));
router.get('/:type', h(async (req, res) => res.json(await inbox.list(req.params.type))));
router.patch('/:type/:id', h(async (req, res) => res.json(await inbox.setStatus(req.params.type, Number(req.params.id), req.body?.status))));

module.exports = router;
