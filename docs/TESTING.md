# CampusConnect — Testing

This document explains how CampusConnect is tested, what each suite covers, how to run tests locally, and how to add new ones. It covers the **current state of the code** — nothing aspirational is claimed as tested unless a test exists for it.

---

## Test stack

| Concern | Tool | Where |
|---------|------|-------|
| Backend API (integration) | Vitest + Supertest | `server/tests/` |
| Database schema + migrations | Prisma + SQLite | `server/prisma/` |
| Frontend component tests | None yet | — |
| Lint | ESLint script exists; no config checked in | `client/package.json` |

The backbone of automated testing right now is the **backend integration suite**, which exercises the real Express app against a real SQLite database.

---

## How the backend tests work

### 1. Database isolation

Tests run against a separate SQLite file, `server/prisma/test.db`, never against `server/prisma/dev.db`. The connection details come from `server/vitest.config.js`:

```js
env: {
  NODE_ENV: 'test',
  DATABASE_URL: 'file:./test.db',
  JWT_SECRET: 'test-secret-do-not-use-in-production-0123456789abcdef',
  BCRYPT_SALT_ROUNDS: '4',
},
```

`BCRYPT_SALT_ROUNDS` is set to `4` during tests so bcrypt is fast; in production/development it is `12`.

### 2. Schema setup

`tests/globalSetup.js` runs `prisma db push --force-reset` against `test.db` once before any tests run. That recreates every table from `prisma/schema.prisma`, so tests always start from a clean schema — even if `dev.db` has drifted.

### 3. Each test starts from the same dataset

`tests/helpers.js` defines `resetDb()` (deletes every table in child-first order so foreign keys stay happy) and `seedBase()` (two departments, two categories, and seven users covering all four roles). Every test file calls `resetDb()` then `seedBase()` inside `beforeEach`, so tests are independent of each other and order does not matter.

### 4. Serial execution

```js
fileParallelism: false,
sequence: { concurrent: false },
```

Tests run sequentially because they all write to one SQLite file (single writer at a time). The full suite takes roughly two minutes.

### 5. Real app, no mocks

Suites import `app` from `src/app.js` — the real Express app with all middleware — and use Supertest to hit it over HTTP. The Prisma client talks to the real database. Nothing is stubbed or mocked.

---

## What each suite covers

### `tests/auth.test.js` (18 tests)

| Test | Verifies |
|------|----------|
| registration succeeds | 201 response; token returned; email normalised; `password_hash` absent from response; stored hash is bcrypt; audit log written |
| no self-registration as admin | role `admin` rejected with 422 |
| duplicate emails (case-insensitive) | second registration returns 409 |
| weak passwords rejected | too short / letters only / numbers only → 422 |
| unknown department & invalid email | 422 for both |
| academic year only for students | faculty registration keeps `academic_year: null` |
| valid login | 200; token + public user object; email accepted case-insensitively |
| wrong password vs unknown email | identical generic 401 message; audit log records failure |
| deactivated account | login returns 403 |
| `/auth/me` | 401 without token; 401 with bad token; 200 with valid token; `password_hash` absent |
| token invalidated by deactivation | previously valid token becomes 401 once `is_active = false` |
| profile update | name/department/year change; attempted `role` change ignored; unknown department → 422; unauthenticated → 401 |
| password change | wrong current → 400; new password accepted and old one stops working; weak or reused new → 422 |

### `tests/programs.test.js` (18 tests)

| Test | Verifies |
|------|----------|
| create draft | 201; status `Draft`; department ownership respected; sessions stored; audit log |
| unauthenticated / student create | 401 / 403 |
| department ownership rule | staff cannot create for another department (403); admin can |
| validation failures | missing/short fields, bad capacity, bad format, bad deadline, past end date, session end before start, empty session title → 422 |
| submit workflow | Draft → Submitted → Registration open; audit entries |
| submit restrictions | only owner may submit; only admin may review; 403 otherwise; unauthenticated → 401; cannot review non-submitted programs |
| reject / edit / resubmit | rejection stores `review_note`; owner can edit rejected draft; resubmission clears `review_note` |
| submission date gate | draft with past start date blocks submission (422) |
| edit/delete rules | only owner or admin; only Draft or Rejected; published programs cannot be edited or deleted; sessions cascade on delete |
| public list | only published statuses; default sort by start date; `registered_count`, `category_name`, `department_name` present |
| search / filters / sort | title search, department search, department id, category id, format, popularity sort all work |
| unpublished visibility | 404 for anonymous and students; 200 for owner and admin; waitlisted rows excluded from registered_count |
| `/programs/my` | returns only the caller's own programs; students get 403 |

### `tests/registrations.test.js` (12 tests)

| Test | Verifies |
|------|----------|
| register open program | 201; status `registered`; registered count increments; my-registrations lists it; audit log |
| student only | anonymous, faculty, organiser, admin all get 401/403 |
| duplicate registration | second attempt → 409; still exactly one row |
| missing program | 404 |
| closed/not-started/past-deadline | each returns 409 with a specific message |
| capacity → waitlist | when `count(registered) >= capacity`, new status is `waitlisted`; waitlisted rows excluded from `registered_count`; duplicate waitlist attempt → 409 |
| cancel promotes waitlisted | cancelling a `registered` row promotes the earliest waitlisted student in the same transaction; response includes `promoted_registration_id` |
| cancel waitlisted | no promotion happens |
| cancel rules | cannot cancel twice (409), cannot cancel after the program starts (409), cannot cancel unknown id (404), cannot cancel another student's registration (403) unless admin |
| `/registrations/program/:id` | returns the caller's registration or `null` |

### `tests/admin.test.js` (5 tests)

| Test | Verifies |
|------|----------|
| admin access control | 401 without token; 403 for student/faculty/organiser; 200 for admin |
| `/api/admin/overview` | accurate role counts, department count, live/pending program counts, active registration count |
| pending approvals | submitted programs listed with creator, department, category names; numbers update after approval + registration |
| `/api/admin/users` | all users listed without `password_hash`; department info included |
| audit trail | records `program.create`, `program.submit`, `program.approve`, `registration.create` with correct actor id |

**Current result:** all **53 tests pass** across **4 test files**. Failures found during development (missing fixture field, wrong ownership assertion) were fixed rather than worked around — nothing was skipped or ignored.

---

## Running the tests

From `server/`:

```bash
# Run the whole suite
npm test

# Run one suite
npx vitest run tests/auth.test.js

# Watch mode while developing
npm run test:watch
```

Requirements:

- `npm install` in `server/` (Prisma Client must be generated: `npx prisma generate`)
- No network access needed; SQLite files live locally

The dev database (`prisma/dev.db`) is never touched by tests.

---

## Writing a new test

1. Use `tests/helpers.js` — import `app`, `request`, `prisma`, `resetDb`, `seedBase`, `login`, `auth`, `sampleProgram`, `createOpenProgram`.
2. Reset and seed in `beforeEach`; disconnect Prisma in `afterAll`.
3. Follow the existing patterns: create via the real API, assert on the response body, and optionally assert on the database state.
4. Run `npm test` to confirm nothing else broke.

Example skeleton:

```js
import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { app, request, prisma, resetDb, seedBase, login, auth } from './helpers.js'

let base
let token

beforeEach(async () => {
  await resetDb()
  base = await seedBase()
  token = await login('faculty@test.edu')
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('My new endpoint', () => {
  it('does the right thing', async () => {
    const res = await request(app)
      .post('/api/something')
      .set(auth(token))
      .send({ ... })

    expect(res.status).toBe(201)
    expect(res.body.something).toBeTruthy()

    const stored = await prisma.something.findFirst({ where: { ... } })
    expect(stored).not.toBeNull()
  })
})
```

---

## Frontend testing (not yet implemented)

There are **no React component tests yet**. The client `package.json` has an `npm test` script (`vitest run`) but no test files and no client-side testing configuration beyond Vite.

Planned for Release 2: add component tests for the public pages (Explore, ProgramDetails, Register, Login), ProtectedRoute guards, and the dashboard forms. Until then, frontend quality is verified manually through the dev server (`npm run dev`) and production build (`npm run build`, which passed).

---

## Verifying end-to-end

A quick manual smoke test covers everything the automated suite plus the UI together:

1. `cd server && npm run dev` (API on port 5000).
2. `cd client && npm run dev` (Vite on port 5173).
3. Open `http://localhost:5173`.
4. Log in as `student@campus.edu` / `Student@12345` → see registrations and upcoming programs.
5. Open a program → register → watch the waitlist fill if capacity is reached.
6. Log in as `organiser@campus.edu` / `Organiser@12345` → My Programs → create/edit a draft → submit.
7. Log in as `admin@campus.edu` / `Admin@12345` → approve or reject pending programs → view stats.

Demo credentials live in `server/prisma/seed.js` and are documented in `README.md`. They are for **local development only** — never deploy them as-is.