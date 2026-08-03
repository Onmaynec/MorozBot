import winston from 'winston'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = dirname(fileURLToPath(import.meta.url))
const logsDir = resolve(currentDir, '../../logs')
mkdirSync(logsDir, { recursive: true })

const logger = winston.createLogger({
  level: 'error',
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: resolve(logsDir, 'error.log') }),
  ],
})

export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error)

  logger.error({
    message: error.message,
    stack: error.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userId: req.user?.userId,
  })

  if (error.name === 'ValidationError') {
    return res.status(400).json({ error: 'Ошибка валидации', details: error.message })
  }
  if (error.code === 'P2002') {
    return res.status(409).json({ error: 'Запись уже существует' })
  }
  if (error.code === 'P2025') {
    return res.status(404).json({ error: 'Запись не найдена' })
  }

  const statusCode = error.statusCode || error.status || 500
  const message = process.env.NODE_ENV === 'production'
    ? 'Внутренняя ошибка сервера'
    : error.message
  return res.status(statusCode).json({ error: message })
}
