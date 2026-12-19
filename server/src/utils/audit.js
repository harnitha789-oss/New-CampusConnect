import prisma from '../lib/prisma.js'

/**
 * Write an audit log entry. Auditing must never break the main request,
 * so failures are logged to the console instead of thrown.
 */
export const logAudit = async ({ userId = null, action, entityType = null, entityId = null, details = null, req = null }) => {
  try {
    await prisma.auditLog.create({
      data: {
        user_id: userId,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details: details ? JSON.stringify(details) : null,
        ip_address: req?.ip || null,
      },
    })
  } catch (err) {
    console.error('[audit] failed to write log:', err.message)
  }
}
