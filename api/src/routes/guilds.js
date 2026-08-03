import { Router } from 'express'
import { PrismaClient } from '@prisma/client'
import { requirePermission } from '../middleware/auth.js'
import { auditLog } from '../middleware/audit.js'

const router = Router()
const prisma = new PrismaClient()
const SETTINGS_FIELDS = new Set([
  'tableChannelId', 'systemChannelId', 'logChannelId', 'welcomeChannelId',
  'autoTime', 'autoEnabled', 'language', 'timezone',
])

router.get('/', async (req, res) => {
  try {
    const guildUsers = await prisma.guildUser.findMany({
      where: { userId: req.user.userId },
      include: { guild: true },
    })
    const counts = await prisma.guildUser.groupBy({
      by: ['guildId'],
      where: { guildId: { in: guildUsers.map((entry) => entry.guildId) } },
      _count: { userId: true },
    })
    const countByGuild = new Map(counts.map((entry) => [entry.guildId, entry._count.userId]))
    return res.json(guildUsers.map((entry) => ({
      id: entry.guildId,
      name: entry.guild?.guildName || 'Unknown',
      icon: entry.guild?.icon,
      memberCount: countByGuild.get(entry.guildId) || 0,
      role: entry.role,
      settings: {
        tableChannelId: entry.guild?.tableChannelId,
        systemChannelId: entry.guild?.systemChannelId,
        language: entry.guild?.language || 'ru',
        timezone: entry.guild?.timezone || 'Europe/Moscow',
        autoEnabled: entry.guild?.autoEnabled || false,
        autoTime: entry.guild?.autoTime,
      },
    })))
  } catch (error) {
    console.error('Get guilds error:', error)
    return res.status(500).json({ error: 'Ошибка получения серверов' })
  }
})

router.get('/:guildId', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params
    const guild = await prisma.guildSettings.findUnique({ where: { guildId } })
    if (!guild) return res.status(404).json({ error: 'Сервер не найден' })

    const date = new Date().toLocaleDateString('ru-RU')
    const [totalUsers, onlineToday] = await Promise.all([
      prisma.guildUser.count({ where: { guildId } }),
      prisma.guildUser.count({ where: { guildId, date, status: 'online' } }),
    ])
    return res.json({
      id: guild.guildId,
      name: guild.guildName,
      icon: guild.icon,
      settings: {
        tableChannelId: guild.tableChannelId,
        systemChannelId: guild.systemChannelId,
        logChannelId: guild.logChannelId,
        welcomeChannelId: guild.welcomeChannelId,
        language: guild.language,
        timezone: guild.timezone,
        autoEnabled: guild.autoEnabled,
        autoTime: guild.autoTime,
      },
      stats: { totalUsers, onlineToday },
    })
  } catch (error) {
    console.error('Get guild error:', error)
    return res.status(500).json({ error: 'Ошибка получения сервера' })
  }
})

router.patch(
  '/:guildId/settings',
  requirePermission('manage_settings'),
  auditLog('SETTINGS', 'UPDATE'),
  async (req, res) => {
    try {
      const updates = Object.fromEntries(
        Object.entries(req.body || {}).filter(([key]) => SETTINGS_FIELDS.has(key))
      )
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: 'Нет допустимых настроек для обновления' })
      }
      return res.json(await prisma.guildSettings.update({
        where: { guildId: req.params.guildId },
        data: updates,
      }))
    } catch (error) {
      if (error?.code === 'P2025') return res.status(404).json({ error: 'Сервер не найден' })
      console.error('Update settings error:', error)
      return res.status(500).json({ error: 'Ошибка обновления настроек' })
    }
  }
)

router.get('/:guildId/stats', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params
    const date = new Date().toLocaleDateString('ru-RU')
    const [totalUsers, todayUsers, dailyStats, recentChanges] = await Promise.all([
      prisma.guildUser.count({ where: { guildId } }),
      prisma.guildUser.findMany({ where: { guildId, date } }),
      prisma.userStat.aggregate({
        where: { guildId, date },
        _sum: { onlineHours: true, afkHours: true },
      }),
      prisma.statusHistory.findMany({
        where: { guildId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
    ])
    const onlineCount = todayUsers.filter((user) => user.status === 'online').length
    return res.json({
      totalUsers,
      onlineToday: onlineCount,
      averageOnline: (dailyStats._sum.onlineHours || 0) / (todayUsers.length || 1),
      afkHours: dailyStats._sum.afkHours || 0,
      activityRate: onlineCount / (totalUsers || 1),
      recentChanges,
    })
  } catch (error) {
    console.error('Get stats error:', error)
    return res.status(500).json({ error: 'Ошибка получения статистики' })
  }
})

router.get('/:guildId/activity', requirePermission('read'), async (req, res) => {
  try {
    const dateFilter = {}
    if (req.query.from) dateFilter.gte = String(req.query.from)
    if (req.query.to) dateFilter.lte = String(req.query.to)
    const where = { guildId: req.params.guildId }
    if (Object.keys(dateFilter).length > 0) where.date = dateFilter

    const hourlyStats = await prisma.activityStat.findMany({
      where,
      orderBy: [{ date: 'asc' }, { hour: 'asc' }],
    })
    const hourly = Array.from({ length: 24 }, (_, hour) => ({
      hour: `${String(hour).padStart(2, '0')}:00`, online: 0, afk: 0, offline: 0,
    }))
    for (const stat of hourlyStats) {
      hourly[stat.hour].online += stat.onlineCount
      hourly[stat.hour].afk += stat.afkCount
      hourly[stat.hour].offline += stat.offlineCount
    }
    const dailyStats = await prisma.activityStat.groupBy({
      by: ['date'],
      where,
      _sum: { onlineCount: true, afkCount: true, offlineCount: true },
    })
    return res.json({
      hourly,
      daily: dailyStats.map((entry) => ({
        date: entry.date,
        online: entry._sum.onlineCount || 0,
        afk: entry._sum.afkCount || 0,
        offline: entry._sum.offlineCount || 0,
      })),
    })
  } catch (error) {
    console.error('Get activity error:', error)
    return res.status(500).json({ error: 'Ошибка получения активности' })
  }
})

export { router as guildsRouter }
