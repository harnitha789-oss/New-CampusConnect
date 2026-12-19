import app from './app.js'
import { env } from './config/env.js'
import prisma from './lib/prisma.js'

const server = app.listen(env.port, () => {
  console.log(`CampusConnect API listening on http://localhost:${env.port}`)
  console.log(`Environment: ${env.nodeEnv}`)
})

// Close the HTTP server and database connection cleanly on shutdown signals.
const shutdown = (signal) => {
  console.log(`\n${signal} received — shutting down gracefully...`)
  server.close(async () => {
    await prisma.$disconnect()
    process.exit(0)
  })
  // Never hang forever if a connection stays open
  setTimeout(() => process.exit(1), 10000).unref()
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
