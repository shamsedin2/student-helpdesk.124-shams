const express = require('express');
const multer = require('multer');
const db = require('../db');
const config = require('../config');
const HttpError = require('../utils/httpError');
const { cleanString, oneOf, toId } = require('../utils/validate');
const { requireAuth, requireStaff, requireAdmin } = require('../middleware/auth');
const { sendEmail } = require('../utils/mailer');
const { STATUSES, PRIORITIES } = require('../constants');
const { sniffImageType } = require('../utils/images');

const router = express.Router();
router.use(requireAuth);

const MAX_FILES_PER_UPLOAD = 3;
const MAX_FILES_PER_TICKET = 10;

// Screenshot uploads are kept in memory briefly, checked, then saved to the database.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: MAX_FILES_PER_UPLOAD },
});

// Wrap multer so its errors become friendly messages.
function acceptScreenshots(req, res, next) {
  upload.array('screenshots', MAX_FILES_PER_UPLOAD)(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new HttpError(400, `Each screenshot must be ${config.maxUploadMb} MB or smaller.`));
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      return next(new HttpError(400, `You can attach up to ${MAX_FILES_PER_UPLOAD} screenshots at a time.`));
    }
    next(new HttpError(400, 'The upload could not be processed.'));
  });
}

function checkFiles(files = []) {
  return files.map((f) => {
    const type = sniffImageType(f.buffer);
    if (!type) throw new HttpError(400, `"${f.originalname}" is not a supported image. Use PNG, JPG, GIF, WEBP or HEIC.`);
    return { ...f, detectedType: type };
  });
}

async function saveAttachments(client, ticketId, userId, files) {
  for (const f of files) {
    const name = (f.originalname || 'screenshot').replace(/[^\w.\- ]+/g, '_').slice(0, 200);
    await client.query(
      `INSERT INTO attachments (ticket_id, user_id, filename, mime_type, size_bytes, data)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [ticketId, userId, name, f.detectedType, f.size, f.buffer]
    );
  }
}

async function addHistory(client, ticketId, userId, field, oldValue, newValue) {
  await client.query(
    `INSERT INTO ticket_history (ticket_id, changed_by, field_changed, old_value, new_value)
     VALUES ($1, $2, $3, $4, $5)`,
    [ticketId, userId, field, oldValue == null ? null : String(oldValue), newValue == null ? null : String(newValue)]
  );
}

// Load a ticket and make sure the current user may see it.
// Students get "not found" for other students' tickets, so they can't even tell those tickets exist.
async function loadTicket(req, id) {
  const { rows } = await db.query(
    `SELECT t.*, c.category_name,
            s.name AS student_name, s.email AS student_email, s.phone AS student_phone,
            a.name AS technician_name, a.email AS technician_email
       FROM tickets t
       JOIN categories c ON c.category_id = t.category_id
       JOIN users s ON s.user_id = t.user_id
       LEFT JOIN users a ON a.user_id = t.assigned_technician_id
      WHERE t.ticket_id = $1`,
    [id]
  );
  const ticket = rows[0];
  if (!ticket || (!req.isStaff && ticket.user_id !== req.user.user_id)) {
    throw new HttpError(404, 'Ticket not found.');
  }
  return ticket;
}

async function checkCategory(value) {
  const id = toId(value, 'Category');
  const { rowCount } = await db.query('SELECT 1 FROM categories WHERE category_id = $1', [id]);
  if (!rowCount) throw new HttpError(400, 'Please choose a valid category.');
  return id;
}

// ---------------------------------------------------------------------------
// GET /api/tickets - list tickets with search, filters, sorting and paging.
// Students only ever see their own tickets.
// ---------------------------------------------------------------------------
const SORTS = {
  newest: 't.created_at DESC',
  oldest: 't.created_at ASC',
  updated: 't.updated_at DESC',
  priority: `CASE t.priority WHEN 'Urgent' THEN 0 WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END, t.created_at ASC`,
};

router.get('/', async (req, res) => {
  const q = req.query;
  const params = [];
  const where = [];
  const add = (sql, value) => { params.push(value); where.push(sql.replace('?', `$${params.length}`)); };

  if (!req.isStaff) add('t.user_id = ?', req.user.user_id);

  if (q.status === 'active') where.push(`t.status NOT IN ('Resolved','Closed')`);
  else if (q.status === 'done') where.push(`t.status IN ('Resolved','Closed')`);
  else if (q.status && STATUSES.includes(q.status)) add('t.status = ?', q.status);

  if (q.priority === 'high+') where.push(`t.priority IN ('High','Urgent')`);
  else if (q.priority && PRIORITIES.includes(q.priority)) add('t.priority = ?', q.priority);

  if (q.category && Number.isInteger(Number(q.category))) add('t.category_id = ?', Number(q.category));

  if (req.isStaff && q.assigned) {
    if (q.assigned === 'me') add('t.assigned_technician_id = ?', req.user.user_id);
    else if (q.assigned === 'unassigned') where.push('t.assigned_technician_id IS NULL');
    else if (Number.isInteger(Number(q.assigned))) add('t.assigned_technician_id = ?', Number(q.assigned));
  }

  if (q.search) {
    const term = String(q.search).trim().slice(0, 100);
    const idMatch = term.replace(/^#/, '');
    if (/^\d+$/.test(idMatch)) {
      add('t.ticket_id = ?', Number(idMatch));
    } else if (term) {
      params.push(`%${term}%`);
      const p = `$${params.length}`;
      where.push(req.isStaff
        ? `(t.title ILIKE ${p} OR t.description ILIKE ${p} OR s.name ILIKE ${p} OR s.email ILIKE ${p})`
        : `(t.title ILIKE ${p} OR t.description ILIKE ${p})`);
    }
  }

  const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
  const sort = SORTS[q.sort] || SORTS.newest;
  const limit = Math.min(Math.max(Number(q.limit) || 20, 1), 100);
  const page = Math.max(Number(q.page) || 1, 1);

  const base = `FROM tickets t
                JOIN categories c ON c.category_id = t.category_id
                JOIN users s ON s.user_id = t.user_id
                LEFT JOIN users a ON a.user_id = t.assigned_technician_id
                ${whereSql}`;

  const [list, count] = await Promise.all([
    db.query(
      `SELECT t.ticket_id, t.title, t.status, t.priority, t.created_at, t.updated_at, t.location,
              t.category_id, c.category_name, t.user_id, s.name AS student_name,
              t.assigned_technician_id, a.name AS technician_name,
              (SELECT COUNT(*)::int FROM comments cm WHERE cm.ticket_id = t.ticket_id
                 ${req.isStaff ? '' : 'AND NOT cm.is_internal'}) AS comment_count
         ${base}
        ORDER BY ${sort}
        LIMIT ${limit} OFFSET ${(page - 1) * limit}`,
      params
    ),
    db.query(`SELECT COUNT(*)::int AS total ${base}`, params),
  ]);

  res.json({ tickets: list.rows, total: count.rows[0].total, page, limit });
});

// ---------------------------------------------------------------------------
// GET /api/tickets/:id - one ticket with comments, history and attachments
// ---------------------------------------------------------------------------
router.get('/:id', async (req, res) => {
  const id = toId(req.params.id, 'Ticket ID');
  const ticket = await loadTicket(req, id);

  const [comments, history, attachments] = await Promise.all([
    db.query(
      `SELECT cm.comment_id, cm.comment_text, cm.is_internal, cm.created_at, cm.user_id,
              u.name AS author_name, u.role AS author_role
         FROM comments cm LEFT JOIN users u ON u.user_id = cm.user_id
        WHERE cm.ticket_id = $1 ${req.isStaff ? '' : 'AND NOT cm.is_internal'}
        ORDER BY cm.created_at ASC`,
      [id]
    ),
    db.query(
      `SELECT h.history_id, h.field_changed, h.old_value, h.new_value, h.changed_at,
              u.name AS changed_by_name, u.role AS changed_by_role
         FROM ticket_history h LEFT JOIN users u ON u.user_id = h.changed_by
        WHERE h.ticket_id = $1
        ORDER BY h.changed_at ASC, h.history_id ASC`,
      [id]
    ),
    db.query(
      `SELECT attachment_id, filename, mime_type, size_bytes, created_at, user_id
         FROM attachments WHERE ticket_id = $1 ORDER BY created_at ASC`,
      [id]
    ),
  ]);

  res.json({
    ticket,
    comments: comments.rows,
    history: history.rows,
    attachments: attachments.rows,
  });
});

// ---------------------------------------------------------------------------
// POST /api/tickets - create a ticket (any logged-in user; usually students).
// Accepts JSON or multipart form data with up to 3 screenshots.
// ---------------------------------------------------------------------------
router.post('/', acceptScreenshots, async (req, res) => {
  const title = cleanString(req.body.title, { field: 'Title', min: 5, max: 150 });
  const description = cleanString(req.body.description, { field: 'Description', min: 10, max: 5000 });
  const location = cleanString(req.body.location, { field: 'Location', max: 120, required: false });
  const categoryId = await checkCategory(req.body.category_id);
  const priority = req.body.priority ? oneOf(req.body.priority, PRIORITIES, 'Priority') : 'Medium';
  const files = checkFiles(req.files);

  const ticketId = await db.transaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO tickets (user_id, title, description, category_id, priority, location)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING ticket_id`,
      [req.user.user_id, title, description, categoryId, priority, location]
    );
    const newId = rows[0].ticket_id;
    await addHistory(client, newId, req.user.user_id, 'created', null, 'Open');
    await saveAttachments(client, newId, req.user.user_id, files);
    return newId;
  });

  res.status(201).json({ ticket: await loadTicket(req, ticketId) });
});

// ---------------------------------------------------------------------------
// PUT /api/tickets/:id - edit details (owner while not resolved, or staff).
// Only staff can change priority after the ticket is created.
// ---------------------------------------------------------------------------
router.put('/:id', async (req, res) => {
  const id = toId(req.params.id, 'Ticket ID');
  const ticket = await loadTicket(req, id);
  const isOwner = ticket.user_id === req.user.user_id;

  if (!req.isStaff && ['Resolved', 'Closed'].includes(ticket.status)) {
    throw new HttpError(400, 'This ticket can no longer be edited.');
  }
  if (!req.isStaff && req.body.priority !== undefined && req.body.priority !== ticket.priority) {
    throw new HttpError(403, 'Only IT staff can change the priority.');
  }

  const updates = {};
  if (req.body.title !== undefined) updates.title = cleanString(req.body.title, { field: 'Title', min: 5, max: 150 });
  if (req.body.description !== undefined) updates.description = cleanString(req.body.description, { field: 'Description', min: 10, max: 5000 });
  if (req.body.location !== undefined) updates.location = cleanString(req.body.location, { field: 'Location', max: 120, required: false });
  if (req.body.category_id !== undefined) updates.category_id = await checkCategory(req.body.category_id);
  if (req.body.priority !== undefined && req.isStaff) updates.priority = oneOf(req.body.priority, PRIORITIES, 'Priority');

  if (!isOwner && !req.isStaff) throw new HttpError(404, 'Ticket not found.');
  const keys = Object.keys(updates).filter((k) => updates[k] !== ticket[k]);
  if (!keys.length) return res.json({ ticket });

  await db.transaction(async (client) => {
    const sets = keys.map((k, i) => `${k} = $${i + 1}`);
    await client.query(
      `UPDATE tickets SET ${sets.join(', ')}, updated_at = NOW() WHERE ticket_id = $${keys.length + 1}`,
      [...keys.map((k) => updates[k]), id]
    );
    if (updates.priority !== undefined && updates.priority !== ticket.priority) {
      await addHistory(client, id, req.user.user_id, 'priority', ticket.priority, updates.priority);
    }
    if (updates.category_id !== undefined && updates.category_id !== ticket.category_id) {
      const { rows } = await client.query('SELECT category_name FROM categories WHERE category_id = $1', [updates.category_id]);
      await addHistory(client, id, req.user.user_id, 'category', ticket.category_name, rows[0].category_name);
    }
    if (['title', 'description', 'location'].some((k) => keys.includes(k))) {
      await addHistory(client, id, req.user.user_id, 'details', null, 'Ticket details edited');
    }
  });

  res.json({ ticket: await loadTicket(req, id) });
});

// ---------------------------------------------------------------------------
// PUT /api/tickets/:id/status - change status.
// Students: close their own ticket, or reopen it if a "fix" didn't work.
// Staff: any status.
// ---------------------------------------------------------------------------
router.put('/:id/status', async (req, res) => {
  const id = toId(req.params.id, 'Ticket ID');
  const ticket = await loadTicket(req, id);
  const status = oneOf(req.body.status, STATUSES, 'Status');
  if (status === ticket.status) return res.json({ ticket });

  if (!req.isStaff) {
    const closing = status === 'Closed' && ticket.status !== 'Closed';
    const reopening = status === 'Open' && ticket.status === 'Resolved';
    if (!closing && !reopening) {
      throw new HttpError(403, 'Students can only close a ticket or reopen a resolved ticket.');
    }
  }

  const note = cleanString(req.body.note, { field: 'Note', max: 2000, required: false });

  await db.transaction(async (client) => {
    const sets = ['status = $1', 'updated_at = NOW()'];
    if (status === 'Resolved') sets.push('resolved_at = NOW()');
    if (status === 'Closed') sets.push('closed_at = NOW()', 'resolved_at = COALESCE(resolved_at, NOW())');
    if (!['Resolved', 'Closed'].includes(status)) sets.push('resolved_at = NULL', 'closed_at = NULL');

    // A technician starting work on an unassigned ticket takes it automatically.
    let autoAssign = false;
    if (req.isStaff && status === 'In Progress' && !ticket.assigned_technician_id) {
      sets.push(`assigned_technician_id = ${Number(req.user.user_id)}`);
      autoAssign = true;
    }

    await client.query(`UPDATE tickets SET ${sets.join(', ')} WHERE ticket_id = $2`, [status, id]);
    await addHistory(client, id, req.user.user_id, 'status', ticket.status, status);
    if (autoAssign) await addHistory(client, id, req.user.user_id, 'assigned', null, req.user.name);
    if (note) {
      await client.query(
        'INSERT INTO comments (ticket_id, user_id, comment_text) VALUES ($1, $2, $3)',
        [id, req.user.user_id, note]
      );
    }
  });

  // Let the other side know.
  if (req.isStaff && ticket.user_id !== req.user.user_id) {
    const messages = {
      'In Progress': 'A technician is now working on your ticket.',
      'Waiting for Student': 'The IT team needs more information from you. Please open the ticket and reply.',
      Resolved: 'The IT team believes your problem is fixed. Please confirm and close the ticket, or reopen it if the problem continues.',
      Closed: 'Your ticket has been closed.',
      Open: 'Your ticket has been reopened.',
    };
    sendEmail({
      to: ticket.student_email,
      subject: `Ticket #${id} is now "${status}"`,
      heading: `Your ticket is now: ${status}`,
      lines: [`"${ticket.title}"`, messages[status], ...(note ? [`Note from ${req.user.name}: ${note}`] : [])],
      ticketId: id,
    });
  } else if (!req.isStaff && ticket.technician_email && status === 'Open') {
    sendEmail({
      to: ticket.technician_email,
      subject: `Ticket #${id} was reopened by the student`,
      heading: 'A student reopened a ticket',
      lines: [`"${ticket.title}"`, `${req.user.name} says the problem is not fixed yet.`, ...(note ? [`Their note: ${note}`] : [])],
      ticketId: id,
    });
  }

  res.json({ ticket: await loadTicket(req, id) });
});

// ---------------------------------------------------------------------------
// PUT /api/tickets/:id/assign - assign a technician, or unassign with null (staff)
// ---------------------------------------------------------------------------
router.put('/:id/assign', requireStaff, async (req, res) => {
  const id = toId(req.params.id, 'Ticket ID');
  const ticket = await loadTicket(req, id);

  let tech = null;
  if (req.body.technician_id !== null && req.body.technician_id !== undefined && req.body.technician_id !== '') {
    const techId = toId(req.body.technician_id, 'Technician');
    const { rows } = await db.query(
      `SELECT user_id, name, email FROM users WHERE user_id = $1 AND role IN ('technician','admin') AND is_active`,
      [techId]
    );
    if (!rows.length) throw new HttpError(400, 'That person is not an active IT staff member.');
    tech = rows[0];
  }
  if ((tech?.user_id ?? null) === ticket.assigned_technician_id) return res.json({ ticket });

  await db.transaction(async (client) => {
    await client.query(
      'UPDATE tickets SET assigned_technician_id = $1, updated_at = NOW() WHERE ticket_id = $2',
      [tech?.user_id ?? null, id]
    );
    await addHistory(client, id, req.user.user_id, 'assigned', ticket.technician_name, tech?.name ?? null);
  });

  if (tech && tech.user_id !== req.user.user_id) {
    sendEmail({
      to: tech.email,
      subject: `Ticket #${id} was assigned to you`,
      heading: 'A ticket was assigned to you',
      lines: [`"${ticket.title}"`, `Priority: ${ticket.priority} | Category: ${ticket.category_name}`, `Assigned by ${req.user.name}.`],
      ticketId: id,
    });
  }

  res.json({ ticket: await loadTicket(req, id) });
});

// ---------------------------------------------------------------------------
// DELETE /api/tickets/:id - delete a ticket (admin)
// ---------------------------------------------------------------------------
router.delete('/:id', requireAdmin, async (req, res) => {
  const id = toId(req.params.id, 'Ticket ID');
  const { rowCount } = await db.query('DELETE FROM tickets WHERE ticket_id = $1', [id]);
  if (!rowCount) throw new HttpError(404, 'Ticket not found.');
  res.json({ message: 'Ticket deleted.' });
});

// ---------------------------------------------------------------------------
// POST /api/tickets/:id/comments - add a comment (owner or staff).
// Staff can mark a comment as an internal note that students never see.
// ---------------------------------------------------------------------------
router.post('/:id/comments', async (req, res) => {
  const id = toId(req.params.id, 'Ticket ID');
  const ticket = await loadTicket(req, id);
  const text = cleanString(req.body.comment_text, { field: 'Comment', min: 1, max: 5000 });
  const isInternal = req.isStaff && Boolean(req.body.is_internal);

  if (!req.isStaff && ticket.status === 'Closed') {
    throw new HttpError(400, 'This ticket is closed. Please submit a new ticket if you need more help.');
  }

  const studentReplied = !req.isStaff && ticket.status === 'Waiting for Student';

  const comment = await db.transaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO comments (ticket_id, user_id, comment_text, is_internal)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [id, req.user.user_id, text, isInternal]
    );
    // When the student answers a "Waiting for Student" ticket, it goes back to the technician.
    if (studentReplied) {
      await client.query(`UPDATE tickets SET status = 'In Progress', updated_at = NOW() WHERE ticket_id = $1`, [id]);
      await addHistory(client, id, req.user.user_id, 'status', 'Waiting for Student', 'In Progress');
    } else {
      await client.query('UPDATE tickets SET updated_at = NOW() WHERE ticket_id = $1', [id]);
    }
    return rows[0];
  });

  if (req.isStaff && !isInternal && ticket.user_id !== req.user.user_id) {
    sendEmail({
      to: ticket.student_email,
      subject: `New reply on ticket #${id}`,
      heading: `${req.user.name} replied to your ticket`,
      lines: [`"${ticket.title}"`, text],
      ticketId: id,
    });
  } else if (!req.isStaff && ticket.technician_email) {
    sendEmail({
      to: ticket.technician_email,
      subject: `Student replied on ticket #${id}`,
      heading: `${req.user.name} replied`,
      lines: [`"${ticket.title}"`, text],
      ticketId: id,
    });
  }

  res.status(201).json({
    comment: { ...comment, author_name: req.user.name, author_role: req.user.role },
  });
});

// ---------------------------------------------------------------------------
// POST /api/tickets/:id/attachments - add screenshots to an existing ticket
// ---------------------------------------------------------------------------
router.post('/:id/attachments', acceptScreenshots, async (req, res) => {
  const id = toId(req.params.id, 'Ticket ID');
  const ticket = await loadTicket(req, id);
  if (!req.isStaff && ticket.status === 'Closed') throw new HttpError(400, 'This ticket is closed.');
  const files = checkFiles(req.files);
  if (!files.length) throw new HttpError(400, 'Please choose at least one image.');

  const { rows } = await db.query('SELECT COUNT(*)::int AS n FROM attachments WHERE ticket_id = $1', [id]);
  if (rows[0].n + files.length > MAX_FILES_PER_TICKET) {
    throw new HttpError(400, `A ticket can have at most ${MAX_FILES_PER_TICKET} screenshots.`);
  }

  await db.transaction(async (client) => {
    await saveAttachments(client, id, req.user.user_id, files);
    await addHistory(client, id, req.user.user_id, 'attachment', null, `${files.length} screenshot(s) added`);
    await client.query('UPDATE tickets SET updated_at = NOW() WHERE ticket_id = $1', [id]);
  });

  const { rows: attachments } = await db.query(
    `SELECT attachment_id, filename, mime_type, size_bytes, created_at, user_id
       FROM attachments WHERE ticket_id = $1 ORDER BY created_at ASC`,
    [id]
  );
  res.status(201).json({ attachments });
});

module.exports = router;
module.exports.loadTicket = loadTicket;
