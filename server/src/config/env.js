import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Always load server/.env, no matter which directory the process is started from.
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const REQUIRED = ['JWT_SECRET']
for (const key of REQUIRED) {
  if (!process.env[key]) {
    throw new Error(
      `Missing required environment variable ${key}. Copy server/.env.example to server/.env and fill it in.`
    )
  }
}

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5050', 10),
  clientUrl: process.env.CLIENT_URL || process.env.CORS_ORIGIN || 'http://localhost:5180',
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
  tursoDatabaseUrl: process.env.TURSO_DATABASE_URL || '',
  tursoAuthToken: process.env.TURSO_AUTH_TOKEN || '',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  bcryptSaltRounds: parseInt(process.env.BCRYPT_SALT_ROUNDS || '12', 10),
  uploadDir: process.env.UPLOAD_DIR || './uploads',
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760', 10),
}

export const isProduction = env.nodeEnv === 'production'
export const isTest = env.nodeEnv === 'test'
