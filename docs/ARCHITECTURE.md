# CampusConnect — Architecture

This document explains how CampusConnect is put together, why each decision was made, and how data flows through the system. It reflects the code that actually exists today (Release 1 foundation). Anything planned for later releases is clearly marked.

---

## 1. High-level view

```mermaid
flowchart LR
    subgraph Browser["Browser (React SPA)"]
        UI["React 18 + React Router 6<br/>Tailwind CSS"]
        CTX["AuthContext<br/>(user, token in localStorage)"]
        AX["Axios instance<br/>src/services/api.js"]
    end

    subgraph Server["Node.js + Express REST API"]
        MW["helmet, cors, json limit,<br/>rate limit, morgan"]
        ROUTES["Routes<br/>auth · departments · categories<br/>programs · registrations · admin"]
        VAL["express-validator rules<br/>+ validate middleware"]
        AUTHMW["authenticate / optionalAuthenticate<br/>authorize(...roles)"]
        PRISMA["Shared PrismaClient"]
    end

    DB[("SQLite database<br/>server/prisma/dev.db<br/>(migratable to MySQL)")]

    UI --> CTX --> AX
    UI --> AX
    AX -->|"HTTP /api (JSON + Bearer JWT)"| MW --> ROUTES
    ROUTES --> AUTHMW
    ROUTES --> VAL
    ROUTES --> PRISMA --> DB
```

CampusConnect is a **three-tier web application**:

| Tier | Technology | Location |
|------|-----------|----------|
| Presentation | React 18, React Router 6, Tailwind CSS 3, lucide-react icons, Axios | `client/` |
| Application | Node.js, Express 4, express-validator, JWT, bcryptjs | `server/src/` |
| Data | Prisma ORM 6 + SQLite (file database) | `server/prisma/` |

There is **no session store** and **no server-rendered HTML**. The client is a single-page app that talks to the API with JSON. The server is stateless apart from the database.

---

## 2. Repository layout

```
CampusConnect/
├── client/                      # React frontend (Vite)
│   ├── index.html
│   ├── vite.config.js           # port 5173, '@' alias → src, /api proxy → :5000
│   ├── tailwind.config.js       # design tokens (colours, fonts)
│   ├── .env.example
│   └── src/
│       ├── main.jsx             # ReactDOM root, wrapped in AuthProvider
│       ├── App.jsx              # all routes + ProtectedRoute guard
│       ├── index.css            # Tailwind layers + component classes (.btn, .card, .input…)
│       ├── context/AuthContext.jsx
│       ├── services/api.js      # Axios instance + interceptors
│       ├── layouts/
│       │   ├── PublicLayout.jsx     # header, mobile menu, footer, <Outlet/>
│       │   └── DashboardLayout.jsx  # sidebar navigation, <Outlet/>
│       └── pages/
│           ├── public/          # Landing, Login, Register, Explore,
│           │                    #   ProgramDetails, DepartmentDirectory,
│           │                    #   DepartmentDetails, HelpContact
│           ├── student/Dashboard.jsx
│           ├── faculty/Dashboard.jsx
│           ├── organiser/Dashboard.jsx
│           ├── admin/Dashboard.jsx
│           └── dashboard/       # MyPrograms, ProgramForm, Profile, ComingSoon
│
├── server/                      # Express REST API
│   ├── package.json
│   ├── vitest.config.js
│   ├── .env.example  (.env is local only, git-ignored)
│   ├── prisma/
│   │   ├── schema.prisma        # data model
│   │   ├── seed.js              # idempotent demo data
│   │   └── migrations/          # created by `prisma migrate dev`
│   ├── src/
│   │   ├── server.js            # starts HTTP server, graceful shutdown
│   │   ├── app.js               # Express app (exported for tests)
│   │   ├── config/env.js        # loads .env, validates required vars
│   │   ├── lib/prisma.js        # single PrismaClient instance
│   │   ├── middleware/
│   │   │   ├── auth.js          # authenticate, optionalAuthenticate, authorize
│   │   │   ├── validate.js      # converts express-validator errors → 422
│   │   │   └── errorHandler.js  # notFound + central error handler
│   │   ├── validators/          # auth.js, program.js, registration.js
│   │   ├── utils/               # jwt.js, audit.js, httpError.js, programs.js
│   │   └── routes/              # index.js + one file per resource
│   └── tests/                   # Vitest + Supertest integration tests
│
├── docs/                        # this documentation set
├── README.md
└── .gitignore
```

---

## 3. Backend design

### 3.1 Layers

Each request flows through the same small pipeline:

1. **Global middleware** (`app.js`) — `helmet` headers, CORS restricted to the client origin, JSON body parsing limited to 100 kb, request logging (off in tests), rate limiting on `/api/auth`.
2. **Route matching** (`routes/index.js`) — mounts `/auth`, `/departments`, `/categories`, `/programs`, `/registrations`, `/admin`.
3. **Authentication** (`middleware/auth.js`) — `authenticate` reads the `Authorization: Bearer <jwt>` header, verifies the signature/expiry, then **re-loads the user from the database** on every request. If the account was deleted or deactivated, the request fails immediately.
4. **Authorization** (`authorize(...roles)`) — a small higher-order middleware that returns `403` when `req.user.role` is not in the allowed list. Every sensitive route declares its allowed roles next to the route definition.
5. **Validation** (`validators/*.js` + `validate`) — express-validator rules check types, lengths, ranges and formats. Failures become `422` with `{ message, errors: [{ field, message }] }`.
6. **Business rules** (route handler) — ownership checks, status transitions, date logic. Multi-step writes (program + sessions, registration + capacity/waitlist) use `prisma.$transaction` so they either all succeed or all roll back.
7. **Error handling** (`middleware/errorHandler.js`) — the last middleware. Known Prisma errors (`P2025`, `P2002`, `P2003`) and body-parser errors map to clean status codes; everything else becomes a generic `500` with details only in server logs.

Why validators live in separate files: the same rule sets can be reused by multiple routes, and handlers stay readable.

### 3.2 Authentication and sessions

- Passwords are hashed with **bcryptjs** at `BCRYPT_SALT_ROUNDS` (12 in development) and only `password_hash` is stored.
- On login/registration the server signs a **JWT** (`{ sub: userId, role }`, expires in `JWT_EXPIRES_IN`, default 7 days) with `JWT_SECRET`.
- The React client stores the token in `localStorage` under `cc_token`. An Axios request interceptor attaches `Authorization: Bearer <token>` to every call.
- On first page load, `AuthContext` calls `GET /api/auth/me` if a token exists, so a page refresh keeps the user signed in and refreshes role/department data from the server.
- Any `401` response removes the stored token. The Axios interceptor redirects to `/login` only when the user is on a protected page; public pages stay usable with an expired token.
- **The token is not trusted for authorization.** `authenticate` reloads the user and their role from the database, and every route declares `authorize(...roles)` explicitly. A role in the JWT payload is never used for access decisions.
- Changing a password does **not** invalidate previously issued tokens (stateless JWT). This is a known gap; see `docs/SECURITY.md`.

### 3.3 Role model in this release

| Role | How the account is created | Can do |
|------|---------------------------|--------|
| `student` | Self-registration | Browse published programs, register/cancel, view own registrations, edit own profile/password |
| `faculty` | Self-registration | All student read access (cannot register) + propose programs for their own department, edit/delete draft or rejected programs, submit for review |
| `organiser` | Self-registration | Same program-management powers as faculty, plus an organiser-focused dashboard |
| `admin` | Seed script only (never self-registration) | Review (approve/reject) submitted programs, view admin overview and user directory, create programs for any department, cancel any registration |

The wider role list from the project brief (department coordinator, placement coordinator, external trainer, etc.) is planned for Release 2. The `User.role` column is a plain string, so adding roles is a validation change, not a migration.

### 3.4 Program lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft: staff create program
    Draft --> Submitted: owner submits for review
    Submitted --> RegistrationOpen: admin approves (deadline still in future)
    Submitted --> RegistrationClosed: admin approves (deadline already passed)
    Submitted --> Rejected: admin rejects with optional note
    Rejected --> Draft: owner edits (status stays Rejected until resubmit)
    Rejected --> Submitted: owner resubmits
    RegistrationOpen --> RegistrationClosed: (planned for R2: close registration)
    RegistrationClosed --> Ongoing: (planned for R2)
    Ongoing --> Completed: (planned for R2)
    RegistrationOpen --> Cancelled: (planned for R2)
```

Rules enforced in `routes/programs.js`:

- A new program is always created as `Draft`.
- Non-admin staff can only create or manage programs for **their own department** (`user.department_id === department.id`).
- Only the **owner** can edit, delete or submit a program; an admin may also edit/delete drafts.
- Only `Draft` or `Rejected` programs can be edited, deleted or submitted.
- Submission requires the start date and registration deadline to be in the future.
- Only an **admin** can approve/reject, and only while the status is `Submitted`.
- Approval sets `Registration open`, or `Registration closed` if the registration deadline has already passed while waiting for review.
- `review_note` holds the admin's rejection reason; it is cleared on resubmission.

**Public visibility**: only `Registration open`, `Registration closed`, `Ongoing`, `Completed` programs appear in `GET /api/programs` and can be opened anonymously. Drafts, submitted, rejected and cancelled programs return `404` to the public (the API does not reveal that they exist). Owners, admins, and students who already hold a registration can still open the program page.

### 3.5 Registrations, capacity, and the waitlist

The `Registration` table has a unique constraint on `(program_id, user_id)`, so a student can have at most one row per program. The row's `status` is one of `registered`, `waitlisted`, or `cancelled`.

Registration (`POST /api/registrations`) runs inside a transaction:

1. The program must exist and be `Registration open`, its `registration_deadline` must not have passed, and `start_date` must be in the future.
2. An existing non-cancelled row for the same student → `409`.
3. Count rows with `status = registered`. If the count is at or above `capacity`, the new row is `waitlisted`; otherwise `registered`.
4. If a cancelled row already exists, it is reused (status reset, `cancelled_at = null`) — the unique constraint means no duplicate rows.

Cancellation (`DELETE /api/registrations/:id`):

- Allowed for the student who owns it or an admin, and only before the program's `start_date`.
- Sets `status = cancelled` and `cancelled_at`.
- If the cancelled row was `registered`, the **earliest waitlisted** row for that program (ordered by `created_at`) is promoted to `registered` in the same transaction. The response includes `promoted_registration_id`.

**Counts are derived, never stored.** `registered_count` shown on programs is computed with a `groupBy`/`count` query on every read (see `server/src/utils/programs.js`). A stored counter can drift after a failed write or manual DB edit; a derived count cannot. Waitlisted and cancelled rows are excluded.

### 3.6 Why SQLite + Prisma instead of MySQL right now

- MySQL was not installed in the development environment. SQLite needs zero setup, so the project can run anywhere immediately.
- Prisma isolates the database behind a schema and typed client. The models use only portable features (strings for enum-like statuses, no SQLite-specific types).
- To move to MySQL: change `provider = "sqlite"` to `"mysql"` in `schema.prisma`, point `DATABASE_URL` at the MySQL server, and run `prisma migrate dev`. Route code does not change.
- SQLite caveats: one writer at a time (fine for development and small deployments). For production concurrency, MySQL/PostgreSQL is the intended target.

---

## 4. Frontend design

### 4.1 Routing

`src/App.jsx` declares every route in one place:

| Path | Layout | Guard | Page |
|------|--------|-------|------|
| `/` | PublicLayout | — | Landing |
| `/login`, `/register` | PublicLayout | — | Login, Register |
| `/explore` | PublicLayout | — | Explore (search + filters) |
| `/programs/:id` | PublicLayout | — | ProgramDetails (register/cancel when signed in) |
| `/departments`, `/departments/:id` | PublicLayout | — | Department directory + details |
| `/help` | PublicLayout | — | Help & contact |
| `/dashboard` | DashboardLayout | signed in | redirects to the role's dashboard |
| `/dashboard/student` | DashboardLayout | role `student` | StudentDashboard |
| `/dashboard/faculty` | DashboardLayout | role `faculty` | FacultyDashboard |
| `/dashboard/organiser` | DashboardLayout | role `organiser` | OrganiserDashboard |
| `/dashboard/admin` | DashboardLayout | role `admin` | AdminDashboard |
| `/dashboard/programs` | DashboardLayout | faculty/organiser/admin | MyPrograms |
| `/dashboard/programs/new`, `/dashboard/programs/:id/edit` | DashboardLayout | faculty/organiser/admin | ProgramForm |
| `/dashboard/profile` | DashboardLayout | signed in | Profile |
| `/dashboard/calendar`, `/dashboard/notifications` | DashboardLayout | signed in | ComingSoon (planned R2) |
| `/dashboard/certificates` | DashboardLayout | signed in | ComingSoon (planned R3) |
| `*` | — | — | redirect to `/` |

`ProtectedRoute` is a **UX guard only** — it hides pages the user shouldn't see and shows a friendly "Access denied" card. Real protection is enforced by the API on every request. If someone edits client state to reveal an admin page, the API still returns `403`.

### 4.2 State management

No Redux or React Query in this release. State is local to pages (`useState`/`useEffect`), with one global context:

- **`AuthContext`** holds `user`, `isLoading`, and exposes `login`, `register`, `logout`, `updateProfile`. `isAuthenticated` is derived from `user`.

Each page owns its loading / error / empty states and shows skeleton placeholders while fetching. Async effects use cancellation flags so a slow response for a previous filter cannot overwrite newer results (see `Explore.jsx`, `ProgramDetails.jsx`).

### 4.3 API client

`src/services/api.js` creates a single Axios instance:

- `baseURL`: `VITE_API_URL` if set, otherwise `/api` (which Vite proxies to `http://localhost:5000` in development — no CORS round-trip).
- Request interceptor: attaches the bearer token from `localStorage`.
- Response interceptor: on `401` for a non-login/registration request, removes the token and redirects to `/login` only from protected pages.

### 4.4 Styling and design system

- Tailwind CSS with tokens in `tailwind.config.js`: primary `#1E3A8A`, primary-dark `#17408B`, accent `#3B82F6`, support `#7C3AED`, surface `#FFFFFF`, surface-soft `#F8FAFC`, text `#0F172A`, text-secondary `#64748B`, success `#15803D`, warning `#B45309`, error `#DC2626`.
- Fonts: Plus Jakarta Sans (display), Inter (body), Manrope (mono/data).
- Reusable component classes in `src/index.css`: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-outline`, `.btn-ghost`, `.card`, `.input`, `.label`, `.badge` (+ colour variants), `.focus-ring`, `.line-clamp-2`.
- Accessibility basics applied throughout: semantic landmarks (`header`, `nav`, `main`, `footer`, `aside`), labelled form controls, `aria-expanded` on menus, `aria-current` on active nav items, visible focus rings, `role="alert"` / `role="status"` on messages, disabled states on busy buttons.

---

## 5. Error response conventions

All API errors return JSON with a human-readable `message`:

```json
{ "message": "Registration is not open for this program." }
```

Validation errors additionally include a field list:

```json
{
  "message": "Password must include at least one number.",
  "errors": [{ "field": "password", "message": "Password must include at least one number." }]
}
```

Status codes used: `200` OK, `201` Created, `400` Bad request (malformed JSON / wrong current password), `401` Not authenticated, `403` Forbidden (wrong role / not owner), `404` Not found (or hidden resource), `409` Conflict (duplicate, invalid status transition), `413` Payload too large, `422` Validation / business rule failure, `500` Unexpected server error.

The React client shows `err.response.data.message` when present and falls back to a generic friendly message — it never displays raw stack traces.

---

## 6. Testing architecture

- `server/tests/` uses **Vitest** with **Supertest** against the real Express app (`src/app.js`), a real Prisma client, and a **separate SQLite database** (`server/prisma/test.db`). Nothing is mocked.
- `tests/globalSetup.js` runs `prisma db push --force-reset` against `test.db` once per run.
- Each test file resets all tables and re-seeds a small, fixed dataset (`tests/helpers.js`) before every test, so tests are independent and order does not matter.
- Test files run sequentially (`fileParallelism: false`) because they share one SQLite file.
- `NODE_ENV=test` disables request logging and rate limiting and uses `BCRYPT_SALT_ROUNDS=4` to keep the suite fast.
- See `docs/TESTING.md` for the coverage map and results.

---

## 7. What is intentionally not built yet

The following appear in the product brief but are **not** implemented in this milestone; the UI marks two of them with an explicit "Not yet available" placeholder:

- Attendance tracking (manual, session-wise, QR) — R2/R3
- Certificates, verification pages, PDF generation — R3
- Institution calendar views — R2
- In-app notifications and email — R2
- Feedback, ratings, reports, CSV/PDF exports, analytics dashboards — R2/R3
- Training module (modules, trainers, assessments) and placement module — R2
- File/resource upload endpoints (multer is installed for the next module but no upload route exists yet)
- Additional roles (department coordinator, placement coordinator, external trainer, etc.) — R2
- Admin UI for managing users/categories beyond read-only overview and approvals — R2

No fake data is shown for these: the client either omits them or shows a page that states they are not available yet.
