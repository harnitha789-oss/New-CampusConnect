import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import { env, isTest } from './config/env.js'
import routes from './routes/index.js'
import { notFound, errorHandler } from './middleware/errorHandler.js'

const app = express()

// Don't advertise the framework
app.disable('x-powered-by')

// Secure HTTP response headers
app.use(helmet())

// Only allow browser requests from our own frontend
app.use(
  cors({
    origin: env.clientUrl,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
)

// Parse JSON bodies with a size limit (protects against huge payloads)
app.use(express.json({ limit: '100kb' }))

// Request logging (skipped during tests to keep output readable)
if (!isTest) {
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'))
}

// Brute-force protection for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTest,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
})
app.use('/api/auth', authLimiter)

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'CampusConnect API', time: new Date().toISOString() })
})

// API routes
app.use('/api', routes)

// 404 + central error handler (must come last)
app.use(notFound)
app.use(errorHandler)

export default app
