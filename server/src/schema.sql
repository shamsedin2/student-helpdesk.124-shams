-- Campus IT Help Desk - database schema (PostgreSQL)
-- Safe to run many times: every statement uses IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS users (
  user_id        SERIAL PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  email          VARCHAR(255) NOT NULL UNIQUE,
  password_hash  VARCHAR(255) NOT NULL,
  role           VARCHAR(20)  NOT NULL DEFAULT 'student'
                 CHECK (role IN ('student', 'technician', 'admin')),
  phone          VARCHAR(30),
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  category_id    SERIAL PRIMARY KEY,
  category_name  VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS tickets (
  ticket_id               SERIAL PRIMARY KEY,
  user_id                 INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  title                   VARCHAR(150) NOT NULL,
  description             TEXT NOT NULL,
  category_id             INTEGER NOT NULL REFERENCES categories(category_id),
  priority                VARCHAR(10) NOT NULL DEFAULT 'Medium'
                          CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
  status                  VARCHAR(30) NOT NULL DEFAULT 'Open'
                          CHECK (status IN ('Open', 'In Progress', 'Waiting for Student', 'Resolved', 'Closed')),
  location                VARCHAR(120),
  assigned_technician_id  INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at             TIMESTAMPTZ,
  closed_at               TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_tickets_user     ON tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status   ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned ON tickets(assigned_technician_id);

CREATE TABLE IF NOT EXISTS comments (
  comment_id    SERIAL PRIMARY KEY,
  ticket_id     INTEGER NOT NULL REFERENCES tickets(ticket_id) ON DELETE CASCADE,
  user_id       INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
  comment_text  TEXT NOT NULL,
  is_internal   BOOLEAN NOT NULL DEFAULT FALSE,   -- staff-only notes, hidden from students
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comments_ticket ON comments(ticket_id);

CREATE TABLE IF NOT EXISTS ticket_history (
  history_id     SERIAL PRIMARY KEY,
  ticket_id      INTEGER NOT NULL REFERENCES tickets(ticket_id) ON DELETE CASCADE,
  changed_by     INTEGER REFERENCES users(user_id) ON DELETE SET NULL, -- NULL = system
  field_changed  VARCHAR(40) NOT NULL,
  old_value      TEXT,
  new_value      TEXT,
  changed_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_history_ticket ON ticket_history(ticket_id);

-- Stretch goal: screenshot uploads. Stored in the database so they survive
-- server restarts and redeploys (hosting disks are usually temporary).
CREATE TABLE IF NOT EXISTS attachments (
  attachment_id  SERIAL PRIMARY KEY,
  ticket_id      INTEGER NOT NULL REFERENCES tickets(ticket_id) ON DELETE CASCADE,
  user_id        INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
  filename       VARCHAR(255) NOT NULL,
  mime_type      VARCHAR(100) NOT NULL,
  size_bytes     INTEGER NOT NULL,
  data           BYTEA NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_attachments_ticket ON attachments(ticket_id);

-- Stretch goal: knowledge base of common fixes.
CREATE TABLE IF NOT EXISTS kb_articles (
  article_id   SERIAL PRIMARY KEY,
  title        VARCHAR(150) NOT NULL,
  summary      VARCHAR(300) NOT NULL,
  body         TEXT NOT NULL,
  category_id  INTEGER REFERENCES categories(category_id),
  created_by   INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
  views        INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
