import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { authenticate, authorize, USER_PUBLIC_SELECT } from '../middleware/auth.js'
import { PUBLISHED_STATUSES } from '../utils/programs.js'

const router = Router()

// Every admin route requires a valid token AND the admin role.
router.use(authenticate, authorize('admin'))

// GET /api/admin/overview — headline stats + programs waiting for approval
router.get('/overview', async (req, res, next) => {
  try {
    const [totalUsers, roleCounts, departmentCount, livePrograms, pendingCount, registrationCount, pendingPrograms] =
      await Promise.all([
        prisma.user.count(),
        prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
        prisma.department.count(),
        prisma.program.count({ where: { status: { in: PUBLISHED_STATUSES } } }),
        prisma.program.count({ where: { status: 'Submitted' } }),
        prisma.registration.count({ where: { status: { in: ['registered', 'waitlisted'] } } }),
        prisma.program.findMany({
          where: { status: 'Submitted' },
          include: {
            category: { select: { name: true } },
            department: { select: { name: true } },
            creator: { select: { full_name: true } },
          },
          orderBy: { updated_at: 'asc' },
        }),
      ])

    const counts = Object.fromEntries(roleCounts.map((r) => [r.role, r._count._all]))

    res.json({
      stats: {
        users: totalUsers,
        students: counts.student || 0,
        faculty: counts.faculty || 0,
        organisers: counts.organiser || 0,
        admins: counts.admin || 0,
        departments: departmentCount,
        live_programs: livePrograms,
        pending_programs: pendingCount,
        registrations: registrationCount,
      },
      pending_programs: pendingPrograms.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description,
        start_date: p.start_date,
        capacity: p.capacity,
        format: p.format,
        venue: p.venue,
        created_at: p.created_at,
        creator_name: p.creator?.full_name || 'Unknown',
        department_name: p.department?.name || '',
        category_name: p.category?.name || '',
      })),
    })
  } catch (err) {
    next(err)
  }
})

// GET /api/admin/users — directory of all users (no password hashes)
router.get('/users', async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: USER_PUBLIC_SELECT,
      orderBy: { created_at: 'desc' },
    })
    res.json({ users })
  } catch (err) {
    next(err)
  }
})

export default router
