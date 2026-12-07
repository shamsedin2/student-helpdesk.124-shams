// End-to-end API tests for the plan's success criteria.
// Run with:  npm test   (uses the database in DATABASE_URL, creates its own uniquely-named test users)
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const db = require('../src/db');
const migrate = require('../src/migrate');

let server;
let base;
const run = Date.now();
const email = (who) => `${who}.${run}@test.local`;
const tokens = {};
let techId;

async function api(method, path, { token, body, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + path, { method, headers, body: form || (body && JSON.stringify(body)) });
  const ct = res.headers.get('content-type') || '';
  return { status: res.status, data: ct.includes('json') ? await res.json() : await res.arrayBuffer() };
}

before(async () => {
  await migrate();
  server = app.listen(0);
  base = `http://localhost:${server.address().port}`;

  for (const who of ['alice', 'bob']) {
    const r = await api('POST', '/api/auth/register', {
      body: { name: who, email: email(who), password: 'Password123' },
    });
    assert.equal(r.status, 201);
    tokens[who] = r.data.token;
  }
  // Create staff directly (registration only ever makes students).
  const hash = await bcrypt.hash('Password123', 4);
  for (const [who, role] of [['tech', 'technician'], ['admin', 'admin']]) {
    const { rows } = await db.query(
      'INSERT INTO users (name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING user_id',
      [who, email(who), hash, role]
    );
    if (who === 'tech') techId = rows[0].user_id;
    const r = await api('POST', '/api/auth/login', { body: { email: email(who), password: 'Password123' } });
    tokens[who] = r.data.token;
  }
});

after(async () => {
  await db.query(`DELETE FROM users WHERE email LIKE $1`, [`%.${run}@test.local`]);
  server.close();
  await db.pool.end();
});

test('registration validates input and never stores plain-text passwords', async () => {
  let r = await api('POST', '/api/auth/register', { body: { name: 'X', email: 'bad', password: 'short' } });
  assert.equal(r.status, 400);
  r = await api('POST', '/api/auth/register', { body: { name: 'Dup', email: email('alice'), password: 'Password123' } });
  assert.equal(r.status, 409);
  const { rows } = await db.query('SELECT password_hash, role FROM users WHERE email = $1', [email('alice')]);
  assert.notEqual(rows[0].password_hash, 'Password123');
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);
  assert.equal(rows[0].role, 'student');
});

test('a student cannot register themselves as staff', async () => {
  const r = await api('POST', '/api/auth/register', {
    body: { name: 'Sneaky', email: email('sneaky'), password: 'Password123', role: 'admin' },
  });
  assert.equal(r.data.user.role, 'student');
});

test('login rejects wrong passwords and requires a token for the API', async () => {
  let r = await api('POST', '/api/auth/login', { body: { email: email('alice'), password: 'nope12345' } });
  assert.equal(r.status, 401);
  r = await api('GET', '/api/tickets');
  assert.equal(r.status, 401);
  r = await api('GET', '/api/tickets', { token: 'not-a-real-token' });
  assert.equal(r.status, 401);
});

test('full ticket lifecycle: Open -> In Progress -> Waiting -> Resolved -> Closed, with privacy checks', async () => {
  // Alice submits a ticket.
  let r = await api('POST', '/api/tickets', {
    token: tokens.alice,
    body: { title: 'Wi-Fi not working', description: 'My laptop cannot join the network.', category_id: 3, priority: 'High' },
  });
  assert.equal(r.status, 201);
  const id = r.data.ticket.ticket_id;
  assert.equal(r.data.ticket.status, 'Open');

  // Bob (another student) cannot see, edit, comment on, or close Alice's ticket.
  assert.equal((await api('GET', `/api/tickets/${id}`, { token: tokens.bob })).status, 404);
  assert.equal((await api('PUT', `/api/tickets/${id}`, { token: tokens.bob, body: { title: 'hacked title' } })).status, 404);
  assert.equal((await api('POST', `/api/tickets/${id}/comments`, { token: tokens.bob, body: { comment_text: 'hi' } })).status, 404);
  assert.equal((await api('PUT', `/api/tickets/${id}/status`, { token: tokens.bob, body: { status: 'Closed' } })).status, 404);
  r = await api('GET', '/api/tickets', { token: tokens.bob });
  assert.ok(!r.data.tickets.some((t) => t.ticket_id === id));

  // Students cannot use staff-only actions.
  assert.equal((await api('PUT', `/api/tickets/${id}/assign`, { token: tokens.alice, body: { technician_id: techId } })).status, 403);
  assert.equal((await api('PUT', `/api/tickets/${id}/status`, { token: tokens.alice, body: { status: 'Resolved' } })).status, 403);
  assert.equal((await api('PUT', `/api/tickets/${id}`, { token: tokens.alice, body: { priority: 'Urgent' } })).status, 403);
  assert.equal((await api('GET', '/api/users', { token: tokens.alice })).status, 403);
  assert.equal((await api('GET', '/api/reports/summary', { token: tokens.alice })).status, 403);
  assert.equal((await api('DELETE', `/api/tickets/${id}`, { token: tokens.alice })).status, 403);

  // Technician sees it, assigns it, prioritizes it, and works it.
  r = await api('GET', '/api/tickets?assigned=unassigned&status=active&limit=100', { token: tokens.tech });
  assert.ok(r.data.tickets.some((t) => t.ticket_id === id));
  r = await api('PUT', `/api/tickets/${id}/assign`, { token: tokens.tech, body: { technician_id: techId } });
  assert.equal(r.data.ticket.assigned_technician_id, techId);
  r = await api('PUT', `/api/tickets/${id}`, { token: tokens.tech, body: { priority: 'Urgent' } });
  assert.equal(r.data.ticket.priority, 'Urgent');
  r = await api('PUT', `/api/tickets/${id}/status`, { token: tokens.tech, body: { status: 'Waiting for Student' } });
  assert.equal(r.data.ticket.status, 'Waiting for Student');

  // Internal notes are hidden from the student; public replies are visible.
  await api('POST', `/api/tickets/${id}/comments`, { token: tokens.tech, body: { comment_text: 'secret staff note', is_internal: true } });
  await api('POST', `/api/tickets/${id}/comments`, { token: tokens.tech, body: { comment_text: 'Which building are you in?' } });
  r = await api('GET', `/api/tickets/${id}`, { token: tokens.alice });
  assert.ok(r.data.comments.some((c) => c.comment_text === 'Which building are you in?'));
  assert.ok(!r.data.comments.some((c) => c.comment_text === 'secret staff note'));
  r = await api('GET', `/api/tickets/${id}`, { token: tokens.tech });
  assert.ok(r.data.comments.some((c) => c.comment_text === 'secret staff note'));

  // A student's reply sends a "Waiting for Student" ticket back to In Progress.
  await api('POST', `/api/tickets/${id}/comments`, { token: tokens.alice, body: { comment_text: 'The library.' } });
  r = await api('GET', `/api/tickets/${id}`, { token: tokens.alice });
  assert.equal(r.data.ticket.status, 'In Progress');

  // Resolve, student reopens, resolve again, student confirms and closes.
  await api('PUT', `/api/tickets/${id}/status`, { token: tokens.tech, body: { status: 'Resolved' } });
  r = await api('PUT', `/api/tickets/${id}/status`, { token: tokens.alice, body: { status: 'Open', note: 'Still broken' } });
  assert.equal(r.data.ticket.status, 'Open');
  await api('PUT', `/api/tickets/${id}/status`, { token: tokens.tech, body: { status: 'Resolved' } });
  r = await api('PUT', `/api/tickets/${id}/status`, { token: tokens.alice, body: { status: 'Closed' } });
  assert.equal(r.data.ticket.status, 'Closed');
  assert.ok(r.data.ticket.closed_at);

  // History recorded every change.
  r = await api('GET', `/api/tickets/${id}`, { token: tokens.tech });
  const fields = r.data.history.map((h) => h.field_changed);
  assert.ok(fields.includes('created') && fields.includes('assigned') && fields.includes('priority'));
  assert.ok(r.data.history.filter((h) => h.field_changed === 'status').length >= 5);

  // Closed tickets can't get new student comments; only admins can delete.
  assert.equal((await api('POST', `/api/tickets/${id}/comments`, { token: tokens.alice, body: { comment_text: 'x' } })).status, 400);
  assert.equal((await api('DELETE', `/api/tickets/${id}`, { token: tokens.tech })).status, 403);
  assert.equal((await api('DELETE', `/api/tickets/${id}`, { token: tokens.admin })).status, 200);
});

test('screenshot uploads accept real images only and stay private', async () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'
  );
  const form = new FormData();
  form.append('title', 'Printer error screen');
  form.append('description', 'The printer shows an error code on screen.');
  form.append('category_id', '7');
  form.append('screenshots', new Blob([png], { type: 'image/png' }), 'error.png');
  let r = await api('POST', '/api/tickets', { token: tokens.alice, form });
  assert.equal(r.status, 201);
  const id = r.data.ticket.ticket_id;

  r = await api('GET', `/api/tickets/${id}`, { token: tokens.alice });
  assert.equal(r.data.attachments.length, 1);
  const attId = r.data.attachments[0].attachment_id;
  assert.equal((await api('GET', `/api/attachments/${attId}`, { token: tokens.alice })).status, 200);
  assert.equal((await api('GET', `/api/attachments/${attId}`, { token: tokens.bob })).status, 404);
  assert.equal((await api('GET', `/api/attachments/${attId}`, { token: tokens.tech })).status, 200);

  // A fake "image" (HTML renamed to .png) is rejected.
  const bad = new FormData();
  bad.append('screenshots', new Blob(['<script>alert(1)</script>'], { type: 'image/png' }), 'evil.png');
  r = await api('POST', `/api/tickets/${id}/attachments`, { token: tokens.alice, form: bad });
  assert.equal(r.status, 400);
});

test('admin can manage roles; deactivated users are locked out', async () => {
  const users = await api('GET', `/api/users?search=${encodeURIComponent(email('bob'))}`, { token: tokens.admin });
  const bobId = users.data.users[0].user_id;
  let r = await api('PUT', `/api/users/${bobId}`, { token: tokens.admin, body: { role: 'technician' } });
  assert.equal(r.data.user.role, 'technician');
  // The new role applies immediately with the existing token.
  assert.equal((await api('GET', '/api/reports/summary', { token: tokens.bob })).status, 200);
  await api('PUT', `/api/users/${bobId}`, { token: tokens.admin, body: { role: 'student', is_active: false } });
  assert.equal((await api('GET', '/api/tickets', { token: tokens.bob })).status, 401);
  r = await api('POST', '/api/auth/login', { body: { email: email('bob'), password: 'Password123' } });
  assert.equal(r.status, 403);
  // Technicians cannot manage users.
  assert.equal((await api('PUT', `/api/users/${bobId}`, { token: tokens.tech, body: { role: 'admin' } })).status, 403);
});

test('reports and knowledge base respond', async () => {
  let r = await api('GET', '/api/reports/detailed?days=30', { token: tokens.tech });
  assert.equal(r.status, 200);
  assert.equal(r.data.byStatus.length, 5);
  r = await api('GET', '/api/reports/my-summary', { token: tokens.alice });
  assert.equal(r.status, 200);
  r = await api('GET', '/api/kb?search=wifi%20connect', { token: tokens.alice });
  assert.equal(r.status, 200);
  assert.equal((await api('POST', '/api/kb', { token: tokens.alice, body: {} })).status, 403);
});

test('SQL injection attempts are treated as plain text', async () => {
  const r = await api('GET', `/api/tickets?search=${encodeURIComponent("' OR 1=1; DROP TABLE tickets; --")}`, { token: tokens.alice });
  assert.equal(r.status, 200);
  const { rowCount } = await db.query(`SELECT 1 FROM information_schema.tables WHERE table_name = 'tickets'`);
  assert.equal(rowCount, 1);
});
