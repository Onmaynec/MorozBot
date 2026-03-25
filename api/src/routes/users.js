import { Router } from 'express'
import { PrismaClient } from '@prisma/client'
import { requirePermission } from '../middleware/auth.js'
import { auditLog } from '../middleware/audit.js'

const router = Router()
const prisma = new PrismaClient()

// List users
router.get('/:guildId/users', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params
    const { date, status } = req.query

    const where: any = { guildId }
    if (date) where.date = date
    if (status) where.status = status

    const users = await prisma.guildUser.findMany({
      where,
      orderBy: { name: 'asc' },
    })

    // Get stats for each user
    const usersWithStats = await Promise.all(
      users.map(async (user) => {
        const stats = await prisma.userStat.findFirst({
          where: {
            userId: user.userId,
            guildId,
            date: date || new Date().toLocaleDateString('ru-RU'),
          },
        })

        return {
          userId: user.userId,
          name: user.name,
          status: user.status,
          time: user.time,
          reason: user.reason,
          role: user.role,
          onlineHours: stats?.onlineHours || 0,
          changesCount: stats?.changesCount || 0,
          updatedAt: user.updatedAt,
        }
      })
    )

    res.json(usersWithStats)
  } catch (error) {
    console.error('List users error:', error)
    res.status(500).json({ error: 'Ошибка получения пользователей' })
  }
})

// Get user details
router.get('/:guildId/users/:userId', requirePermission('read'), async (req, res) => {
  try {
    const { guildId, userId } = req.params

    const user = await prisma.guildUser.findUnique({
      where: {
        userId_guildId: { userId, guildId },
      },
    })

    if (!user) {
      return res.status(404).json({ error: 'Пользователь не найден' })
    }

    // Get user stats
    const stats = await prisma.userStat.findMany({
      where: { userId, guildId },
      orderBy: { date: 'desc' },
      take: 30,
    })

    res.json({
      ...user,
      stats,
    })
  } catch (error) {
    console.error('Get user error:', error)
    res.status(500).json({ error: 'Ошибка получения пользователя' })
  }
})

// Get user stats
router.get('/:guildId/users/:userId/stats', requirePermission('read'), async (req, res) => {
  try {
    const { guildId, userId } = req.params

    const stats = await prisma.userStat.findMany({
      where: { userId, guildId },
      orderBy: { date: 'desc' },
    })

    const totalHours = stats.reduce((sum, s) => sum + s.onlineHours, 0)
    const totalChanges = stats.reduce((sum, s) => sum + s.changesCount, 0)

    res.json({
      daily: stats,
      summary: {
        totalHours,
        totalChanges,
        averageHoursPerDay: totalHours / (stats.length || 1),
      },
    })
  } catch (error) {
    console.error('Get user stats error:', error)
    res.status(500).json({ error: 'Ошибка получения статистики' })
  }
})

// Get user history
router.get('/:guildId/users/:userId/history', requirePermission('read'), async (req, res) => {
  try {
    const { guildId, userId } = req.params

    const history = await prisma.statusHistory.findMany({
      where: { userId, guildId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    })

    res.json(history)
  } catch (error) {
    console.error('Get user history error:', error)
    res.status(500).json({ error: 'Ошибка получения истории' })
  }
})

// Update user role
router.patch('/:guildId/users/:userId/role',
  requirePermission('manage_users'),
  auditLog('USER', 'UPDATE'),
  async (req, res) => {
    try {
      const { guildId, userId } = req.params
      const { role } = req.body

      const user = await prisma.guildUser.update({
        where: {
          userId_guildId: { userId, guildId },
        },
        data: { role },
      })

      res.json(user)
    } catch (error) {
      console.error('Update role error:', error)
      res.status(500).json({ error: 'Ошибка обновления роли' })
    }
  }
)

export { router as usersRouter }
