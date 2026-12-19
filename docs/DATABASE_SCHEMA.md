# CampusConnect — Database Schema

CampusConnect uses **Prisma ORM 6** with **SQLite** for development. The schema lives in `server/prisma/schema.prisma`; migrations live in `server/prisma/migrations/`. The models use only portable column types so the datasource can be switched to MySQL or PostgreSQL later without changing route code (see the last section).

---

## 1. Entity-relationship diagram

```mermaid
erDiagram
    Department ||--o{ User : "has members"
    Department ||--o{ Program : "offers"
    Category   ||--o{ Program : "classifies"
    User       ||--o{ Program : "creates (created_by)"
    User       ||--o{ Program : "reviews (reviewed_by)"
    Program    ||--o{ Session : "has sessions"
    Program    ||--o{ Registration : "receives"
    User       ||--o{ Registration : "makes"
    User       ||--o{ AuditLog : "triggers"

    Department {
        string id PK
        string name UK
        string code UK
        string description
        string head_name
        datetime created_at
        datetime updated_at
    }

    User {
        string id PK
        string email UK
        string password_hash
        string full_name
        string role "student|faculty|organiser|admin"
        bool is_active
        int academic_year "nullable, students only"
        string department_id FK "nullable"
        datetime created_at
        datetime updated_at
    }

    Category {
        string id PK
        string name UK
        string description
        datetime created_at
    }

    Program {
        string id PK
        string title
        string description
        string format "On campus|Online|Hybrid"
        string venue "nullable"
        datetime start_date
        datetime end_date "nullable"
        datetime registration_deadline "nullable"
        int capacity
        string status
        string learning_objectives "nullable"
        string prerequisites "nullable"
        string eligibility "nullable"
        string trainer_name "nullable"
        string contact_details "nullable"
        string review_note "nullable"
        string category_id FK
        string department_id FK
        string created_by FK
        string reviewed_by FK "nullable"
        datetime created_at
        datetime updated_at
    }

    Session {
        string id PK
        string program_id FK
        string title
        datetime session_date
        string start_time "HH:mm"
        string end_time "HH:mm"
        string venue "nullable"
        string trainer_name "nullable"
        datetime created_at
    }

    Registration {
        string id PK
        string program_id FK
        string user_id FK
        string status "registered|waitlisted|cancelled"
        datetime cancelled_at "nullable"
        datetime created_at
        datetime updated_at
    }

    AuditLog {
        string id PK
        string user_id FK "nullable"
        string action
        string entity_type "nullable"
        string entity_id "nullable"
        string details "nullable"
        string ip_address "nullable"
        datetime created_at
    }
```

---

## 2. Tables in detail

### 2.1 `Department`

Academic or administrative departments that own programs and employ staff/students.

| Column | Type | Notes |
|--------|------|-------|
| `id` | TEXT (cuid) | Primary key |
| `name` | TEXT | **Unique**, e.g. `Computer Science and Engineering` |
| `code` | TEXT | **Unique** short code, e.g. `CSE` |
| `description` | TEXT nullable | Directory summary |
| `head_name` | TEXT nullable | Shown on the department page |
| `created_at`, `updated_at` | DATETIME | Automatic timestamps |

### 2.2 `User`

One row per account. All roles share the table and are distinguished by `role`.

| Column | Type | Notes |
|--------|------|-------|
| `id` | TEXT (cuid) | Primary key |
| `email` | TEXT | **Unique**, stored lower-cased |
| `password_hash` | TEXT | bcrypt hash — never returned by any API response |
| `full_name` | TEXT | Display name |
| `role` | TEXT | `student`, `faculty`, `organiser`, or `admin` (default `student`) |
| `is_active` | BOOLEAN | Deactivated accounts cannot log in or use existing tokens |
| `academic_year` | INTEGER nullable | Only set for students (1–6) |
| `department_id` | TEXT nullable FK → `Department.id` | `ON DELETE SET NULL` |
| `created_at`, `updated_at` | DATETIME | Automatic timestamps |

Indexes: `department_id`, `role`.

> **Why a string instead of a database enum?** SQLite does not support enums, and roles/statuses are expected to grow in later releases. Validation is done in the API layer, and adding a new role is a validator change rather than a migration.

### 2.3 `Category`

Administrator-managed activity categories (`Technical Events`, `Workshops & Training`, `Hackathons & Coding`, `Placement & Career`, `Cultural & Arts`, `Sports & Fitness`, `Research & Innovation`, `Community Service`, `Faculty Development`).

| Column | Type | Notes |
|--------|------|-------|
| `id` | TEXT (cuid) | Primary key |
| `name` | TEXT | **Unique** |
| `description` | TEXT nullable | |
| `created_at` | DATETIME | |

### 2.4 `Program`

The central entity: an event, workshop, training programme, symposium, etc.

| Column | Type | Notes |
|--------|------|-------|
| `id` | TEXT (cuid) | Primary key |
| `title` | TEXT | 5–150 characters |
| `description` | TEXT | 10–5000 characters |
| `format` | TEXT | `On campus` (default), `Online`, or `Hybrid` |
| `venue` | TEXT nullable | Main venue |
| `start_date` | DATETIME | Required |
| `end_date` | DATETIME nullable | Must be ≥ `start_date` |
| `registration_deadline` | DATETIME nullable | Must be before `start_date` |
| `capacity` | INTEGER | 1–100,000 |
| `status` | TEXT | See lifecycle below; default `Draft` |
| `learning_objectives`, `prerequisites`, `eligibility`, `trainer_name`, `contact_details` | TEXT nullable | Displayed on program details |
| `review_note` | TEXT nullable | Admin's note on approval/rejection |
| `category_id` | TEXT FK → `Category.id` | Required |
| `department_id` | TEXT FK → `Department.id` | Required |
| `created_by` | TEXT FK → `User.id` | Owner (faculty/organiser/admin) |
| `reviewed_by` | TEXT nullable FK → `User.id` | Admin who last reviewed; `ON DELETE SET NULL` |
| `created_at`, `updated_at` | DATETIME | |

Indexes: `status`, `department_id`, `category_id`, `created_by`, `start_date`.

**Derived fields (computed, not stored):** `registered_count` (active `registered` registrations), `sessions_count`, `category_name`, `department_name`, `creator_name`. Because they are computed on read they never drift out of sync.

**Status lifecycle:**

```
Draft ──submit──▶ Submitted ──approve (deadline future)──▶ Registration open
                     │
                     ├──approve (deadline already passed)──▶ Registration closed
                     └──reject + note──▶ Rejected ──edit/submit──▶ Submitted

Later releases: Registration open → Registration closed → Ongoing → Completed / Cancelled
```

### 2.5 `Session`

One timed sitting inside a program (1 program → many sessions).

| Column | Type | Notes |
|--------|------|-------|
| `id` | TEXT (cuid) | Primary key |
| `program_id` | TEXT FK → `Program.id` | **ON DELETE CASCADE** |
| `title` | TEXT | 1–150 characters |
| `session_date` | DATETIME | |
| `start_time`, `end_time` | TEXT | `HH:mm` 24-hour strings; end must be after start |
| `venue` | TEXT nullable | |
| `trainer_name` | TEXT nullable | |
| `created_at` | DATETIME | |

Index: `program_id`. On program update, sessions are replaced inside a transaction (`deleteMany` + create), so the sessions always match what the owner last saved.

### 2.6 `Registration`

Links a student to a program. One row per (program, student).

| Column | Type | Notes |
|--------|------|-------|
| `id` | TEXT (cuid) | Primary key |
| `program_id` | TEXT FK → `Program.id` | **ON DELETE CASCADE** |
| `user_id` | TEXT FK → `User.id` | **ON DELETE CASCADE** |
| `status` | TEXT | `registered`, `waitlisted`, or `cancelled` |
| `cancelled_at` | DATETIME nullable | Set when cancelled; cleared when re-registering |
| `created_at` | DATETIME | Used for waitlist order (earliest first) |
| `updated_at` | DATETIME | |

Constraints and indexes:

- `@@unique([program_id, user_id])` — a student cannot hold two rows for one program. Cancelling then re-registering reuses the same row.
- `@@index([user_id])`, `@@index([program_id, status])`.

**Capacity rule:** a new registration becomes `waitlisted` when the number of `registered` rows for that program is already ≥ `capacity`. Cancelling a `registered` row promotes the earliest `waitlisted` row (by `created_at`) to `registered` in the same transaction.

### 2.7 `AuditLog`

Append-only trail of security-relevant actions.

| Column | Type | Notes |
|--------|------|-------|
| `id` | TEXT (cuid) | Primary key |
| `user_id` | TEXT nullable FK → `User.id` | Actor; `ON DELETE SET NULL` |
| `action` | TEXT | e.g. `auth.login`, `program.approve`, `registration.cancel` |
| `entity_type` | TEXT nullable | `user`, `program`, `registration` |
| `entity_id` | TEXT nullable | ID of the affected record |
| `details` | TEXT nullable | JSON-encoded extra context |
| `ip_address` | TEXT nullable | Request IP |
| `created_at` | DATETIME | |

Indexes: `user_id`, `created_at`.

**Actions recorded in this release:** `auth.register`, `auth.login`, `auth.login_failed`, `auth.profile_update`, `auth.password_change`, `program.create`, `program.update`, `program.delete`, `program.submit`, `program.approve`, `program.reject`, `registration.create`, `registration.cancel`.

---

## 3. Seed data

`server/prisma/seed.js` is idempotent (safe to run repeatedly) and creates:

- 12 departments: CSE, IT, AI&DS, ECE, EEE, MECH, CIVIL, MBA, COMM, S&H, PLACE, PES
- 9 categories
- 8 demo users (see the README for demo credentials — local development only)
- 6 programs: 4 `Registration open` (Full-Stack Bootcamp, National Technical Symposium, Placement Preparation Series, Python for Data Science), 1 `Submitted` (Research Paper Writing Clinic — appears in the admin approval queue), 1 `Draft` (Robotics Club Open House)
- 1 demo registration (student → Full-Stack Bootcamp)

---

## 4. Migrations

| Migration | Purpose |
|-----------|---------|
| `migrations/<timestamp>_init` | Creates all seven tables, unique constraints and indexes |

Common commands (run inside `server/`):

```bash
npx prisma migrate dev      # create + apply a migration in development
npx prisma migrate deploy   # apply pending migrations in production
npx prisma db seed          # seed demo data
npx prisma studio           # browse the database in a GUI
```

`prisma migrate reset --force` drops and recreates the database, then re-runs the seed (destructive — only for local development). The automated tests use a separate file, `prisma/test.db`, and never touch `dev.db`.

---

## 5. Switching to MySQL later

1. In `server/prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "mysql"`.
2. In `server/.env`, set e.g. `DATABASE_URL="mysql://campus:secret@localhost:3306/campusconnect"`.
3. Delete the SQLite migrations folder and run `npx prisma migrate dev --name init_mysql` (SQLite and MySQL migration SQL differ).
4. Run `npm run db:seed`.

Prisma query code, the Express routes, and the React client need no changes. Before production, revisit the notes in `docs/SECURITY.md` (token invalidation, secrets management, HTTPS, rate limiting).
