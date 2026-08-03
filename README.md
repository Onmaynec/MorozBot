# MorozBot v3.1.0 ❄️

MorozBot — Discord-бот для синхронизации участников и их статусов, REST API на Express и административная панель на React.

## Что изменилось в v3.1

- добавлен настоящий workspace `bot/` на Discord.js;
- добавлены `/moroz status` и `/moroz sync`;
- участники, серверы и присутствие синхронизируются с Prisma;
- фиктивный вход заменён на Discord OAuth2;
- добавлены активация 2FA, резервные коды и выход из сессии;
- исправлены JavaScript-файлы с TypeScript-синтаксисом;
- экспорт Excel/PDF/CSV теперь сохраняется и скачивается;
- очистка таблицы больше не удаляет участников сервера;
- исправлены маршруты API, связи Prisma и расчёт статистики;
- добавлена проверка окружения, безопасный `.env.example` и `.gitignore`.

## Требования

- Node.js 18.18 или новее;
- Discord Application с Bot и OAuth2;
- включённые Privileged Gateway Intents: **Server Members Intent** и **Presence Intent**.

## Установка

```bash
git clone https://github.com/Onmaynec/MorozBot.git
cd MorozBot
npm install
cp .env.example .env
```

Заполните `.env`:

```env
DATABASE_URL="file:./database.sqlite"
JWT_SECRET=случайная-строка-минимум-32-символа
API_PORT=3001
ADMIN_PANEL_URL=http://localhost:3000

DISCORD_TOKEN=токен_бота
DISCORD_CLIENT_ID=id_приложения
DISCORD_CLIENT_SECRET=oauth2_secret
DISCORD_REDIRECT_URI=http://localhost:3000/auth/callback
```

Подготовьте базу:

```bash
npm run db:generate
npm run db:migrate -- --name v3_1_stabilization
```

## Запуск

```bash
# API + Admin Panel
npm run dev

# API + Admin Panel + Discord Bot
npm run dev:all
```

По отдельности:

```bash
npm run dev:api
npm run dev:admin
npm run dev:bot
```

API: `http://localhost:3001`  
Admin Panel: `http://localhost:3000`  
Health check: `GET /health`

## Discord OAuth2

В Discord Developer Portal добавьте Redirect URL, совпадающий с `DISCORD_REDIRECT_URI`. Для входа фронтенд должен получить OAuth2 code со scope `identify email guilds` и отправить его в:

```http
POST /api/auth/login
Content-Type: application/json

{
  "code": "discord-oauth-code",
  "guildId": "discord-guild-id"
}
```

Пользователь увидит только серверы, где установлен MorozBot.

## Команды бота

- `/moroz status` — версия, аптайм и задержка;
- `/moroz sync` — ручная синхронизация участников, доступна пользователям с Manage Server.

Для быстрой регистрации команд во время разработки задайте `DISCORD_GUILD_ID`. Без него команды регистрируются глобально и могут появиться с задержкой.

## Проверка кода

```bash
npm run check
npm run build
```

## Безопасность

В старой версии в Git был опубликован Discord-токен. Удаление `.env` из текущей ветки **не удаляет секрет из истории Git**. Обязательно сбросьте старый токен в Discord Developer Portal и создайте новый. Аналогично замените старый `JWT_SECRET`.

Не добавляйте `.env`, базы данных, логи, экспортированные файлы и `node_modules` в Git.

## Основные API-маршруты

```text
POST /api/auth/login
POST /api/auth/2fa/verify
POST /api/auth/2fa/setup
POST /api/auth/2fa/enable
POST /api/auth/2fa/disable
POST /api/auth/logout
GET  /api/auth/me

GET   /api/guilds
GET   /api/guilds/:guildId
PATCH /api/guilds/:guildId/settings
GET   /api/guilds/:guildId/users
GET   /api/guilds/:guildId/table
GET   /api/guilds/:guildId/audit
POST  /api/guilds/:guildId/exports
```

## Лицензия

MIT
