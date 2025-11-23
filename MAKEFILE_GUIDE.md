# GoPage Makefile 快速參考

## 基本命令

| 命令 | 說明 |
|------|------|
| `make` 或 `make help` | 顯示所有可用命令 |
| `make start` | 啟動所有服務 |
| `make stop` | 停止所有服務 |
| `make restart` | 重啟服務 |
| `make ps` | 查看服務狀態 |

## 日誌命令

| 命令 | 說明 |
|------|------|
| `make logs` | 查看所有日誌 |
| `make logs-app` | 查看應用日誌 |
| `make logs-db` | 查看資料庫日誌 |

## 資料庫命令

| 命令 | 說明 |
|------|------|
| `make db-studio` | 開啟 Prisma Studio |
| `make db-shell` | 進入 PostgreSQL shell |
| `make db-migrate` | 執行資料庫遷移 |
| `make db-generate` | 生成 Prisma Client |
| `make migrate-create NAME=xxx` | 創建新的 migration |

## 開發命令

| 命令 | 說明 |
|------|------|
| `make install` | 安裝依賴 |
| `make dev` | 本地開發模式 |
| `make build` | 重新構建映像 |

## 清理命令

| 命令 | 說明 |
|------|------|
| `make clean` | 停止並刪除容器 |
| `make clean-all` | 停止並刪除所有數據 ⚠️ |

## 資料庫連接資訊

- Host: `localhost`
- Port: `5432`
- Database: `gopage`
- User: `gopage`
- Password: `gopage123`

連接字串:
```
postgresql://gopage:gopage123@localhost:5432/gopage
```

