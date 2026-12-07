const express = require('express');
const db = require('../db');
const { requireAuth, requireStaff } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const ACTIVE = `status NOT IN ('Resolved','Closed')`;

// GET /api/reports/my-summary - numbers for the student dashboard (the user's own tickets only)
router.get('/my-summary', async (req, res) => {
  const uid = req.user.user_id;
  const [counts, recent] = await Promise.all([
    db.query(
      `SELECT
         COUNT(*) FILTER (WHERE status = 'Open')::int                  AS open,
         COUNT(*) FILTER (WHERE status = 'In Progress')::int           AS in_progress,
         COUNT(*) FILTER (WHERE status = 'Waiting for Student')::int   AS waiting,
         COUNT(*) FILTER (WHERE status IN ('Resolved','Closed')
                           AND COALESCE(resolved_at, updated_at) > NOW() - INTERVAL '30 days')::int AS recently_resolved,
         COUNT(*) FILTER (WHERE status = 'Resolved')::int              AS awaiting_confirmation,
         COUNT(*)::int                                                  AS total
       FROM tickets WHERE user_id = $1`,
      [uid]
    ),
    db.query(
      `SELECT t.ticket_id, t.title, t.status, t.priority, t.updated_at, t.created_at, c.category_name
         FROM tickets t JOIN categories c ON c.category_id = t.category_id
        WHERE t.user_id = $1
        ORDER BY t.updated_at DESC LIMIT 5`,
      [uid]
    ),
  ]);
  res.json({ counts: counts.rows[0], recent: recent.rows });
});

// GET /api/reports/summary - IT dashboard statistics (staff)
router.get('/summary', requireStaff, async (req, res) => {
  const [counts, byCategory, attention] = await Promise.all([
    db.query(
      `SELECT
         COUNT(*) FILTER (WHERE ${ACTIVE})::int                                               AS open_total,
         COUNT(*) FILTER (WHERE ${ACTIVE} AND priority IN ('High','Urgent'))::int             AS high_priority,
         COUNT(*) FILTER (WHERE ${ACTIVE} AND priority = 'Urgent')::int                       AS urgent,
         COUNT(*) FILTER (WHERE ${ACTIVE} AND assigned_technician_id IS NULL)::int            AS unassigned,
         COUNT(*) FILTER (WHERE status = 'In Progress')::int                                  AS in_progress,
         COUNT(*) FILTER (WHERE status = 'Waiting for Student')::int                          AS waiting,
         COUNT(*) FILTER (WHERE status = 'Resolved')::int                                     AS resolved,
         COUNT(*) FILTER (WHERE status IN ('Resolved','Closed')
                           AND resolved_at > NOW() - INTERVAL '7 days')::int                  AS resolved_week,
         COUNT(*) FILTER (WHERE ${ACTIVE} AND assigned_technician_id = $1)::int               AS mine,
         COUNT(*)::int                                                                        AS total
       FROM tickets`,
      [req.user.user_id]
    ),
    db.query(
      `SELECT c.category_name AS name,
              COUNT(t.ticket_id)::int AS total,
              COUNT(t.ticket_id) FILTER (WHERE t.${ACTIVE})::int AS active
         FROM categories c LEFT JOIN tickets t ON t.category_id = c.category_id
        GROUP BY c.category_id ORDER BY total DESC, c.category_name`
    ),
    db.query(
      `SELECT t.ticket_id, t.title, t.status, t.priority, t.created_at, c.category_name,
              s.name AS student_name, a.name AS technician_name
         FROM tickets t
         JOIN categories c ON c.category_id = t.category_id
         JOIN users s ON s.user_id = t.user_id
         LEFT JOIN users a ON a.user_id = t.assigned_technician_id
        WHERE t.${ACTIVE} AND (t.priority IN ('High','Urgent') OR t.assigned_technician_id IS NULL)
        ORDER BY CASE t.priority WHEN 'Urgent' THEN 0 WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END,
                 t.created_at ASC
        LIMIT 6`
    ),
  ]);
  res.json({ counts: counts.rows[0], byCategory: byCategory.rows, needsAttention: attention.rows });
});

// GET /api/reports/detailed?days=30 - full Reports page (staff)
router.get('/detailed', requireStaff, async (req, res) => {
  const allowed = [7, 30, 90, 365];
  const days = allowed.includes(Number(req.query.days)) ? Number(req.query.days) : null; // null = all time
  const params = days ? [days] : [];
  const since = days ? `t.created_at > NOW() - make_interval(days => $1::int)` : 'TRUE';
  const bucket = !days || days > 90 ? 'month' : days > 30 ? 'week' : 'day';

  // Resolution time = hours from created to resolved (or closed).
  const hours = `EXTRACT(EPOCH FROM (COALESCE(t.resolved_at, t.closed_at) - t.created_at)) / 3600`;

  const [totals, byCategory, byStatus, byPriority, overTime, technicians] = await Promise.all([
    db.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE t.status IN ('Resolved','Closed'))::int AS resolved,
              COUNT(*) FILTER (WHERE t.status NOT IN ('Resolved','Closed'))::int AS active,
              ROUND(AVG(${hours}) FILTER (WHERE COALESCE(t.resolved_at, t.closed_at) IS NOT NULL)::numeric, 1) AS avg_resolution_hours,
              ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ${hours})
                     FILTER (WHERE COALESCE(t.resolved_at, t.closed_at) IS NOT NULL))::numeric, 1) AS median_resolution_hours
         FROM tickets t WHERE ${since}`,
      params
    ),
    db.query(
      `SELECT c.category_name AS name, COUNT(t.ticket_id)::int AS value,
              ROUND(AVG(${hours}) FILTER (WHERE COALESCE(t.resolved_at, t.closed_at) IS NOT NULL)::numeric, 1) AS avg_hours
         FROM categories c LEFT JOIN tickets t ON t.category_id = c.category_id AND ${since}
        GROUP BY c.category_id ORDER BY value DESC, c.category_name`,
      params
    ),
    db.query(
      `SELECT s.name, COUNT(t.ticket_id)::int AS value
         FROM UNNEST(ARRAY['Open','In Progress','Waiting for Student','Resolved','Closed']) WITH ORDINALITY AS s(name, ord)
         LEFT JOIN tickets t ON t.status = s.name AND ${since}
        GROUP BY s.name, s.ord ORDER BY s.ord`,
      params
    ),
    db.query(
      `SELECT p.name, COUNT(t.ticket_id)::int AS value,
              ROUND(AVG(${hours}) FILTER (WHERE COALESCE(t.resolved_at, t.closed_at) IS NOT NULL)::numeric, 1) AS avg_hours
         FROM UNNEST(ARRAY['Low','Medium','High','Urgent']) WITH ORDINALITY AS p(name, ord)
         LEFT JOIN tickets t ON t.priority = p.name AND ${since}
        GROUP BY p.name, p.ord ORDER BY p.ord`,
      params
    ),
    db.query(
      // One row per day/week/month, including periods with zero tickets, so the line chart is accurate.
      `WITH periods AS (
         SELECT generate_series(
                  DATE_TRUNC('${bucket}', ${days ? 'NOW() - make_interval(days => $1::int)' : "COALESCE((SELECT MIN(created_at) FROM tickets), NOW())"}),
                  DATE_TRUNC('${bucket}', NOW()),
                  INTERVAL '1 ${bucket}') AS period
       )
       SELECT p.period,
              COUNT(t.ticket_id)::int AS created,
              COUNT(t.ticket_id) FILTER (WHERE t.status IN ('Resolved','Closed'))::int AS resolved
         FROM periods p
         LEFT JOIN tickets t ON DATE_TRUNC('${bucket}', t.created_at) = p.period AND ${since}
        GROUP BY p.period ORDER BY p.period`,
      params
    ),
    db.query(
      `SELECT u.user_id, u.name, u.role,
              COUNT(t.ticket_id) FILTER (WHERE t.status NOT IN ('Resolved','Closed'))::int AS active,
              COUNT(t.ticket_id) FILTER (WHERE t.status IN ('Resolved','Closed'))::int AS resolved,
              ROUND(AVG(${hours}) FILTER (WHERE COALESCE(t.resolved_at, t.closed_at) IS NOT NULL)::numeric, 1) AS avg_hours
         FROM users u
         LEFT JOIN tickets t ON t.assigned_technician_id = u.user_id AND ${since}
        WHERE u.role IN ('technician','admin') AND u.is_active
        GROUP BY u.user_id ORDER BY resolved DESC, u.name`,
      params
    ),
  ]);

  res.json({
    days,
    bucket,
    totals: totals.rows[0],
    byCategory: byCategory.rows,
    byStatus: byStatus.rows,
    byPriority: byPriority.rows,
    overTime: overTime.rows,
    technicians: technicians.rows,
  });
});

module.exports = router;
