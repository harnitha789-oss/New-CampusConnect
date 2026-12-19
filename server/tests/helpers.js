import request from 'supertest'
import bcrypt from 'bcryptjs'
import app from '../src/app.js'
import prisma from '../src/lib/prisma.js'

export { app, prisma, request }

export const PASSWORD = 'Password123'

export const auth = (token) => ({ Authorization: `Bearer ${token}` })

export const futureDate = (days) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()

/** Empty every table (children first so foreign keys stay happy). */
export const resetDb = async () => {
  await prisma.auditLog.deleteMany()
  await prisma.registration.deleteMany()
  await prisma.session.deleteMany()
  await prisma.program.deleteMany()
  await prisma.user.deleteMany()
  await prisma.category.deleteMany()
  await prisma.department.deleteMany()
}

/** Create a small, predictable set of departments, categories and users. */
export const seedBase = async () => {
  const [cse, ece] = await Promise.all([
    prisma.department.create({ data: { name: 'Computer Science and Engineering', code: 'CSE' } }),
    prisma.department.create({ data: { name: 'Electronics and Communication Engineering', code: 'ECE' } }),
  ])

  const [workshops, technical] = await Promise.all([
    prisma.category.create({ data: { name: 'Workshops & Training' } }),
    prisma.category.create({ data: { name: 'Technical Events' } }),
  ])

  const hash = await bcrypt.hash(PASSWORD, 4)
  const makeUser = (data) =>
    prisma.user.create({ data: { password_hash: hash, ...data } })

  const admin = await makeUser({ email: 'admin@test.edu', full_name: 'Admin User', role: 'admin' })
  const faculty = await makeUser({
    email: 'faculty@test.edu', full_name: 'Faculty CSE', role: 'faculty', department_id: cse.id,
  })
  const facultyEce = await makeUser({
    email: 'faculty.ece@test.edu', full_name: 'Faculty ECE', role: 'faculty', department_id: ece.id,
  })
  const organiser = await makeUser({
    email: 'organiser@test.edu', full_name: 'Organiser CSE', role: 'organiser', department_id: cse.id,
  })
  const student = await makeUser({
    email: 'student@test.edu', full_name: 'Student One', role: 'student', department_id: cse.id, academic_year: 2,
  })
  const student2 = await makeUser({
    email: 'student2@test.edu', full_name: 'Student Two', role: 'student', department_id: cse.id, academic_year: 3,
  })
  const student3 = await makeUser({
    email: 'student3@test.edu', full_name: 'Student Three', role: 'student', department_id: cse.id, academic_year: 1,
  })

  return {
    cse, ece, workshops, technical,
    admin, faculty, facultyEce, organiser,
    student, student2, student3,
  }
}

/** Log a seeded user in through the real API and return their JWT. */
export const login = async (email, password = PASSWORD) => {
  const res = await request(app).post('/api/auth/login').send({ email, password })
  if (res.status !== 200) {
    throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`)
  }
  return res.body.token
}

/** Valid program payload. Pass overrides to change specific fields. */
export const sampleProgram = (base, overrides = {}) => ({
  title: 'Test Workshop on Testing',
  description: 'A detailed description of the test workshop used by the test suite.',
  category_id: base.workshops.id,
  department_id: base.cse.id,
  format: 'On campus',
  venue: 'Hall A',
  start_date: futureDate(20),
  end_date: futureDate(22),
  registration_deadline: futureDate(10),
  capacity: 2,
  ...overrides,
})

/**
 * Create a program as a staff user and move it to "Registration open"
 * using the real create → submit → approve workflow.
 */
export const createOpenProgram = async (base, overrides = {}) => {
  const organiserToken = await login('organiser@test.edu')
  const adminToken = await login('admin@test.edu')

  const created = await request(app)
    .post('/api/programs')
    .set(auth(organiserToken))
    .send(sampleProgram(base, overrides))
  if (created.status !== 201) {
    throw new Error(`create program failed: ${created.status} ${JSON.stringify(created.body)}`)
  }

  const submitted = await request(app)
    .post(`/api/programs/${created.body.program.id}/submit`)
    .set(auth(organiserToken))
  if (submitted.status !== 200) {
    throw new Error(`submit program failed: ${submitted.status} ${JSON.stringify(submitted.body)}`)
  }

  const approved = await request(app)
    .post(`/api/programs/${created.body.program.id}/review`)
    .set(auth(adminToken))
    .send({ decision: 'approve' })
  if (approved.status !== 200) {
    throw new Error(`approve program failed: ${approved.status} ${JSON.stringify(approved.body)}`)
  }

  return approved.body.program
}
