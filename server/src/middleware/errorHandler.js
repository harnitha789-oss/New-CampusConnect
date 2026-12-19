import { env } from '../config/env.js'

export const notFound = (req, res) => {
  res.status(404).json({ message: 'Route not found.' })
}

/**
 * Central error handler. Details are logged on the server but never leaked
 * to clients in production — they always get a safe, generic message.
 */
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err)

  // Body parser errors
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Request body contains invalid JSON.' })
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large.' })
  }

  // Common Prisma errors
  if (err.code === 'P2025') {
    return res.status(404).json({ message: 'The requested record was not found.' })
  }
  if (err.code === 'P2002') {
    return res.status(409).json({ message: 'A record with these details already exists.' })
  }
  if (err.code === 'P2003') {
    return res.status(400).json({ message: 'A related record does not exist.' })
  }

  if (env.nodeEnv !== 'test') {
    console.error('[error]', err)
  }

  return res.status(500).json({ message: 'Something went wrong on the server. Please try again.' })
}
