#!/usr/bin/env node

import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import winston from 'winston'

import { authRouter } from './routes/auth.js'
import { guildsRouter } from './routes/guilds.js'
import { usersRouter } from './routes/users.js'
import { tablesRouter } from './routes/tables.js'
import { auditRouter } from './routes/audit.js'
import { exportsRouter } from './routes/exports.js'
import { errorHandler } from './middleware/errorHandler.js'
import { authMiddleware } from './middleware/auth.js'

// Logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
})

const app = express()
const PORT = process.env.API_PORT || 3001

// ====================
// Security Middleware
// ====================

// Helmet - security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}))

// CORS
app.use(cors({
  origin: process.env.ADMIN_PANEL_URL || 'http://localhost:3000',
  credentials: true,
}))

// Body parsing
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

// ====================
// Rate Limiting (DDOS Protection)
// ====================

// General rate limiter
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    error: 'Слишком много запросов, попробуйте позже',
  },
  standardHeaders: true,
  legacyHeaders: false,
})

// Strict rate limiter for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    error: 'Слишком много попыток входа, попробуйте позже',
  },
  skipSuccessfulRequests: true,
})

// API rate limiter
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 60,
  message: {
    error: 'Превышен лимит запросов к API',
  },
})

app.use(generalLimiter)

// ====================
// Routes
// ====================

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    version: '3.0.0',
  })
})

// Auth routes (with stricter rate limit)
app.use('/api/auth', authLimiter, authRouter)

// Protected API routes
app.use('/api', apiLimiter, authMiddleware)
app.use('/api/guilds', guildsRouter)
app.use('/api/users', usersRouter)
app.use('/api/tables', tablesRouter)
app.use('/api/audit', auditRouter)
app.use('/api/exports', exportsRouter)

// ====================
// Error Handling
// ====================

app.use(errorHandler)

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// ====================
// Start Server
// ====================

app.listen(PORT, () => {
  logger.info(`API server running on port ${PORT}`)
  console.log(`🚀 API Server: http://localhost:${PORT}`)
})

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully')
  process.exit(0)
})

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully')
  process.exit(0)
})
