import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { programRules, reviewRules } from '../validators/program.js'
import {
  PUBLISHED_STATUSES,
  EDITABLE_STATUSES,
  PROGRAM_INCLUDE,
  toProgramResponse,
  toProgramResponses,
} from '../utils/programs.js'
import { logAudit } from '../utils/audit.js'

const router = Router()
const STAFF_ROLES = ['faculty', 'organiser', 'admin']

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const toDate = (value) => (value ? new Date(value) : null)

const mapSessions = (sessions) =>
  (sessions || []).map((s) => ({
    title: s.title,
    session_date: new Date(s.session_date),
    start_time: s.start_time,
    end_time: s.end_time,
    venue: s.venue || null,
    trainer_name: s.trainer_name || null,
  }))

// Business rules that need more than one field at once.
const validateProgramLogic = (data) => {
  const start = new Date(data.start_date)
  const end = data.end_date ? new Date(data.end_date) : null
  const deadline = data.registration_deadline ? new Date(data.registration_deadline) : null

  if (end && end < start) return 'End date cannot be before the start date.'
  if (deadline && deadline >= start) return 'Registration deadline must be before the program start date.'

  const sessions = data.sessions || []
  for (let i = 0; i < sessions.length; i++) {
    if (sessions[i].end_time <= sessions[i].start_time) {
      return `Session ${i + 1}: end time must be after the start time.`
    }
  }
  return null
}

const validateReferences = async (data, user, existing = null) => {
  const [category, department] = await Promise.all([
    prisma.category.findUnique({ where: { id: data.category_id } }),
    prisma.department.findUnique({ where: { id: data.department_id } }),
  ])

  if (!category) return { error: 'Selected category does not exist.' }
  if (!department) return { error: 'Selected department does not exist.' }

  // Non-admins can only create/manage programs for their own department.
  if (user.role !== 'admin') {
    if (!user.department_id || user.department_id !== department.id) {
      return { error: 'You can only create programs for your own department.', status: 403 }
    }
    if (existing && existing.department_id !== department.id) {
      return { error: 'You can only manage programs for your own department.', status: 403 }
    }
  }

  return { category, department }
}

const buildProgramFields = (data) => ({
  title: data.title,
  description: data.description,
  category_id: data.category_id,
  department_id: data.department_id,
  format: data.format || 'On campus',
  venue: data.venue || null,
  start_date: new Date(data.start_date),
  end_date: toDate(data.end_date),
  registration_deadline: toDate(data.registration_deadline),
  capacity: data.capacity,
  learning_objectives: data.learning_objectives || null,
  prerequisites: data.prerequisites || null,
  eligibility: data.eligibility || null,
  trainer_name: data.trainer_name || null,
  contact_details: data.contact_details || null,
})

// ---------------------------------------------------------------------------
// Public / read routes
// ---------------------------------------------------------------------------

// GET /api/programs?search=&department=&category=&format=&sort=
router.get('/', async (req, res, next) => {
  try {
    const { search, department, category, format, sort = 'upcoming' } = req.query

    const where = { status: { in: PUBLISHED_STATUSES } }
    if (department) where.department_id = String(department)
    if (category) where.category_id = String(category)
    if (format) where.format = String(format)

    const searchTerm = typeof search === 'string' ? search.trim() : ''
    if (searchTerm) {
      where.OR = [
        { title: { contains: searchTerm } },
        { description: { contains: searchTerm } },
        { category: { name: { contains: searchTerm } } },
        { department: { name: { contains: searchTerm } } },
      ]
    }

    const orderBy = sort === 'recent' ? { created_at: 'desc' } : { start_date: 'asc' }

    const programs = await prisma.program.findMany({
      where,
      include: PROGRAM_INCLUDE,
      orderBy,
    })

    let shaped = await toProgramResponses(programs)
    if (sort === 'popular') {
      shaped = shaped.sort((a, b) => b.registered_count - a.registered_count)
    }

    res.json({ programs: shaped })
  } catch (err) {
    next(err)
  }
})

// GET /api/programs/my — programs owned by the signed-in staff member
router.get('/my', authenticate, authorize(...STAFF_ROLES), async (req, res, next) => {
  try {
    const programs = await prisma.program.findMany({
      where: { created_by: req.user.id },
      include: PROGRAM_INCLUDE,
      orderBy: { created_at: 'desc' },
    })
    res.json({ programs: await toProgramResponses(programs) })
  } catch (err) {
    next(err)
  }
})

// GET /api/programs/:id — public only for published programs; drafts visible to owner/admin
router.get('/:id', optionalAuthenticate, async (req, res, next) => {
  try {
    const program = await prisma.program.findUnique({
      where: { id: req.params.id },
      include: PROGRAM_INCLUDE,
    })
    if (!program) {
      return res.status(404).json({ message: 'Program not found.' })
    }

    const isPublished = PUBLISHED_STATUSES.includes(program.status)
    const isOwner = Boolean(req.user && req.user.id === program.created_by)
    const isAdmin = req.user?.role === 'admin'

    if (!isPublished && !isOwner && !isAdmin) {
      // A student who already registered may still open the program page
      const existingRegistration = req.user
        ? await prisma.registration.findUnique({
            where: { program_id_user_id: { program_id: program.id, user_id: req.user.id } },
            select: { id: true },
          })
        : null
      if (!existingRegistration) {
        return res.status(404).json({ message: 'Program not found.' })
      }
    }

    const registeredCount = await prisma.registration.count({
      where: { program_id: program.id, status: 'registered' },
    })

    return res.json({ program: toProgramResponse(program, registeredCount) })
  } catch (err) {
    return next(err)
  }
})

// ---------------------------------------------------------------------------
// Owner routes: create / edit / delete / submit for review
// ---------------------------------------------------------------------------

// POST /api/programs — creates a program in "Draft" status
router.post('/', authenticate, authorize(...STAFF_ROLES), programRules, validate, async (req, res, next) => {
  try {
    const data = req.body

    const refs = await validateReferences(data, req.user)
    if (refs.error) return res.status(refs.status || 422).json({ message: refs.error })

    const logicError = validateProgramLogic(data)
    if (logicError) return res.status(422).json({ message: logicError })

    const program = await prisma.program.create({
      data: {
        ...buildProgramFields(data),
        created_by: req.user.id,
        status: 'Draft',
        sessions: data.sessions?.length ? { create: mapSessions(data.sessions) } : undefined,
      },
      include: PROGRAM_INCLUDE,
    })

    await logAudit({
      userId: req.user.id,
      action: 'program.create',
      entityType: 'program',
      entityId: program.id,
      details: { title: program.title },
      req,
    })

    return res.status(201).json({ program: toProgramResponse(program, 0) })
  } catch (err) {
    return next(err)
  }
})

// PUT /api/programs/:id — only Draft/Rejected programs can be edited
router.put('/:id', authenticate, authorize(...STAFF_ROLES), programRules, validate, async (req, res, next) => {
  try {
    const existing = await prisma.program.findUnique({ where: { id: req.params.id } })
    if (!existing) return res.status(404).json({ message: 'Program not found.' })

    if (existing.created_by !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only edit your own programs.' })
    }
    if (!EDITABLE_STATUSES.includes(existing.status)) {
      return res.status(409).json({
        message: 'Only draft or rejected programs can be edited. Published programs are locked.',
      })
    }

    const data = req.body
    const refs = await validateReferences(data, req.user, existing)
    if (refs.error) return res.status(refs.status || 422).json({ message: refs.error })

    const logicError = validateProgramLogic(data)
    if (logicError) return res.status(422).json({ message: logicError })

    const program = await prisma.$transaction(async (tx) => {
      // Replace sessions with the submitted list
      await tx.session.deleteMany({ where: { program_id: existing.id } })
      return tx.program.update({
        where: { id: existing.id },
        data: {
          ...buildProgramFields(data),
          sessions: data.sessions?.length ? { create: mapSessions(data.sessions) } : undefined,
        },
        include: PROGRAM_INCLUDE,
      })
    })

    await logAudit({
      userId: req.user.id,
      action: 'program.update',
      entityType: 'program',
      entityId: program.id,
      details: { title: program.title },
      req,
    })

    return res.json({ program: toProgramResponse(program, 0) })
  } catch (err) {
    return next(err)
  }
})

// DELETE /api/programs/:id — only Draft/Rejected programs can be deleted
router.delete('/:id', authenticate, authorize(...STAFF_ROLES), async (req, res, next) => {
  try {
    const existing = await prisma.program.findUnique({ where: { id: req.params.id } })
    if (!existing) return res.status(404).json({ message: 'Program not found.' })

    if (existing.created_by !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only delete your own programs.' })
    }
    if (!EDITABLE_STATUSES.includes(existing.status)) {
      return res.status(409).json({
        message: 'Only draft or rejected programs can be deleted. Published programs cannot be removed.',
      })
    }

    await prisma.program.delete({ where: { id: existing.id } })

    await logAudit({
      userId: req.user.id,
      action: 'program.delete',
      entityType: 'program',
      entityId: existing.id,
      details: { title: existing.title },
      req,
    })

    return res.json({ message: 'Program deleted.' })
  } catch (err) {
    return next(err)
  }
})

// POST /api/programs/:id/submit — owner sends a draft for admin review
router.post('/:id/submit', authenticate, authorize(...STAFF_ROLES), async (req, res, next) => {
  try {
    const program = await prisma.program.findUnique({ where: { id: req.params.id } })
    if (!program) return res.status(404).json({ message: 'Program not found.' })

    if (program.created_by !== req.user.id) {
      return res.status(403).json({ message: 'You can only submit your own programs.' })
    }
    if (!EDITABLE_STATUSES.includes(program.status)) {
      return res.status(409).json({
        message: `This program cannot be submitted from its current status (${program.status}).`,
      })
    }

    const now = new Date()
    if (new Date(program.start_date) <= now) {
      return res.status(422).json({ message: 'The start date must be in the future before submitting for review.' })
    }
    if (program.registration_deadline && new Date(program.registration_deadline) <= now) {
      return res.status(422).json({ message: 'The registration deadline must be in the future before submitting for review.' })
    }
    if (program.end_date && new Date(program.end_date) < new Date(program.start_date)) {
      return res.status(422).json({ message: 'End date cannot be before the start date.' })
    }

    const updated = await prisma.program.update({
      where: { id: program.id },
      data: { status: 'Submitted', review_note: null, reviewed_by: null },
      include: PROGRAM_INCLUDE,
    })

    await logAudit({
      userId: req.user.id,
      action: 'program.submit',
      entityType: 'program',
      entityId: program.id,
      details: { title: program.title },
      req,
    })

    return res.json({ program: toProgramResponse(updated, 0) })
  } catch (err) {
    return next(err)
  }
})

// ---------------------------------------------------------------------------
// Admin routes: approve / reject submitted programs
// ---------------------------------------------------------------------------

// POST /api/programs/:id/review  { decision: 'approve' | 'reject', note? }
router.post('/:id/review', authenticate, authorize('admin'), reviewRules, validate, async (req, res, next) => {
  try {
    const { decision, note } = req.body
    const program = await prisma.program.findUnique({ where: { id: req.params.id } })
    if (!program) return res.status(404).json({ message: 'Program not found.' })

    if (program.status !== 'Submitted') {
      return res.status(409).json({
        message: 'Only programs that have been submitted for review can be approved or rejected.',
      })
    }

    let status
    if (decision === 'approve') {
      const deadlinePassed =
        program.registration_deadline && new Date(program.registration_deadline) <= new Date()
      status = deadlinePassed ? 'Registration closed' : 'Registration open'
    } else {
      status = 'Rejected'
    }

    const updated = await prisma.program.update({
      where: { id: program.id },
      data: { status, review_note: note || null, reviewed_by: req.user.id },
      include: PROGRAM_INCLUDE,
    })

    await logAudit({
      userId: req.user.id,
      action: decision === 'approve' ? 'program.approve' : 'program.reject',
      entityType: 'program',
      entityId: program.id,
      details: { title: program.title, note: note || null },
      req,
    })

    return res.json({ program: toProgramResponse(updated, 0) })
  } catch (err) {
    return next(err)
  }
})

export default router
