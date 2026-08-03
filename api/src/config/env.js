import dotenv from 'dotenv'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = dirname(fileURLToPath(import.meta.url))
const projectRoot = resolve(currentDir, '../../..')
const apiRoot = resolve(currentDir, '../..')

dotenv.config({ path: resolve(projectRoot, '.env') })
dotenv.config({ path: resolve(apiRoot, '.env'), override: true })

const parseOrigins = (value) =>
  String(value || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  apiPort: Number.parseInt(process.env.API_PORT || '3001', 10),
  adminPanelOrigins: parseOrigins(process.env.ADMIN_PANEL_URL),
  jwtSecret: process.env.JWT_SECRET || '',
  discordClientId: process.env.DISCORD_CLIENT_ID || '',
  discordClientSecret: process.env.DISCORD_CLIENT_SECRET || '',
  discordRedirectUri:
    process.env.DISCORD_REDIRECT_URI || 'http://localhost:3000/auth/callback',
})

export function validateEnv() {
  const missing = []

  if (!process.env.DATABASE_URL) missing.push('DATABASE_URL')
  if (!env.jwtSecret) missing.push('JWT_SECRET')

  if (missing.length > 0) {
    throw new Error(`Не заданы обязательные переменные: ${missing.join(', ')}`)
  }

  if (env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET должен содержать не менее 32 символов')
  }

  if (!Number.isInteger(env.apiPort) || env.apiPort < 1 || env.apiPort > 65535) {
    throw new Error('API_PORT должен быть корректным номером порта')
  }
}
