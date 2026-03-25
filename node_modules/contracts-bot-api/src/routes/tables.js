import { Router } from 'express'
import { PrismaClient } from '@prisma/client'
import { requirePermission } from '../middleware/auth.js'
import { auditLog } from '../middleware/audit.js'

const router = Router()
const prisma = new PrismaClient()

// Get current table
router.get('/:guildId/table', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params
    const today = new Date().toLocaleDateString('ru-RU')

    const users = await prisma.guildUser.findMany({
      where: { guildId, date: today },
    })

    const online = users.filter(u => u.status === 'online')
    const afk = users.filter(u => u.status === 'afk')
    const offline = users.filter(u => u.status === 'offline')

    res.json({
      date: today,
      online: online.map(u => ({ name: u.name, time: u.time })),
      afk: afk.map(u => ({ name: u.name, time: u.time, reason: u.reason })),
      offline: offline.map(u => ({ name: u.name, time: u.time })),
      total: users.length,
    })
  } catch (error) {
    console.error('Get table error:', error)
    res.status(500).json({ error: 'Ошибка получения таблицы' })
  }
})

// Create new table
router.post('/:guildId/table',
  requirePermission('write'),
  auditLog('TABLE', 'CREATE'),
  async (req, res) => {
    try {
      const { guildId } = req.params
      const today = new Date().toLocaleDateString('ru-RU')

      // Clear today's data
      await prisma.guildUser.deleteMany({
        where: { guildId, date: today },
      })

      res.json({ success: true, message: 'Таблица создана' })
    } catch (error) {
      console.error('Create table error:', error)
      res.status(500).json({ error: 'Ошибка создания таблицы' })
    }
  }
)

// Clear table
router.delete('/:guildId/table',
  requirePermission('delete'),
  auditLog('TABLE', 'DELETE'),
  async (req, res) => {
    try {
      const { guildId } = req.params
      const today = new Date().toLocaleDateString('ru-RU')

      const result = await prisma.guildUser.deleteMany({
        where: { guildId, date: today },
      })

      res.json({ 
        success: true, 
        message: 'Таблица очищена',
        deleted: result.count,
      })
    } catch (error) {
      console.error('Clear table error:', error)
      res.status(500).json({ error: 'Ошибка очистки таблицы' })
    }
  }
)

// Get table history
router.get('/:guildId/table/history', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params
    const { date } = req.query

    const where: any = { guildId }
    if (date) where.date = date

    const history = await prisma.guildUser.groupBy({
      by: ['date'],
      where,
      _count: {
        userId: true,
      },
    })

    const historyWithStats = await Promise.all(
      history.map(async (h) => {
        const onlineCount = await prisma.guildUser.count({
          where: { guildId, date: h.date, status: 'online' },
        })

        return {
          date: h.date,
          totalUsers: h._count.userId,
          onlineCount,
        }
      })
    )

    res.json(historyWithStats.sort((a, b) => 
      new Date(b.date).getTime() - new Date(a.date).getTime()
    ))
  } catch (error) {
    console.error('Get history error:', error)
    res.status(500).json({ error: 'Ошибка получения истории' })
  }
})

export { router as tablesRouter }
