import { execSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Vitest global setup: recreate the test database schema from scratch
 * using `prisma db push` against prisma/test.db before any tests run.
 */
export default function setup() {
  const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  execSync('npx prisma db push --skip-generate --force-reset', {
    cwd: serverDir,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      DATABASE_URL: 'file:./test.db',
    },
    stdio: 'pipe',
  })
}
