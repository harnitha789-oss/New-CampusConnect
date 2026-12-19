import { Router } from 'express'
import bcrypt from 'bcryptjs'
import prisma from '../lib/prisma.js'
import { env } from '../config/env.js'
import { signToken } from '../utils/jwt.js'
import { logAudit } from '../utils/audit.js'
import { authenticate, USER_PUBLIC_SELECT } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import {
  registerRules,
  loginRules,
  profileRules,
  passwordChangeRules,
} from '../validators/auth.js'

const router = Router()

// POST /api/auth/register — self-registration (student, faculty, organiser only)
router.post('/register', registerRules, validate, async (req, res, next) => {
  try {
    const { full_name, email, password, role = 'student', department_id, academic_year } = req.body

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' })
    }

    if (department_id) {
      const department = await prisma.department.findUnique({ where: { id: department_id } })
      if (!department) {
        return res.status(422).json({ message: 'Selected department does not exist.' })
      }
    }

    const password_hash = await bcrypt.hash(password, env.bcryptSaltRounds)

    const user = await prisma.user.create({
      data: {
        full_name,
        email,
        password_hash,
        role,
        department_id: department_id || null,
        academic_year: role === 'student' && academic_year ? academic_year : null,
      },
      select: USER_PUBLIC_SELECT,
    })

    await logAudit({
      userId: user.id,
      action: 'auth.register',
      entityType: 'user',
      entityId: user.id,
      details: { role: user.role },
      req,
    })

    return res.status(201).json({ token: signToken(user), user })
  } catch (err) {
    return next(err)
  }
})

// POST /api/auth/login
router.post('/login', loginRules, validate, async (req, res, next) => {
  try {
    const { email, password } = req.body
    const invalid = { message: 'Invalid email or password.' }

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {
      await logAudit({ action: 'auth.login_failed', details: { email }, req })
      return res.status(401).json(invalid)
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash)
    if (!passwordMatches) {
      await logAudit({ userId: user.id, action: 'auth.login_failed', req })
      return res.status(401).json(invalid)
    }

    if (!user.is_active) {
      return res.status(403).json({ message: 'Your account has been deactivated. Please contact an administrator.' })
    }

    const publicUser = await prisma.user.findUnique({ where: { id: user.id }, select: USER_PUBLIC_SELECT })
    await logAudit({ userId: user.id, action: 'auth.login', req })

    return res.json({ token: signToken(user), user: publicUser })
  } catch (err) {
    return next(err)
  }
})

// GET /api/auth/me — who am I?
router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user })
})

// PUT /api/auth/profile — update own name, department, year of study
router.put('/profile', authenticate, profileRules, validate, async (req, res, next) => {
  try {
    const data = {}

    if (req.body.full_name !== undefined) data.full_name = req.body.full_name

    if (req.body.department_id !== undefined) {
      if (req.body.department_id) {
        const department = await prisma.department.findUnique({ where: { id: req.body.department_id } })
        if (!department) {
          return res.status(422).json({ message: 'Selected department does not exist.' })
        }
        data.department_id = req.body.department_id
      } else {
        data.department_id = null
      }
    }

    if (req.body.academic_year !== undefined && req.user.role === 'student') {
      data.academic_year = req.body.academic_year === null || req.body.academic_year === '' ? null : req.body.academic_year
    }

    const user = await prisma.user.update({
      where: { id: req.user.id },
      data,
      select: USER_PUBLIC_SELECT,
    })

    await logAudit({
      userId: req.user.id,
      action: 'auth.profile_update',
      entityType: 'user',
      entityId: req.user.id,
      req,
    })

    return res.json({ user })
  } catch (err) {
    return next(err)
  }
})

// PUT /api/auth/password — change own password (requires current password)
router.put('/password', authenticate, passwordChangeRules, validate, async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body

    const user = await prisma.user.findUnique({ where: { id: req.user.id } })
    const currentMatches = await bcrypt.compare(current_password, user.password_hash)
    if (!currentMatches) {
      return res.status(400).json({ message: 'Current password is incorrect.' })
    }

    const sameAsOld = await bcrypt.compare(new_password, user.password_hash)
    if (sameAsOld) {
      return res.status(422).json({ message: 'New password must be different from your current password.' })
    }

    const password_hash = await bcrypt.hash(new_password, env.bcryptSaltRounds)
    await prisma.user.update({ where: { id: user.id }, data: { password_hash } })

    await logAudit({
      userId: user.id,
      action: 'auth.password_change',
      entityType: 'user',
      entityId: user.id,
      req,
    })

    return res.json({ message: 'Password updated successfully.' })
  } catch (err) {
    return next(err)
  }
})

export default router
