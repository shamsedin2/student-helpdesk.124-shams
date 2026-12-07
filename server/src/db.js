// PostgreSQL connection pool. Every query uses parameters ($1, $2...) to prevent SQL injection.
const { Pool } = require('pg');
const config = require('./config');

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : false,
});

pool.on('error', (err) => console.error('Unexpected database error:', err.message));

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
  // Run several queries as one all-or-nothing transaction.
  async transaction(fn) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};
