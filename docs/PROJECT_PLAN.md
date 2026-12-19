# CampusConnect — Project Plan

**Vision:** One Campus. Every Opportunity. One Connected Platform.

CampusConnect is built incrementally. Each release is a usable, tested slice of the product; nothing is claimed as finished before it works end to end. The current milestone is **Release 1 (R1): Functional Foundation** — the backend is complete and tested, and the React client is wired to it.

---

## Release map

| Release | Theme | Status |
|---------|-------|--------|
| **R1** | Functional foundation — auth & RBAC, departments, categories, program lifecycle, registrations + waitlist, admin overview | ✅ Backend implemented & covered by automated tests; client integrated and production build verified |
| **R2** | Complete campus management — full activity lifecycle, calendar, notifications, attendance (manual), uploads, admin management UI, expanded roles, feedback | 📋 Planned |
| **R3** | Advanced — QR attendance, certificates + public verification, analytics dashboards, reports/exports, training & placement modules, waitlist intelligence | 📋 Planned |

---

## Release 1 — Functional Foundation (current)

### Delivered

**Backend (`server/`)**
- Express app with helmet, CORS, JSON limit, morgan logging, health check, central error handler, auth rate limiting.
- Prisma schema + initial migration + idempotent seed (12 departments, 9 categories, 8 demo users, 6 programs in 3 states, 1 registration).
- Auth: register (student/faculty/organiser only), login, me, profile update, password change; bcrypt hashing; JWT; audit logs.
- Departments (list + details with counts) and categories (list).
- Programs: public browse with search/department/category/format filters and sort (upcoming/recent/popular); details with visibility rules; my programs; create draft; edit/delete draft or rejected; submit; admin approve/reject with note. Sessions are validated and stored as child rows. Registered counts are derived, never stored.
- Registrations: students register (capacity → waitlist), see my registrations, check registration for a program, cancel own registration (earliest waitlisted student promoted in the same transaction); admins may cancel any.
- Admin: overview (role counts, departments, live/pending programs, active registrations, pending approvals queue with creator/department/category names) and user directory (no password hashes).
- Audit logging on every auth action, program transition, and registration change.
- Vitest + Supertest integration test suite against a separate `test.db` — see `docs/TESTING.md`.

**Frontend (`client/`)**
- Vite + React 18 (plain `.jsx`) + React Router 6 + Tailwind CSS 3 with the agreed design tokens and fonts.
- Public layout and pages: Landing, Login, Register (role and department selection, academic year for students), Explore (search, filters, sort, loading/error/empty states), Program Details (full info, sessions, register/cancel when signed in as a student, sign-in prompt otherwise, waitlist notice), Department Directory and Details, Help & Contact (contact form is explicitly a front-end demo — no backend endpoint yet).
- Auth context with token persistence and `/auth/me` refresh; Axios instance with interceptors; `ProtectedRoute` guard with a friendly access-denied state.
- Dashboard layout with role-aware sidebar; dashboards for student (my registrations + open programs), faculty, organiser (status counts of own programs), admin (institution stats, pending approvals with approve/reject + note, user directory).
- Staff program management: My Programs (status badges, edit/delete for drafts, submit for review), Program Form (create/edit incl. dynamic session rows), Profile (update details, change password).
- Honest placeholders (`ComingSoon`) for not-yet-built modules: Calendar (R2), Notifications (R2), Certificates (R3).

**Documentation**
- `README.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/API_DOCUMENTATION.md`, `docs/SECURITY.md`, `docs/TESTING.md`, `docs/PROJECT_PLAN.md`, `docs/DEVELOPMENT_LOG.md`.

### Released scope decisions (and why)

- **SQLite + Prisma instead of MySQL** — MySQL was not available locally. Prisma keeps the schema portable so switching the datasource is a configuration + migration regeneration step, not a rewrite.
- **Roles in R1: student, faculty, organiser, admin.** The wider role matrix (department coordinator, placement coordinator, training coordinator, external trainer, industry partner, etc.) needs distinct dashboards and permission sets; adding role names without those would be misleading, so they are scheduled for R2.
- **Certificates and notifications are R2/R3.** Building them half-way in R1 would violate the "no fabricated completion" rule; the UI shows placeholders instead.
- **No file uploads in R1.** `multer` is installed so the next module can use it; no upload route exists yet, and none is documented as existing.

### R1 known limitations / follow-ups

- Client has no automated component tests yet (the `npm test` script exists; the server test suite is the automated safety net).
- No server-side token revocation on password change.
- Admin UI can approve/reject programs and view users, but cannot yet create/edit users or categories from the UI.
- Contact form is a front-end demo with no persistence.

---

## Release 2 — Complete Campus Management (planned)

- Program lifecycle beyond approval: close registration, mark ongoing, completed, cancelled; editing rules for published programs; archive.
- Admin management UIs: create/deactivate users, assign roles/departments, manage categories and departments.
- Expanded role set with scoped dashboards (department coordinator, placement coordinator, training & placement, external trainer).
- Institution calendar (month/week/day) driven by program and session dates.
- In-app notifications and announcements with read/unread state (email optional integration).
- Attendance: manual session-wise marking with history; resource/document uploads with type + size validation.
- Feedback and ratings after completion.
- Client automated tests + CI script.

## Release 3 — Advanced (planned)

- QR-based attendance (per-session QR, rotating token, manual override with audit).
- Certificates: templates, unique verification reference, PDF download, public verification page.
- Analytics dashboard (participation by department/category/format over time, popular programs, capacity utilisation, exports).
- Waitlist intelligence and automated notifications on promotion.
- Training module (modules, trainers, assessments) and placement module (drives, internships, protected placement records).
- Reports: CSV/PDF exports.

---

## Working agreement

- Build in small increments; test each before moving on.
- Never hide errors; never claim a feature works unless it has been run and verified.
- Explain things in beginner-friendly language, including *why* a design was chosen.
- Ask before anything destructive.
- Stop at meaningful checkpoints and wait for direction (next module choice, scope adjustments, or moving toward R2/R3).
