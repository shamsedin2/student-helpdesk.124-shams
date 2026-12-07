# Campus IT Help Desk

A full-stack IT help desk web application for college students and the IT staff who support them.
Students submit support tickets and follow them until they are fixed; technicians assign, prioritize,
discuss and resolve them; administrators manage accounts and see department reports.

**Stack:** React 18 + React Router + Vite (frontend) · Node.js + Express 5 (REST API) · PostgreSQL ·
bcrypt + JSON Web Tokens (security) · Recharts (reports)

Works on laptops, tablets, iPhone and Android. On a phone, open the site and choose
**Add to Home Screen** (Safari share menu on iPhone, ⋮ menu in Chrome on Android) and it opens like an app.

---

## Features

| Area | What it does |
|---|---|
| Accounts | Registration (always as a student), login, profile, change password. Passwords hashed with bcrypt; login returns a JWT. |
| Roles | **Student**, **Technician**, **Administrator**. Checked on the server on every request. |
| Tickets | Title, description, category, priority, location, optional screenshots. Workflow: Open → In Progress → Waiting for Student → Resolved → Closed. |
| Student | Dashboard, submit ticket, My Tickets (search/filter), ticket details, reply, confirm the fix and close, or reopen if it's still broken. |
| IT staff | IT Dashboard (open, high/urgent, unassigned, in progress, waiting, resolved, by category), All Tickets (search/filter/sort), My Work (technician dashboard), assign / prioritize / change status, internal staff-only notes, student contact info, full ticket history. |
| Admin | Everything technicians can do, plus Manage Users (promote/demote, deactivate) and delete tickets. |
| Reports *(stretch)* | Tickets over time, by category/status/priority, average & median time to resolve, technician workload. Every chart has a table view. |
| Screenshots *(stretch)* | Up to 3 per upload, 10 per ticket, 5 MB each. Stored in the database (survives redeploys). The server checks the file's real bytes so only real images are accepted. |
| Knowledge base *(stretch)* | Help Center with 8 starter articles; matching articles are suggested while a student types a new ticket. Staff can write/edit articles. |
| Email *(stretch)* | Notifies students about status changes and replies, and technicians about assignments and student replies. Optional: without SMTP settings, emails are printed to the server console. |
| Auto-close | Resolved tickets with no response for 7 days (configurable) are closed automatically, as described in the plan. |

---

## Run it on your computer

### Easiest on a Mac: one command

Open **Terminal**, type `bash ` (with a space), drag the `start-mac.sh` file from this folder into the window,
and press Return. The first run installs anything missing (Node.js and PostgreSQL through Homebrew, if you have it),
creates the database and demo data, then opens the app at http://localhost:5173. Later runs just start it.
Press Control+C to stop. If you don't have Homebrew, the script tells you what to download.

The steps below do the same thing by hand (Windows, Linux, or Macs without Homebrew).

### 1. Install the tools (once)
- **Node.js 20 or newer:** https://nodejs.org (choose the LTS version)
- **PostgreSQL 14 or newer:** https://www.postgresql.org/download/ (remember the password you choose for the `postgres` user)

### 2. Create the database (once)
Open **SQL Shell (psql)** or a terminal and run:

```sql
CREATE USER helpdesk WITH PASSWORD 'helpdesk';
CREATE DATABASE helpdesk OWNER helpdesk;
```

### 3. Set up the project
In a terminal, inside the project folder:

```bash
npm run install-all
```

Copy the example settings file. On Mac/Linux:

```bash
cp .env.example .env
```

On Windows (PowerShell): `Copy-Item .env.example .env`. If your database user or password is different,
edit `DATABASE_URL` in `.env`.

Create the tables, categories, first admin account and help articles, then add demo data:

```bash
npm run db:setup
```

```bash
npm run db:seed
```

### 4. Start it (two terminals)

Terminal 1, the API:

```bash
npm run dev:server
```

Terminal 2, the website:

```bash
npm run dev:client
```

Open **http://localhost:5173**.

**To try it on your phone:** connect the phone to the same Wi-Fi as your computer. The `dev:client`
terminal prints a "Network" address such as `http://192.168.1.20:5173`. Open that on your phone.

### Demo accounts (created by `npm run db:seed`)

| Role | Email | Password |
|---|---|---|
| Student | `student@helpdesk.local` | `Password123` |
| Student | `jamal@helpdesk.local` | `Password123` |
| Technician | `tech@helpdesk.local` | `Password123` |
| Technician | `david.tech@helpdesk.local` | `Password123` |
| Administrator | `admin@helpdesk.local` | `Admin123!` (or `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`) |

### Run the automated tests

```bash
npm test
```

The 8 API tests cover the plan's success criteria: the full Open → Closed lifecycle, students not being
able to see or change each other's tickets, staff-only actions, internal notes hidden from students,
fake-image uploads rejected, deactivated accounts locked out, and SQL-injection attempts treated as text.
The tests create their own throwaway users and delete them afterwards.

---

## Put it online (free) on Render

The app deploys as **one web service** (Express serves the API and the built React site) plus **one PostgreSQL database**.

### Quickest way: Blueprint (about 5 minutes)

1. Push this project to a GitHub repository.
2. Sign in at https://render.com with GitHub.
3. Click **New → Blueprint**, choose your repository, and click **Apply**. Render reads `render.yaml`,
   creates the database and the website, and generates `JWT_SECRET` for you.
4. When asked, enter `ADMIN_EMAIL` (the email you'll use as administrator).
5. Wait for the deploy to finish (the first one takes about 5 to 10 minutes), then open the `onrender.com` address Render shows. Share that link
   with students. First, click **Create a student account** yourself and sign up with your `ADMIN_EMAIL`:
   that first sign-up becomes the administrator, and you choose your password right there.
   Then promote IT staff to Technician under **Manage Users**. Students sign up the same way.

**Using Vercel for the website (optional):** `client/vercel.json` forwards `/api` calls from a Vercel-hosted
copy of the website to the Render server, so a Vercel link signs in too. If your Render address isn't
`campus-it-helpdesk.onrender.com`, change it in that file.

**Free plan limits:** the free website goes to sleep after 15 minutes without visitors, so the first visit
afterwards takes about a minute to load. Render's free database expires after 30 days; upgrade it to a paid
plan (from about $6/month) in the Render dashboard before then to keep your data.

### Manual setup (if you prefer)

1. Push this project to a GitHub repository (the `.gitignore` keeps `node_modules` and `.env` out).
2. Sign in at https://render.com with GitHub.
3. **New → Postgres.** Pick the Free plan and create it. When it's ready, copy its **Internal Database URL**.
4. **New → Web Service** and choose your repository. Fill in:
   - **Build Command:** `npm run install-all && npm run build`
   - **Start Command:** `npm start`
   - **Environment variables:**

     | Key | Value |
     |---|---|
     | `NODE_ENV` | `production` |
     | `DATABASE_URL` | the Internal Database URL from step 3 |
     | `DATABASE_SSL` | `false` for the Internal URL (`true` if you use the External URL) |
     | `JWT_SECRET` | a long random string (Render's **Generate** button works) |
     | `ADMIN_EMAIL` | your admin login email |
     | `ADMIN_PASSWORD` | a strong admin password |
     | `APP_URL` | your site's address, e.g. `https://campus-it-helpdesk.onrender.com` |

     | `SEED_DEMO` | *(optional)* `true` adds the demo accounts and sample tickets the first time it starts. It only runs once. Remove it before real students use the app. |

5. Click **Create Web Service**. `npm start` sets up the database automatically on every start (it never deletes data).

Free Render services go to sleep after about 15 minutes with no visitors, so the first page load after
that can take up to a minute. Open the site a few minutes before your presentation. Render's free
database also expires after a set period, so check Render's current limits before you rely on it long term.

### Turning on email notifications (optional)
Create a free account with an email service such as SendGrid, Brevo or Mailgun, then add these environment variables:
`SMTP_HOST`, `SMTP_PORT` (usually 587), `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`
(an address you've verified with that service). For SendGrid: host `smtp.sendgrid.net`, user `apikey`, password = your API key.

---

## Project structure

```
campus-it-helpdesk/
├── package.json            scripts that run both halves
├── .env.example            settings template (copy to .env)
├── server/                 Node.js + Express REST API
│   ├── src/
│   │   ├── index.js        starts the server + auto-close job
│   │   ├── app.js          Express setup, security headers, routes, error handling
│   │   ├── schema.sql      database tables
│   │   ├── migrate.js      creates tables, categories, admin, help articles
│   │   ├── seed.js         demo users and tickets
│   │   ├── middleware/auth.js   JWT check + role-based access control
│   │   ├── routes/         auth, tickets, attachments, users, reports, kb
│   │   └── utils/          validation, email, image checking
│   └── test/api.test.js    automated API tests
└── client/                 React frontend (Vite)
    ├── index.html
    ├── public/             app icons + manifest (Add to Home Screen)
    └── src/
        ├── App.jsx         page routes and role guards
        ├── api.js          all calls to the REST API
        ├── auth.jsx        login state
        ├── styles.css      navy & gold theme, responsive layout
        ├── components/     Layout (sidebar / phone tabs), TicketList, shared UI
        └── pages/          one file per page
```

## Database design

| Table | Fields |
|---|---|
| users | user_id (PK), name, email (unique), password_hash, role, phone, is_active, created_at |
| categories | category_id (PK), category_name |
| tickets | ticket_id (PK), user_id (FK), title, description, category_id (FK), priority, status, location, assigned_technician_id (FK, optional), created_at, updated_at, resolved_at, closed_at |
| comments | comment_id (PK), ticket_id (FK), user_id (FK), comment_text, is_internal, created_at |
| ticket_history | history_id (PK), ticket_id (FK), changed_by (FK), field_changed, old_value, new_value, changed_at |
| attachments | attachment_id (PK), ticket_id (FK), user_id (FK), filename, mime_type, size_bytes, data, created_at |
| kb_articles | article_id (PK), title, summary, body, category_id (FK), created_by (FK), views, created_at, updated_at |

The first five tables follow the project plan. `resolved_at` and `closed_at` were added to measure resolution time,
`is_active` lets admins deactivate accounts, and `is_internal` supports staff-only notes.

## API endpoints

All endpoints except register/login require the header `Authorization: Bearer <token>`.

| Method | Endpoint | Description | Access |
|---|---|---|---|
| POST | `/api/auth/register` | Create a student account | Public |
| POST | `/api/auth/login` | Log in and receive a token | Public |
| GET / PUT | `/api/auth/me` | View / update my profile | Logged in |
| PUT | `/api/auth/password` | Change my password | Logged in |
| GET | `/api/categories` | List categories | Logged in |
| GET | `/api/tickets` | List tickets (students see only their own). Query: `search, status, priority, category, assigned, sort, page, limit` | Logged in |
| GET | `/api/tickets/:id` | One ticket with comments, history, screenshots | Owner or staff |
| POST | `/api/tickets` | Create a ticket (JSON or multipart with `screenshots`) | Logged in |
| PUT | `/api/tickets/:id` | Edit details (priority: staff only) | Owner or staff |
| PUT | `/api/tickets/:id/status` | Change status (students: close, or reopen a resolved ticket) | Owner or staff |
| PUT | `/api/tickets/:id/assign` | Assign / unassign a technician | Staff |
| DELETE | `/api/tickets/:id` | Delete a ticket | Admin |
| POST | `/api/tickets/:id/comments` | Add a comment (`is_internal` for staff notes) | Owner or staff |
| POST | `/api/tickets/:id/attachments` | Add screenshots | Owner or staff |
| GET / DELETE | `/api/attachments/:id` | View / remove a screenshot | Owner or staff |
| GET | `/api/users` | List users | Admin |
| PUT | `/api/users/:id` | Change role / activate / deactivate | Admin |
| GET | `/api/users/technicians` | Staff list for assignment | Staff |
| GET | `/api/reports/summary` | IT dashboard statistics | Staff |
| GET | `/api/reports/detailed?days=30` | Reports page data | Staff |
| GET | `/api/reports/my-summary` | Student dashboard numbers | Logged in |
| GET | `/api/kb`, `/api/kb/:id` | Search / read help articles | Logged in |
| POST / PUT / DELETE | `/api/kb[/:id]` | Write help articles | Staff |

## Security

- Passwords hashed with bcrypt (cost 12); never stored or returned in plain text.
- JWT login tokens; the user is reloaded from the database on every request, so role changes and deactivation apply immediately.
- Role checks happen on the server for every request. Students get "not found" for other students' tickets.
- All SQL uses parameterized queries. All input is validated on the server.
- Login and registration are rate-limited (20 tries per 15 minutes) to slow down password guessing.
- Security headers via Helmet (Content Security Policy, etc.). Uploaded files are checked by their content, not their name.
