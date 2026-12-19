import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import {
  app, request, prisma, resetDb, seedBase, login, auth, sampleProgram, createOpenProgram, futureDate,
} from './helpers.js'

let base
let adminToken
let facultyToken
let organiserToken
let facultyEceToken
let studentToken

beforeEach(async () => {
  await resetDb()
  base = await seedBase()
  adminToken = await login('admin@test.edu')
  facultyToken = await login('faculty@test.edu')
  organiserToken = await login('organiser@test.edu')
  facultyEceToken = await login('faculty.ece@test.edu')
  studentToken = await login('student@test.edu')
})

afterAll(async () => {
  await prisma.$disconnect()
})

const createDraft = async (overrides = {}, token = organiserToken) => {
  const res = await request(app)
    .post('/api/programs')
    .set(auth(token))
    .send(sampleProgram(base, overrides))
  return res
}

describe('POST /api/programs — creation and RBAC', () => {
  it('lets faculty/organisers create a Draft program for their own department with sessions', async () => {
    const res = await createDraft({
      sessions: [
        { title: 'Session one', session_date: futureDate(20), start_time: '10:00', end_time: '12:00', venue: 'Hall A' },
        { title: 'Session two', session_date: futureDate(21), start_time: '14:00', end_time: '16:00' },
      ],
    })

    expect(res.status).toBe(201)
    expect(res.body.program.status).toBe('Draft')
    expect(res.body.program.department_id).toBe(base.cse.id)
    expect(res.body.program.registered_count).toBe(0)
    expect(res.body.program.sessions_count).toBe(2)
    expect(res.body.program.sessions[0].title).toBe('Session one')

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'program.create', entity_id: res.body.program.id },
    })
    expect(audit).not.toBeNull()
  })

  it('rejects unauthenticated users and students', async () => {
    const anonymous = await request(app).post('/api/programs').send(sampleProgram(base))
    expect(anonymous.status).toBe(401)

    const student = await createDraft({}, studentToken)
    expect(student.status).toBe(403)
  })

  it("stops staff from creating programs for another department", async () => {
    const res = await createDraft({ department_id: base.ece.id }, facultyToken)
    expect(res.status).toBe(403)
    expect(res.body.message).toMatch(/own department/i)
  })

  it('allows an admin to create a program for any department', async () => {
    const res = await createDraft({ department_id: base.ece.id }, adminToken)
    expect(res.status).toBe(201)
    expect(res.body.program.department_id).toBe(base.ece.id)
  })

  it('validates required fields and formats', async () => {
    const cases = [
      [{ title: 'abc' }, 'title'],
      [{ description: 'too short' }, 'description'],
      [{ capacity: 0 }, 'capacity'],
      [{ format: 'Telepathy' }, 'format'],
      [{ category_id: 'no-such-category' }, 'category'],
      [{ registration_deadline: futureDate(25) }, 'deadline must be before'],
      [{ end_date: futureDate(19) }, 'End date cannot be before'],
      [{ sessions: [{ title: 'S1', session_date: futureDate(20), start_time: '12:00', end_time: '11:00' }] }, 'end time must be after'],
      [{ sessions: [{ title: '', session_date: futureDate(20), start_time: '10:00', end_time: '11:00' }] }, 'title'],
    ]

    for (const [overrides, expected] of cases) {
      const res = await createDraft(overrides)
      expect(res.status, JSON.stringify(overrides)).toBe(422)
      expect(res.body.message.toLowerCase(), JSON.stringify(overrides)).toContain(expected.toLowerCase())
    }
  })
})

describe('Program approval workflow', () => {
  it('runs Draft → Submitted → Registration open, with audit entries', async () => {
    const created = await createDraft()
    const id = created.body.program.id

    const submitted = await request(app).post(`/api/programs/${id}/submit`).set(auth(organiserToken))
    expect(submitted.status).toBe(200)
    expect(submitted.body.program.status).toBe('Submitted')

    const approved = await request(app)
      .post(`/api/programs/${id}/review`)
      .set(auth(adminToken))
      .send({ decision: 'approve' })
    expect(approved.status).toBe(200)
    expect(approved.body.program.status).toBe('Registration open')

    const actions = (await prisma.auditLog.findMany({ where: { entity_id: id } })).map((a) => a.action)
    expect(actions).toContain('program.submit')
    expect(actions).toContain('program.approve')
  })

  it('only lets the owner submit and only admins review', async () => {
    const created = await createDraft()
    const id = created.body.program.id

    const otherFaculty = await request(app).post(`/api/programs/${id}/submit`).set(auth(facultyEceToken))
    expect(otherFaculty.status).toBe(403)

    await request(app).post(`/api/programs/${id}/submit`).set(auth(organiserToken))

    const facultyReview = await request(app)
      .post(`/api/programs/${id}/review`).set(auth(facultyToken)).send({ decision: 'approve' })
    expect(facultyReview.status).toBe(403)

    const studentReview = await request(app)
      .post(`/api/programs/${id}/review`).set(auth(studentToken)).send({ decision: 'approve' })
    expect(studentReview.status).toBe(403)

    const anonymousReview = await request(app)
      .post(`/api/programs/${id}/review`).send({ decision: 'approve' })
    expect(anonymousReview.status).toBe(401)
  })

  it('cannot review a program that was not submitted', async () => {
    const created = await createDraft()
    const res = await request(app)
      .post(`/api/programs/${created.body.program.id}/review`)
      .set(auth(adminToken))
      .send({ decision: 'approve' })
    expect(res.status).toBe(409)
  })

  it('supports rejection with a note, then editing and resubmitting', async () => {
    const created = await createDraft()
    const id = created.body.program.id
    await request(app).post(`/api/programs/${id}/submit`).set(auth(organiserToken))

    const rejected = await request(app)
      .post(`/api/programs/${id}/review`)
      .set(auth(adminToken))
      .send({ decision: 'reject', note: 'Please add clear learning outcomes.' })
    expect(rejected.status).toBe(200)
    expect(rejected.body.program.status).toBe('Rejected')
    expect(rejected.body.program.review_note).toBe('Please add clear learning outcomes.')

    const edited = await request(app)
      .put(`/api/programs/${id}`)
      .set(auth(organiserToken))
      .send(sampleProgram(base, { title: 'Improved Workshop Title', learning_objectives: 'Learn things' }))
    expect(edited.status).toBe(200)
    expect(edited.body.program.title).toBe('Improved Workshop Title')

    const resubmitted = await request(app).post(`/api/programs/${id}/submit`).set(auth(organiserToken))
    expect(resubmitted.status).toBe(200)
    expect(resubmitted.body.program.status).toBe('Submitted')
    expect(resubmitted.body.program.review_note).toBeNull()
  })

  it('refuses to submit a draft whose start date is already in the past', async () => {
    const created = await createDraft({
      start_date: futureDate(-2),
      end_date: futureDate(-1),
      registration_deadline: futureDate(-3),
    })
    // Drafts may be prepared with past dates, but submission is blocked
    expect(created.status).toBe(201)
    const res = await request(app)
      .post(`/api/programs/${created.body.program.id}/submit`)
      .set(auth(organiserToken))
    expect(res.status).toBe(422)
    expect(res.body.message).toMatch(/future/i)
  })
})

describe('Editing and deleting programs', () => {
  it('only allows editing drafts/rejected programs by the owner (or admin)', async () => {
    const created = await createDraft()
    const id = created.body.program.id

    const otherFaculty = await request(app)
      .put(`/api/programs/${id}`).set(auth(facultyEceToken)).send(sampleProgram(base))
    expect(otherFaculty.status).toBe(403)

    const edited = await request(app)
      .put(`/api/programs/${id}`)
      .set(auth(organiserToken))
      .send(sampleProgram(base, {
        title: 'Edited Draft Title',
        sessions: [{ title: 'Only session', session_date: futureDate(21), start_time: '09:00', end_time: '10:00' }],
      }))
    expect(edited.status).toBe(200)
    expect(edited.body.program.title).toBe('Edited Draft Title')
    expect(edited.body.program.sessions_count).toBe(1)

    // Submit → now locked
    await request(app).post(`/api/programs/${id}/submit`).set(auth(organiserToken))
    const lockedEdit = await request(app)
      .put(`/api/programs/${id}`).set(auth(organiserToken)).send(sampleProgram(base))
    expect(lockedEdit.status).toBe(409)

    // Published → still locked, and cannot be deleted
    await request(app).post(`/api/programs/${id}/review`).set(auth(adminToken)).send({ decision: 'approve' })
    const publishedEdit = await request(app)
      .put(`/api/programs/${id}`).set(auth(organiserToken)).send(sampleProgram(base))
    expect(publishedEdit.status).toBe(409)

    const publishedDelete = await request(app)
      .delete(`/api/programs/${id}`).set(auth(organiserToken))
    expect(publishedDelete.status).toBe(409)
  })

  it('lets the owner delete a draft (sessions cascade) and blocks other users', async () => {
    const created = await createDraft({
      sessions: [{ title: 'S1', session_date: futureDate(20), start_time: '10:00', end_time: '11:00' }],
    })
    const id = created.body.program.id

    const otherUser = await request(app).delete(`/api/programs/${id}`).set(auth(facultyEceToken))
    expect(otherUser.status).toBe(403)

    const deleted = await request(app).delete(`/api/programs/${id}`).set(auth(organiserToken))
    expect(deleted.status).toBe(200)

    expect(await prisma.program.findUnique({ where: { id } })).toBeNull()
    expect(await prisma.session.count({ where: { program_id: id } })).toBe(0)
  })
})

describe('Public program visibility and filtering', () => {
  const insertProgram = (data) =>
    prisma.program.create({
      data: {
        description: 'A description long enough for the public listing.',
        format: 'On campus',
        capacity: 20,
        start_date: new Date(Date.now() + 40 * 864e5),
        category_id: base.workshops.id,
        department_id: base.cse.id,
        created_by: base.organiser.id,
        ...data,
      },
    })

  let programA, programB, programC, hiddenDraft, hiddenPending

  beforeEach(async () => {
    programA = await insertProgram({
      title: 'Alpha Robotics Workshop', format: 'Online', start_date: new Date(Date.now() + 30 * 864e5),
      status: 'Registration open',
    })
    programB = await insertProgram({
      title: 'Beta Technical Symposium', department_id: base.ece.id, category_id: base.technical.id,
      start_date: new Date(Date.now() + 10 * 864e5), status: 'Registration open',
      created_by: base.admin.id,
    })
    programC = await insertProgram({
      title: 'Gamma Hack Night', category_id: base.technical.id, format: 'Hybrid',
      start_date: new Date(Date.now() + 50 * 864e5), status: 'Registration closed',
    })
    hiddenDraft = await insertProgram({ title: 'Hidden Draft Workshop', status: 'Draft' })
    hiddenPending = await insertProgram({ title: 'Pending Symposium', status: 'Submitted' })

    // Make programA the most popular (add two registered rows with different students)
    const extra = await prisma.user.create({
      data: {
        email: 'extra@test.edu', full_name: 'Extra Student', role: 'student',
        password_hash: 'x', department_id: base.cse.id,
      },
    })
    await prisma.registration.createMany({
      data: [
        { program_id: programA.id, user_id: base.student.id, status: 'registered' },
        { program_id: programA.id, user_id: base.student2.id, status: 'registered' },
        { program_id: programC.id, user_id: extra.id, status: 'registered' },
        // Waitlisted rows must NOT count towards registered_count
        { program_id: programB.id, user_id: base.student3.id, status: 'waitlisted' },
      ],
    })
  })

  it('lists only published programs, sorted by start date by default, with registered counts', async () => {
    const res = await request(app).get('/api/programs')
    expect(res.status).toBe(200)
    const titles = res.body.programs.map((p) => p.title)
    expect(titles).toEqual(['Beta Technical Symposium', 'Alpha Robotics Workshop', 'Gamma Hack Night'])
    expect(titles).not.toContain('Hidden Draft Workshop')
    expect(titles).not.toContain('Pending Symposium')

    const alpha = res.body.programs.find((p) => p.id === programA.id)
    expect(alpha.registered_count).toBe(2)
    expect(alpha.category_name).toBe('Workshops & Training')
    expect(alpha.department_name).toBe('Computer Science and Engineering')

    const beta = res.body.programs.find((p) => p.id === programB.id)
    expect(beta.registered_count).toBe(0) // waitlisted does not count
  })

  it('filters by search, department, category, and format', async () => {
    const search = await request(app).get('/api/programs?search=robotics')
    expect(search.body.programs.map((p) => p.id)).toEqual([programA.id])

    const searchByDeptName = await request(app).get('/api/programs?search=Electronics')
    expect(searchByDeptName.body.programs.map((p) => p.id)).toEqual([programB.id])

    const byDept = await request(app).get(`/api/programs?department=${base.ece.id}`)
    expect(byDept.body.programs.map((p) => p.id)).toEqual([programB.id])

    const byCategory = await request(app).get(`/api/programs?category=${base.technical.id}`)
    expect(byCategory.body.programs.map((p) => p.id).sort()).toEqual([programB.id, programC.id].sort())

    const byFormat = await request(app).get('/api/programs?format=Hybrid')
    expect(byFormat.body.programs.map((p) => p.id)).toEqual([programC.id])
  })

  it('sorts by popularity when sort=popular', async () => {
    const res = await request(app).get('/api/programs?sort=popular')
    expect(res.body.programs[0].id).toBe(programA.id)
    expect(res.body.programs[1].id).toBe(programC.id)
    expect(res.body.programs[2].id).toBe(programB.id)
  })

  it('hides unpublished programs from anonymous users but shows them to the owner and admins', async () => {
    const anon = await request(app).get(`/api/programs/${hiddenDraft.id}`)
    expect(anon.status).toBe(404)

    const student = await request(app).get(`/api/programs/${hiddenDraft.id}`).set(auth(studentToken))
    expect(student.status).toBe(404)

    const owner = await request(app).get(`/api/programs/${hiddenDraft.id}`).set(auth(organiserToken))
    expect(owner.status).toBe(200)
    expect(owner.body.program.status).toBe('Draft')

    const admin = await request(app).get(`/api/programs/${hiddenPending.id}`).set(auth(adminToken))
    expect(admin.status).toBe(200)

    const published = await request(app).get(`/api/programs/${programA.id}`)
    expect(published.status).toBe(200)
    expect(published.body.program.registered_count).toBe(2)
  })

  it('GET /api/programs/my returns only the signed-in staff member’s own programs', async () => {
    const organiserRes = await request(app).get('/api/programs/my').set(auth(organiserToken))
    expect(organiserRes.status).toBe(200)
    const ids = organiserRes.body.programs.map((p) => p.id)
    expect(ids).toContain(hiddenDraft.id)
    expect(ids).not.toContain(programB.id) // created by admin

    const studentRes = await request(app).get('/api/programs/my').set(auth(studentToken))
    expect(studentRes.status).toBe(403)
  })

  it('createOpenProgram helper produces a publicly visible open program', async () => {
    const program = await createOpenProgram(base, { title: 'Helper Created Program', capacity: 3 })
    expect(program.status).toBe('Registration open')
    const res = await request(app).get(`/api/programs/${program.id}`)
    expect(res.status).toBe(200)
  })
})
