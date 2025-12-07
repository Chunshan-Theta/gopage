#!/bin/sh

echo "🚀 Starting database initialization..."

# 檢查是否有 migration 檔案
if [ -z "$(ls -A prisma/migrations 2>/dev/null | grep -v '.gitkeep')" ]; then
  echo "📝 No migrations found, creating initial migration..."
  npx prisma@5 migrate dev --name init --skip-generate
else
  echo "📦 Applying existing migrations..."
  npx prisma@5 migrate deploy
fi

echo "✅ Database initialization complete!"
