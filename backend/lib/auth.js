const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('./prisma');
const { HttpError } = require('../api/middleware/validation');

// Portal sign-in: a signed token that lasts 14 days. Changing or resetting the password bumps tokenVersion,
// which signs out every older token.
const TOKEN_DAYS = 14;

const secret = () => {
  const s = process.env.JWT_SECRET || '';
  if (s.length < 32) throw new HttpError(503, 'Portal sign-in is not set up yet (JWT_SECRET is missing).');
  return s;
};

const hashPassword = (password) => bcrypt.hash(password, 10);
const checkPassword = (password, hash) => bcrypt.compare(password, hash);
const signToken = (user) => jwt.sign({ sub: user.id, tv: user.tokenVersion }, secret(), { expiresIn: `${TOKEN_DAYS}d` });
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

// The signed-in person's id from a valid token, or null. For rate limits, which run before authenticate.
function tokenUserId(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const s = process.env.JWT_SECRET || '';
  if (!token || s.length < 32) return null;
  try { return jwt.verify(token, s).sub ?? null; } catch { return null; }
}

// What the browser gets to know about an account.
const userView = (u) => ({
  id: u.id, role: u.role, name: u.name, email: u.email, phase: u.phase, grade: u.grade, guardianEmail: u.guardianEmail,
  language: u.language, lowData: u.lowData, captions: u.captions, active: u.active, conductAccepted: Boolean(u.conductAcceptedAt), createdAt: u.createdAt,
});

async function authenticate(req, res, next) {
  if (req.user) return next();
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) throw new HttpError(401, 'Please sign in.');
    let payload;
    try { payload = jwt.verify(token, secret()); } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError(401, 'Your sign-in has expired. Please sign in again.');
    }
    const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } });
    if (!user || !user.active || user.tokenVersion !== payload.tv) throw new HttpError(401, 'Your sign-in has expired. Please sign in again.');
    req.user = user;
    next();
  } catch (err) { next(err); }
}

const requireRole = (...roles) => (req, res, next) => (roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'Your account cannot do this.')));

// Express 4 does not catch errors from async handlers on its own.
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const PASSWORD_MIN = 8;
function password(body, key = 'password') {
  const v = typeof body?.[key] === 'string' ? body[key] : '';
  if (v.length < PASSWORD_MIN) throw new HttpError(400, `Passwords need at least ${PASSWORD_MIN} characters.`);
  if (v.length > 200) throw new HttpError(400, 'That password is too long.');
  return v;
}

module.exports = { authenticate, requireRole, h, hashPassword, checkPassword, signToken, tokenUserId, userView, sha256, password };
