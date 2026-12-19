import { Router } from 'express'
import prisma from '../lib/prisma.js'

const router = Router()

// GET /api/categories — public list of activity categories
router.get('/', async (req, res, next) => {
  try {
    const categories = await prisma.category.findMany({ orderBy: { name: 'asc' } })
    res.json({ categories })
  } catch (err) {
    next(err)
  }
})

export default router
