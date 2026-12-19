import { Router } from 'express'
import authRoutes from './auth.js'
import departmentRoutes from './departments.js'
import categoryRoutes from './categories.js'
import programRoutes from './programs.js'
import registrationRoutes from './registrations.js'
import adminRoutes from './admin.js'

const router = Router()

router.use('/auth', authRoutes)
router.use('/departments', departmentRoutes)
router.use('/categories', categoryRoutes)
router.use('/programs', programRoutes)
router.use('/registrations', registrationRoutes)
router.use('/admin', adminRoutes)

export default router
