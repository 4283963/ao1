import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import { insertClipboard, getNextConflictGroupId, setConflictGroupId, type ClipboardItem } from './db.js';

let wss: WebSocketServer | null = null;

interface RecentInsertion {
  id: number;
  deviceName: string;
  timestamp: number;
  conflictGroupId: number | null;
  item: ClipboardItem;
}

const CONFLICT_WINDOW_MS = 1000;
let recentInsertions: RecentInsertion[] = [];

function cleanOldInsertions(): void {
  const now = Date.now();
  recentInsertions = recentInsertions.filter(
    (r) => now - r.timestamp < CONFLICT_WINDOW_MS * 2
  );
}

function detectConflict(deviceName: string): RecentInsertion | null {
  const now = Date.now();
  cleanOldInsertions();
  return recentInsertions.find(
    (r) => r.deviceName !== deviceName && now - r.timestamp < CONFLICT_WINDOW_MS
  ) || null;
}

function formatWsPayload(item: ClipboardItem) {
  const contentSize = Buffer.byteLength(item.content, 'utf-8');
  return {
    id: item.id,
    type: item.type,
    content: item.content,
    contentSize,
    contentPreview: '',
    contentLoaded: true,
    deviceName: item.device_name,
    createdAt: item.created_at,
    conflictGroupId: item.conflict_group_id,
    isMerged: item.is_merged,
  };
}

export function initWebSocket(server: Server): WebSocketServer {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    console.log(`[WS] Client connected. Total: ${wss!.clients.size}`);

    ws.on('message', (raw: Buffer) => {
      try {
        const msg = JSON.parse(raw.toString());

        if (msg.type === 'clipboard:new') {
          const { contentType, content, deviceName } = msg.payload;

          const conflict = detectConflict(deviceName);
          console.log(`[WS] clipboard:new from "${deviceName}", recentInsertions=${recentInsertions.length}, conflict=${conflict ? conflict.deviceName : 'none'}`);

          let conflictGroupId: number | null = null;
          let conflictedItem: RecentInsertion | null = null;

          if (conflict) {
            conflictGroupId = conflict.conflictGroupId ?? getNextConflictGroupId();

            if (!conflict.conflictGroupId) {
              setConflictGroupId(conflict.id, conflictGroupId);
              conflict.item.conflict_group_id = conflictGroupId;
              conflict.conflictGroupId = conflictGroupId;
            }

            conflictedItem = conflict;
          }

          let item: ClipboardItem;
          try {
            item = insertClipboard(
              contentType as 'text' | 'image',
              content,
              deviceName || 'unknown',
              conflictGroupId
            );
          } catch (dbErr) {
            console.error('[WS] DB insert failed:', dbErr);
            return;
          }

          const insertion: RecentInsertion = {
            id: item.id,
            deviceName: deviceName || 'unknown',
            timestamp: Date.now(),
            conflictGroupId,
            item,
          };
          recentInsertions.push(insertion);

          const payload = formatWsPayload(item);

          if (conflictGroupId && conflictedItem) {
            const conflictPayload = formatWsPayload(conflictedItem.item);
            conflictPayload.conflictGroupId = conflictGroupId;

            const conflictMsg = JSON.stringify({
              type: 'clipboard:conflict',
              payload: {
                conflictGroupId,
                items: [conflictPayload, payload],
              },
            });

            for (const client of wss!.clients) {
              if (client.readyState === WebSocket.OPEN) {
                client.send(conflictMsg);
              }
            }
          } else {
            const broadcastMsg = JSON.stringify({
              type: 'clipboard:broadcast',
              payload,
            });

            for (const client of wss!.clients) {
              if (client !== ws && client.readyState === WebSocket.OPEN) {
                client.send(broadcastMsg);
              }
            }

            ws.send(JSON.stringify({
              type: 'clipboard:created',
              payload,
            }));
          }
        }
      } catch (err) {
        console.error('[WS] Failed to handle message:', err);
      }
    });

    ws.on('close', () => {
      console.log(`[WS] Client disconnected. Total: ${wss!.clients.size}`);
    });

    ws.on('error', (err) => {
      console.error('[WS] Client error:', err);
    });
  });

  return wss;
}
