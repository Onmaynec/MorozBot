import { Router } from 'express'
import { PrismaClient } from '@prisma/client'
import { requirePermission } from '../middleware/auth.js'
import { auditLog } from '../middleware/audit.js'
import * as XLSX from 'xlsx'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { mkdir, writeFile, access } from 'node:fs/promises'
import { constants } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const router = Router()
const prisma = new PrismaClient()
const storageDir = fileURLToPath(new URL('../../storage/exports/', import.meta.url))
const exportTypes = new Set(['excel', 'pdf', 'csv'])
const extensions = { excel: 'xlsx', pdf: 'pdf', csv: 'csv' }

router.get('/:guildId/exports', requirePermission('read'), async (req, res) => {
  try {
    const records = await prisma.export.findMany({
      where: { guildId: req.params.guildId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })

    return res.json(records)
  } catch (error) {
    console.error('List exports error:', error)
    return res.status(500).json({ error: 'Ошибка получения экспортов' })
  }
})

router.post(
  '/:guildId/exports',
  requirePermission('read'),
  auditLog('EXPORT', 'CREATE'),
  async (req, res) => {
    try {
      const { guildId } = req.params
      const type = String(req.body.type || '').toLowerCase()
      const filters = req.body.filters && typeof req.body.filters === 'object'
        ? req.body.filters
        : {}

      if (!exportTypes.has(type)) {
        return res.status(400).json({ error: 'Поддерживаются excel, pdf и csv' })
      }

      const filename = `export-${Date.now()}-${randomUUID().slice(0, 8)}.${extensions[type]}`
      const record = await prisma.export.create({
        data: {
          guildId,
          userId: req.user.userId,
          type,
          filename,
          status: 'processing',
          filters: JSON.stringify(filters),
        },
      })

      void processExport(record.id, guildId, type, filters, filename)
      return res.status(202).json({
        id: record.id,
        status: 'processing',
        message: 'Экспорт поставлен в очередь',
      })
    } catch (error) {
      console.error('Create export error:', error)
      return res.status(500).json({ error: 'Ошибка создания экспорта' })
    }
  }
)

router.get(
  '/:guildId/exports/:exportId/download',
  requirePermission('read'),
  async (req, res) => {
    try {
      const exportId = Number.parseInt(req.params.exportId, 10)
      if (!Number.isInteger(exportId)) {
        return res.status(400).json({ error: 'Некорректный идентификатор экспорта' })
      }

      const record = await prisma.export.findFirst({
        where: { id: exportId, guildId: req.params.guildId },
      })

      if (!record) {
        return res.status(404).json({ error: 'Экспорт не найден' })
      }

      if (record.status !== 'completed') {
        return res.status(409).json({ error: 'Экспорт ещё не готов' })
      }

      const filePath = join(storageDir, record.filename)
      await access(filePath, constants.R_OK)
      res.setHeader('Cache-Control', 'private, no-store')
      return res.download(filePath, record.filename)
    } catch (error) {
      if (error?.code === 'ENOENT') {
        return res.status(410).json({ error: 'Файл экспорта больше недоступен' })
      }
      console.error('Download export error:', error)
      return res.status(500).json({ error: 'Ошибка скачивания экспорта' })
    }
  }
)

async function processExport(exportId, guildId, type, filters, filename) {
  try {
    const where = { guildId }
    if (filters.date) where.date = String(filters.date)
    if (filters.status) where.status = String(filters.status)

    const users = await prisma.guildUser.findMany({
      where,
      orderBy: { name: 'asc' },
    })

    let buffer
    if (type === 'excel') buffer = generateExcel(users)
    else if (type === 'pdf') buffer = generatePDF(users)
    else buffer = generateCSV(users)

    await mkdir(storageDir, { recursive: true })
    await writeFile(join(storageDir, filename), buffer)

    await prisma.export.update({
      where: { id: exportId },
      data: { status: 'completed', completedAt: new Date() },
    })
  } catch (error) {
    console.error('Process export error:', error)
    await prisma.export
      .update({ where: { id: exportId }, data: { status: 'failed' } })
      .catch(() => {})
  }
}

function exportRows(users) {
  return users.map((user) => ({
    Имя: user.name || '-',
    Статус: user.status || '-',
    Время: user.time || '-',
    Причина: user.reason || '-',
    Дата: user.date || '-',
  }))
}

function generateExcel(users) {
  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.json_to_sheet(exportRows(users))
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Пользователи')
  return XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' })
}

function generatePDF(users) {
  const doc = new jsPDF()
  doc.setFontSize(18)
  doc.text('MorozBot export', 14, 20)
  doc.setFontSize(11)
  doc.text(`Created: ${new Date().toISOString()}`, 14, 29)
  doc.text(`Users: ${users.length}`, 14, 36)

  autoTable(doc, {
    head: [['Name', 'Status', 'Time', 'Reason', 'Date']],
    body: users.map((user) => [
      user.name || '-',
      user.status || '-',
      user.time || '-',
      user.reason || '-',
      user.date || '-',
    ]),
    startY: 44,
    styles: { font: 'helvetica', fontSize: 9 },
  })

  return Buffer.from(doc.output('arraybuffer'))
}

function csvCell(value) {
  const text = String(value ?? '')
  return `"${text.replaceAll('"', '""')}"`
}

function generateCSV(users) {
  const headers = ['Имя', 'Статус', 'Время', 'Причина', 'Дата']
  const rows = users.map((user) => [
    user.name,
    user.status,
    user.time,
    user.reason,
    user.date,
  ])
  const csv = [headers, ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\n')

  return Buffer.from(`\ufeff${csv}`, 'utf-8')
}

export { router as exportsRouter }
