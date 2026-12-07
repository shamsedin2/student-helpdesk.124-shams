// Small input-validation helpers. All user input is checked before it reaches the database.
const HttpError = require('./httpError');

function cleanString(value, { field, min = 0, max = 1000, required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new HttpError(400, `${field} is required.`);
    return null;
  }
  if (typeof value !== 'string') throw new HttpError(400, `${field} must be text.`);
  const trimmed = value.trim();
  if (required && trimmed.length === 0) throw new HttpError(400, `${field} is required.`);
  if (trimmed.length < min) throw new HttpError(400, `${field} must be at least ${min} characters.`);
  if (trimmed.length > max) throw new HttpError(400, `${field} must be ${max} characters or fewer.`);
  return trimmed.length ? trimmed : null;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function cleanEmail(value) {
  const email = cleanString(value, { field: 'Email', max: 255 }).toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  return email;
}

function checkPassword(value) {
  if (typeof value !== 'string' || value.length < 8) {
    throw new HttpError(400, 'Password must be at least 8 characters.');
  }
  if (value.length > 72) throw new HttpError(400, 'Password must be 72 characters or fewer.');
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    throw new HttpError(400, 'Password must contain at least one letter and one number.');
  }
  return value;
}

function oneOf(value, list, field) {
  if (!list.includes(value)) throw new HttpError(400, `${field} must be one of: ${list.join(', ')}.`);
  return value;
}

function toId(value, field = 'ID') {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, `${field} is not valid.`);
  return n;
}

module.exports = { cleanString, cleanEmail, checkPassword, oneOf, toId };
