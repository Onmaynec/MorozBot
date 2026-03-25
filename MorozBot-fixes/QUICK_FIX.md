# Быстрое исправление ошибок MorozBot

## Найденные критические ошибки

### 1. ❌ Отсутствует папка `bot/`
В `package.json` указан workspace `"bot"`, но папки нет. Скрипт `npm run dev:bot` не работает.

### 2. ❌ TypeScript синтаксис в JavaScript файлах
В 3 файлах используется `: type` аннотация, что вызывает синтаксическую ошибку:
- `api/src/routes/users.js:15` - `const where: any = { guildId }`
- `api/src/routes/tables.js:89` - `const where: any = { guildId }`
- `api/src/routes/exports.js` - несколько функций с типами

### 3. ❌ Зарезервированное слово `exports`
В `api/src/routes/exports.js` используется `exports` как имя переменной - это зарезервировано в Node.js.

### 4. ❌ Ошибки в схеме Prisma
- Отсутствует отношение `guild` в `GuildUser`
- Отсутствует поле `onlineHours` в `GuildUser`

### 5. ⚠️ Discord токен в репозитории
Токен виден в `.env` файле - **немедленно сбросьте его!**

---

## Быстрое исправление

### Вариант 1: Автоматически (рекомендуется)

1. Скопируйте папку `fixes/` и файл `apply-fixes.sh` в корень вашего проекта
2. Запустите:
```bash
cd /путь/к/MorozBot
bash apply-fixes.sh
```

### Вариант 2: Вручную

Замените эти файлы из папки `fixes/`:
- `api/src/routes/users.js`
- `api/src/routes/tables.js`
- `api/src/routes/exports.js`
- `prisma/schema.prisma`

Затем выполните:
```bash
mkdir -p api/logs
npx prisma generate
npx prisma migrate dev --name fix_relations
```

---

## После исправления

```bash
# Запуск API
npm run dev:api

# В другом терминале - Admin Panel
npm run dev:admin
```

---

## Дополнительно

### Если нужен Discord бот
Создайте папку `bot/` с кодом бота или удалите `"bot"` из `workspaces` в `package.json`.

### Безопасность
1. Сбросьте Discord токен в [Discord Developer Portal](https://discord.com/developers/applications)
2. Добавьте `.env` в `.gitignore`:
```bash
echo ".env" >> .gitignore
echo ".env.local" >> .gitignore
```
