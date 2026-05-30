## 1. 架构设计

```mermaid
flowchart TB
    subgraph "前端 (React + Vite)"
        A["React 页面组件"] --> B["Zustand 状态管理"]
        B --> C["WebSocket Client"]
        B --> D["API 请求模块 (Fetch)"]
    end

    subgraph "后端 (Express + WebSocket)"
        E["server.js - Express 服务器入口"]
        F["wsHandler.js - WebSocket 连接与消息处理"]
        G["db.js - SQLite 数据库操作"]
        E --> F
        E --> G
        F --> G
    end

    C -->|"ws://host:3001"| F
    D -->|"http://host:3001/api"| E
    G -->|"SQLite 文件"| H["clipboard.db"]
```

## 2. 技术说明

- 前端：React 18 + TypeScript + TailwindCSS 3 + Vite + Zustand
- 初始化工具：vite-init (react-express-ts 模板)
- 后端：Express 4 + ws (WebSocket 库) + better-sqlite3
- 数据库：SQLite (better-sqlite3)，文件存储为 clipboard.db
- 实时通信：ws 库，运行在与 Express 同一端口的 WebSocket Server

## 3. 路由定义

| 路由 | 用途 |
|-----|------|
| / | 剪贴板同步页 - 实时显示同步内容 |
| /history | 历史记录页 - 浏览和筛选历史剪贴板 |

## 4. API 定义

### 4.1 获取剪贴板历史记录

```
GET /api/clipboard?type=all|text|image&keyword=&page=1&limit=20
```

响应：
```typescript
interface ClipboardListResponse {
  items: ClipboardItem[];
  total: number;
  page: number;
  limit: number;
}

interface ClipboardItem {
  id: number;
  type: "text" | "image";
  content: string;       // 文字内容或图片 Base64
  createdAt: string;     // ISO 8601 时间戳
  deviceName: string;    // 来源设备标识
}
```

### 4.2 删除剪贴板条目

```
DELETE /api/clipboard/:id
```

响应：
```typescript
interface DeleteResponse {
  success: boolean;
}
```

### 4.3 WebSocket 消息协议

客户端 → 服务端：
```typescript
interface WsClientMessage {
  type: "clipboard:new";
  payload: {
    contentType: "text" | "image";
    content: string;
    deviceName: string;
  };
}
```

服务端 → 客户端：
```typescript
interface WsServerMessage {
  type: "clipboard:broadcast" | "clipboard:created";
  payload: ClipboardItem;
}
```

## 5. 服务器架构图

```mermaid
flowchart LR
    A["Express Router"] --> B["API Controller"]
    B --> C["db.js (Repository)"]
    C --> D["SQLite (clipboard.db)"]
    E["wsHandler.js"] --> C
    E --> F["WebSocket 广播"]
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    CLIPBOARD {
        int id PK
        text type
        text content
        text device_name
        text created_at
    }
```

### 6.2 数据定义语言

```sql
CREATE TABLE IF NOT EXISTS clipboard (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK(type IN ('text', 'image')),
  content TEXT NOT NULL,
  device_name TEXT NOT NULL DEFAULT 'unknown',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_clipboard_type ON clipboard(type);
CREATE INDEX IF NOT EXISTS idx_clipboard_created_at ON clipboard(created_at DESC);
```
