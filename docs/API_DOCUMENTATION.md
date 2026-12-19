# CampusConnect — API Documentation

Base URL (development): `http://localhost:5000/api`
The Vite dev server proxies `/api` to this address, so client code can call `/api/...` directly.

All request and response bodies are JSON. Authenticated routes expect:

```
Authorization: Bearer <token>
```

A `<token>` is returned by `POST /auth/register` and `POST /auth/login`. It is a signed JWT valid for `JWT_EXPIRES_IN` (default 7 days).

---

## 1. Conventions

### Error format

```json
{ "message": "Human-readable explanation." }
```

Validation failures (`422`) also list fields:

```json
{
  "message": "Password must include at least one number.",
  "errors": [{ "field": "password", "message": "Password must include at least one number." }]
}
```

| Status | Meaning |
|--------|---------|
| `200` | OK |
| `201` | Created |
| `400` | Bad request (malformed JSON, wrong current password) |
| `401` | Missing/invalid/expired token, or bad login |
| `403` | Signed in, but role or ownership is not allowed |
| `404` | Resource not found (also used for programs hidden from the caller) |
| `409` | Conflict — duplicate or invalid status transition |
| `413` | Body too large |
| `422` | Validation or business-rule failure |
| `500` | Unexpected server error |

### Public user object

```json
{
  "id": "clx…",
  "email": "student@campus.edu",
  "full_name": "Priya Sharma",
  "role": "student",
  "department_id": "clx…",
  "academic_year": 3,
  "is_active": true,
  "created_at": "2026-12-18T10:00:00.000Z",
  "department": { "id": "clx…", "name": "Computer Science and Engineering", "code": "CSE" }
}
```

`password_hash` is **never** included in any response.

### Program object

```json
{
  "id": "clx…",
  "title": "Full-Stack Web Development Bootcamp",
  "description": "A hands-on six-week bootcamp…",
  "format": "Hybrid",
  "venue": "Lab 302, CSE Block",
  "start_date": "2027-01-07T09:00:00.000Z",
  "end_date": "2027-01-27T09:00:00.000Z",
  "registration_deadline": "2027-01-02T23:59:00.000Z",
  "capacity": 40,
  "status": "Registration open",
  "learning_objectives": "…",
  "prerequisites": "…",
  "eligibility": "…",
  "trainer_name": "Rahul Verma",
  "contact_details": "organiser@campus.edu",
  "review_note": null,
  "category_id": "clx…",
  "department_id": "clx…",
  "created_by": "clx…",
  "reviewed_by": "clx…",
  "created_at": "…",
  "updated_at": "…",
  "category_name": "Workshops & Training",
  "department_name": "Computer Science and Engineering",
  "department_code": "CSE",
  "creator_name": "Rahul Verma",
  "sessions_count": 3,
  "registered_count": 1,
  "sessions": [
    {
      "id": "clx…",
      "title": "Web foundations & tooling",
      "session_date": "2027-01-07T09:00:00.000Z",
      "start_time": "10:00",
      "end_time": "12:30",
      "venue": "Lab 302",
      "trainer_name": "Rahul Verma"
    }
  ]
}
```

`registered_count` counts only registrations with status `registered`; waitlisted and cancelled rows are excluded. `category_name`, `department_name`, `department_code`, `creator_name`, `sessions_count` and `sessions` are always shaped the same way whether the program is returned alone or in a list.

---

## 2. Health

### `GET /api/health`

No auth. Returns `{ "status": "ok", "service": "CampusConnect API", "time": "…" }`.

---

## 3. Authentication — `/api/auth`

| Method | Path | Auth | Purpose |
|--------|------|------|---------|
| POST | `/register` | Public | Create an account |
| POST | `/login` | Public | Sign in |
| GET | `/me` | Any signed-in user | Current user |
| PUT | `/profile` | Any signed-in user | Update own name / department / year |
| PUT | `/password` | Any signed-in user | Change own password |

Both `POST` routes are rate-limited (100 requests per 15 minutes per IP; disabled during tests).

### `POST /api/auth/register`

Self-registration can create `student` (default), `faculty`, or `organiser` accounts — **never `admin`**.

Request:

```json
{
  "full_name": "Priya Sharma",
  "email": "priya@campus.edu",
  "password": "Campus@2026",
  "role": "student",
  "department_id": "clx…",
  "academic_year": 3
}
```

Rules: `full_name` 2–100 chars; valid email (trimmed and lower-cased); `password` 8–72 chars with at least one letter and one number; `role` one of the three allowed values; `department_id` must exist if given; `academic_year` 1–6 and kept only for students.

Response `201`:

```json
{
  "token": "eyJhbGciOi…",
  "user": { "id": "clx…", "email": "priya@campus.edu", "role": "student", "department": { … } }
}
```

Errors: `409` email already exists; `422` validation failure or unknown department.

### `POST /api/auth/login`

Request: `{ "email": "priya@campus.edu", "password": "Campus@2026" }`

Response `200`: `{ "token": "…", "user": { … } }`

Errors: `401` — the same generic message (`Invalid email or password.`) for an unknown email and a wrong password; `403` for a deactivated account. Failed attempts are written to the audit log (with the attempted email for unknown accounts).

### `GET /api/auth/me`

Response `200`: `{ "user": { … } }`. The user is re-read from the database on each request, so role/department changes appear immediately.

### `PUT /api/auth/profile`

Request (all fields optional, at least the ones you want changed):

```json
{ "full_name": "Priya S.", "department_id": "clx…", "academic_year": 4 }
```

`role`, `email`, and `is_active` are **not** accepted — they are ignored even if sent. Send `department_id: null` or `""` to clear the department. Response `200`: `{ "user": { … } }`. Errors: `401`, `422`.

### `PUT /api/auth/password`

Request: `{ "current_password": "Campus@2026", "new_password": "NewCampus@2027" }`

The new password follows the same strength rules and must differ from the current one. Response `200`: `{ "message": "Password updated successfully." }`.

Errors: `400` wrong current password; `422` weak/reused new password.

---

## 4. Departments — `/api/departments` (public)

### `GET /api/departments`

Response `200`:

```json
{
  "departments": [
    {
      "id": "clx…", "name": "Computer Science and Engineering", "code": "CSE",
      "description": "…", "head_name": "Dr. S. Ranganathan",
      "created_at": "…", "updated_at": "…",
      "faculty_count": 2, "student_count": 5, "program_count": 4
    }
  ]
}
```

`program_count` counts only published programs.

### `GET /api/departments/:id`

Response `200`: `{ "department": { …same fields plus counts… } }`. `404` if not found.

---

## 5. Categories — `/api/categories` (public)

### `GET /api/categories`

Response `200`: `{ "categories": [{ "id", "name", "description", "created_at" }] }`, sorted by name.

---

## 6. Programs — `/api/programs`

| Method | Path | Auth / roles | Purpose |
|--------|------|--------------|---------|
| GET | `/` | Public | Browse published programs |
| GET | `/my` | faculty, organiser, admin | Programs owned by the caller |
| GET | `/:id` | Public / optional | Open a program |
| POST | `/` | faculty, organiser, admin | Create a draft |
| PUT | `/:id` | Owner or admin (faculty/organiser/admin) | Edit draft/rejected program |
| DELETE | `/:id` | Owner or admin (faculty/organiser/admin) | Delete draft/rejected program |
| POST | `/:id/submit` | Owner (faculty/organiser/admin) | Send for admin review |
| POST | `/:id/review` | admin | Approve or reject a submitted program |

### `GET /api/programs`

Query parameters (all optional):

| Parameter | Values | Effect |
|-----------|--------|--------|
| `search` | text | Case-insensitive substring match on title, description, category name, department name |
| `department` | department id | Filter by department |
| `category` | category id | Filter by category |
| `format` | `On campus` \| `Online` \| `Hybrid` | Filter by format |
| `sort` | `upcoming` (default) \| `recent` \| `popular` | Start date ascending / newest created / most registered first |

Only programs with status `Registration open`, `Registration closed`, `Ongoing`, or `Completed` are returned. Response `200`: `{ "programs": [ … ] }`.

Example: `GET /api/programs?search=python&format=Hybrid&sort=upcoming`

### `GET /api/programs/my`

Requires a faculty, organiser, or admin token. Returns all programs created by the caller in any status, newest first. Response `200`: `{ "programs": [ … ] }`. Students get `403`.

### `GET /api/programs/:id`

Published programs are visible to anyone. Unpublished programs (`Draft`, `Submitted`, `Rejected`, `Cancelled`) return `404` unless the caller is the owner, an admin, or a student who already holds a registration row for it.

Response `200`: `{ "program": { … } }`.

### `POST /api/programs`

Roles: `faculty`, `organiser`, `admin`. Creates a program in `Draft` status.

Request:

```json
{
  "title": "Python for Data Science Workshop",
  "description": "A weekend workshop introducing Python for data analysis…",
  "category_id": "clx…",
  "department_id": "clx…",
  "format": "Hybrid",
  "venue": "AI Lab, Block C",
  "start_date": "2027-01-17T09:00:00.000Z",
  "end_date": "2027-01-18T09:00:00.000Z",
  "registration_deadline": "2027-01-12T23:59:00.000Z",
  "capacity": 60,
  "learning_objectives": "…",
  "prerequisites": "…",
  "eligibility": "Open to all students.",
  "trainer_name": "Dr. Kavya Menon",
  "contact_details": "faculty.aids@campus.edu",
  "sessions": [
    {
      "title": "Python & pandas basics",
      "session_date": "2027-01-17T09:00:00.000Z",
      "start_time": "10:00",
      "end_time": "13:00",
      "venue": "AI Lab, Block C",
      "trainer_name": "Dr. Kavya Menon"
    }
  ]
}
```

Field rules:

| Field | Rule |
|-------|------|
| `title` | Required, 5–150 chars |
| `description` | Required, 10–5000 chars |
| `category_id` | Required, must exist |
| `department_id` | Required, must exist. Non-admin staff must match their own `user.department_id` (else `403`) |
| `format` | Optional, default `On campus`; one of `On campus`, `Online`, `Hybrid` |
| `start_date` | Required ISO 8601 date |
| `end_date` | Optional ISO 8601; must not be before `start_date` |
| `registration_deadline` | Optional ISO 8601; must be **before** `start_date` |
| `capacity` | Required integer, 1–100,000 |
| `venue`, `learning_objectives`, `prerequisites`, `eligibility`, `trainer_name`, `contact_details` | Optional text with per-field length limits |
| `sessions` | Optional array (max 100). Each needs `title`, `session_date`, `start_time`/`end_time` in `HH:mm` with end after start; optional `venue`, `trainer_name` |

Response `201`: `{ "program": { … } }`.

Errors: `401`, `403` (student / other department), `422` (any rule above).

> Drafts may temporarily hold past dates (useful when copying an older program), but submission checks that dates are in the future.

### `PUT /api/programs/:id`

Same body and rules as `POST`. Only the owner (or an admin) may edit, and only while the status is `Draft` or `Rejected` — otherwise `409`. The submitted `sessions` list **replaces** the existing sessions in a transaction (send `[]` or omit to remove all sessions).

Response `200`: `{ "program": { … } }`.

### `DELETE /api/programs/:id`

Owner or admin only; only `Draft` or `Rejected` programs (else `409`). Sessions and registrations cascade-delete with the program. Response `200`: `{ "message": "Program deleted." }`.

### `POST /api/programs/:id/submit`

Owner only (admin cannot submit someone else's draft). Allowed only from `Draft` or `Rejected` (`409` otherwise). Requires `start_date` in the future, and if present, `registration_deadline` in the future (`422`). Sets status to `Submitted` and clears `review_note`, `reviewed_by`.

Response `200`: `{ "program": { … } }`.

### `POST /api/programs/:id/review`

Admin only. Request: `{ "decision": "approve" }` or `{ "decision": "reject", "note": "Please add clear learning outcomes." }` (`note` optional, max 500 chars).

- Only programs in `Submitted` can be reviewed (`409` otherwise).
- `approve` → `Registration open`, or `Registration closed` if the registration deadline has already passed.
- `reject` → `Rejected`; the note is stored in `review_note`.

Response `200`: `{ "program": { … } }`.

---

## 7. Registrations — `/api/registrations`

| Method | Path | Auth / roles | Purpose |
|--------|------|--------------|---------|
| POST | `/` | student | Register for a program |
| GET | `/my` | student | Caller's active registrations |
| GET | `/program/:programId` | Any signed-in user | Caller's registration for one program (or `null`) |
| DELETE | `/:id` | Owner or admin | Cancel a registration |

### `POST /api/registrations`

Request: `{ "program_id": "clx…" }`

Rules checked inside a transaction:

1. Program exists (`404`).
2. Status is `Registration open`, deadline not passed, and `start_date` in the future (`409` with a specific message).
3. No existing `registered`/`waitlisted` row for this student (`409`).
4. If `count(registered) >= capacity` → new row is `waitlisted`; otherwise `registered`.
5. If a `cancelled` row already exists for this student+program it is reused (status reset, `cancelled_at = null`).

Response `201`:

```json
{
  "registration": {
    "id": "clx…",
    "program_id": "clx…",
    "status": "registered",
    "created_at": "…"
  }
}
```

`status` may be `"waitlisted"` when the program is full.

Errors: `401`, `403` (non-student role), `404`, `409`.

### `GET /api/registrations/my`

Returns the caller's active (`registered` or `waitlisted`) registrations with program info, newest first:

```json
{
  "registrations": [
    {
      "id": "clx…",
      "program_id": "clx…",
      "status": "registered",
      "created_at": "…",
      "program_title": "Full-Stack Web Development Bootcamp",
      "start_date": "…",
      "end_date": "…",
      "format": "Hybrid",
      "venue": "Lab 302, CSE Block",
      "program_status": "Registration open",
      "category_name": "Workshops & Training",
      "department_name": "Computer Science and Engineering"
    }
  ]
}
```

Students only (`403` for other roles).

### `GET /api/registrations/program/:programId`

Any signed-in user. Returns `{ "registration": { "id", "program_id", "status", "created_at" } }` for the caller, or `{ "registration": null }` if none exists or it was cancelled. Used by the program details page to show "Register" vs "Cancel registration".

### `DELETE /api/registrations/:id`

Owner or admin (`403` otherwise). Not allowed once the program has started (`409`), or if already cancelled (`409`).

Behaviour:

- Sets the row to `cancelled` with `cancelled_at`.
- If the cancelled row was `registered`, promotes the earliest `waitlisted` row for the same program (by `created_at`) to `registered` in the same transaction.
- Response `200`: `{ "message": "Registration cancelled." | "Registration cancelled. A waitlisted student has been promoted.", "promoted_registration_id": "clx…" | null }`.

---

## 8. Admin — `/api/admin`

Every route here requires `authenticate` + `authorize('admin')`: `401` without a token, `403` for any non-admin role.

### `GET /api/admin/overview`

```json
{
  "stats": {
    "users": 8,
    "students": 2,
    "faculty": 3,
    "organisers": 2,
    "admins": 1,
    "departments": 12,
    "live_programs": 4,
    "pending_programs": 1,
    "registrations": 1
  },
  "pending_programs": [
    {
      "id": "clx…",
      "title": "Research Paper Writing Clinic",
      "description": "…",
      "start_date": "…",
      "capacity": 50,
      "format": "On campus",
      "venue": "Seminar Hall, CSE Block",
      "created_at": "…",
      "creator_name": "Dr. Meera Krishnan",
      "department_name": "Computer Science and Engineering",
      "category_name": "Research & Innovation"
    }
  ]
}
```

`live_programs` counts published-status programs; `pending_programs` counts `Submitted` programs; `registrations` counts active (`registered` + `waitlisted`) rows. `pending_programs` lists `Submitted` programs oldest-updated first, ready for `POST /api/programs/:id/review`.

### `GET /api/admin/users`

Response `200`: `{ "users": [ …public user objects… ] }`, newest first. No password hashes.

---

## 9. Not yet available

The following endpoints do **not** exist yet and are planned for later releases; calling them returns `404`:

| Area | Planned release |
|------|-----------------|
| Admin management of users (create/deactivate/change role) and categories | R2 |
| Program status transitions (close registration, mark ongoing/completed/cancelled) | R2 |
| Attendance (manual, session-wise, QR) | R2 / R3 |
| Certificates + public verification | R3 |
| Notifications, announcements, institution calendar | R2 |
| File uploads/resources | R2 |
| Feedback, reports, analytics exports | R2 / R3 |

The React client shows `Not yet available` placeholder pages for calendar, notifications, and certificates. `POST /api/contact` for the help form is not implemented — that form is explicitly labelled a front-end demo.
