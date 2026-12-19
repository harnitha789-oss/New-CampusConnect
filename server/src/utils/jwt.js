import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

/**
 * Create a signed JWT for a user.
 * Only non-sensitive identifiers go in the payload (never the password hash).
 */
export const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  })
