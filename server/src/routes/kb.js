// Stretch goal: knowledge base of common fixes. Everyone can read; IT staff can write.
const express = require('express');
const db = require('../db');
const HttpError = require('../utils/httpError');
const { cleanString, toId } = require('../utils/validate');
const { requireAuth, requireStaff } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const SELECT = `SELECT k.article_id, k.title, k.summary, k.category_id, c.category_name,
                       k.views, k.created_at, k.updated_at, u.name AS author_name
                  FROM kb_articles k
                  LEFT JOIN categories c ON c.category_id = k.category_id
                  LEFT JOIN users u ON u.user_id = k.created_by`;

// GET /api/kb?search=&category=&limit=
router.get('/', async (req, res) => {
  const params = [];
  const where = [];
  if (req.query.category && Number.isInteger(Number(req.query.category))) {
    params.push(Number(req.query.category));
    where.push(`k.category_id = $${params.length}`);
  }
  let order = 'k.views DESC, k.title';
  if (req.query.search) {
    // Match any meaningful word, and rank articles that match more words higher.
    const words = String(req.query.search).toLowerCase().slice(0, 200)
      .split(/[^a-z0-9-]+/).filter((w) => w.length >= 3).slice(0, 8);
    if (words.length) {
      const scores = words.map((w) => {
        params.push(`%${w}%`);
        const p = `$${params.length}`;
        return `(CASE WHEN k.title ILIKE ${p} THEN 3 ELSE 0 END + CASE WHEN k.summary ILIKE ${p} OR k.body ILIKE ${p} THEN 1 ELSE 0 END)`;
      });
      const score = scores.join(' + ');
      where.push(`(${score}) > 0`);
      order = `(${score}) DESC, k.views DESC`;
    }
  }
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
  const { rows } = await db.query(
    `${SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${order} LIMIT ${limit}`,
    params
  );
  res.json({ articles: rows });
});

// GET /api/kb/:id
router.get('/:id', async (req, res) => {
  const id = toId(req.params.id, 'Article ID');
  await db.query('UPDATE kb_articles SET views = views + 1 WHERE article_id = $1', [id]);
  const { rows } = await db.query(
    `SELECT k.*, c.category_name, u.name AS author_name
       FROM kb_articles k
       LEFT JOIN categories c ON c.category_id = k.category_id
       LEFT JOIN users u ON u.user_id = k.created_by
      WHERE k.article_id = $1`,
    [id]
  );
  if (!rows.length) throw new HttpError(404, 'Article not found.');
  res.json({ article: rows[0] });
});

async function readArticle(body) {
  const categoryId = body.category_id ? toId(body.category_id, 'Category') : null;
  if (categoryId) {
    const { rowCount } = await db.query('SELECT 1 FROM categories WHERE category_id = $1', [categoryId]);
    if (!rowCount) throw new HttpError(400, 'Please choose a valid category.');
  }
  return {
    title: cleanString(body.title, { field: 'Title', min: 5, max: 150 }),
    summary: cleanString(body.summary, { field: 'Summary', min: 10, max: 300 }),
    body: cleanString(body.body, { field: 'Article text', min: 20, max: 20000 }),
    categoryId,
  };
}

// POST /api/kb (staff)
router.post('/', requireStaff, async (req, res) => {
  const a = await readArticle(req.body);
  const { rows } = await db.query(
    `INSERT INTO kb_articles (title, summary, body, category_id, created_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING article_id`,
    [a.title, a.summary, a.body, a.categoryId, req.user.user_id]
  );
  res.status(201).json({ article_id: rows[0].article_id });
});

// PUT /api/kb/:id (staff)
router.put('/:id', requireStaff, async (req, res) => {
  const id = toId(req.params.id, 'Article ID');
  const a = await readArticle(req.body);
  const { rowCount } = await db.query(
    `UPDATE kb_articles SET title = $1, summary = $2, body = $3, category_id = $4, updated_at = NOW()
      WHERE article_id = $5`,
    [a.title, a.summary, a.body, a.categoryId, id]
  );
  if (!rowCount) throw new HttpError(404, 'Article not found.');
  res.json({ article_id: id });
});

// DELETE /api/kb/:id (staff)
router.delete('/:id', requireStaff, async (req, res) => {
  const id = toId(req.params.id, 'Article ID');
  const { rowCount } = await db.query('DELETE FROM kb_articles WHERE article_id = $1', [id]);
  if (!rowCount) throw new HttpError(404, 'Article not found.');
  res.json({ message: 'Article deleted.' });
});

module.exports = router;
