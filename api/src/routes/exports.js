import { Router } from 'express'
import { PrismaClient } from '@prisma/client'
import { requirePermission } from '../middleware/auth.js'
import { auditLog } from '../middleware/audit.js'
import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'
import 'jspdf-autotable'

const router = Router()
const prisma = new PrismaClient()

// List exports
router.get('/:guildId/exports', requirePermission('read'), async (req, res) => {
  try {
    const { guildId } = req.params

    const exports = await prisma.export.findMany({
      where: { guildId },
      orderBy: { createdAt: 'desc' },
    })

    res.json(exports)
  } catch (error) {
    console.error('List exports error:', error)
    res.status(500).json({ error: 'Ошибка получения экспортов' })
  }
})

// Create export
router.post('/:guildId/exports',
  requirePermission('read'),
  auditLog('EXPORT', 'CREATE'),
  async (req, res) => {
    try {
      const { guildId } = req.params
      const { type, filters } = req.body

      // Create export record
      const exportRecord = await prisma.export.create({
        data: {
          guildId,
          userId: req.user.userId,
          type,
          filename: `export-${Date.now()}.${type === 'excel' ? 'xlsx' : type === 'pdf' ? 'pdf' : 'csv'}`,
          status: 'processing',
          filters: filters ? JSON.stringify(filters) : null,
        },
      })

      // Start export process (async)
      processExport(exportRecord.id, guildId, type, filters)

      res.json({
        id: exportRecord.id,
        status: 'processing',
        message: 'Экспорт создан и обрабатывается',
      })
    } catch (error) {
      console.error('Create export error:', error)
      res.status(500).json({ error: 'Ошибка создания экспорта' })
    }
  }
)

// Download export
router.get('/:guildId/exports/:exportId/download', requirePermission('read'), async (req, res) => {
  try {
    const { exportId } = req.params

    const exportRecord = await prisma.export.findUnique({
      where: { id: parseInt(exportId) },
    })

    if (!exportRecord) {
      return res.status(404).json({ error: 'Экспорт не найден' })
    }

    if (exportRecord.status !== 'completed') {
      return res.status(400).json({ error: 'Экспорт ещё не готов' })
    }

    // In production, serve file from storage
    // For demo, we'll generate on-the-fly
    res.json({ message: 'Download endpoint - implement file storage' })
  } catch (error) {
    console.error('Download export error:', error)
    res.status(500).json({ error: 'Ошибка скачивания' })
  }
})

// Process export
async function processExport(exportId: number, guildId: string, type: string, filters: any) {
  try {
    const today = new Date().toLocaleDateString('ru-RU')
    
    // Get data
    const users = await prisma.guildUser.findMany({
      where: {
        guildId,
        date: filters?.dateFrom || today,
      },
    })

    let buffer: Buffer

    if (type === 'excel') {
      buffer = await generateExcel(users)
    } else if (type === 'pdf') {
      buffer = await generatePDF(users)
    } else {
      buffer = await generateCSV(users)
    }

    // Save file (in production, upload to S3 or similar)
    // For now, just mark as completed
    await prisma.export.update({
      where: { id: exportId },
      data: {
        status: 'completed',
        completedAt: new Date(),
      },
    })
  } catch (error) {
    console.error('Process export error:', error)
    await prisma.export.update({
      where: { id: exportId },
      data: { status: 'failed' },
    })
  }
}

async function generateExcel(users: any[]): Promise<Buffer> {
  const wb = XLSX.utils.book_new()
  
  const data = users.map(u => ({
    'Имя': u.name,
    'Статус': u.status,
    'Время': u.time,
    'Причина': u.reason || '-',
    'Дата': u.date,
  }))

  const ws = XLSX.utils.json_to_sheet(data)
  XLSX.utils.book_append_sheet(wb, ws, 'Пользователи')

  return XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' })
}

async function generatePDF(users: any[]): Promise<Buffer> {
  const doc = new jsPDF()
  
  // Title
  doc.setFontSize(20)
  doc.text('Отчёт по контрактам', 14, 20)
  
  doc.setFontSize(12)
  doc.text(`Дата: ${new Date().toLocaleDateString('ru-RU')}`, 14, 30)
  doc.text(`Всего пользователей: ${users.length}`, 14, 38)

  // Table
  const tableData = users.map(u => [
    u.name,
    u.status,
    u.time,
    u.reason || '-',
  ])

  ;(doc as any).autoTable({
    head: [['Имя', 'Статус', 'Время', 'Причина']],
    body: tableData,
    startY: 50,
    styles: { font: 'helvetica', fontSize: 10 },
    headStyles: { fillColor: [59, 130, 246] },
  })

  return Buffer.from(doc.output('arraybuffer'))
}

async function generateCSV(users: any[]): Promise<Buffer> {
  const headers = ['Имя', 'Статус', 'Время', 'Причина', 'Дата']
  const rows = users.map(u => [u.name, u.status, u.time, u.reason || '-', u.date])
  
  const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
  return Buffer.from('\ufeff' + csv, 'utf-8')
}

export { router as exportsRouter }
