class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE = /^[+()\d\s-]{7,30}$/;

// Reads one text field: trimmed, length-checked, and required unless told otherwise.
function text(body, key, label, { max = 200, required = true, min = 1 } = {}) {
  const raw = body?.[key];
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) {
    if (required) throw new HttpError(400, `${label} is required.`);
    return null;
  }
  if (value.length < min || value.length > max) throw new HttpError(400, `${label} must be between ${min} and ${max} characters.`);
  return value;
}

const email = (body, key = 'email', label = 'Email address', { required = true } = {}) => {
  const v = text(body, key, label, { max: 160, required });
  if (!v) return null;
  if (!EMAIL.test(v)) throw new HttpError(400, `Please enter a valid ${label.toLowerCase()}.`);
  return v.toLowerCase();
};

const phone = (body, key = 'phone', label = 'Phone number', { required = true } = {}) => {
  const v = text(body, key, label, { max: 30, required });
  if (!v) return null;
  if (!PHONE.test(v)) throw new HttpError(400, `Please enter a valid ${label.toLowerCase()}.`);
  return v;
};

function oneOf(body, key, label, options, { required = true } = {}) {
  const v = text(body, key, label, { max: 60, required });
  if (!v) return null;
  if (!options.includes(v)) throw new HttpError(400, `Please choose a valid ${label.toLowerCase()}.`);
  return v;
}

function date(body, key, label, { min, max, required = true } = {}) {
  const v = text(body, key, label, { max: 10, required });
  if (!v) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new HttpError(400, `${label} must be a valid date.`);
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, `${label} must be a valid date.`);
  if (min && d < min) throw new HttpError(400, `${label} is too early.`);
  if (max && d > max) throw new HttpError(400, `${label} is too late.`);
  return d;
}

function bool(body, key, label, { mustBeTrue = false } = {}) {
  const raw = body?.[key];
  const value = raw === true || raw === 'true' || raw === 'yes' || raw === 1;
  if (mustBeTrue && !value) {
    throw new HttpError(400, `${label} must be accepted to continue.`);
  }
  return value;
}

module.exports = { HttpError, text, email, phone, oneOf, date, bool };
