import jwt from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Требуется авторизация' })
    }

    const token = authHeader.substring(7)
    
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key')
    
    // Check session in database
    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: true },
    })

    if (!session || session.expiresAt < new Date()) {
      return res.status(401).json({ error: 'Сессия истекла' })
    }

    // Update last activity
    await prisma.session.update({
      where: { id: session.id },
      data: { lastActivity: new Date() },
    })

    // Attach user to request
    req.user = session.user
    req.session = session
    
    next()
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Неверный токен' })
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Токен истёк' })
    }
    
    console.error('Auth middleware error:', error)
    res.status(500).json({ error: 'Ошибка сервера' })
  }
}

// Check role permissions
export const requireRole = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      const { guildId } = req.params
      const userId = req.user.userId

      const guildUser = await prisma.guildUser.findUnique({
        where: {
          userId_guildId: {
            userId,
            guildId,
          },
        },
      })

      if (!guildUser) {
        return res.status(403).json({ error: 'Доступ запрещён' })
      }

      const roleHierarchy = {
        OWNER: 5,
        ADMIN: 4,
        MODERATOR: 3,
        EDITOR: 2,
        VIEWER: 1,
        MEMBER: 0,
        GUEST: -1,
      }

      const userRoleLevel = roleHierarchy[guildUser.role] || 0
      const requiredLevel = Math.max(...allowedRoles.map(r => roleHierarchy[r] || 0))

      if (userRoleLevel < requiredLevel) {
        return res.status(403).json({ error: 'Недостаточно прав' })
      }

      req.guildUser = guildUser
      next()
    } catch (error) {
      console.error('Role check error:', error)
      res.status(500).json({ error: 'Ошибка сервера' })
    }
  }
}

// Check specific permissions
export const requirePermission = (permission) => {
  return async (req, res, next) => {
    try {
      const { guildId } = req.params
      const userId = req.user.userId

      const guildUser = await prisma.guildUser.findUnique({
        where: {
          userId_guildId: {
            userId,
            guildId,
          },
        },
      })

      if (!guildUser) {
        return res.status(403).json({ error: 'Доступ запрещён' })
      }

      const permissions = {
        OWNER: ['all'],
        ADMIN: ['read', 'write', 'delete', 'manage_users', 'manage_settings', 'view_audit'],
        MODERATOR: ['read', 'write', 'manage_users', 'view_audit'],
        EDITOR: ['read', 'write'],
        VIEWER: ['read'],
        MEMBER: ['read_own'],
        GUEST: ['read_limited'],
      }

      const userPermissions = permissions[guildUser.role] || []
      
      if (!userPermissions.includes('all') && !userPermissions.includes(permission)) {
        return res.status(403).json({ error: 'Недостаточно прав' })
      }

      next()
    } catch (error) {
      console.error('Permission check error:', error)
      res.status(500).json({ error: 'Ошибка сервера' })
    }
  }
}
