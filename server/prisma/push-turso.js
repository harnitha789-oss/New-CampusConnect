/**
 * Push the Prisma SQLite migration SQL directly to a Turso (libSQL) database.
 *
 * Usage (from server/):
 *   npm run db:turso:push
 *
 * Reads TURSO_DATABASE_URL and TURSO_AUTH_TOKEN from server/.env
 * and executes all SQL migrations in server/prisma/migrations/ in order.
 */
import { createClient } from '@libsql/client'
import dotenv from 'dotenv'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../.env') })

const url = process.env.TURSO_DATABASE_URL
const authToken = process.env.TURSO_AUTH_TOKEN

if (!url) {
  console.error('Error: TURSO_DATABASE_URL is missing in server/.env')
  process.exit(1)
}

const migrationsDir = path.resolve(__dirname, 'migrations')
const migrationFolders = fs
  .readdirSync(migrationsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort()

if (migrationFolders.length === 0) {
  console.error('Error: No migration folders found in prisma/migrations/')
  process.exit(1)
}

const client = createClient({
  url,
  authToken: authToken || undefined,
})

const run = async () => {
  for (const folder of migrationFolders) {
    const sqlPath = path.join(migrationsDir, folder, 'migration.sql')
    if (!fs.existsSync(sqlPath)) continue

    const sql = fs.readFileSync(sqlPath, 'utf8')
    console.log(`Applying migration: ${folder}`)

    // Make CREATE TABLE / CREATE INDEX safe if re-run on an existing DB
    const safeSql = sql
      .replace(/CREATE TABLE "/g, 'CREATE TABLE IF NOT EXISTS "')
      .replace(/CREATE UNIQUE INDEX "/g, 'CREATE UNIQUE INDEX IF NOT EXISTS "')
      .replace(/CREATE INDEX "/g, 'CREATE INDEX IF NOT EXISTS "')

    await client.executeMultiple(safeSql)
  }

  console.log('Done! Turso schema is up to date.')
}

run()
  .catch((err) => {
    console.error('Failed to push schema to Turso:', err)
    process.exit(1)
  })
  .finally(() => {
    client.close()
  })
