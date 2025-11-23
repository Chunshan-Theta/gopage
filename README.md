# GoPage - 智能爬蟲平台

基於 Next.js 的智能網頁爬蟲平台，支援倫理審查、多種爬取模式、數據分析與自動排程。

## 功能特色

### Phase 1: 倫理審查與目標設定
- 自動檢查 robots.txt
- 黑名單域名過濾
- TOS 合規性檢查
- 爬取建議提示

### Phase 2: 系統性歸檔
支援三種爬取模式：
- **單頁模式**: 分析單篇連結的內容
- **清單模式**: 抓取列表或全站內容
- **API 模式**: 直接從 API 獲取數據

### Phase 3: 整合分析與產出
- 數據預覽
- 多種匯出格式 (JSON, CSV, TXT)
- 結果驗證

### Phase 4: 自動化排程
- 每小時執行
- 每日執行
- 每月執行

## 快速開始

### 方法 1: 使用 Make (最推薦)

```bash
# 啟動所有服務
make up

# 或使用別名
make start
```

服務會自動：
- 啟動 PostgreSQL 資料庫
- 構建應用映像
- 執行資料庫遷移
- 啟動應用

訪問：
- 應用: [http://localhost:3000](http://localhost:3000)
- PostgreSQL: `localhost:5432`

#### Make 常用命令

```bash
# 查看所有可用命令
make help

# Docker 服務管理
make start          # 啟動服務
make stop           # 停止服務
make restart        # 重啟服務
make build          # 重新構建
make ps             # 查看狀態

# 日誌查看
make logs           # 所有日誌
make logs-app       # 應用日誌
make logs-db        # 資料庫日誌

# 資料庫操作
make db-studio      # 開啟 Prisma Studio
make db-shell       # 進入 PostgreSQL shell
make db-migrate     # 執行遷移
make db-generate    # 生成 Prisma Client
make migrate-create NAME=your_migration  # 創建新遷移

# 清理
make clean          # 停止並刪除容器
make clean-all      # 停止並刪除所有數據（危險！）
```

### 方法 2: 使用 Docker Compose

```bash
# 啟動服務
./start.sh          # Linux/Mac
start.bat           # Windows

# 停止服務
./stop.sh           # Linux/Mac
stop.bat            # Windows
```

### 方法 3: 本地開發

需要本地安裝 PostgreSQL。

```bash
# 安裝依賴
make install        # 或 npm install

# 設定環境變數
cp .env.example .env
# 編輯 .env，設定你的 PostgreSQL 連接字串

# 生成 Prisma Client
make db-generate

# 創建資料庫遷移
make db-migrate

# 啟動開發伺服器
make dev            # 或 npm run dev
```

開啟瀏覽器訪問 [http://localhost:3000](http://localhost:3000)

## 技術棧

- **前端**: Next.js 14, React, TypeScript, Tailwind CSS
- **後端**: Next.js API Routes
- **資料庫**: PostgreSQL 16 (Prisma ORM)
- **爬蟲**: Axios, Cheerio, Puppeteer
- **排程**: node-cron
- **圖示**: Lucide React
- **容器化**: Docker, Docker Compose

## 專案結構

```
gopage/
├── app/
│   ├── api/              # API routes
│   │   ├── ethics/       # 倫理審查 API
│   │   ├── tasks/        # 任務管理 API
│   │   └── preview/      # 預覽 API
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx          # 主頁面
├── components/
│   ├── PhaseOne.tsx      # Phase 1 組件
│   ├── PhaseTwo.tsx      # Phase 2 組件
│   ├── PhaseThree.tsx    # Phase 3 組件
│   └── PhaseFour.tsx     # Phase 4 組件
├── lib/
│   ├── prisma.ts         # Prisma 客戶端
│   ├── scraper.ts        # 爬蟲核心
│   ├── ethics.ts         # 倫理檢查
│   └── scheduler.ts      # 排程系統
└── prisma/
    └── schema.prisma     # 資料庫 schema
```

## 使用指南

### 快速開始

```bash
# 一鍵啟動
make start

# 查看日誌
make logs

# 停止服務
make stop
```

### 1. 輸入目標網站
在 Phase 1 中輸入要爬取的網站 URL，系統會自動進行倫理審查。

### 2. 選擇爬取模式
根據需求選擇單頁、清單或 API 模式，並設定目標欄位的 CSS selector。

### 3. 執行爬取
預覽數據後，執行正式爬取任務。

### 4. 匯出結果
選擇輸出格式並下載爬取結果。

### 5. 設定排程（可選）
將任務轉為自動排程，定期執行爬取。

## 注意事項

- 請遵守目標網站的 robots.txt 和 TOS
- 建議設定合理的爬取頻率
- 某些網站可能需要使用 Puppeteer 處理 JavaScript 渲染
- 生產環境建議修改預設的資料庫密碼
- 資料持久化在 Docker volume 中，使用 `docker-compose down -v` 會清空資料

## License

MIT

