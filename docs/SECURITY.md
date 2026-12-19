# CampusConnect — Security

This document describes the security controls that are **actually implemented in the current code**, how they work, and which gaps remain for later releases. Nothing here is aspirational unless it is listed under "Planned / not yet implemented".

---

## 1. Summary

| Requirement | Status | Where |
|-------------|--------|-------|
| Password hashing (bcrypt) | ✅ Implemented | `server/src/routes/auth.js`, `server/prisma/seed.js`, `server/tests/helpers.js` |
| JWT authentication | ✅ Implemented | `server/src/utils/jwt.js`, `server/src/middleware/auth.js` |
| Server-side role-based access control | ✅ Implemented | `authorize(...)` on every sensitive route |
| Ownership checks | ✅ Implemented | Programs, registrations |
| Input validation | ✅ Implemented | `server/src/validators/*` + `middleware/validate.js` |
| Prevent mass assignment | ✅ Implemented | Handlers build explicit field lists |
| SQL injection protection | ✅ Implemented | Prisma parameterised queries; no raw SQL anywhere |
| HTTP security headers | ✅ Implemented | `helmet()` in `app.js` |
| Restricted CORS | ✅ Implemented | `cors({ origin: env.clientUrl })` |
| Body size limit | ✅ Implemented | `express.json({ limit: '100kb' })` |
| Rate limiting on auth | ✅ Implemented | `express-rate-limit` on `/api/auth` |
| No secrets in API responses | ✅ Implemented | `USER_PUBLIC_SELECT`; `password_hash` never selected |
| Audit logging | ✅ Implemented | `server/src/utils/audit.js`, `AuditLog` table |
| File-upload validation (type/size) | ⏳ Not yet — no upload endpoint exists in this release | `multer` is installed for the next module only |
| Token invalidation on password change | ⚠️ Gap | See §7 |

---

## 2. Password storage

- Passwords are hashed with **bcryptjs** using a per-password random salt, cost factor 12 by default (`BCRYPT_SALT_ROUNDS`), before storage. The plain-text password is never written to the database or logs.
- Seeds and tests use the same hashing path. Tests lower `BCRYPT_SALT_ROUNDS` to `4` for speed only; production config must keep a high cost.
- Password policy is enforced server-side with `express-validator`: 8–72 characters, at least one letter and one number. (The 72-character cap matches bcrypt's effective input limit.)
- Password change requires the **current password** and rejects reusing it.
- `password_hash` is excluded from every query that feeds an API response through the shared `USER_PUBLIC_SELECT` object. Admin user lists and `/auth/me` use the same selector.

> **Why bcryptjs?** It is pure JavaScript, needs no native compiler, and produces standard `$2a$`/`$2b$` bcrypt hashes. A native `bcrypt` or `argon2` package is a drop-in upgrade if throughput becomes important.

---

## 3. Authentication (JWT)

- On register/login the server signs a token: payload `{ sub: userId, role }`, signed with `JWT_SECRET`, expiring after `JWT_EXPIRES_IN` (default `7d`).
- `JWT_SECRET` is a required environment variable; the server refuses to start without it (`config/env.js`). The value committed in `.env.example` is a placeholder — replace it before any real deployment. `.env` is git-ignored.
- Every protected request goes through `authenticate`:
  1. Reads `Authorization: Bearer <token>`.
  2. Verifies signature and expiry (`401` on failure).
  3. **Re-loads the user from the database** and checks `is_active`. Deactivating an account or deleting it takes effect on the very next request, even while an old token is still unexpired.
  4. Stores the fresh database record on `req.user`.
- **The JWT's `role` claim is never used for authorization.** `authorize(...roles)` checks `req.user.role`, which came from the database. A user whose role is changed cannot use an old token to keep old permissions.
- **Generic login errors:** an unknown email and a wrong password both return `401 { message: "Invalid email or password." }`, so the API does not confirm whether an email exists. Failed attempts are audit-logged.
- **Deactivated accounts** receive `403` on login and `401` on any token-protected route.
- **Self-registration is restricted:** `role` must be `student`, `faculty`, or `organiser`. Attempts to register as `admin` (or any other value) fail validation with `422`. Admin accounts come only from the seed script (and, later, admin promotion).

### Client-side storage

The React client stores the token in `localStorage` under `cc_token`. This is a common SPA pattern but is readable by any script running on the page, so a successful XSS attack could exfiltrate it. Mitigations in place: React escapes rendered content by default, no `dangerouslySetInnerHTML` is used, and the API never reflects unsanitised input as HTML. An httpOnly-cookie + CSRF-token design is the recommended hardening step for production (see §7).

---

## 4. Role-based access control (server-side)

Authorization is declared on each route, not just hidden in the UI (the `ProtectedRoute` component is only a UX convenience; editing client state reveals an empty page whose API calls fail with `403`).

| Capability | student | faculty | organiser | admin |
|------------|:-------:|:-------:|:---------:|:-----:|
| Browse published programs/departments/categories | ✅ | ✅ | ✅ | ✅ |
| Register / cancel own registration | ✅ | ❌ | ❌ | ❌ (can cancel any registration) |
| View own registrations | ✅ | ❌ | ❌ | ❌ |
| Create programs (own department only) | ❌ | ✅ | ✅ | ✅ (any department) |
| Edit / delete own programs in Draft or Rejected | ❌ | ✅ | ✅ | ✅ (any draft/rejected) |
| Submit own draft for review | ❌ | ✅ | ✅ | ✅ (own) |
| Approve / reject submitted programs | ❌ | ❌ | ❌ | ✅ |
| Admin overview & user directory | ❌ | ❌ | ❌ | ✅ |
| View any program regardless of status | ❌ (published or already-registered only) | owner only | owner only | ✅ |

Enforcement details:

- `router.use(authenticate, authorize('admin'))` covers every admin endpoint.
- Program edits/deletes check `existing.created_by === req.user.id || req.user.role === 'admin'`.
- Submissions check the owner only.
- Registration cancellation allows the owner or an admin; anyone else gets `403`.
- Unpublished programs return **`404` (not `403`)** to the public so their existence is not disclosed.

---

## 5. Input validation and mass-assignment protection

- Each endpoint declares validation chains in `server/src/validators/` using **express-validator** (types, whitespace trimming, length bounds, ranges, enum membership, ISO-8601 dates, `HH:mm` time format, array size limits). `validate` turns failures into `422` with field-level messages.
- Business rules that need multiple fields or database lookups are checked again in the handler (end ≥ start, deadline < start, session end > session start, referenced department/category exists, department ownership, capacity).
- Handlers **never spread `req.body` into Prisma**. Each one builds an explicit object from named fields. For example `PUT /api/auth/profile` only reads `full_name`, `department_id`, `academic_year` — sending `role: "admin"` or `is_active: true` is silently ignored (covered by a test).
- Unknown query-string parameters (e.g. `?sort=<garbage>`) are whitelisted by comparison and ignored/defaulted; they are never interpolated into SQL.
- `express.json` is capped at 100 kb and malformed JSON returns `400`.

---

## 6. Injection, headers, CORS, and rate limiting

- **SQL injection:** all database access goes through Prisma Client, which sends parameterised queries. There is no `$queryRaw`/`$executeRaw` and no string-built SQL anywhere in the codebase.
- **HTTP headers:** `helmet()` sets sensible defaults (X-Content-Type-Options, X-Frame-Options/frameguard, Referrer-Policy, HSTS when served over HTTPS, etc.). `x-powered-by` is disabled.
- **CORS:** only `CLIENT_URL` (default `http://localhost:5173`) is allowed as an origin, with only the methods and headers the API needs. Requests from other origins are rejected by the browser's CORS policy.
- **Rate limiting:** `/api/auth/*` is limited to 100 requests per 15 minutes per IP to slow credential stuffing and registration spam. The limiter uses in-memory storage (fine for a single process); a shared Redis store would be needed behind multiple instances.
- **Error handling:** the central `errorHandler` maps known Prisma/body-parser errors to safe status codes and returns a generic `500` message for anything else. Stack traces and internal messages are only written to server logs (and suppressed in tests).

---

## 7. Audit logging

`logAudit()` writes an `AuditLog` row (actor, action, entity type/id, JSON details, IP, timestamp) for:

- `auth.register`, `auth.login`, `auth.login_failed` (including the attempted email for unknown accounts), `auth.profile_update`, `auth.password_change`
- `program.create`, `program.update`, `program.delete`, `program.submit`, `program.approve`, `program.reject`
- `registration.create` (records whether the result was `registered` or `waitlisted`), `registration.cancel` (records the previous status and the promoted registration id)

Audit writes never break the main request: failures are caught and logged to the console. There is **no admin UI for viewing audit logs yet** (planned for R2); for now they are inspectable with `npx prisma studio` or SQL.

---

## 8. Known gaps and production hardening checklist

| Gap | Risk | Recommended action |
|-----|------|--------------------|
| JWTs stay valid after a password change (no revocation list) | A stolen token works until it expires (up to 7 days) | Shorten `JWT_EXPIRES_IN`, add a `token_version` column bumped on password change, or use refresh tokens with rotation |
| Token in `localStorage` | XSS could steal it | Move to httpOnly, Secure, SameSite cookies + CSRF token; add a Content-Security-Policy |
| Demo credentials in README / seed | Anyone can log in as admin on a deployed demo | Never seed demo accounts in production; delete or change the passwords |
| No account lockout | Rate limit slows but does not stop distributed guessing | Add per-account throttling and alerting on `auth.login_failed` spikes |
| Rate limiter is in-memory | Resets on restart; not shared across instances | Use a persistent store (e.g. rate-limit-redis) when scaling |
| SQLite single-writer | Concurrency limits | Migrate to MySQL/PostgreSQL for production |
| No refresh-token rotation / logout server-side | Logout only clears the client copy | Add short-lived access tokens + revocable refresh tokens |
| No HTTPS termination in code | Tokens sent in clear over HTTP locally | Deploy behind HTTPS; keep HSTS on |
| Session tokens are not bound to a device | — | Optional: store jti and a sessions table |
| Audit log is append-only by convention | A DB admin could alter it | Restrict DB access; ship logs to a write-once store in production |
| No admin user-management endpoints yet | Cannot deactivate a user without DB access | Planned for R2 (admin user management) |
| File upload validation not yet built | `multer` is installed but unused | When uploads are added: validate MIME type + magic bytes, size limit, randomized stored filename, store outside web root, never trust the original name |

---

## 9. Reporting a security issue

This is a learning/development project. For any real deployment, set up a private security contact and do not disclose issues publicly before they are fixed.
