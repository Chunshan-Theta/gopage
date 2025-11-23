.PHONY: help install dev build start stop restart logs logs-app logs-db ps clean clean-all db-studio db-migrate db-generate db-push db-shell migrate-create up down

# 預設目標：顯示幫助
help:
	@echo "GoPage - 智能爬蟲平台"
	@echo ""
	@echo "可用命令："
	@echo "  make install       - 安裝 npm 依賴"
	@echo "  make dev           - 本地開發模式"
	@echo ""
	@echo "Docker 命令："
	@echo "  make up            - 啟動所有服務 (Docker)"
	@echo "  make down          - 停止所有服務"
	@echo "  make start         - 啟動服務（別名）"
	@echo "  make stop          - 停止服務（別名）"
	@echo "  make restart       - 重啟服務"
	@echo "  make build         - 重新構建並啟動"
	@echo "  make logs          - 查看所有日誌"
	@echo "  make logs-app      - 查看應用日誌"
	@echo "  make logs-db       - 查看資料庫日誌"
	@echo "  make ps            - 查看服務狀態"
	@echo ""
	@echo "資料庫命令："
	@echo "  make db-studio     - 開啟 Prisma Studio"
	@echo "  make db-migrate         - 執行資料庫遷移 (開發環境)"
	@echo "  make db-migrate-deploy  - 執行資料庫遷移 (生產環境/Docker)"
	@echo "  make db-generate   - 生成 Prisma Client"
	@echo "  make db-push       - 推送 schema 到資料庫"
	@echo "  make db-shell      - 進入 PostgreSQL shell"
	@echo "  make migrate-create NAME=xxx - 創建新的 migration"
	@echo ""
	@echo "清理命令："
	@echo "  make clean         - 停止服務並刪除容器"
	@echo "  make clean-all     - 停止服務並刪除所有數據（危險！）"

# 安裝依賴
install:
	@echo "📦 安裝依賴..."
	npm install
	@echo "✅ 依賴安裝完成"

# 本地開發
dev:
	@echo "🚀 啟動開發伺服器..."
	npm run dev

# Docker 命令
up:
	@echo "🚀 啟動 GoPage..."
	docker-compose up -d --build
	@echo "⏳ 等待服務啟動..."
	@sleep 10
	@echo ""
	@echo "✅ 服務狀態："
	@docker-compose ps
	@echo ""
	@echo "🎉 GoPage 正在運行！"
	@echo "📍 應用: http://localhost:3000"
	@echo "📊 PostgreSQL: localhost:5432"
	@echo ""
	@echo "使用 'make logs' 查看日誌"
	@echo "使用 'make stop' 停止服務"

start: up

down:
	@echo "🛑 停止 GoPage..."
	docker-compose down
	@echo "✅ 服務已停止"

stop: down

restart:
	@echo "🔄 重啟服務..."
	docker-compose restart
	@echo "✅ 服務已重啟"

build:
	@echo "🔨 重新構建並啟動..."
	docker-compose up -d --build
	@echo "✅ 構建完成"

logs:
	@echo "📋 查看所有日誌 (Ctrl+C 退出)..."
	docker-compose logs -f

logs-app:
	@echo "📋 查看應用日誌 (Ctrl+C 退出)..."
	docker-compose logs -f app

logs-db:
	@echo "📋 查看資料庫日誌 (Ctrl+C 退出)..."
	docker-compose logs -f postgres

ps:
	@echo "📊 服務狀態："
	@docker-compose ps

# 資料庫命令
db-studio:
	@echo "🎨 開啟 Prisma Studio..."
	npx prisma studio

db-migrate:
	@echo "🔄 執行資料庫遷移 (開發環境，會創建新的 migration)..."
	npx prisma migrate dev

db-migrate-deploy:
	@echo "🔄 執行生產環境資料庫遷移..."
	@if docker-compose ps app | grep -q "Up"; then \
		echo "✅ 容器運行中，在容器內執行遷移..."; \
		docker-compose exec app npx prisma@5 migrate deploy; \
	else \
		echo "⚠️  容器未運行，嘗試使用本地 Prisma 5..."; \
		npx prisma@5 migrate deploy || \
		(echo "❌ 遷移失敗，請先啟動容器: make up"; exit 1); \
	fi

db-generate:
	@echo "⚙️  生成 Prisma Client..."
	npx prisma generate
	@echo "✅ Prisma Client 已生成"

db-push:
	@echo "📤 推送 schema 到資料庫..."
	npx prisma db push
	@echo "✅ Schema 已推送"

db-shell:
	@echo "🐘 進入 PostgreSQL shell..."
	@echo "提示: 使用 \\q 退出"
	docker-compose exec postgres psql -U gopage -d gopage

migrate-create:
	@if [ -z "$(NAME)" ]; then \
		echo "❌ 錯誤: 請提供 migration 名稱"; \
		echo "使用方式: make migrate-create NAME=your_migration_name"; \
		exit 1; \
	fi
	@echo "📝 創建新的 migration: $(NAME)..."
	npx prisma migrate dev --name $(NAME)

# 清理命令
clean:
	@echo "🧹 清理容器..."
	docker-compose down
	@echo "✅ 清理完成"

clean-all:
	@echo "⚠️  警告: 這將刪除所有數據！"
	@echo "按 Ctrl+C 取消，或等待 5 秒繼續..."
	@sleep 5
	@echo "🧹 清理所有容器和數據..."
	docker-compose down -v
	@echo "✅ 清理完成"

# 進入容器
shell-app:
	@echo "🐚 進入應用容器..."
	docker-compose exec app sh

shell-db:
	@echo "🐚 進入資料庫容器..."
	docker-compose exec postgres sh

# 查看資料庫連接資訊
db-info:
	@echo "📊 資料庫連接資訊："
	@echo "  Host: localhost"
	@echo "  Port: 5432"
	@echo "  Database: gopage"
	@echo "  User: gopage"
	@echo "  Password: gopage123"
	@echo ""
	@echo "連接字串:"
	@echo "  postgresql://gopage:gopage123@localhost:5432/gopage"

