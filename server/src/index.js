// Starts the server and the background job that auto-closes old resolved tickets.
const app = require('./app');
const config = require('./config');
const db = require('./db');
const { emailEnabled } = require('./utils/mailer');

// Plan: "Closed: the student has confirmed the fix, or the ticket was closed after a set period
// with no response." Resolved tickets with no activity for AUTO_CLOSE_DAYS are closed automatically.
async function autoCloseResolvedTickets() {
  try {
    const { rows } = await db.query(
      `UPDATE tickets SET status = 'Closed', closed_at = NOW(), updated_at = NOW()
        WHERE status = 'Resolved' AND updated_at < NOW() - make_interval(days => $1::int)
        RETURNING ticket_id`,
      [config.autoCloseDays]
    );
    for (const { ticket_id } of rows) {
      await db.query(
        `INSERT INTO ticket_history (ticket_id, changed_by, field_changed, old_value, new_value)
         VALUES ($1, NULL, 'status', 'Resolved', 'Closed')`,
        [ticket_id]
      );
    }
    if (rows.length) console.log(`Auto-closed ${rows.length} resolved ticket(s).`);
  } catch (err) {
    console.error('Auto-close job failed:', err.message);
  }
}

const server = app.listen(config.port, () => {
  console.log(`Campus IT Help Desk API running on http://localhost:${config.port}`);
  console.log(`Email notifications: ${emailEnabled ? 'ON' : 'OFF (printed to console)'}`);
  autoCloseResolvedTickets();
  setInterval(autoCloseResolvedTickets, 60 * 60 * 1000).unref();
});

function shutdown() {
  server.close(() => db.pool.end().then(() => process.exit(0)));
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
