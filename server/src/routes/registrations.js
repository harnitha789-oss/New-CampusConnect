import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { registrationRules } from '../validators/registration.js'
import { httpError } from '../utils/httpError.js'
import { logAudit } from '../utils/audit.js'

const router = Router()
const ACTIVE_STATUSES = ['registered', 'waitlisted']

// POST /api/registrations — a student registers for an open program.
// If the program is full, the student is placed on the waitlist instead of failing.
router.post('/', authenticate, authorize('student'), registrationRules, validate, async (req, res, next) => {
  try {
    const { program_id } = req.body

    const result = await prisma.$transaction(async (tx) => {
      const program = await tx.program.findUnique({ where: { id: program_id } })
      if (!program) throw httpError(404, 'Program not found.')

      if (program.status !== 'Registration open') {
        throw httpError(409, 'Registration is not open for this program.')
      }
      if (program.registration_deadline && new Date(program.registration_deadline) <= new Date()) {
        throw httpError(409, 'The registration deadline for this program has passed.')
      }
      if (new Date(program.start_date) <= new Date()) {
        throw httpError(409, 'This program has already started.')
      }

      const existing = await tx.registration.findUnique({
        where: { program_id_user_id: { program_id, user_id: req.user.id } },
      })
      if (existing && existing.status !== 'cancelled') {
        throw httpError(
          409,
          existing.status === 'waitlisted'
            ? 'You are already on the waitlist for this program.'
            : 'You are already registered for this program.'
        )
      }

      const registeredCount = await tx.registration.count({
        where: { program_id, status: 'registered' },
      })
      const status = registeredCount >= program.capacity ? 'waitlisted' : 'registered'

      const registration = existing
        ? await tx.registration.update({
            where: { id: existing.id },
            data: { status, cancelled_at: null },
          })
        : await tx.registration.create({
            data: { program_id, user_id: req.user.id, status },
          })

      return { registration, status, program }
    })

    await logAudit({
      userId: req.user.id,
      action: 'registration.create',
      entityType: 'registration',
      entityId: result.registration.id,
      details: { program_id, status: result.status },
      req,
    })

    return res.status(201).json({
      registration: {
        id: result.registration.id,
        program_id,
        status: result.status,
        created_at: result.registration.created_at,
      },
    })
  } catch (err) {
    if (err.status) return res.status(err.status).json({ message: err.message })
    return next(err)
  }
})

// GET /api/registrations/my — the signed-in student's active registrations
router.get('/my', authenticate, authorize('student'), async (req, res, next) => {
  try {
    const registrations = await prisma.registration.findMany({
      where: { user_id: req.user.id, status: { in: ACTIVE_STATUSES } },
      include: {
        program: {
          select: {
            id: true,
            title: true,
            start_date: true,
            end_date: true,
            format: true,
            venue: true,
            status: true,
            category: { select: { name: true } },
            department: { select: { name: true } },
          },
        },
      },
      orderBy: { created_at: 'desc' },
    })

    res.json({
      registrations: registrations.map((r) => ({
        id: r.id,
        program_id: r.program_id,
        status: r.status,
        created_at: r.created_at,
        program_title: r.program.title,
        start_date: r.program.start_date,
        end_date: r.program.end_date,
        format: r.program.format,
        venue: r.program.venue,
        program_status: r.program.status,
        category_name: r.program.category?.name || null,
        department_name: r.program.department?.name || null,
      })),
    })
  } catch (err) {
    return next(err)
  }
})

// GET /api/registrations/program/:programId — the signed-in user's registration for one program
router.get('/program/:programId', authenticate, async (req, res, next) => {
  try {
    const registration = await prisma.registration.findUnique({
      where: {
        program_id_user_id: { program_id: req.params.programId, user_id: req.user.id },
      },
    })

    if (!registration || registration.status === 'cancelled') {
      return res.json({ registration: null })
    }

    return res.json({
      registration: {
        id: registration.id,
        program_id: registration.program_id,
        status: registration.status,
        created_at: registration.created_at,
      },
    })
  } catch (err) {
    return next(err)
  }
})

// DELETE /api/registrations/:id — cancel a registration.
// If the cancelled spot was "registered", the earliest waitlisted student is promoted.
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const registration = await prisma.registration.findUnique({
      where: { id: req.params.id },
      include: { program: true },
    })
    if (!registration) return res.status(404).json({ message: 'Registration not found.' })

    if (registration.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only cancel your own registrations.' })
    }
    if (!ACTIVE_STATUSES.includes(registration.status)) {
      return res.status(409).json({ message: 'This registration is already cancelled.' })
    }
    if (new Date(registration.program.start_date) <= new Date()) {
      return res.status(409).json({ message: 'This program has already started, so the registration can no longer be cancelled.' })
    }

    const promotedId = await prisma.$transaction(async (tx) => {
      await tx.registration.update({
        where: { id: registration.id },
        data: { status: 'cancelled', cancelled_at: new Date() },
      })

      if (registration.status !== 'registered') return null

      const nextInLine = await tx.registration.findFirst({
        where: { program_id: registration.program_id, status: 'waitlisted' },
        orderBy: { created_at: 'asc' },
      })
      if (!nextInLine) return null

      await tx.registration.update({
        where: { id: nextInLine.id },
        data: { status: 'registered' },
      })
      return nextInLine.id
    })

    await logAudit({
      userId: req.user.id,
      action: 'registration.cancel',
      entityType: 'registration',
      entityId: registration.id,
      details: {
        program_id: registration.program_id,
        previous_status: registration.status,
        promoted_registration_id: promotedId,
      },
      req,
    })

    return res.json({
      message: promotedId
        ? 'Registration cancelled. A waitlisted student has been promoted.'
        : 'Registration cancelled.',
      promoted_registration_id: promotedId,
    })
  } catch (err) {
    return next(err)
  }
})

export default router
