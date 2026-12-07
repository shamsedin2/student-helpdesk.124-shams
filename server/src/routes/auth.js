const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const HttpError = require('../utils/httpError');
const { cleanString, cleanEmail, checkPassword } = require('../utils/validate');
const { requireAuth, signToken } = require('../middleware/auth');

const router = express.Router();

// Slow down password guessing: 20 attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

const publicUser = (u) => ({
  user_id: u.user_id, name: u.name, email: u.email, role: u.role, phone: u.phone, created_at: u.created_at,
});

// POST /api/auth/register - create a new student account (public)
router.post('/register', authLimiter, async (req, res) => {
  const name = cleanString(req.body.name, { field: 'Name', min: 2, max: 100 });
  const email = cleanEmail(req.body.email);
  const password = checkPassword(req.body.password);
  const phone = cleanString(req.body.phone, { field: 'Phone', max: 30, required: false });

  const existing = await db.query('SELECT 1 FROM users WHERE email = $1', [email]);
  if (existing.rowCount) throw new HttpError(409, 'An account with this email already exists.');

  const hash = await bcrypt.hash(password, 12);
  // New accounts are students. Only an admin can promote someone to technician/admin.
  // Exception: when the site was deployed with ADMIN_EMAIL but no ADMIN_PASSWORD, there is no admin yet,
  // and the owner becomes the admin by signing up with that email (choosing their password on the site).
  let role = 'student';
  const ownerEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (ownerEmail && email === ownerEmail) {
    const { rowCount: hasAdmin } = await db.query(`SELECT 1 FROM users WHERE role = 'admin' LIMIT 1`);
    if (!hasAdmin) role = 'admin';
  }
  const { rows } = await db.query(
    `INSERT INTO users (name, email, password_hash, role, phone)
     VALUES ($1, $2, $3, $5, $4)
     RETURNING user_id, name, email, role, phone, created_at`,
    [name, email, hash, phone, role]
  );
  res.status(201).json({ token: signToken(rows[0]), user: publicUser(rows[0]) });
});

// POST /api/auth/login - log in and receive a token (public)
router.post('/login', authLimiter, async (req, res) => {
  const email = cleanEmail(req.body.email);
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const { rows } = await db.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  // Same message whether the email or the password is wrong, so attackers can't discover valid emails.
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) throw new HttpError(401, 'Incorrect email or password.');
  if (!user.is_active) throw new HttpError(403, 'This account has been deactivated. Please contact IT.');

  res.json({ token: signToken(user), user: publicUser(user) });
});

// GET /api/auth/me - who am I?
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// PUT /api/auth/me - update my profile
router.put('/me', requireAuth, async (req, res) => {
  const name = cleanString(req.body.name, { field: 'Name', min: 2, max: 100 });
  const phone = cleanString(req.body.phone, { field: 'Phone', max: 30, required: false });
  const { rows } = await db.query(
    `UPDATE users SET name = $1, phone = $2 WHERE user_id = $3
     RETURNING user_id, name, email, role, phone, created_at`,
    [name, phone, req.user.user_id]
  );
  res.json({ user: publicUser(rows[0]) });
});

// PUT /api/auth/password - change my password
router.put('/password', requireAuth, authLimiter, async (req, res) => {
  const current = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
  const next = checkPassword(req.body.newPassword);
  const { rows } = await db.query('SELECT password_hash FROM users WHERE user_id = $1', [req.user.user_id]);
  if (!(await bcrypt.compare(current, rows[0].password_hash))) {
    throw new HttpError(400, 'Your current password is incorrect.');
  }
  await db.query('UPDATE users SET password_hash = $1 WHERE user_id = $2', [
    await bcrypt.hash(next, 12), req.user.user_id,
  ]);
  res.json({ message: 'Password updated.' });
});

module.exports = router;
