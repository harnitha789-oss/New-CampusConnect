# CampusConnect

**One Campus. Every Opportunity. One Connected Platform.**

CampusConnect is an institution-wide campus activity management platform. Departments publish workshops, symposiums, bootcamps, placement series, sports and cultural events; students discover them in one place and register; staff manage their programs through a review workflow; administrators see the whole institution at a glance.

> **Current status — Release 1 (Functional Foundation).** The core workflow works end to end: sign up / sign in → browse & search programs → register (with automatic waitlisting when full) → staff create a draft program → submit for admin review → admin approves or rejects → the program goes live → students register. Later modules (calendar, notifications, attendance, certificates, analytics, …) are **not built yet** and are shown as honest placeholders or simply omitted. See `docs/PROJECT_PLAN.md` for the full roadmap.

---

## What works today

| Area | What you can do |
|------|-----------------|
| **Accounts** | Register as student, faculty, or organiser; log in; edit profile (name, department, year); change password. Admin accounts are seeded only. |
| **Explore** | Browse published programs; search by title/description/category/department; filter by department, category, format; sort by upcoming, newest, or popularity. |
| **Program details** | Full description, learning objectives, prerequisites, eligibility, trainer, contact, venue, sessions with times, live registered count vs capacity. |
| **Registration** | Students register for open programs; if capacity is reached they are **waitlisted** automatically; cancelling a spot promotes the earliest waitlisted student; students can cancel before the program starts. |
| **Staff program management** | Faculty/organisers (for their own department) and admins create draft programs with multi-session schedules, edit or delete drafts/rejected programs, and submit them for review. |
| **Admin review** | Admin dashboard shows institution stats and the queue of submitted programs; approve (goes live as *Registration open*) or reject with a note. |
| **Security** | bcrypt password hashing, JWT auth, server-side RBAC + ownership checks, express-validator input validation, helmet, CORS allow-list, body size limit, auth rate limiting, audit logs. |
| **Departments & categories** | Public department directory (faculty/student/program counts) and category list. |

### Not yet built (honest list)

- Calendar, in-app notifications (R2) and Certificates + verification (R3) — dashboard routes exist and display a clear "Not yet available" placeholder.
- Attendance (manual/QR), file uploads, feedback, analytics, admin user/category management, training & placement modules — planned, no endpoints yet.
- The contact form on the Help page is a front-end demo; it does not send or store messages.
- Only four roles exist in R1: `student`, `faculty`, `organiser`, `admin`. Wider roles are planned for R2.

---

## Tech stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18 (plain `.jsx`), Vite 5, React Router 6, Tailwind CSS 3, Axios, lucide-react |
| Backend | Node.js, Express 4, express-validator, express-rate-limit, helmet, cors, morgan |
| Database | SQLite via Prisma ORM 6 (schema is portable — see "Switching to MySQL") |
| Auth | JSON Web Tokens (jsonwebtoken) + bcryptjs |
| Tests | Vitest + Supertest (backend integration tests against the real app + a separate test database) |

---

## Repository layout

```
CampusConnect/
├── client/                  # React SPA (Vite)
│   ├── src/
│   │   ├── pages/           # public, student, faculty, organiser, admin, dashboard
│   │   ├── layouts/         # PublicLayout, DashboardLayout
│   │   ├── context/         # AuthContext
│   │   └── services/api.js  # Axios instance + interceptors
│   └── .env.example
├── server/                  # Express REST API
│   ├── prisma/              # schema.prisma, migrations, seed.js
│   ├── src/                 # app.js, routes/, middleware/, validators/, utils/, config/
│   ├── tests/               # Vitest + Supertest suites
│   └── .env.example
├── docs/                    # ARCHITECTURE, DATABASE_SCHEMA, API_DOCUMENTATION,
│                            # SECURITY, TESTING, PROJECT_PLAN, DEVELOPMENT_LOG
├── README.md
└── .gitignore
```

---

## Quick start

Prerequisites: **Node.js 18+** (developed on Node 26) and npm.

### 1. Backend

```bash
cd server
npm install
# .env already exists in this checkout; otherwise copy .env.example to .env and edit
npx prisma migrate dev      # creates prisma/dev.db and applies migrations
npm run db:seed             # demo departments, categories, users, programs
npm run dev                 # http://localhost:5000  (API)
```

### 2. Frontend (new terminal)

```bash
cd client
npm install
npm run dev                 # http://localhost:5173
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` to `http://localhost:5000`, so no extra CORS setup is needed. `client/.env.example` documents `VITE_API_URL` if you want to point the SPA at a different API host.

Quick sanity check of the API: `GET http://localhost:5000/api/health`.

---

## Demo accounts (local development only)

Created by `server/prisma/seed.js`. **Never use these credentials on a real deployment** — delete or change them.

| Role | Email | Password | Notes |
|------|-------|----------|-------|
| Admin | `admin@campus.edu` | `Admin@12345` | Approve/reject programs, admin overview & users |
| Faculty | `faculty@campus.edu` | `Faculty@12345` | CSE — owns the *Research Paper Writing Clinic* (Submitted) |
| Faculty | `faculty.ece@campus.edu` | `Faculty@12345` | ECE — owns *National Technical Symposium* |
| Organiser | `organiser@campus.edu` | `Organiser@12345` | CSE — owns *Full-Stack Bootcamp* (open) and a Draft |
| Organiser | `placement@campus.edu` | `Organiser@12345` | Placement Cell — owns *Placement Preparation Series* |
| Student | `student@campus.edu` | `Student@12345` | Already registered for the Full-Stack Bootcamp |
| Student | `student2@campus.edu` | `Student@12345` | ECE, not yet registered |

Suggested 3-minute tour:

1. Log in as `student@campus.edu` → **Explore Programs** → open *Placement Preparation Series* → register → cancel → see the waitlist notice if a program is full.
2. Log in as `organiser@campus.edu` → **My Programs** → edit the Draft / submit a program for review.
3. Log in as `admin@campus.edu` → the pending queue includes *Research Paper Writing Clinic* → approve or reject with a note, then view it on the public Explore page.

The seed is idempotent — re-running `npm run db:seed` will not duplicate records or reset changed passwords.

---

## Scripts

### Server (`cd server`)

| Script | Description |
|--------|-------------|
| `npm run dev` | Start API with nodemon auto-reload on port 5000 |
| `npm start` | Start API with plain Node |
| `npm test` | Run the Vitest integration suite (separate `prisma/test.db`) |
| `npm run test:watch` | Same in watch mode |
| `npm run db:migrate` | `prisma migrate dev` (create/apply migrations) |
| `npm run db:deploy` | `prisma migrate deploy` (apply pending migrations) |
| `npm run db:seed` | Seed demo data |
| `npm run db:reset` | Reset the dev database and re-seed (destructive) |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:generate` | Regenerate the Prisma client |

### Client (`cd client`)

| Script | Description |
|--------|-------------|
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | Production build into `client/dist` |
| `npm run preview` | Preview the production build |
| `npm run lint` | ESLint (no config file is checked in yet) |
| `npm test` | Vitest (no client tests are written yet) |

---

## Environment variables

**`server/.env`** (see `server/.env.example`):

| Variable | Default | Notes |
|----------|---------|-------|
| `PORT` | `5000` | API port |
| `NODE_ENV` | `development` | `test` disables logging & rate limits |
| `CLIENT_URL` / `CORS_ORIGIN` | `http://localhost:5173` | Single allowed browser origin |
| `DATABASE_URL` | `file:./dev.db` | SQLite file (relative to `prisma/`) |
| `JWT_SECRET` | — | **Required**, server refuses to start without it. Replace in any shared environment |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `BCRYPT_SALT_ROUNDS` | `12` | bcrypt cost |
| `MAX_FILE_SIZE`, `UPLOAD_DIR` | `10485760`, `./uploads` | Reserved for uploads in a later release |

**`client/.env`** (optional, see `client/.env.example`): `VITE_API_URL` — defaults to `/api` using the Vite proxy.

`.env` files are git-ignored; only `.env.example` is committed.

---

## Testing

```bash
cd server
npm test
```

Tests run against a real Express app, a real Prisma client, and a **separate SQLite file** (`server/prisma/test.db`) that is recreated at the start of every run — the development database is never touched. See `docs/TESTING.md` for the coverage map and latest results.

---

## Switching to MySQL

1. In `server/prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "mysql"`.
2. Set `DATABASE_URL="mysql://user:password@localhost:3306/campusconnect"` in `server/.env`.
3. Remove the old migrations folder and run `npx prisma migrate dev --name init_mysql`, then `npm run db:seed`.

No route or client code changes are required. More details in `docs/DATABASE_SCHEMA.md`.

---

## Documentation

| Document | What it covers |
|----------|----------------|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How the frontend, API, and database fit together; request pipeline; design rationale |
| [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) | ER diagram, every table and column, constraints, seed data, migration path |
| [`docs/API_DOCUMENTATION.md`](docs/API_DOCUMENTATION.md) | Every endpoint with auth requirements, payloads, responses, and error codes |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Implemented controls, permission matrix, known gaps, hardening checklist |
| [`docs/TESTING.md`](docs/TESTING.md) | Test strategy, what each suite covers, how to run and add tests, results |
| [`docs/PROJECT_PLAN.md`](docs/PROJECT_PLAN.md) | Release roadmap (R1 done, R2/R3 planned), scope decisions, known limitations |
| [`docs/DEVELOPMENT_LOG.md`](docs/DEVELOPMENT_LOG.md) | Chronological build log, including problems found and how they were fixed |

---

## Known limitations

- Token stays valid until expiry after a password change; tokens live in `localStorage` (see `docs/SECURITY.md` §8).
- SQLite is single-writer; switch to MySQL/PostgreSQL for real concurrency.
- R1 defines four roles; the larger role matrix is in R2.
- No client-side automated tests yet; backend integration suite is the safety net.
- Vite's default `/vite.svg` favicon request 404s (cosmetic).

## License

MIT
