import { Router } from 'express'
import { PrismaClient } from '@prisma/client'
import { requirePermission } from '../middleware/auth.js'
import { auditLog } from '../middleware/audit.js'

const router = Router()
const prisma = new PrismaClient()
const USER_ROLES = new Set(['OWNER', 'ADMIN', 'MODERATOR', 'EDITOR', 'VIEWER', 'MEMBER', 'GUEST'])
const today = () => new Date().toLocaleDateString('ru-RU')

router.get('/:guildId/users', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params
    const date = req.query.date ? String(req.query.date) : today()
    const status = req.query.status ? String(req.query.status) : null
    const where = { guildId }
    if (req.query.date) where.date = date
    if (status) where.status = status

    const users = await prisma.guildUser.findMany({
      where,
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    })
    const stats = await prisma.userStat.findMany({
      where: { guildId, date, userId: { in: users.map((user) => user.userId) } },
    })
    const statsByUser = new Map(stats.map((entry) => [entry.userId, entry]))

    return res.json(users.map((user) => {
      const userStats = statsByUser.get(user.userId)
      return {
        userId: user.userId,
        name: user.name,
        status: user.status,
        time: user.time,
        reason: user.reason,
        date: user.date,
        role: user.role,
        onlineHours: userStats?.onlineHours || 0,
        afkHours: userStats?.afkHours || 0,
        changesCount: userStats?.changesCount || 0,
        updatedAt: user.updatedAt,
      }
    }))
  } catch (error) {
    console.error('List users error:', error)
    return res.status(500).json({ error: 'Ошибка получения пользователей' })
  }
})

router.get('/:guildId/users/:userId', requirePermission('read'), async (req, res) => {
  try {
    const { guildId, userId } = req.params
    const user = await prisma.guildUser.findUnique({
      where: { userId_guildId: { userId, guildId } },
      include: { user: true },
    })
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' })

    const stats = await prisma.userStat.findMany({
      where: { userId, guildId },
      orderBy: { createdAt: 'desc' },
      take: 30,
    })
    return res.json({ ...user, stats })
  } catch (error) {
    console.error('Get user error:', error)
    return res.status(500).json({ error: 'Ошибка получения пользователя' })
  }
})

router.get('/:guildId/users/:userId/stats', requirePermission('read'), async (req, res) => {
  try {
    const { guildId, userId } = req.params
    const stats = await prisma.userStat.findMany({
      where: { userId, guildId },
      orderBy: { createdAt: 'desc' },
    })
    const totalHours = stats.reduce((sum, entry) => sum + entry.onlineHours, 0)
    const totalAfkHours = stats.reduce((sum, entry) => sum + entry.afkHours, 0)
    const totalChanges = stats.reduce((sum, entry) => sum + entry.changesCount, 0)
    return res.json({
      daily: stats,
      summary: {
        totalHours,
        totalAfkHours,
        totalChanges,
        averageHoursPerDay: totalHours / (stats.length || 1),
      },
    })
  } catch (error) {
    console.error('Get user stats error:', error)
    return res.status(500).json({ error: 'Ошибка получения статистики' })
  }
})

router.get('/:guildId/users/:userId/history', requirePermission('read'), async (req, res) => {
  try {
    const history = await prisma.statusHistory.findMany({
      where: { userId: req.params.userId, guildId: req.params.guildId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
    return res.json(history)
  } catch (error) {
    console.error('Get user history error:', error)
    return res.status(500).json({ error: 'Ошибка получения истории' })
  }
})

router.patch(
  '/:guildId/users/:userId/role',
  requirePermission('manage_users'),
  auditLog('USER', 'UPDATE'),
  async (req, res) => {
    try {
      const role = String(req.body.role || '').toUpperCase()
      if (!USER_ROLES.has(role)) return res.status(400).json({ error: 'Неизвестная роль' })
      if (role === 'OWNER' && req.guildUser.role !== 'OWNER') {
        return res.status(403).json({ error: 'Назначать владельца может только владелец' })
      }

      const user = await prisma.guildUser.update({
        where: {
          userId_guildId: { userId: req.params.userId, guildId: req.params.guildId },
        },
        data: { role },
      })
      return res.json(user)
    } catch (error) {
      if (error?.code === 'P2025') return res.status(404).json({ error: 'Пользователь не найден' })
      console.error('Update role error:', error)
      return res.status(500).json({ error: 'Ошибка обновления роли' })
    }
  }
)

export { router as usersRouter }
