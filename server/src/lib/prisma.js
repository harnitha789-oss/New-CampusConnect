import { PrismaClient } from '@prisma/client'

// One shared Prisma client for the whole process.
// Prisma uses parameterised queries under the hood, which protects against SQL injection.
const prisma = new PrismaClient()

export default prisma
