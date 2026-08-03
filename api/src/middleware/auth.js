import jwt from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'
import { env } from '../config/env.js'

const prisma = new PrismaClient()

export const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Требуется авторизация' })
    }

    const token = authHeader.slice(7).trim()
    jwt.verify(token, env.jwtSecret)

    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: true },
    })

    if (!session || session.expiresAt <= new Date()) {
      if (session) await prisma.session.delete({ where: { id: session.id } }).catch(() => {})
      return res.status(401).json({ error: 'Сессия истекла' })
    }

    if (Date.now() - session.lastActivity.getTime() > 60_000) {
      await prisma.session.update({
        where: { id: session.id },
        data: { lastActivity: new Date() },
      })
    }

    req.user = session.user
    req.session = session
    next()
  } catch (error) {
    if (error?.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Неверный токен' })
    }
    if (error?.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Токен истёк' })
    }
    console.error('Auth middleware error:', error)
    return res.status(500).json({ error: 'Ошибка авторизации' })
  }
}

const roleHierarchy = Object.freeze({
  OWNER: 6,
  ADMIN: 5,
  MODERATOR: 4,
  EDITOR: 3,
  VIEWER: 2,
  MEMBER: 1,
  GUEST: 0,
})

const permissions = Object.freeze({
  OWNER: ['all'],
  ADMIN: ['read', 'write', 'delete', 'manage_users', 'manage_settings', 'view_audit'],
  MODERATOR: ['read', 'write', 'manage_users', 'view_audit'],
  EDITOR: ['read', 'write'],
  VIEWER: ['read'],
  MEMBER: ['read_own'],
  GUEST: ['read_limited'],
})

async function getGuildUser(req, res) {
  const { guildId } = req.params
  if (!guildId) {
    res.status(400).json({ error: 'Не указан guildId' })
    return null
  }

  const guildUser = await prisma.guildUser.findUnique({
    where: { userId_guildId: { userId: req.user.userId, guildId } },
  })

  if (!guildUser) {
    res.status(403).json({ error: 'Доступ к серверу запрещён' })
    return null
  }
  return guildUser
}

export const requireRole = (...allowedRoles) => async (req, res, next) => {
  try {
    const guildUser = await getGuildUser(req, res)
    if (!guildUser) return

    const minimumLevel = Math.min(
      ...allowedRoles.map((role) => roleHierarchy[role] ?? Number.POSITIVE_INFINITY)
    )
    if ((roleHierarchy[guildUser.role] ?? -1) < minimumLevel) {
      return res.status(403).json({ error: 'Недостаточно прав' })
    }

    req.guildUser = guildUser
    next()
  } catch (error) {
    console.error('Role check error:', error)
    res.status(500).json({ error: 'Ошибка проверки роли' })
  }
}

export const requirePermission = (permission) => async (req, res, next) => {
  try {
    const guildUser = await getGuildUser(req, res)
    if (!guildUser) return

    const userPermissions = permissions[guildUser.role] || []
    if (!userPermissions.includes('all') && !userPermissions.includes(permission)) {
      return res.status(403).json({ error: 'Недостаточно прав' })
    }

    req.guildUser = guildUser
    next()
  } catch (error) {
    console.error('Permission check error:', error)
    res.status(500).json({ error: 'Ошибка проверки разрешений' })
  }
}
