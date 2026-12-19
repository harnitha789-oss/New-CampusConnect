import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import bcrypt from 'bcryptjs'
import {
  app, request, prisma, resetDb, seedBase, login, auth, createOpenProgram, PASSWORD,
} from './helpers.js'

let base
let organiserToken
let adminToken
let facultyToken
let studentToken
let student2Token
let student3Token

beforeEach(async () => {
  await resetDb()
  base = await seedBase()
  organiserToken = await login('organiser@test.edu')
  adminToken = await login('admin@test.edu')
  facultyToken = await login('faculty@test.edu')
  studentToken = await login('student@test.edu')
  student2Token = await login('student2@test.edu')
  student3Token = await login('student3@test.edu')
})

afterAll(async () => {
  await prisma.$disconnect()
})

const register = (programId, token) =>
  request(app).post('/api/registrations').set(auth(token)).send({ program_id: programId })

const makeExtraStudent = async (email) => {
  const user = await prisma.user.create({
    data: {
      email, full_name: 'Extra Student', role: 'student',
      password_hash: await bcrypt.hash(PASSWORD, 4), department_id: base.cse.id,
    },
  })
  const token = await login(email)
  return { user, token }
}

describe('POST /api/registrations', () => {
  it('lets a student register for an open program and records an audit log', async () => {
    const program = await createOpenProgram(base, { capacity: 2 })

    const res = await register(program.id, studentToken)
    expect(res.status).toBe(201)
    expect(res.body.registration.status).toBe('registered')
    expect(res.body.registration.program_id).toBe(program.id)

    const view = await request(app).get(`/api/programs/${program.id}`)
    expect(view.body.program.registered_count).toBe(1)

    const mine = await request(app).get('/api/registrations/my').set(auth(studentToken))
    expect(mine.status).toBe(200)
    expect(mine.body.registrations).toHaveLength(1)
    expect(mine.body.registrations[0]).toMatchObject({
      program_id: program.id,
      status: 'registered',
      program_title: program.title,
    })

    const audit = await prisma.auditLog.findFirst({ where: { action: 'registration.create' } })
    expect(audit).not.toBeNull()
  })

  it('requires a student account', async () => {
    const program = await createOpenProgram(base)

    const anonymous = await request(app).post('/api/registrations').send({ program_id: program.id })
    expect(anonymous.status).toBe(401)

    expect((await register(program.id, facultyToken)).status).toBe(403)
    expect((await register(program.id, organiserToken)).status).toBe(403)
    expect((await register(program.id, adminToken)).status).toBe(403)
  })

  it('rejects duplicate registrations', async () => {
    const program = await createOpenProgram(base, { capacity: 5 })
    expect((await register(program.id, studentToken)).status).toBe(201)

    const duplicate = await register(program.id, studentToken)
    expect(duplicate.status).toBe(409)
    expect(duplicate.body.message).toMatch(/already registered/i)

    expect(await prisma.registration.count({ where: { program_id: program.id } })).toBe(1)
  })

  it('returns 404 for a program that does not exist', async () => {
    const res = await register('no-such-program', studentToken)
    expect(res.status).toBe(404)
  })

  it('rejects registrations when the program is not open, the deadline passed, or it already started', async () => {
    const draftProgram = await prisma.program.create({
      data: {
        title: 'Draft Program For Registration Test',
        description: 'A long enough description for validation.',
        category_id: base.workshops.id, department_id: base.cse.id, created_by: base.organiser.id,
        start_date: new Date(Date.now() + 10 * 864e5), capacity: 10, status: 'Draft',
      },
    })
    expect((await register(draftProgram.id, studentToken)).status).toBe(409)

    const program = await createOpenProgram(base, { capacity: 5 })

    await prisma.program.update({
      where: { id: program.id },
      data: { registration_deadline: new Date(Date.now() - 864e5) },
    })
    const expired = await register(program.id, studentToken)
    expect(expired.status).toBe(409)
    expect(expired.body.message).toMatch(/deadline/i)

    // Reset deadline, then simulate the program having already started
    await prisma.program.update({
      where: { id: program.id },
      data: { registration_deadline: new Date(Date.now() + 5 * 864e5), start_date: new Date(Date.now() - 864e5) },
    })
    const started = await register(program.id, studentToken)
    expect(started.status).toBe(409)
    expect(started.body.message).toMatch(/already started/i)

    // Closed program
    await prisma.program.update({
      where: { id: program.id },
      data: { start_date: new Date(Date.now() + 10 * 864e5), status: 'Registration closed' },
    })
    expect((await register(program.id, studentToken)).status).toBe(409)
  })
})

describe('Capacity and waitlist', () => {
  it('puts students on the waitlist once capacity is reached', async () => {
    const program = await createOpenProgram(base, { capacity: 2 })

    expect((await register(program.id, studentToken)).body.registration.status).toBe('registered')
    expect((await register(program.id, student2Token)).body.registration.status).toBe('registered')

    const third = await register(program.id, student3Token)
    expect(third.status).toBe(201)
    expect(third.body.registration.status).toBe('waitlisted')

    const view = await request(app).get(`/api/programs/${program.id}`)
    expect(view.body.program.registered_count).toBe(2) // waitlisted does not count

    const waitlistedAgain = await register(program.id, student3Token)
    expect(waitlistedAgain.status).toBe(409)
    expect(waitlistedAgain.body.message).toMatch(/waitlist/i)

    const mine = await request(app).get('/api/registrations/my').set(auth(student3Token))
    expect(mine.body.registrations[0].status).toBe('waitlisted')
  })

  it('promotes the earliest waitlisted student when a registered student cancels', async () => {
    const program = await createOpenProgram(base, { capacity: 2 })
    const { user: student4, token: student4Token } = await makeExtraStudent('student4@test.edu')

    const first = await register(program.id, studentToken)
    await register(program.id, student2Token)
    const waitlisted3 = await register(program.id, student3Token)
    const waitlisted4 = await register(program.id, student4Token)

    expect(waitlisted3.body.registration.status).toBe('waitlisted')
    expect(waitlisted4.body.registration.status).toBe('waitlisted')

    // Make student4 unambiguously earlier in the queue
    await prisma.registration.update({
      where: { id: waitlisted4.body.registration.id },
      data: { created_at: new Date(Date.now() - 60_000) },
    })
    await prisma.registration.update({
      where: { id: waitlisted3.body.registration.id },
      data: { created_at: new Date() },
    })

    const cancelled = await request(app)
      .delete(`/api/registrations/${first.body.registration.id}`)
      .set(auth(studentToken))
    expect(cancelled.status).toBe(200)
    expect(cancelled.body.promoted_registration_id).toBe(waitlisted4.body.registration.id)

    const promoted = await prisma.registration.findUnique({ where: { id: waitlisted4.body.registration.id } })
    const stillWaiting = await prisma.registration.findUnique({ where: { id: waitlisted3.body.registration.id } })
    expect(promoted.status).toBe('registered')
    expect(stillWaiting.status).toBe('waitlisted')
    expect(student4.email).toBe('student4@test.edu')
  })

  it('does not promote anyone when a waitlisted student cancels', async () => {
    const program = await createOpenProgram(base, { capacity: 1 })
    const first = await register(program.id, studentToken)
    const second = await register(program.id, student2Token)
    expect(second.body.registration.status).toBe('waitlisted')

    const res = await request(app)
      .delete(`/api/registrations/${second.body.registration.id}`)
      .set(auth(student2Token))
    expect(res.status).toBe(200)
    expect(res.body.promoted_registration_id).toBeNull()

    const firstRow = await prisma.registration.findUnique({ where: { id: first.body.registration.id } })
    expect(firstRow.status).toBe('registered')
  })
})

describe('Cancelling registrations', () => {
  it('lets a student cancel their own registration and allows re-registering', async () => {
    const program = await createOpenProgram(base, { capacity: 2 })
    const first = await register(program.id, studentToken)

    const cancelled = await request(app)
      .delete(`/api/registrations/${first.body.registration.id}`)
      .set(auth(studentToken))
    expect(cancelled.status).toBe(200)

    const mine = await request(app).get('/api/registrations/my').set(auth(studentToken))
    expect(mine.body.registrations).toHaveLength(0)

    const again = await register(program.id, studentToken)
    expect(again.status).toBe(201)
    expect(again.body.registration.status).toBe('registered')

    // The same row is reused — no duplicate rows for the same student + program
    expect(await prisma.registration.count({ where: { program_id: program.id, user_id: base.student.id } })).toBe(1)
  })

  it('blocks cancelling someone else’s registration, except for admins', async () => {
    const program = await createOpenProgram(base, { capacity: 5 })
    const first = await register(program.id, studentToken)

    const otherStudent = await request(app)
      .delete(`/api/registrations/${first.body.registration.id}`)
      .set(auth(student2Token))
    expect(otherStudent.status).toBe(403)

    const faculty = await request(app)
      .delete(`/api/registrations/${first.body.registration.id}`)
      .set(auth(facultyToken))
    expect(faculty.status).toBe(403)

    const admin = await request(app)
      .delete(`/api/registrations/${first.body.registration.id}`)
      .set(auth(adminToken))
    expect(admin.status).toBe(200)
  })

  it('rejects cancelling twice, cancelling after start, and cancelling unknown ids', async () => {
    const program = await createOpenProgram(base, { capacity: 5 })
    const first = await register(program.id, studentToken)

    await request(app).delete(`/api/registrations/${first.body.registration.id}`).set(auth(studentToken))
    const twice = await request(app)
      .delete(`/api/registrations/${first.body.registration.id}`)
      .set(auth(studentToken))
    expect(twice.status).toBe(409)

    const second = await register(program.id, student2Token)
    await prisma.program.update({ where: { id: program.id }, data: { start_date: new Date(Date.now() - 1000) } })
    const afterStart = await request(app)
      .delete(`/api/registrations/${second.body.registration.id}`)
      .set(auth(student2Token))
    expect(afterStart.status).toBe(409)

    const unknown = await request(app).delete('/api/registrations/nope').set(auth(studentToken))
    expect(unknown.status).toBe(404)
  })

  it('GET /api/registrations/program/:programId returns the caller’s registration or null', async () => {
    const program = await createOpenProgram(base, { capacity: 5 })

    const before = await request(app).get(`/api/registrations/program/${program.id}`).set(auth(studentToken))
    expect(before.status).toBe(200)
    expect(before.body.registration).toBeNull()

    const created = await register(program.id, studentToken)
    const after = await request(app).get(`/api/registrations/program/${program.id}`).set(auth(studentToken))
    expect(after.body.registration.id).toBe(created.body.registration.id)
    expect(after.body.registration.status).toBe('registered')

    // A different student still sees null
    const other = await request(app).get(`/api/registrations/program/${program.id}`).set(auth(student2Token))
    expect(other.body.registration).toBeNull()
  })
})
