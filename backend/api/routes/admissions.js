const express = require('express');
const { authenticate, requireRole, h } = require('../../lib/auth');
const inbox = require('../../lib/submissions');

// The admissions inbox inside the admin portal: same data as /api/admin, but for an admin signed in to Edubridge
// instead of the shared key.
const router = express.Router();
router.use('/admissions', authenticate, requireRole('ADMIN'));

const download = (q) => q.download === '1' || q.download === 'true';

router.get('/admissions/counts', h(async (req, res) => res.json(await inbox.counts())));
router.get('/admissions/applications/:id', h(async (req, res) => res.json(await inbox.application(Number(req.params.id)))));
router.get('/admissions/applications/:id/documents/:docId', h(async (req, res) => res.json(await inbox.documentUrl(Number(req.params.id), Number(req.params.docId), download(req.query)))));
router.get('/admissions/:type', h(async (req, res) => res.json(await inbox.list(req.params.type))));
router.patch('/admissions/:type/:id', h(async (req, res) => res.json(await inbox.setStatus(req.params.type, Number(req.params.id), req.body?.status))));

module.exports = router;
