const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');
const authRoutes = require('./routes/auth');
const classRoutes = require('./routes/classes');
const roomRoutes = require('./routes/room');
const peopleRoutes = require('./routes/people');
const messageRoutes = require('./routes/messages');
const admissionRoutes = require('./routes/admissions');
const overviewRoutes = require('./routes/overview');
const learningRoutes = require('./routes/learning');
const studioRoutes = require('./routes/studio');
const { HttpError } = require('./middleware/validation');
const { tokenUserId } = require('../lib/auth');

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3020').split(',').map((s) => s.trim());
app.locals.allowedOrigins = allowedOrigins;

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      connectSrc: ["'self'", 'https://*.r2.cloudflarestorage.com'],
      // Class recordings play from storage; YouTube links play in the page.
      mediaSrc: ["'self'", 'https:', 'blob:'],
      frameSrc: ['https://www.youtube-nocookie.com'],
    },
  },
}));
app.use(cors({ origin: allowedOrigins }));
// Connection details for the live room are larger than a form.
app.use(express.json({ limit: '300kb' }));
if (process.env.NODE_ENV !== 'test') app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Forms: a family sends a handful at most. Document uploads get a higher allowance (up to ~10 files per application).
const formLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 25, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many submissions. Please wait a few minutes and try again.' } });
const uploadLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many document uploads. Please wait a few minutes and try again.' } });
const adminLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false });
// Sign-in, registration and password resets: slows down password guessing. Counted per account, so a whole class
// signing in from one school or mobile network is not blocked; a looser cap per address stops guessing across accounts.
const tooMany = { error: 'Too many attempts. Please wait a few minutes and try again.' };
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, message: tooMany, keyGenerator: (req) => `${req.ip}|${String(req.body?.email || '').trim().toLowerCase()}` });
const authAddressLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false, message: tooMany });
// The portals and live room check in every second or two. Counted per signed-in person, not per address: learners in
// one school, one home or behind one mobile network share an address.
const portalLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 6000, standardHeaders: true, legacyHeaders: false, keyGenerator: (req) => { const id = tokenUserId(req); return id ? `user:${id}` : req.ip; } });

app.get('/api/health', (req, res) => res.json({ ok: true }));
// The portals and live classes come before the forms, so the forms' limit doesn't apply to them.
app.use('/api/auth', (req, res, next) => (req.method === 'POST' ? authAddressLimit(req, res, () => authLimit(req, res, next)) : next()), authRoutes);
app.use('/api', portalLimit, classRoutes, roomRoutes, peopleRoutes, messageRoutes, admissionRoutes, overviewRoutes, learningRoutes, studioRoutes);
app.use('/api', (req, res, next) => {
  if (req.method !== 'POST') return next();
  if (req.path === '/applications/upload') return uploadLimit(req, res, next);
  return formLimit(req, res, next);
}, publicRoutes);
app.use('/api/admin', adminLimit, adminRoutes);
app.use('/api', (req, res, next) => next(new HttpError(404, 'Not found.')));

// In production the API also serves the built website.
const dist = path.join(__dirname, '../../frontend/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { index: false, maxAge: '1h', setHeaders: (res, p) => { if (p.includes(`${path.sep}assets${path.sep}`)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable'); } }));
  app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid request.' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'File is too large. Each file must be 4 MB or smaller.' });
  if (err.name === 'MulterError') return res.status(400).json({ error: 'Could not read the uploaded file. Please try again.' });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side. Please try again, or email us.' : err.message });
});

module.exports = app;
