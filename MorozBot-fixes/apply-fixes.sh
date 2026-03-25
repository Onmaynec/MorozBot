#!/bin/bash

# Скрипт для применения исправлений к проекту MorozBot
# Запускать из корневой директории проекта

echo "======================================"
echo "Применение исправлений к MorozBot"
echo "======================================"
echo ""

# Проверяем, находимся ли мы в правильной директории
if [ ! -f "package.json" ] || [ ! -d "api" ]; then
    echo "❌ Ошибка: запустите скрипт из корневой директории проекта MorozBot"
    exit 1
fi

echo "📁 Найден проект MorozBot"
echo ""

# Создаем директорию для логов
echo "📁 Создание директории logs..."
mkdir -p api/logs
echo "✅ Директория logs создана"
echo ""

# Копируем исправленные файлы
echo "📝 Копирование исправленных файлов..."

echo "  → api/src/routes/users.js"
cp fixes/api/src/routes/users.js api/src/routes/users.js

echo "  → api/src/routes/tables.js"
cp fixes/api/src/routes/tables.js api/src/routes/tables.js

echo "  → api/src/routes/exports.js"
cp fixes/api/src/routes/exports.js api/src/routes/exports.js

echo "  → prisma/schema.prisma"
cp fixes/prisma/schema.prisma prisma/schema.prisma

echo "✅ Файлы скопированы"
echo ""

# Генерируем Prisma клиент
echo "🔄 Генерация Prisma клиента..."
npx prisma generate
if [ $? -ne 0 ]; then
    echo "❌ Ошибка при генерации Prisma клиента"
    exit 1
fi
echo "✅ Prisma клиент сгенерирован"
echo ""

# Применяем миграции
echo "🔄 Применение миграций базы данных..."
npx prisma migrate dev --name fix_relations
if [ $? -ne 0 ]; then
    echo "❌ Ошибка при применении миграций"
    exit 1
fi
echo "✅ Миграции применены"
echo ""

# Проверяем наличие директории bot
echo "🔍 Проверка директории bot..."
if [ ! -d "bot" ]; then
    echo "⚠️  ВНИМАНИЕ: Директория bot/ отсутствует!"
    echo "   Скрипт npm run dev:bot не будет работать."
    echo ""
    echo "   Варианты исправления:"
    echo "   1. Создайте директорию bot/ с кодом Discord бота"
    echo "   2. Или удалите 'bot' из workspaces в package.json"
    echo ""
fi

# Проверяем .env
echo "🔍 Проверка .env файла..."
if [ -f ".env" ]; then
    if grep -q "DISCORD_TOKEN" .env; then
        echo "⚠️  ВНИМАНИЕ: В .env файле есть Discord токен!"
        echo "   Убедитесь, что .env добавлен в .gitignore"
        echo "   и токен не попал в репозиторий."
        echo ""
    fi
fi

echo "======================================"
echo "✅ Исправления применены успешно!"
echo "======================================"
echo ""
echo "Теперь можно запустить проект:"
echo ""
echo "  npm run dev:api      # API сервер"
echo "  npm run dev:admin    # Admin Panel (в другом терминале)"
echo ""
echo "Или запустить всё сразу:"
echo "  npm run dev"
echo ""
