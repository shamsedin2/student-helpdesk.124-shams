// Creates the tables, the ticket categories, starter help articles and the first admin account.
// Safe to run every time the app starts: it never deletes or duplicates data.
//   npm run db:setup
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./db');
const { CATEGORIES } = require('./constants');
const kbArticles = require('./kbArticles');

async function migrate() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await db.query(schema);
  console.log('✔ Tables ready');

  for (const name of CATEGORIES) {
    await db.query('INSERT INTO categories (category_name) VALUES ($1) ON CONFLICT DO NOTHING', [name]);
  }
  console.log('✔ Categories ready');

  // Create the first administrator if there isn't one yet.
  const { rowCount: hasAdmin } = await db.query(`SELECT 1 FROM users WHERE role = 'admin' LIMIT 1`);
  if (!hasAdmin) {
    const email = (process.env.ADMIN_EMAIL || 'admin@helpdesk.local').toLowerCase();
    if (process.env.NODE_ENV === 'production' && !process.env.ADMIN_PASSWORD) {
      if (!process.env.ADMIN_EMAIL) {
        throw new Error('Set ADMIN_EMAIL (and optionally ADMIN_PASSWORD) before the first production start.');
      }
      // No password given: the owner becomes admin by signing up on the site with ADMIN_EMAIL.
      console.log(`✔ No admin yet: sign up on the site with ${email} to become the administrator`);
    } else {
      const password = process.env.ADMIN_PASSWORD || 'Admin123!';
      await db.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ('IT Administrator', $1, $2, 'admin')
         ON CONFLICT (email) DO UPDATE SET role = 'admin'`,
        [email, await bcrypt.hash(password, 12)]
      );
      console.log(`✔ Admin account created: ${email}`);
    }
  }

  const { rows } = await db.query('SELECT COUNT(*)::int AS n FROM kb_articles');
  if (rows[0].n === 0) {
    for (const a of kbArticles) {
      await db.query(
        `INSERT INTO kb_articles (title, summary, body, category_id)
         VALUES ($1, $2, $3, (SELECT category_id FROM categories WHERE category_name = $4))`,
        [a.title, a.summary, a.body, a.category]
      );
    }
    console.log(`✔ Added ${kbArticles.length} help articles`);
  }
}

if (require.main === module) {
  migrate()
    .then(() => { console.log('Database setup complete.'); return db.pool.end(); })
    .catch((err) => { console.error('Database setup failed:', err.message); process.exit(1); });
}

module.exports = migrate;
