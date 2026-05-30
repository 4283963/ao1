import type { WsServerMessage, ClipboardItem, ClipboardType, WsConflictPayload } from '../../shared/types';

let ws: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempts = 0;

type MessageHandler = (item: ClipboardItem) => void;
type ConflictHandler = (conflictGroupId: number, items: ClipboardItem[]) => void;
type StatusHandler = (connected: boolean) => void;

const messageHandlers: Set<MessageHandler> = new Set();
const conflictHandlers: Set<ConflictHandler> = new Set();
const statusHandlers: Set<StatusHandler> = new Set();

function getWsUrl(): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  return `${protocol}//${host}/ws`;
}

function normalizeItem(raw: any): ClipboardItem {
  return {
    ...raw,
    contentSize: raw.contentSize ?? new Blob([raw.content || '']).size,
    contentPreview: raw.contentPreview ?? '',
    contentLoaded: raw.contentLoaded ?? true,
    conflictGroupId: raw.conflictGroupId ?? raw.conflict_group_id ?? null,
    isMerged: raw.isMerged ?? raw.is_merged ?? false,
    deviceName: raw.deviceName ?? raw.device_name ?? 'unknown',
    createdAt: raw.createdAt ?? raw.created_at ?? new Date().toISOString(),
  };
}

export function connectWebSocket(): void {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return;
  }

  try {
    ws = new WebSocket(getWsUrl());

    ws.onopen = () => {
      console.log('[WS] Connected');
      reconnectAttempts = 0;
      notifyStatus(true);
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const msg: WsServerMessage = JSON.parse(event.data);

        if (msg.type === 'clipboard:conflict') {
          const payload = msg.payload as WsConflictPayload;
          const items = payload.items.map(normalizeItem);
          for (const handler of conflictHandlers) {
            handler(payload.conflictGroupId, items);
          }
          return;
        }

        if (msg.type === 'clipboard:broadcast' || msg.type === 'clipboard:created') {
          const payload = normalizeItem(msg.payload);
          for (const handler of messageHandlers) {
            handler(payload);
          }
        }
      } catch (err) {
        console.error('[WS] Failed to parse message:', err);
      }
    };

    ws.onerror = (err) => {
      console.error('[WS] Error:', err);
      notifyStatus(false);
    };

    ws.onclose = () => {
      console.log('[WS] Disconnected');
      notifyStatus(false);
      scheduleReconnect();
    };
  } catch (err) {
    console.error('[WS] Failed to connect:', err);
    scheduleReconnect();
  }
}

function scheduleReconnect(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
  }
  reconnectAttempts += 1;
  const delay = Math.min(1000 * 2 ** Math.min(reconnectAttempts, 5), 10000);
  reconnectTimer = setTimeout(() => {
    connectWebSocket();
  }, delay);
}

export function disconnectWebSocket(): void {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (ws) {
    ws.close();
    ws = null;
  }
  notifyStatus(false);
}

export function sendClipboard(contentType: ClipboardType, content: string, deviceName: string): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    throw new Error('WebSocket not connected');
  }

  const msg = {
    type: 'clipboard:new',
    payload: { contentType, content, deviceName },
  };
  ws.send(JSON.stringify(msg));
}

export function onMessage(handler: MessageHandler): () => void {
  messageHandlers.add(handler);
  return () => messageHandlers.delete(handler);
}

export function onConflict(handler: ConflictHandler): () => void {
  conflictHandlers.add(handler);
  return () => conflictHandlers.delete(handler);
}

export function onStatusChange(handler: StatusHandler): () => void {
  statusHandlers.add(handler);
  return () => statusHandlers.delete(handler);
}

function notifyStatus(connected: boolean): void {
  for (const handler of statusHandlers) {
    handler(connected);
  }
}

export function isWsConnected(): boolean {
  return ws !== null && ws.readyState === WebSocket.OPEN;
}
