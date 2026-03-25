#!/bin/bash

set -e

echo "🚀 Contracts Bot v3.0 Setup"
echo "============================"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check Node.js version
echo -e "${YELLOW}Проверка Node.js...${NC}"
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js не установлен${NC}"
    echo "Установите Node.js 18+: https://nodejs.org"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Требуется Node.js 18+. У вас: $(node -v)${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Node.js $(node -v)${NC}"

# Install dependencies
echo -e "\n${YELLOW}📦 Установка зависимостей...${NC}"
npm install
cd admin-panel && npm install && cd ..
cd api && npm install && cd ..

echo -e "${GREEN}✅ Зависимости установлены${NC}"

# Create .env files
echo -e "\n${YELLOW}📝 Создание конфигурационных файлов...${NC}"

if [ ! -f .env ]; then
    cat > .env << EOF
# Database
DATABASE_URL="file:./database.sqlite"

# JWT Secret (измените на случайную строку!)
JWT_SECRET="change-this-to-random-string-$(openssl rand -hex 16)"

# API
API_PORT=3001
ADMIN_PANEL_URL=http://localhost:3000

# Discord (заполните!)
DISCORD_TOKEN=your_discord_token_here
DISCORD_CLIENT_ID=your_client_id_here
EOF
    echo -e "${GREEN}✅ Создан .env${NC}"
else
    echo -e "${YELLOW}⚠️  .env уже существует${NC}"
fi

# Create directories
mkdir -p logs backups uploads

# Setup Prisma
echo -e "\n${YELLOW}🗄️  Настройка базы данных...${NC}"
npx prisma generate

if [ ! -f prisma/migrations/*/migration.sql ]; then
    echo "Создание первой миграции..."
    npx prisma migrate dev --name init
else
    npx prisma migrate deploy
fi

echo -e "${GREEN}✅ База данных настроена${NC}"

# Build admin panel
echo -e "\n${YELLOW}🏗️  Сборка Admin Panel...${NC}"
cd admin-panel && npm run build && cd ..
echo -e "${GREEN}✅ Admin Panel собран${NC}"

# Summary
echo -e "\n${GREEN}============================"
echo "✅ Настройка завершена!"
echo "============================${NC}"
echo ""
echo "Следующие шаги:"
echo "1. Отредактируйте .env и укажите токены Discord"
echo "2. Запустите: npm run dev"
echo ""
echo "Доступные сервисы:"
echo "  • Admin Panel: http://localhost:3000"
echo "  • API: http://localhost:3001"
echo "  • Health Check: http://localhost:3001/health"
echo ""
echo "Команды:"
echo "  npm run dev        - Запуск всех сервисов"
echo "  npm run dev:api    - Только API"
echo "  npm run dev:admin  - Только Admin Panel"
echo "  npm run db:studio  - GUI для базы данных"
echo ""
