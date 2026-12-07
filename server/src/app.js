// Builds the Express app (kept separate from index.js so tests can use it without starting a server).
const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');
const db = require('./db');
const HttpError = require('./utils/httpError');
const { requireAuth } = require('./middleware/auth');

const app = express();
app.set('trust proxy', 1); // correct client IPs behind hosting proxies (Render, Railway, etc.)

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'data:', 'blob:'],
        'font-src': ["'self'", 'https://fonts.gstatic.com'],
        'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      },
    },
  })
);
if (!config.isProduction) app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '100kb' }));

// ---- API ----
app.get('/api/health', async (_req, res) => {
  await db.query('SELECT 1');
  res.json({ ok: true });
});

app.get('/api/categories', requireAuth, async (_req, res) => {
  const { rows } = await db.query('SELECT category_id, category_name FROM categories ORDER BY category_id');
  res.json({ categories: rows });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/tickets', require('./routes/tickets'));
app.use('/api/attachments', require('./routes/attachments'));
app.use('/api/users', require('./routes/users'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/kb', require('./routes/kb'));

app.use('/api', (_req, _res) => {
  throw new HttpError(404, 'API route not found.');
});

// ---- Frontend (production build) ----
const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
  // Any other URL loads the React app, which handles routing in the browser.
  app.get('/{*splat}', (_req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

// ---- Errors ----
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON in request.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

module.exports = app;
