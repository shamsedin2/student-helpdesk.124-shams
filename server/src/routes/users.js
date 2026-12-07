const express = require('express');
const db = require('../db');
const HttpError = require('../utils/httpError');
const { oneOf, toId } = require('../utils/validate');
const { requireAuth, requireAdmin, requireStaff } = require('../middleware/auth');
const { ROLES } = require('../constants');

const router = express.Router();
router.use(requireAuth);

// GET /api/users/technicians - staff list for the "Assign to" dropdown (staff)
router.get('/technicians', requireStaff, async (_req, res) => {
  const { rows } = await db.query(
    `SELECT u.user_id, u.name, u.email, u.role,
            COUNT(t.ticket_id) FILTER (WHERE t.status NOT IN ('Resolved','Closed'))::int AS open_assigned
       FROM users u
       LEFT JOIN tickets t ON t.assigned_technician_id = u.user_id
      WHERE u.role IN ('technician','admin') AND u.is_active
      GROUP BY u.user_id
      ORDER BY u.name`
  );
  res.json({ technicians: rows });
});

// GET /api/users - list users (admin)
router.get('/', requireAdmin, async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.search) {
    params.push(`%${String(req.query.search).slice(0, 100)}%`);
    where.push(`(u.name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
  }
  if (req.query.role && ROLES.includes(req.query.role)) {
    params.push(req.query.role);
    where.push(`u.role = $${params.length}`);
  }
  const { rows } = await db.query(
    `SELECT u.user_id, u.name, u.email, u.role, u.phone, u.is_active, u.created_at,
            (SELECT COUNT(*)::int FROM tickets t WHERE t.user_id = u.user_id) AS ticket_count
       FROM users u
       ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY u.created_at DESC`,
    params
  );
  res.json({ users: rows });
});

// PUT /api/users/:id - change role or activate/deactivate (admin)
router.put('/:id', requireAdmin, async (req, res) => {
  const id = toId(req.params.id, 'User ID');
  if (id === req.user.user_id) {
    throw new HttpError(400, 'You cannot change your own role or deactivate yourself.');
  }
  const { rows: found } = await db.query('SELECT * FROM users WHERE user_id = $1', [id]);
  if (!found.length) throw new HttpError(404, 'User not found.');

  const role = req.body.role !== undefined ? oneOf(req.body.role, ROLES, 'Role') : found[0].role;
  const isActive = req.body.is_active !== undefined ? Boolean(req.body.is_active) : found[0].is_active;

  const { rows } = await db.query(
    `UPDATE users SET role = $1, is_active = $2 WHERE user_id = $3
     RETURNING user_id, name, email, role, phone, is_active, created_at`,
    [role, isActive, id]
  );
  // If a staff member is demoted or deactivated, put their open tickets back in the unassigned queue.
  if ((role === 'student' || !isActive) && found[0].role !== 'student') {
    await db.query(
      `UPDATE tickets SET assigned_technician_id = NULL, updated_at = NOW()
        WHERE assigned_technician_id = $1 AND status NOT IN ('Resolved','Closed')`,
      [id]
    );
  }
  res.json({ user: rows[0] });
});

module.exports = router;
