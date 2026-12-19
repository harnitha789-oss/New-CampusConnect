import prisma from '../lib/prisma.js'

// Statuses that are visible to the public / students.
export const PUBLISHED_STATUSES = ['Registration open', 'Registration closed', 'Ongoing', 'Completed']

// Statuses a program owner may still edit or delete.
export const EDITABLE_STATUSES = ['Draft', 'Rejected']

export const PROGRAM_INCLUDE = {
  category: { select: { id: true, name: true } },
  department: { select: { id: true, name: true, code: true } },
  creator: { select: { id: true, full_name: true } },
  sessions: { orderBy: [{ session_date: 'asc' }, { start_time: 'asc' }] },
}

/**
 * Count "registered" (not waitlisted/cancelled) registrations per program.
 * Counts are derived from the registrations table on every read, so they can
 * never drift out of sync the way a stored counter can.
 */
export const getRegisteredCounts = async (programIds) => {
  if (!programIds.length) return new Map()
  const rows = await prisma.registration.groupBy({
    by: ['program_id'],
    where: { program_id: { in: programIds }, status: 'registered' },
    _count: { _all: true },
  })
  return new Map(rows.map((row) => [row.program_id, row._count._all]))
}

export const toProgramResponse = (program, registeredCount = 0) => {
  const { category, department, creator, sessions, ...rest } = program
  return {
    ...rest,
    category_name: category?.name || null,
    department_name: department?.name || null,
    department_code: department?.code || null,
    creator_name: creator?.full_name || null,
    sessions: (sessions || []).map((s) => ({
      id: s.id,
      title: s.title,
      session_date: s.session_date,
      start_time: s.start_time,
      end_time: s.end_time,
      venue: s.venue,
      trainer_name: s.trainer_name,
    })),
    sessions_count: (sessions || []).length,
    registered_count: registeredCount,
  }
}

export const toProgramResponses = async (programs) => {
  const counts = await getRegisteredCounts(programs.map((p) => p.id))
  return programs.map((p) => toProgramResponse(p, counts.get(p.id) || 0))
}
