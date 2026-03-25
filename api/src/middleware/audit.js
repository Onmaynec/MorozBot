import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

/**
 * Middleware для логирования действий
 * @param {string} entityType - Тип сущности (USER, TABLE, SETTINGS, etc)
 * @param {string} action - Действие (CREATE, UPDATE, DELETE, VIEW)
 */
export const auditLog = (entityType, action) => {
  return async (req, res, next) => {
    // Store original json method
    const originalJson = res.json.bind(res)
    
    // Override json method to capture response
    res.json = function(data) {
      // Restore original method
      res.json = originalJson
      
      // Log after response is sent
      res.on('finish', async () => {
        try {
          // Only log successful requests
          if (res.statusCode >= 200 && res.statusCode < 300) {
            await prisma.auditLog.create({
              data: {
                userId: req.user?.userId,
                guildId: req.params.guildId || req.body.guildId,
                action,
                entityType,
                entityId: req.params.id || req.params.userId || data?.id,
                oldValue: req.body.oldValue ? JSON.stringify(req.body.oldValue) : null,
                newValue: req.body ? JSON.stringify(req.body) : null,
                ipAddress: req.ip,
                userAgent: req.headers['user-agent'],
              },
            })
          }
        } catch (error) {
          console.error('Audit log error:', error)
        }
      })
      
      return originalJson(data)
    }
    
    next()
  }
}

/**
 * Сервис для создания логов вручную
 */
export const auditService = {
  async log({
    userId,
    guildId,
    action,
    entityType,
    entityId,
    oldValue,
    newValue,
    ipAddress,
    userAgent,
  }) {
    try {
      return await prisma.auditLog.create({
        data: {
          userId,
          guildId,
          action,
          entityType,
          entityId,
          oldValue: oldValue ? JSON.stringify(oldValue) : null,
          newValue: newValue ? JSON.stringify(newValue) : null,
          ipAddress,
          userAgent,
        },
      })
    } catch (error) {
      console.error('Audit service error:', error)
    }
  },

  async getLogs(guildId, options = {}) {
    const { page = 1, limit = 20, action, entityType } = options
    
    const where = { guildId }
    if (action) where.action = action
    if (entityType) where.entityType = entityType

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          user: {
            select: {
              username: true,
              avatar: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ])

    return {
      items: logs,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    }
  },
}
