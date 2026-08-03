#!/usr/bin/env node

import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import winston from 'winston'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { env, validateEnv } from './config/env.js'
import { authRouter } from './routes/auth.js'
import { guildsRouter } from './routes/guilds.js'
import { usersRouter } from './routes/users.js'
import { tablesRouter } from './routes/tables.js'
import { auditRouter } from './routes/audit.js'
import { exportsRouter } from './routes/exports.js'
import { errorHandler } from './middleware/errorHandler.js'
import { authMiddleware } from './middleware/auth.js'

validateEnv()

const currentDir = dirname(fileURLToPath(import.meta.url))
const apiRoot = resolve(currentDir, '..')
const logsDir = resolve(apiRoot, 'logs')
mkdirSync(logsDir, { recursive: true })

const logger = winston.createLogger({
  level: env.nodeEnv === 'development' ? 'debug' : 'info',
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: resolve(logsDir, 'error.log'), level: 'error' }),
    new winston.transports.File({ filename: resolve(logsDir, 'combined.log') }),
  ],
})

const app = express()
app.disable('x-powered-by')
app.use(helmet())
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.adminPanelOrigins.includes(origin)) return callback(null, true)
      return callback(new Error('Источник запроса не разрешён CORS'))
    },
    credentials: true,
  })
)
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true, limit: '2mb' }))

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Слишком много запросов, попробуйте позже' },
  })
)

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: 'Слишком много попыток входа, попробуйте позже' },
})

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Превышен лимит запросов к API' },
})

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), version: '3.1.0' })
})

app.use('/api/auth', authLimiter, authRouter)
app.use('/api', apiLimiter, authMiddleware)
app.use('/api/guilds', guildsRouter)
app.use('/api/guilds', usersRouter)
app.use('/api/guilds', tablesRouter)
app.use('/api/guilds', auditRouter)
app.use('/api/guilds', exportsRouter)

app.use((req, res) => res.status(404).json({ error: 'Маршрут не найден' }))
app.use(errorHandler)

const server = app.listen(env.apiPort, () => {
  logger.info('API server started', { port: env.apiPort, version: '3.1.0' })
  console.log(`🚀 MorozBot API: http://localhost:${env.apiPort}`)
})

function shutdown(signal) {
  logger.info('Shutting down API server', { signal })
  server.close((error) => {
    if (error) process.exitCode = 1
    process.exit()
  })
  setTimeout(() => process.exit(1), 10_000).unref()
}

process.once('SIGTERM', () => shutdown('SIGTERM'))
process.once('SIGINT', () => shutdown('SIGINT'))
