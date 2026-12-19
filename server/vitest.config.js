import { defineConfig } from 'vitest/config'

// Tests run against a separate SQLite file (prisma/test.db) that is reset
// before every test run. The dev database (prisma/dev.db) is never touched.
export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: './tests/globalSetup.js',
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'file:./test.db',
      JWT_SECRET: 'test-secret-do-not-use-in-production-0123456789abcdef',
      BCRYPT_SALT_ROUNDS: '4',
    },
    testTimeout: 30000,
    hookTimeout: 60000,
    fileParallelism: false,
    sequence: { concurrent: false },
  },
})
