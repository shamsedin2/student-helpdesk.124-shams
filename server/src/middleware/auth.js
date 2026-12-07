// Authentication + role-based access control. Runs on the server for every protected request,
// so users cannot get around permissions by changing the frontend.
const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');
const HttpError = require('../utils/httpError');
const { STAFF_ROLES } = require('../constants');

async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please log in to continue.');

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }

  // Load the user fresh from the database so role changes and deactivation apply immediately.
  const { rows } = await db.query(
    'SELECT user_id, name, email, role, phone, is_active, created_at FROM users WHERE user_id = $1',
    [payload.sub]
  );
  const user = rows[0];
  if (!user || !user.is_active) throw new HttpError(401, 'Your account is not active. Please contact IT.');

  req.user = user;
  req.isStaff = STAFF_ROLES.includes(user.role);
  next();
}

function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw new HttpError(403, 'You do not have permission to do that.');
    }
    next();
  };
}

const requireStaff = requireRole(...STAFF_ROLES);
const requireAdmin = requireRole('admin');

function signToken(user) {
  return jwt.sign({ sub: user.user_id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
}

module.exports = { requireAuth, requireRole, requireStaff, requireAdmin, signToken };
