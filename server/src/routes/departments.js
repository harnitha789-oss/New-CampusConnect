import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { PUBLISHED_STATUSES } from '../utils/programs.js'

const router = Router()

// GET /api/departments — public directory with participation counts
router.get('/', async (req, res, next) => {
  try {
    const [departments, userCounts, programCounts] = await Promise.all([
      prisma.department.findMany({ orderBy: { name: 'asc' } }),
      prisma.user.groupBy({
        by: ['department_id', 'role'],
        where: { department_id: { not: null }, role: { in: ['faculty', 'student'] } },
        _count: { _all: true },
      }),
      prisma.program.groupBy({
        by: ['department_id'],
        where: { status: { in: PUBLISHED_STATUSES } },
        _count: { _all: true },
      }),
    ])

    const facultyCounts = new Map()
    const studentCounts = new Map()
    for (const row of userCounts) {
      if (row.role === 'faculty') facultyCounts.set(row.department_id, row._count._all)
      if (row.role === 'student') studentCounts.set(row.department_id, row._count._all)
    }
    const programsByDept = new Map(programCounts.map((row) => [row.department_id, row._count._all]))

    res.json({
      departments: departments.map((dept) => ({
        ...dept,
        faculty_count: facultyCounts.get(dept.id) || 0,
        student_count: studentCounts.get(dept.id) || 0,
        program_count: programsByDept.get(dept.id) || 0,
      })),
    })
  } catch (err) {
    next(err)
  }
})

// GET /api/departments/:id
router.get('/:id', async (req, res, next) => {
  try {
    const department = await prisma.department.findUnique({ where: { id: req.params.id } })
    if (!department) {
      return res.status(404).json({ message: 'Department not found.' })
    }

    const [facultyCount, studentCount, programCount] = await Promise.all([
      prisma.user.count({ where: { department_id: department.id, role: 'faculty' } }),
      prisma.user.count({ where: { department_id: department.id, role: 'student' } }),
      prisma.program.count({ where: { department_id: department.id, status: { in: PUBLISHED_STATUSES } } }),
    ])

    return res.json({
      department: {
        ...department,
        faculty_count: facultyCount,
        student_count: studentCount,
        program_count: programCount,
      },
    })
  } catch (err) {
    return next(err)
  }
})

export default router
