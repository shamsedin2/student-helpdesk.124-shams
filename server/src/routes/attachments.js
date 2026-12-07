const express = require('express');
const db = require('../db');
const HttpError = require('../utils/httpError');
const { toId } = require('../utils/validate');
const { requireAuth } = require('../middleware/auth');
const { loadTicket } = require('./tickets');

const router = express.Router();
router.use(requireAuth);

// GET /api/attachments/:id - download a screenshot (ticket owner or staff only)
router.get('/:id', async (req, res) => {
  const id = toId(req.params.id, 'Attachment ID');
  const { rows } = await db.query('SELECT * FROM attachments WHERE attachment_id = $1', [id]);
  if (!rows.length) throw new HttpError(404, 'File not found.');
  await loadTicket(req, rows[0].ticket_id); // throws 404 if the user can't see this ticket

  const file = rows[0];
  res.set({
    'Content-Type': file.mime_type,
    'Content-Length': file.size_bytes,
    'Content-Disposition': `inline; filename="${file.filename.replace(/"/g, '')}"`,
    'Cache-Control': 'private, max-age=3600',
  });
  res.send(file.data);
});

// DELETE /api/attachments/:id - remove a screenshot (the person who uploaded it, or staff)
router.delete('/:id', async (req, res) => {
  const id = toId(req.params.id, 'Attachment ID');
  const { rows } = await db.query('SELECT attachment_id, ticket_id, user_id FROM attachments WHERE attachment_id = $1', [id]);
  if (!rows.length) throw new HttpError(404, 'File not found.');
  await loadTicket(req, rows[0].ticket_id);
  if (!req.isStaff && rows[0].user_id !== req.user.user_id) {
    throw new HttpError(403, 'You can only remove screenshots you uploaded.');
  }
  await db.query('DELETE FROM attachments WHERE attachment_id = $1', [id]);
  res.json({ message: 'Screenshot removed.' });
});

module.exports = router;
