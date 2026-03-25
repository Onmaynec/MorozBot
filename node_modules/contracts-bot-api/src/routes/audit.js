import { Router } from 'express'
import { requirePermission } from '../middleware/auth.js'
import { auditService } from '../middleware/audit.js'

const router = Router()

// Get audit logs
router.get('/:guildId/audit', requirePermission('view_audit'), async (req, res) => {
  try {
    const { guildId } = req.params
    const { page = 1, limit = 20, action } = req.query

    const logs = await auditService.getLogs(guildId, {
      page: parseInt(page),
      limit: parseInt(limit),
      action,
    })

    res.json(logs)
  } catch (error) {
    console.error('Get audit logs error:', error)
    res.status(500).json({ error: 'Ошибка получения логов' })
  }
})

// Export audit logs
router.get('/:guildId/audit/export', requirePermission('view_audit'), async (req, res) => {
  try {
    const { guildId } = req.params
    const { format = 'json' } = req.query

    const logs = await auditService.getLogs(guildId, { limit: 10000 })

    if (format === 'csv') {
      const headers = ['Date', 'User', 'Action', 'Entity', 'Details', 'IP']
      const rows = logs.items.map(log => [
        log.createdAt,
        log.user?.username || 'System',
        log.action,
        log.entityType,
        log.newValue || '-',
        log.ipAddress || '-',
      ])

      const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
      
      res.setHeader('Content-Type', 'text/csv')
      res.setHeader('Content-Disposition', `attachment; filename="audit-${Date.now()}.csv"`)
      res.send(csv)
    } else {
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Content-Disposition', `attachment; filename="audit-${Date.now()}.json"`)
      res.json(logs.items)
    }
  } catch (error) {
    console.error('Export audit error:', error)
    res.status(500).json({ error: 'Ошибка экспорта' })
  }
})

export { router as auditRouter }
