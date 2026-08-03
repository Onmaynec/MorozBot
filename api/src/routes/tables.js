import { Router } from 'express'
import { PrismaClient } from '@prisma/client'
import { requirePermission } from '../middleware/auth.js'
import { auditLog } from '../middleware/audit.js'

const router = Router()
const prisma = new PrismaClient()
const currentDate = () => new Date().toLocaleDateString('ru-RU')
const currentTime = () => new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

function parseRuDate(value) {
  const [day, month, year] = String(value || '').split('.').map(Number)
  if (!day || !month || !year) return 0
  return Date.UTC(year, month - 1, day)
}

router.get('/:guildId/table', requirePermission('read'), async (req, res) => {
  try {
    const date = req.query.date ? String(req.query.date) : currentDate()
    const users = await prisma.guildUser.findMany({
      where: { guildId: req.params.guildId, date },
      orderBy: { name: 'asc' },
    })
    const byStatus = (status) => users.filter((user) => user.status === status)
    return res.json({
      date,
      online: byStatus('online').map((user) => ({ name: user.name, time: user.time })),
      afk: byStatus('afk').map((user) => ({ name: user.name, time: user.time, reason: user.reason })),
      offline: byStatus('offline').map((user) => ({ name: user.name, time: user.time })),
      total: users.length,
    })
  } catch (error) {
    console.error('Get table error:', error)
    return res.status(500).json({ error: 'Ошибка получения таблицы' })
  }
})

router.post(
  '/:guildId/table',
  requirePermission('write'),
  auditLog('TABLE', 'CREATE'),
  async (req, res) => {
    try {
      const date = currentDate()
      const result = await prisma.guildUser.updateMany({
        where: { guildId: req.params.guildId },
        data: { date, status: 'offline', time: currentTime(), reason: null },
      })
      return res.json({
        success: true,
        message: 'Новая таблица создана',
        users: result.count,
        date,
      })
    } catch (error) {
      console.error('Create table error:', error)
      return res.status(500).json({ error: 'Ошибка создания таблицы' })
    }
  }
)

router.delete(
  '/:guildId/table',
  requirePermission('delete'),
  auditLog('TABLE', 'DELETE'),
  async (req, res) => {
    try {
      const date = req.query.date ? String(req.query.date) : currentDate()
      const result = await prisma.guildUser.updateMany({
        where: { guildId: req.params.guildId, date },
        data: { status: null, time: null, reason: null, date: null },
      })
      return res.json({
        success: true,
        message: 'Таблица очищена без удаления участников',
        cleared: result.count,
      })
    } catch (error) {
      console.error('Clear table error:', error)
      return res.status(500).json({ error: 'Ошибка очистки таблицы' })
    }
  }
)

router.get('/:guildId/table/history', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params
    const where = { guildId, date: { not: null } }
    if (req.query.date) where.date = String(req.query.date)

    const history = await prisma.guildUser.groupBy({
      by: ['date'],
      where,
      _count: { userId: true },
    })
    const result = await Promise.all(history.map(async (entry) => ({
      date: entry.date,
      totalUsers: entry._count.userId,
      onlineCount: await prisma.guildUser.count({
        where: { guildId, date: entry.date, status: 'online' },
      }),
    })))
    result.sort((left, right) => parseRuDate(right.date) - parseRuDate(left.date))
    return res.json(result)
  } catch (error) {
    console.error('Get history error:', error)
    return res.status(500).json({ error: 'Ошибка получения истории' })
  }
})

export { router as tablesRouter }
