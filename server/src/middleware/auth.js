import jwt from 'jsonwebtoken'
import prisma from '../lib/prisma.js'
import { env } from '../config/env.js'

// Fields that are safe to send to the client. password_hash is NEVER included.
export const USER_PUBLIC_SELECT = {
  id: true,
  email: true,
  full_name: true,
  role: true,
  department_id: true,
  academic_year: true,
  is_active: true,
  created_at: true,
  department: { select: { id: true, name: true, code: true } },
}

const readToken = (req) => {
  const header = req.headers.authorization || ''
  const [scheme, token] = header.split(' ')
  return scheme === 'Bearer' && token ? token : null
}

/**
 * Require a valid JWT. The user is re-loaded from the database on every request
 * so that role changes and deactivated accounts take effect immediately.
 */
export const authenticate = async (req, res, next) => {
  try {
    const token = readToken(req)
    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please sign in.' })
    }

    let payload
    try {
      payload = jwt.verify(token, env.jwtSecret)
    } catch {
      return res.status(401).json({ message: 'Your session has expired. Please sign in again.' })
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: USER_PUBLIC_SELECT,
    })

    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'Account not found or deactivated.' })
    }

    req.user = user
    return next()
  } catch (err) {
    return next(err)
  }
}

/**
 * Attach req.user when a valid token is present, but never reject the request.
 * Used on public pages that show extra options to signed-in users.
 */
export const optionalAuthenticate = async (req, res, next) => {
  const token = readToken(req)
  if (!token) return next()
  try {
    const payload = jwt.verify(token, env.jwtSecret)
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: USER_PUBLIC_SELECT,
    })
    if (user && user.is_active && user.role === payload.role) {
      req.user = user
    }
  } catch {
    // Ignore invalid tokens on optional routes
  }
  return next()
}

/**
 * Role-based access control. Always placed AFTER authenticate.
 * Example: router.post('/', authenticate, authorize('faculty', 'admin'), handler)
 */
export const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required. Please sign in.' })
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'You do not have permission to perform this action.' })
  }
  return next()
}
