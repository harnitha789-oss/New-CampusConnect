import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import {
  app, request, prisma, resetDb, seedBase, login, auth, sampleProgram, createOpenProgram,
} from './helpers.js'

let base
let adminToken
let facultyToken
let organiserToken
let studentToken

beforeEach(async () => {
  await resetDb()
  base = await seedBase()
  adminToken = await login('admin@test.edu')
  facultyToken = await login('faculty@test.edu')
  organiserToken = await login('organiser@test.edu')
  studentToken = await login('student@test.edu')
})

afterAll(async () => {
  await prisma.$disconnect()
})

describe('Admin access control', () => {
  it('only lets admins call /api/admin/*', async () => {
    expect((await request(app).get('/api/admin/overview')).status).toBe(401)
    expect((await request(app).get('/api/admin/users')).status).toBe(401)

    expect((await request(app).get('/api/admin/overview').set(auth(studentToken))).status).toBe(403)
    expect((await request(app).get('/api/admin/overview').set(auth(facultyToken))).status).toBe(403)
    expect((await request(app).get('/api/admin/overview').set(auth(organiserToken))).status).toBe(403)
    expect((await request(app).get('/api/admin/users').set(auth(facultyToken))).status).toBe(403)

    expect((await request(app).get('/api/admin/overview').set(auth(adminToken))).status).toBe(200)
  })
})

describe('GET /api/admin/overview', () => {
  it('returns accurate institution-wide statistics', async () => {
    const res = await request(app).get('/api/admin/overview').set(auth(adminToken))
    expect(res.status).toBe(200)
    expect(res.body.stats).toMatchObject({
      users: 7,
      students: 3,
      faculty: 2,
      organisers: 1,
      admins: 1,
      departments: 2,
      live_programs: 0,
      pending_programs: 0,
      registrations: 0,
    })
    expect(res.body.pending_programs).toEqual([])
  })

  it('lists submitted programs for review and updates the numbers after approval and registration', async () => {
    // Organiser creates + submits a program
    const created = await request(app)
      .post('/api/programs')
      .set(auth(organiserToken))
      .send(sampleProgram(base, { title: 'Program Waiting For Approval' }))
    const programId = created.body.program.id
    await request(app).post(`/api/programs/${programId}/submit`).set(auth(organiserToken))

    const pending = await request(app).get('/api/admin/overview').set(auth(adminToken))
    expect(pending.body.stats.pending_programs).toBe(1)
    expect(pending.body.pending_programs).toHaveLength(1)
    expect(pending.body.pending_programs[0]).toMatchObject({
      id: programId,
      title: 'Program Waiting For Approval',
      creator_name: 'Organiser CSE',
      department_name: 'Computer Science and Engineering',
      category_name: 'Workshops & Training',
    })

    // Approve it, then a student registers
    await request(app)
      .post(`/api/programs/${programId}/review`)
      .set(auth(adminToken))
      .send({ decision: 'approve' })
    await request(app)
      .post('/api/registrations')
      .set(auth(studentToken))
      .send({ program_id: programId })

    const after = await request(app).get('/api/admin/overview').set(auth(adminToken))
    expect(after.body.stats.pending_programs).toBe(0)
    expect(after.body.stats.live_programs).toBe(1)
    expect(after.body.stats.registrations).toBe(1)
    expect(after.body.pending_programs).toEqual([])
  })
})

describe('GET /api/admin/users', () => {
  it('lists users without password hashes, including their department', async () => {
    const res = await request(app).get('/api/admin/users').set(auth(adminToken))
    expect(res.status).toBe(200)
    expect(res.body.users).toHaveLength(7)

    for (const user of res.body.users) {
      expect(user.password_hash).toBeUndefined()
      expect(user.email).toBeTruthy()
      expect(user.role).toBeTruthy()
    }

    const student = res.body.users.find((u) => u.email === 'student@test.edu')
    expect(student.department).toEqual({ id: base.cse.id, name: 'Computer Science and Engineering', code: 'CSE' })
  })
})

describe('Audit trail', () => {
  it('records key actions with the acting user', async () => {
    await createOpenProgram(base, { title: 'Audited Program' })
    const student = await prisma.user.findUnique({ where: { email: 'student@test.edu' } })
    const program = await prisma.program.findFirst({ where: { title: 'Audited Program' } })

    await request(app).post('/api/registrations').set(auth(studentToken)).send({ program_id: program.id })

    const logs = await prisma.auditLog.findMany({ orderBy: { created_at: 'asc' } })
    const actions = logs.map((l) => l.action)
    expect(actions).toContain('program.create')
    expect(actions).toContain('program.submit')
    expect(actions).toContain('program.approve')
    expect(actions).toContain('registration.create')

    const registrationLog = logs.find((l) => l.action === 'registration.create')
    expect(registrationLog.user_id).toBe(student.id)
    expect(JSON.parse(registrationLog.details)).toMatchObject({ program_id: program.id, status: 'registered' })
  })
})
