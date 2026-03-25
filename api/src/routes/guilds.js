import { Router } from 'express'
import { PrismaClient } from '@prisma/client'
import { requireRole, requirePermission } from '../middleware/auth.js'
import { auditLog } from '../middleware/audit.js'

const router = Router()
const prisma = new PrismaClient()

// Get all guilds for user
router.get('/', async (req, res) => {
  try {
    const guildUsers = await prisma.guildUser.findMany({
      where: { userId: req.user.userId },
      include: {
        guild: true,
      },
    })

    const guilds = guildUsers.map(gu => ({
      id: gu.guildId,
      name: gu.guild?.guildName || 'Unknown',
      icon: gu.guild?.icon,
      memberCount: 0, // TODO: get actual count
      role: gu.role,
      settings: {
        tableChannelId: gu.guild?.tableChannelId,
        systemChannelId: gu.guild?.systemChannelId,
        language: gu.guild?.language || 'ru',
        autoEnabled: gu.guild?.autoEnabled || false,
        autoTime: gu.guild?.autoTime,
      },
    }))

    res.json(guilds)
  } catch (error) {
    console.error('Get guilds error:', error)
    res.status(500).json({ error: 'Ошибка получения серверов' })
  }
})

// Get guild details
router.get('/:guildId', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params

    const guild = await prisma.guildSettings.findUnique({
      where: { guildId },
    })

    if (!guild) {
      return res.status(404).json({ error: 'Сервер не найден' })
    }

    // Get stats
    const totalUsers = await prisma.guildUser.count({
      where: { guildId },
    })

    const today = new Date().toLocaleDateString('ru-RU')
    const onlineToday = await prisma.guildUser.count({
      where: { guildId, date: today, status: 'online' },
    })

    res.json({
      id: guild.guildId,
      name: guild.guildName,
      icon: guild.icon,
      settings: {
        tableChannelId: guild.tableChannelId,
        systemChannelId: guild.systemChannelId,
        logChannelId: guild.logChannelId,
        language: guild.language,
        autoEnabled: guild.autoEnabled,
        autoTime: guild.autoTime,
      },
      stats: {
        totalUsers,
        onlineToday,
      },
    })
  } catch (error) {
    console.error('Get guild error:', error)
    res.status(500).json({ error: 'Ошибка получения сервера' })
  }
})

// Update guild settings
router.patch('/:guildId/settings', 
  requirePermission('manage_settings'),
  auditLog('SETTINGS', 'UPDATE'),
  async (req, res) => {
    try {
      const { guildId } = req.params
      const updates = req.body

      const guild = await prisma.guildSettings.update({
        where: { guildId },
        data: updates,
      })

      res.json(guild)
    } catch (error) {
      console.error('Update settings error:', error)
      res.status(500).json({ error: 'Ошибка обновления настроек' })
    }
  }
)

// Get guild stats
router.get('/:guildId/stats', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params

    const totalUsers = await prisma.guildUser.count({
      where: { guildId },
    })

    const today = new Date().toLocaleDateString('ru-RU')
    const todayUsers = await prisma.guildUser.findMany({
      where: { guildId, date: today },
    })

    const onlineCount = todayUsers.filter(u => u.status === 'online').length
    const totalOnlineHours = todayUsers.reduce((sum, u) => sum + (u.onlineHours || 0), 0)

    // Get recent changes
    const recentChanges = await prisma.statusHistory.findMany({
      where: { guildId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    })

    res.json({
      totalUsers,
      onlineToday: onlineCount,
      averageOnline: totalOnlineHours / (todayUsers.length || 1),
      activityRate: onlineCount / (totalUsers || 1),
      recentChanges,
    })
  } catch (error) {
    console.error('Get stats error:', error)
    res.status(500).json({ error: 'Ошибка получения статистики' })
  }
})

// Get activity data
router.get('/:guildId/activity', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params
    const { from, to } = req.query

    // Get hourly activity
    const hourlyStats = await prisma.activityStat.findMany({
      where: {
        guildId,
        date: { gte: from, lte: to },
      },
      orderBy: { hour: 'asc' },
    })

    // Aggregate by hour
    const hourly = Array.from({ length: 24 }, (_, i) => ({
      hour: `${i.toString().padStart(2, '0')}:00`,
      online: 0,
      afk: 0,
      offline: 0,
    }))

    hourlyStats.forEach(stat => {
      if (hourly[stat.hour]) {
        hourly[stat.hour].online += stat.onlineCount
        hourly[stat.hour].afk += stat.afkCount
        hourly[stat.hour].offline += stat.offlineCount
      }
    })

    // Get daily activity
    const dailyStats = await prisma.activityStat.groupBy({
      by: ['date'],
      where: {
        guildId,
        date: { gte: from, lte: to },
      },
      _sum: {
        onlineCount: true,
        afkCount: true,
        offlineCount: true,
      },
    })

    res.json({
      hourly,
      daily: dailyStats.map(d => ({
        date: d.date,
        online: d._sum.onlineCount,
        afk: d._sum.afkCount,
        offline: d._sum.offlineCount,
      })),
    })
  } catch (error) {
    console.error('Get activity error:', error)
    res.status(500).json({ error: 'Ошибка получения активности' })
  }
})

export { router as guildsRouter }
