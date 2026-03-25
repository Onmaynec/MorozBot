# Отчёт об ошибках в проекте MorozBot

## Критические ошибки (блокируют запуск)

### 1. Отсутствует директория `bot/` 
**Файл:** `package.json` (строка 9)

В workspaces указана директория `"bot"`, но её не существует:
```json
"workspaces": [
  "admin-panel",
  "api",
  "bot"  // ← Этой папки нет!
]
```

**Скрипт `npm run dev:bot` не работает:**
```bash
> cd bot && npm run dev
sh: 1: cd: can't cd to bot
```

**Исправление:** Создайте директорию `bot/` с кодом Discord бота или удалите из workspaces если бот не нужен.

---

### 2. TypeScript синтаксис в JavaScript файлах

Несколько файлов используют TypeScript аннотации типов ( `: type` ), что вызывает синтаксическую ошибку в JavaScript:

#### Файл: `api/src/routes/users.js` (строка 15)
```javascript
// ❌ Ошибка:
const where: any = { guildId }

// ✅ Исправление:
const where = { guildId }
```

#### Файл: `api/src/routes/tables.js` (строка 89)
```javascript
// ❌ Ошибка:
const where: any = { guildId }

// ✅ Исправление:
const where = { guildId }
```

#### Файл: `api/src/routes/exports.js` (строки 92, 132, 149, 179)
```javascript
// ❌ Ошибки:
async function processExport(exportId: number, guildId: string, type: string, filters: any) {
async function generateExcel(users: any[]): Promise<Buffer> {
async function generatePDF(users: any[]): Promise<Buffer> {
async function generateCSV(users: any[]): Promise<Buffer> {

// ✅ Исправления:
async function processExport(exportId, guildId, type, filters) {
async function generateExcel(users) {
async function generatePDF(users) {
async function generateCSV(users) {
```

**Также в exports.js строка 168:**
```javascript
// ❌ Ошибка:
;(doc as any).autoTable({

// ✅ Исправление:
doc.autoTable({
```

---

### 3. Зарезервированное слово `exports` как имя переменной

**Файл:** `api/src/routes/exports.js` (строки 17, 22)

```javascript
// ❌ Ошибка - 'exports' зарезервировано в Node.js:
const exports = await prisma.export.findMany({

// ✅ Исправление:
const exportRecords = await prisma.export.findMany({
```

---

## Ошибки схемы Prisma

### 4. Отсутствует отношение `guild` в модели `GuildUser`

**Файл:** `prisma/schema.prisma`

В коде (`api/src/routes/guilds.js:16, 46`) используется:
```javascript
gu.guild?.guildName
gu.guild?.icon
```

Но в схеме нет отношения к `GuildSettings`:

```prisma
// ❌ Текущая схема (нет отношения):
model GuildUser {
  // ... поля ...
  user      User     @relation(fields: [userId], references: [userId], onDelete: Cascade)
  // guild отсутствует!
}

// ✅ Исправленная схема:
model GuildUser {
  // ... поля ...
  user      User     @relation(fields: [userId], references: [userId], onDelete: Cascade)
  guild     GuildSettings @relation(fields: [guildId], references: [guildId], onDelete: Cascade)
}

model GuildSettings {
  // ... поля ...
  users     GuildUser[]  // добавить это отношение
}
```

---

### 5. Отсутствует поле `onlineHours` в модели `GuildUser`

**Файл:** `api/src/routes/guilds.js` (строка 124)

```javascript
const totalOnlineHours = todayUsers.reduce((sum, u) => sum + (u.onlineHours || 0), 0)
```

Но в схеме `GuildUser` нет поля `onlineHours`.

**Исправление:** Добавьте поле в схему или удалите использование:
```prisma
model GuildUser {
  // ... существующие поля ...
  onlineHours Float?   @default(0) @map("online_hours")
}
```

---

## Предупреждения

### 6. Отсутствует директория `logs/`

**Файлы:** `api/src/index.js`, `api/src/middleware/errorHandler.js`

```javascript
new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
new winston.transports.File({ filename: 'logs/combined.log' }),
```

Winston может не создать директорию автоматически.

**Исправление:** Создайте директорию `api/logs/` или добавьте в код:
```javascript
import fs from 'fs'
if (!fs.existsSync('logs')) {
  fs.mkdirSync('logs')
}
```

---

### 7. Discord токен в .env файле

**Файл:** `.env` (строка 12)

```env
DISCORD_TOKEN=MTQ4NjI1NjA4NDA0MDgxMDU4Nw.GsGe6p.xUpijiWGT8EUfO0YmJsyWWqfTdgqFTNCN20z24
```

⚠️ **Токен виден в репозитории!** Это угроза безопасности. Немедленно:
1. Сбросьте токен в Discord Developer Portal
2. Добавьте `.env` в `.gitignore`
3. Используйте `.env.example` как шаблон

---

## Исправленные файлы

Ниже приведены исправленные версии файлов с ошибками:

### api/src/routes/users.js (исправленный)
```javascript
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

    const where = { guildId }  // ← Исправлено: убрано ": any"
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
```

### api/src/routes/tables.js (исправленный)
```javascript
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

    const where = { guildId }  // ← Исправлено: убрано ": any"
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
```

### api/src/routes/exports.js (исправленный)
```javascript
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

    const exportRecords = await prisma.export.findMany({  // ← Исправлено: exports → exportRecords
      where: { guildId },
      orderBy: { createdAt: 'desc' },
    })

    res.json(exportRecords)  // ← Исправлено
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
async function processExport(exportId, guildId, type, filters) {  // ← Исправлено: убраны типы
  try {
    const today = new Date().toLocaleDateString('ru-RU')
    
    // Get data
    const users = await prisma.guildUser.findMany({
      where: {
        guildId,
        date: filters?.dateFrom || today,
      },
    })

    let buffer  // ← Исправлено: убрано ": Buffer"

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

async function generateExcel(users) {  // ← Исправлено: убраны типы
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

async function generatePDF(users) {  // ← Исправлено: убраны типы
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

  doc.autoTable({  // ← Исправлено: убрано "(doc as any)"
    head: [['Имя', 'Статус', 'Время', 'Причина']],
    body: tableData,
    startY: 50,
    styles: { font: 'helvetica', fontSize: 10 },
    headStyles: { fillColor: [59, 130, 246] },
  })

  return Buffer.from(doc.output('arraybuffer'))
}

async function generateCSV(users) {  // ← Исправлено: убраны типы
  const headers = ['Имя', 'Статус', 'Время', 'Причина', 'Дата']
  const rows = users.map(u => [u.name, u.status, u.time, u.reason || '-', u.date])
  
  const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
  return Buffer.from('\ufeff' + csv, 'utf-8')
}

export { router as exportsRouter }
```

### prisma/schema.prisma (исправленная)
```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

// ====================
// Пользователи и роли
// ====================

model User {
  id            Int         @id @default(autoincrement())
  userId        String      @unique @map("user_id")
  username      String?
  discriminator String?
  avatar        String?
  email         String?
  createdAt     DateTime    @default(now()) @map("created_at")
  updatedAt     DateTime    @updatedAt @map("updated_at")
  
  // Relations
  guildUsers    GuildUser[]
  auditLogs     AuditLog[]
  sessions      Session[]
  twoFactor     TwoFactor?
  
  @@map("users")
}

model GuildUser {
  id          Int      @id @default(autoincrement())
  userId      String   @map("user_id")
  guildId     String   @map("guild_id")
  role        UserRole @default(MEMBER)
  name        String?
  status      String?
  time        String?
  reason      String?
  date        String?
  onlineHours Float?   @default(0) @map("online_hours")  // ← Добавлено
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")
  
  // Relations
  user        User     @relation(fields: [userId], references: [userId], onDelete: Cascade)
  guild       GuildSettings @relation(fields: [guildId], references: [guildId], onDelete: Cascade)  // ← Добавлено
  
  @@unique([userId, guildId])
  @@index([guildId, date])
  @@map("guild_users")
}

enum UserRole {
  OWNER       // Владелец - полный доступ
  ADMIN       // Админ - управление ботом
  MODERATOR   // Модератор - управление таблицами
  EDITOR      // Редактор - редактирование без удаления
  VIEWER      // Только просмотр
  MEMBER      // Обычный участник
  GUEST       // Гость - ограниченный доступ
}

// ====================
// Настройки серверов
// ====================

model GuildSettings {
  guildId          String   @id @map("guild_id")
  guildName        String?  @map("guild_name")
  icon             String?
  tableChannelId   String?  @map("table_channel_id")
  systemChannelId  String?  @map("system_channel_id")
  logChannelId     String?  @map("log_channel_id")
  welcomeChannelId String?  @map("welcome_channel_id")
  autoTime         String?  @map("auto_time")
  autoEnabled      Boolean  @default(false) @map("auto_enabled")
  language         String   @default("ru")
  timezone         String   @default("Europe/Moscow")
  createdAt        DateTime @default(now()) @map("created_at")
  updatedAt        DateTime @updatedAt @map("updated_at")
  
  // Relations
  auditLogs        AuditLog[]
  users            GuildUser[]  // ← Добавлено
  
  @@map("guild_settings")
}

// ====================
// Аудит и логирование
// ====================

model AuditLog {
  id          Int      @id @default(autoincrement())
  userId      String?  @map("user_id")
  guildId     String   @map("guild_id")
  action      String   // CREATE, UPDATE, DELETE, VIEW, LOGIN, etc
  entityType  String   @map("entity_type") // USER, TABLE, SETTINGS, etc
  entityId    String?  @map("entity_id")
  oldValue    String?  @map("old_value")   // JSON строка
  newValue    String?  @map("new_value")   // JSON строка
  ipAddress   String?  @map("ip_address")
  userAgent   String?  @map("user_agent")
  createdAt   DateTime @default(now()) @map("created_at")
  
  // Relations
  user        User?    @relation(fields: [userId], references: [userId])
  guild       GuildSettings @relation(fields: [guildId], references: [guildId])
  
  @@index([guildId, createdAt])
  @@index([userId, createdAt])
  @@index([action])
  @@map("audit_logs")
}

model StatusHistory {
  id        Int      @id @default(autoincrement())
  userId    String   @map("user_id")
  guildId   String   @map("guild_id")
  name      String
  oldStatus String?  @map("old_status")
  newStatus String   @map("new_status")
  oldTime   String?  @map("old_time")
  newTime   String?  @map("new_time")
  reason    String?
  date      String
  createdAt DateTime @default(now()) @map("created_at")
  
  @@index([guildId, userId, createdAt])
  @@index([date])
  @@map("status_history")
}

// ====================
// Аутентификация
// ====================

model Session {
  id           String   @id @default(cuid())
  userId       String   @map("user_id")
  token        String   @unique
  expiresAt    DateTime @map("expires_at")
  ipAddress    String?  @map("ip_address")
  userAgent    String?  @map("user_agent")
  lastActivity DateTime @default(now()) @map("last_activity")
  createdAt    DateTime @default(now()) @map("created_at")
  
  // Relations
  user         User     @relation(fields: [userId], references: [userId], onDelete: Cascade)
  
  @@index([userId])
  @@index([token])
  @@map("sessions")
}

model TwoFactor {
  id         Int      @id @default(autoincrement())
  userId     String   @unique @map("user_id")
  secret     String
  enabled    Boolean  @default(false)
  backupCodes String  @map("backup_codes") // JSON массив
  createdAt  DateTime @default(now()) @map("created_at")
  updatedAt  DateTime @updatedAt @map("updated_at")
  
  // Relations
  user       User     @relation(fields: [userId], references: [userId], onDelete: Cascade)
  
  @@map("two_factor")
}

// ====================
// Статистика и аналитика
// ====================

model ActivityStat {
  id          Int      @id @default(autoincrement())
  guildId     String   @map("guild_id")
  userId      String?  @map("user_id")
  hour        Int      // 0-23
  day         Int      // 0-6 (воскресенье = 0)
  date        String   // DD.MM.YYYY
  onlineCount Int      @default(0) @map("online_count")
  afkCount    Int      @default(0) @map("afk_count")
  offlineCount Int     @default(0) @map("offline_count")
  createdAt   DateTime @default(now()) @map("created_at")
  
  @@unique([guildId, date, hour])
  @@index([guildId, date])
  @@map("activity_stats")
}

model UserStat {
  id           Int      @id @default(autoincrement())
  userId       String   @map("user_id")
  guildId      String   @map("guild_id")
  date         String   // DD.MM.YYYY
  onlineHours  Float    @default(0) @map("online_hours")
  afkHours     Float    @default(0) @map("afk_hours")
  changesCount Int      @default(0) @map("changes_count")
  createdAt    DateTime @default(now()) @map("created_at")
  
  @@unique([userId, guildId, date])
  @@index([guildId, date])
  @@map("user_stats")
}

// ====================
// Rate limiting
// ====================

model RateLimit {
  id        Int      @id @default(autoincrement())
  key       String   // IP или userId
  endpoint  String
  count     Int      @default(0)
  windowStart DateTime @map("window_start")
  createdAt DateTime @default(now()) @map("created_at")
  
  @@unique([key, endpoint])
  @@index([key])
  @@map("rate_limits")
}

// ====================
// Бэкапы
// ====================

model Backup {
  id        Int      @id @default(autoincrement())
  filename  String
  size      Int
  type      String   @default("auto") // auto, manual
  createdBy String?  @map("created_by")
  createdAt DateTime @default(now()) @map("created_at")
  
  @@map("backups")
}

// ====================
// Экспорты
// ====================

model Export {
  id          Int      @id @default(autoincrement())
  guildId     String   @map("guild_id")
  userId      String   @map("user_id")
  type        String   // excel, pdf, csv
  filename    String
  status      String   @default("pending") // pending, processing, completed, failed
  filters     String?  // JSON строка с фильтрами
  createdAt   DateTime @default(now()) @map("created_at")
  completedAt DateTime? @map("completed_at")
  
  @@index([guildId, createdAt])
  @@map("exports")
}
```

---

## Чеклист исправлений

- [ ] Создать директорию `bot/` с кодом Discord бота ИЛИ удалить из workspaces
- [ ] Исправить TypeScript синтаксис в `api/src/routes/users.js`
- [ ] Исправить TypeScript синтаксис в `api/src/routes/tables.js`
- [ ] Исправить TypeScript синтаксис в `api/src/routes/exports.js`
- [ ] Исправить `exports` → `exportRecords` в `api/src/routes/exports.js`
- [ ] Обновить схему Prisma (добавить отношение `guild` и поле `onlineHours`)
- [ ] Запустить `npm run db:generate` после изменения схемы
- [ ] Запустить `npm run db:migrate` для применения миграций
- [ ] Создать директорию `api/logs/`
- [ ] Сбросить Discord токен и добавить `.env` в `.gitignore`

---

## После исправлений

```bash
# 1. Установить зависимости
npm run install:all

# 2. Сгенерировать Prisma клиент
npm run db:generate

# 3. Применить миграции
npm run db:migrate

# 4. Запустить API
npm run dev:api

# 5. В другом терминале запустить Admin Panel
npm run dev:admin
```
