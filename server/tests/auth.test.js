import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import bcrypt from 'bcryptjs'
import {
  app, request, prisma, resetDb, seedBase, login, auth, PASSWORD,
} from './helpers.js'

let base
let facultyToken
let studentToken

beforeEach(async () => {
  await resetDb()
  base = await seedBase()
  facultyToken = await login('faculty@test.edu')
  studentToken = await login('student@test.edu')
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('POST /api/auth/register', () => {
  const validPayload = () => ({
    full_name: 'New Student',
    email: 'New.Student@Example.com',
    password: 'Secret123',
    role: 'student',
    department_id: base.cse.id,
    academic_year: 2,
  })

  it('creates an account, hashes the password, and returns a token without the hash', async () => {
    const res = await request(app).post('/api/auth/register').send(validPayload())

    expect(res.status).toBe(201)
    expect(res.body.token).toBeTruthy()
    expect(res.body.user.email).toBe('new.student@example.com')
    expect(res.body.user.role).toBe('student')
    expect(res.body.user.academic_year).toBe(2)
    expect(res.body.user.password_hash).toBeUndefined()

    const stored = await prisma.user.findUnique({ where: { email: 'new.student@example.com' } })
    expect(stored.password_hash).not.toBe('Secret123')
    expect(stored.password_hash.startsWith('$2')).toBe(true) // bcrypt hash
    expect(await bcrypt.compare('Secret123', stored.password_hash)).toBe(true)

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'auth.register', entity_id: res.body.user.id },
    })
    expect(audit).not.toBeNull()
  })

  it('never allows self-registration as an admin', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload(), role: 'admin' })

    expect(res.status).toBe(422)
    expect(await prisma.user.findFirst({ where: { role: 'admin', email: 'new.student@example.com' } })).toBeNull()
  })

  it('rejects duplicate emails regardless of letter case', async () => {
    const first = await request(app).post('/api/auth/register').send(validPayload())
    expect(first.status).toBe(201)

    const second = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload(), email: 'NEW.STUDENT@example.com' })

    expect(second.status).toBe(409)
    expect(second.body.message).toMatch(/already exists/i)
  })

  it.each([
    ['too short', 'Ab1'],
    ['letters only', 'onlyletters'],
    ['numbers only', '12345678'],
  ])('rejects weak passwords (%s)', async (_label, password) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload(), password })

    expect(res.status).toBe(422)
  })

  it('rejects an unknown department and an invalid email', async () => {
    const badDept = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload(), department_id: 'does-not-exist' })
    expect(badDept.status).toBe(422)

    const badEmail = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload(), email: 'not-an-email' })
    expect(badEmail.status).toBe(422)
  })

  it('does not keep an academic year for non-student roles', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...validPayload(), role: 'faculty', academic_year: 3 })

    expect(res.status).toBe(201)
    expect(res.body.user.role).toBe('faculty')
    expect(res.body.user.academic_year).toBeNull()
  })
})

describe('POST /api/auth/login', () => {
  it('logs in with valid credentials and returns user + token', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'FACULTY@test.edu', password: PASSWORD })

    expect(res.status).toBe(200)
    expect(res.body.token).toBeTruthy()
    expect(res.body.user.email).toBe('faculty@test.edu')
    expect(res.body.user.role).toBe('faculty')
    expect(res.body.user.password_hash).toBeUndefined()
  })

  it('gives the same generic error for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@test.edu', password: 'WrongPass123' })
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.edu', password: PASSWORD })

    expect(wrongPassword.status).toBe(401)
    expect(unknownEmail.status).toBe(401)
    expect(wrongPassword.body.message).toBe('Invalid email or password.')
    expect(unknownEmail.body.message).toBe(wrongPassword.body.message)

    const failedAudit = await prisma.auditLog.findFirst({ where: { action: 'auth.login_failed' } })
    expect(failedAudit).not.toBeNull()
  })

  it('blocks deactivated accounts', async () => {
    await prisma.user.update({ where: { id: base.student.id }, data: { is_active: false } })
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@test.edu', password: PASSWORD })

    expect(res.status).toBe(403)
  })
})

describe('Authentication middleware', () => {
  it('GET /api/auth/me requires a valid token', async () => {
    const noToken = await request(app).get('/api/auth/me')
    expect(noToken.status).toBe(401)

    const badToken = await request(app).get('/api/auth/me').set(auth('not.a.real.token'))
    expect(badToken.status).toBe(401)

    const ok = await request(app).get('/api/auth/me').set(auth(studentToken))
    expect(ok.status).toBe(200)
    expect(ok.body.user.id).toBe(base.student.id)
    expect(ok.body.user.department.code).toBe('CSE')
    expect(ok.body.user.password_hash).toBeUndefined()
  })

  it('rejects a previously valid token once the account is deactivated', async () => {
    await prisma.user.update({ where: { id: base.student.id }, data: { is_active: false } })
    const res = await request(app).get('/api/auth/me').set(auth(studentToken))
    expect(res.status).toBe(401)
  })
})

describe('PUT /api/auth/profile', () => {
  it('updates name, department, and year but ignores attempted role changes', async () => {
    const res = await request(app)
      .put('/api/auth/profile')
      .set(auth(studentToken))
      .send({
        full_name: 'Student Renamed',
        department_id: base.ece.id,
        academic_year: 4,
        role: 'admin', // must be ignored
      })

    expect(res.status).toBe(200)
    expect(res.body.user.full_name).toBe('Student Renamed')
    expect(res.body.user.department_id).toBe(base.ece.id)
    expect(res.body.user.academic_year).toBe(4)
    expect(res.body.user.role).toBe('student')

    const stored = await prisma.user.findUnique({ where: { id: base.student.id } })
    expect(stored.role).toBe('student')
  })

  it('rejects an unknown department', async () => {
    const res = await request(app)
      .put('/api/auth/profile')
      .set(auth(studentToken))
      .send({ department_id: 'missing-dept' })
    expect(res.status).toBe(422)
  })

  it('requires authentication', async () => {
    const res = await request(app).put('/api/auth/profile').send({ full_name: 'Nobody' })
    expect(res.status).toBe(401)
  })
})

describe('PUT /api/auth/password', () => {
  it('changes the password after verifying the current one', async () => {
    const wrongCurrent = await request(app)
      .put('/api/auth/password')
      .set(auth(studentToken))
      .send({ current_password: 'WrongPass123', new_password: 'NewSecret456' })
    expect(wrongCurrent.status).toBe(400)

    const ok = await request(app)
      .put('/api/auth/password')
      .set(auth(studentToken))
      .send({ current_password: PASSWORD, new_password: 'NewSecret456' })
    expect(ok.status).toBe(200)

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@test.edu', password: PASSWORD })
    expect(oldLogin.status).toBe(401)

    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'student@test.edu', password: 'NewSecret456' })
    expect(newLogin.status).toBe(200)
  })

  it('rejects a weak or reused new password', async () => {
    const weak = await request(app)
      .put('/api/auth/password')
      .set(auth(studentToken))
      .send({ current_password: PASSWORD, new_password: 'short' })
    expect(weak.status).toBe(422)

    const reused = await request(app)
      .put('/api/auth/password')
      .set(auth(studentToken))
      .send({ current_password: PASSWORD, new_password: PASSWORD })
    expect(reused.status).toBe(422)
  })
})
