import { PrismaClient } from '@prisma/client'
import { PrismaLibSQL } from '@prisma/adapter-libsql'
import { env, isTest } from '../config/env.js'

// One shared Prisma client for the whole process.
// Prisma uses parameterised queries under the hood, which protects against SQL injection.
// Uses Turso (libSQL) whenever TURSO_DATABASE_URL is configured (outside tests).
// Automated tests keep using the isolated local SQLite file (test.db).
const createPrismaClient = () => {
  if (!isTest && env.tursoDatabaseUrl) {
    const adapter = new PrismaLibSQL({
      url: env.tursoDatabaseUrl,
      authToken: env.tursoAuthToken || undefined,
    })
    return new PrismaClient({ adapter })
  }

  return new PrismaClient()
}

const prisma = createPrismaClient()

export default prisma
