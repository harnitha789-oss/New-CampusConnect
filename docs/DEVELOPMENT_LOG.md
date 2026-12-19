# CampusConnect — Development Log

A chronological record of how the project was built, what went wrong, and how it was fixed. Newest work is at the bottom. This log is kept honest: anything not verified is described as such.

---

## Phase 1 — Planning and design

- Agreed the product vision, incremental release plan (R1 foundation → R2 complete campus management → R3 advanced), and the mandatory security baseline (bcrypt, JWT, server-side RBAC, input validation, parameterised queries, audit logs).
- Stack chosen: React 18 + Vite + React Router 6 + Tailwind CSS 3 on the front end; Node.js + Express + Prisma on the back end.
- **Database decision:** MySQL was not installed in the development environment. Chose SQLite with Prisma 6 so the project runs with zero database setup and can still be moved to MySQL by changing the datasource and regenerating migrations. Pinned Prisma 6.x (classic `prisma-client-js` generator) to avoid the new configuration requirements of Prisma 7.
- Design tokens set for a calm, trust-building academic look: deep navy primary `#1E3A8A`, blue accent `#3B82F6`, violet support `#7C3AED`, soft slate surfaces, semantic success/warning/error colours; fonts Plus Jakarta Sans (headings), Inter (body), Manrope (data).
- R1 scope pinned down: auth + roles (student, faculty, organiser, admin), departments, categories, program lifecycle with admin approval, student registrations with capacity/waitlist/promotion, admin overview, audit logs. Calendar/notifications explicitly deferred to R2; certificates to R3.

## Phase 2 — Repository and client foundation

- Created `CampusConnect/` with `client/`, `server/`, `docs/` and a root `.gitignore` (node_modules, `.env`, SQLite files, logs, uploads).
- Installed client dependencies: React, React Router, Axios, lucide-react, recharts, Vite, Tailwind (315 packages). `npm install` took several minutes on this machine.
- **Problem — slow / fragile shell on Windows:** PowerShell was slow to start and rejects `&&`/`||`. Commands were run through `cmd /c "..."`, and long installs/builds were launched in the background with their output redirected to log files.
- **Problem — client files contained invalid TS-style syntax:** the first draft of several `.jsx` files had TypeScript annotations/imports and a broken destructuring in `AuthContext`. The project standard is plain JavaScript, so every client source file was rewritten in plain `.jsx`.
- Added `AuthContext` (token in `localStorage` under `cc_token`, `/auth/me` refresh on load) and wrapped `App` in `AuthProvider` inside `main.jsx`.
- Built the route map in `App.jsx` with a `ProtectedRoute` guard and an `AccessDenied` component. Staff-only routes: `/dashboard/programs`, `/dashboard/programs/new`, `/dashboard/programs/:id/edit`; role dashboards for student, faculty, organiser, admin; `ComingSoon` placeholders for calendar (R2), notifications (R2) and certificates (R3).
- Built `PublicLayout` (sticky header, mobile menu with `aria-expanded`, footer) and `DashboardLayout` (role-aware sidebar with `aria-current`, logout, mobile drawer).
- Built public pages: Landing, Login, Register, Explore, ProgramDetails, DepartmentDirectory, DepartmentDetails, HelpContact. HelpContact's form is clearly labelled a front-end demo because no contact endpoint exists.
- Built signed-in pages: student dashboard (real registrations + open programs only), faculty/organiser/admin dashboards, My Programs, Program Form (with dynamic session rows), Profile (details + password change), ComingSoon.
- **Problem — invalid Tailwind class:** `.btn` referenced `ring-ring`, a colour not defined in the theme. Fixed to `ring-primary` in `src/index.css`.
- **Verification:** `client/npm run build` → Vite production build succeeded (1618 modules, ~360 kB JS / 25 kB CSS).

## Phase 3 — Backend

- Created `server/package.json` (ESM, Express 4, Prisma 6, bcryptjs, jsonwebtoken, express-validator, helmet, cors, express-rate-limit, morgan, dotenv, multer; dev: nodemon, vitest, supertest) and installed dependencies.
- Wrote `server/prisma/schema.prisma`: `Department`, `User`, `Category`, `Program`, `Session`, `Registration`, `AuditLog` with portable field types, unique constraints (`User.email`, `Department.name/code`, `Category.name`, `Registration(program_id, user_id)`), cascade rules for sessions/registrations, `SetNull` for reviewer/department, and indexes on common lookups.
- Wrote `server/.env` (local only) and confirmed `.env.example` documents the same variables. `config/env.js` loads the server `.env` regardless of the working directory and refuses to start without `JWT_SECRET`.
- Middleware:
  - `authenticate` verifies the Bearer JWT and **re-loads the user from the database** on every request (role changes and deactivation take effect immediately); `optionalAuthenticate` for public routes that show extra options to signed-in users; `authorize(...roles)` for server-side RBAC.
  - `validate` converts express-validator results into `422 { message, errors[] }`.
  - `notFound` + central `errorHandler` mapping malformed JSON, oversized bodies and Prisma `P2025/P2002/P2003` to clean status codes; unknown errors become a generic `500`.
- Validators in `server/src/validators/`: auth (password strength, email normalisation, no self-registration as admin), program (ranges, ISO dates, format enum, sessions array rules), registration, review decisions.
- Routes:
  - `/api/auth`: register, login, me, profile, password (bcrypt hashing, generic login failure message, audit logs).
  - `/api/departments`, `/api/categories`: public reads with derived counts.
  - `/api/programs`: list with search/filters/sorts; `/my`; details with visibility rules (unpublished → 404 unless owner/admin/already-registered); create draft; edit/delete drafts/rejected; submit with future-date checks; admin review approve/reject. Sessions replaced transactionally on edit. Department-ownership rule for non-admin staff.
  - `/api/registrations`: register with capacity → waitlist inside a transaction; reuse cancelled rows; cancel own (or any as admin) before start; promote earliest waitlisted student in the same transaction.
  - `/api/admin`: overview stats + pending approvals with names; user directory without password hashes.
- **Design choice — derived counts:** `registered_count` is computed from the registrations table on every read rather than stored on `Program`, so it can never drift out of sync. Waitlisted and cancelled rows are excluded.
- **Design choice — no mass assignment:** every handler builds an explicit field object; nothing from `req.body` is spread into Prisma. Covered by a test that sends `role: "admin"` to the profile endpoint.
- Wrote an idempotent `prisma/seed.js` (12 departments, 9 categories, 8 demo users, 6 programs across Draft/Submitted/Registration open, 1 demo registration). It only creates missing records and never overwrites existing passwords.
- Applied migration `20261218134825_init` with `prisma migrate dev` and ran the seed; confirmed 0 errors. (Prisma 6 prints a harmless deprecation warning about `package.json#prisma` seed config, which targets a future Prisma 7 change.)

## Phase 4 — Automated tests

- Set up Vitest + Supertest against the real Express app (`src/app.js`) and a real Prisma client, using a separate SQLite file `prisma/test.db` that is recreated in `tests/globalSetup.js` by `prisma db push --force-reset`. The dev database is never touched.
- Wrote `tests/helpers.js` (DB reset, base seed, login helper, sample program payload, create→submit→approve helper) and five suites: `auth`, `programs`, `registrations`, `admin`. Test results and the full coverage map are in `docs/TESTING.md`.

## Phase 5 — Documentation and checkpoint

- Wrote `README.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/API_DOCUMENTATION.md`, `docs/SECURITY.md`, `docs/PROJECT_PLAN.md`, `docs/TESTING.md`, and this log.
- Cross-checked every client API call against the server route table; all 27 call sites map to implemented endpoints.

---

## Open items / follow-ups (not hidden)

- Client-side automated tests are not written yet (server suite is the current automated safety net).
- JWTs are not revoked on password change; token lives in `localStorage` — documented in `docs/SECURITY.md` with hardening steps.
- Placeholder pages for calendar, notifications, certificates intentionally say "Not yet available".
- Contact form is a front-end demo with no backend endpoint.
- Vite's default favicon request (`/vite.svg`) 404s — cosmetic only.
- `multer` and `recharts` are installed but not used yet; they are reserved for later modules.
