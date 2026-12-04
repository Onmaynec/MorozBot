# MorozBot — Contracts Bot v3.0

Система управления контрактами для Discord с React Admin Panel и REST API.

> **Состояние:** предварительная версия. Вход в v3.0 использует демонстрационную проверку и не подходит для публичного развёртывания. Переход на проверяемый OAuth2 выполняется в отдельной разработке.
> Если проект использовался ранее, отзовите ранее опубликованный токен Discord и замените JWT_SECRET. Удаление файла из текущей ветки не удаляет его из истории Git. Никогда не коммитьте .env.

## ✨ Возможности

### 🎨 React Admin Panel
- 📊 Интерактивный дашборд с графиками
- 👥 Управление пользователями и ролями
- 📈 Статистика и аналитика активности
- 📤 Экспорт в Excel/PDF/CSV
- 🔐 Двухфакторная аутентификация

### 🔌 REST API
- Полный CRUD для всех сущностей
- JWT аутентификация
- Rate limiting (защита от DDOS)
- Аудит всех действий
- Ролевая модель доступа

### 🛡️ Безопасность
- Helmet (security headers)
- CORS настройки
- Rate limiting на всех уровнях
- 2FA (TOTP)
- Аудит логирование

## 📁 Структура проекта

```
contracts-bot-v3/
├── admin-panel/          # React + TypeScript + Tailwind
│   ├── src/
│   │   ├── components/   # UI компоненты
│   │   ├── pages/        # Страницы приложения
│   │   ├── stores/       # Zustand stores
│   │   └── services/     # API клиент
│   └── package.json
├── api/                  # Express REST API
│   ├── src/
│   │   ├── routes/       # API роуты
│   │   ├── middleware/   # Auth, audit, errors
│   │   └── index.js      # Entry point
│   └── package.json
├── bot/                  # Discord Bot (v2 enhanced)
├── prisma/
│   └── schema.prisma     # Database schema
└── package.json
```

## 🚀 Быстрый старт

### 1. Установка

```bash
# Клонируйте репозиторий
git clone https://github.com/Onmaynec/MorozBot.git
cd MorozBot

# Установите все зависимости
npm run install:all

# Или вручную:
npm install
cd admin-panel && npm install
cd ../api && npm install
```

### 2. Настройка окружения

```bash
# Скопируйте примеры конфигов
cp .env.example .env
# API запускается из api/: локальный файл окружения также нужен там.
cp .env api/.env

# Отредактируйте переменные окружения
nano .env
```

**Основные переменные:**
```env
# Database
DATABASE_URL="file:./database.sqlite"

# JWT
JWT_SECRET=

# API
API_PORT=3001
ADMIN_PANEL_URL=http://localhost:3000

# Discord
DISCORD_TOKEN=your_discord_token
DISCORD_CLIENT_ID=your_client_id
```

### 3. База данных

```bash
# Генерация клиента Prisma
npm run db:generate

# Миграции
npm run db:migrate

# GUI для БД (опционально)
npm run db:studio
```

### 4. Запуск

```bash
# Запуск всего (API + Admin Panel)
npm run dev

# Или по отдельности:
npm run dev:api      # API на http://localhost:3001
npm run dev:admin    # Admin Panel на http://localhost:3000
npm run dev:bot      # Discord Bot
```

## 📊 Admin Panel

### Дашборд
- Общая статистика сервера
- Графики активности по часам/дням
- Текущее распределение статусов
- Последние изменения

### Пользователи
- Список всех участников
- Фильтрация по статусу и роли
- Топ активных пользователей
- История изменений статуса
- Управление ролями

### Таблицы
- Текущая таблица контрактов
- История таблиц
- Создание/очистка таблиц

### Статистика
- Активность по часам
- Активность по дням недели
- Распределение по ролям
- Топ пользователей
- Экспорт данных

### Аудит
- Лог всех действий
- Фильтрация по действиям
- Экспорт логов
- IP и User-Agent

### Экспорт
- Excel (.xlsx)
- PDF (.pdf)
- CSV (.csv)
- Фильтрация по датам

### Настройки
- Язык интерфейса
- Часовой пояс
- Автоматические таблицы
- Уведомления
- Двухфакторная аутентификация

## 🔐 Ролевая модель

| Роль | Права |
|------|-------|
| **OWNER** | Полный доступ |
| **ADMIN** | Чтение, запись, удаление, управление пользователями и настройками |
| **MODERATOR** | Чтение, запись, управление пользователями, просмотр аудита |
| **EDITOR** | Чтение, запись |
| **VIEWER** | Только чтение |
| **MEMBER** | Чтение своих данных |
| **GUEST** | Ограниченный доступ |

## 🛡️ Безопасность

### Rate Limiting
- Общий лимит: 100 запросов / 15 минут
- Auth: 5 попыток / 15 минут
- API: 60 запросов / минуту

### 2FA
- TOTP (Time-based One-Time Password)
- QR-код для настройки
- Резервные коды

### Аудит
- Логирование всех действий
- IP адреса
- User-Agent
- Старые и новые значения

## 📡 REST API Endpoints

### Auth
```
POST /api/auth/login          # Вход
POST /api/auth/2fa/verify     # Проверка 2FA
POST /api/auth/2fa/setup      # Настройка 2FA
POST /api/auth/2fa/disable    # Отключение 2FA
GET  /api/auth/me             # Текущий пользователь
```

### Guilds
```
GET    /api/guilds                    # Список серверов
GET    /api/guilds/:id                # Детали сервера
PATCH  /api/guilds/:id/settings       # Обновить настройки
GET    /api/guilds/:id/stats          # Статистика
GET    /api/guilds/:id/activity       # Данные активности
```

### Users
```
GET    /api/guilds/:id/users                    # Список пользователей
GET    /api/guilds/:id/users/:userId            # Детали пользователя
GET    /api/guilds/:id/users/:userId/stats      # Статистика пользователя
GET    /api/guilds/:id/users/:userId/history    # История статусов
PATCH  /api/guilds/:id/users/:userId/role       # Изменить роль
```

### Tables
```
GET    /api/guilds/:id/table            # Текущая таблица
POST   /api/guilds/:id/table            # Создать таблицу
DELETE /api/guilds/:id/table            # Очистить таблицу
GET    /api/guilds/:id/table/history    # История таблиц
```

### Audit
```
GET /api/guilds/:id/audit           # Логи аудита
GET /api/guilds/:id/audit/export    # Экспорт логов
```

### Exports
```
GET  /api/guilds/:id/exports                    # Список экспортов
POST /api/guilds/:id/exports                    # Создать экспорт
GET  /api/guilds/:id/exports/:id/download       # Скачать файл
```

## 🗄️ Database Schema

### Таблицы
- **User** - Пользователи Discord
- **GuildUser** - Пользователи на серверах (с ролями)
- **GuildSettings** - Настройки серверов
- **AuditLog** - Логи действий
- **StatusHistory** - История изменений статусов
- **Session** - Сессии авторизации
- **TwoFactor** - Настройки 2FA
- **ActivityStat** - Статистика активности
- **UserStat** - Статистика пользователей
- **Export** - Записи экспортов

## 🧪 Разработка

### Структура коммитов
```
feat: новая функция
fix: исправление бага
docs: документация
style: форматирование
refactor: рефакторинг
test: тесты
chore: рутина
```

### Запуск в development
```bash
# Все сервисы
npm run dev

# Только API
npm run dev:api

# Только Admin Panel
npm run dev:admin

# Только Bot
npm run dev:bot
```

## 🚀 Деплой

### Требования
- Node.js 18+
- SQLite (или PostgreSQL для production)
- PM2 (для production)

### Production build
```bash
# Сборка Admin Panel
cd admin-panel && npm run build

# Запуск API
npm start
```

### Docker (опционально)
```bash
docker-compose up -d
```

## 📄 Лицензия

MIT License - свободное использование и модификация.

---

**Создано с ❤️ для управления контрактами**
