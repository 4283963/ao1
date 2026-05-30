import initSqlJs, { type Database } from 'sql.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_PATH = path.join(__dirname, '..', 'clipboard.db');

let db: Database | null = null;

function escapeStr(s: string): string {
  return s.replace(/'/g, "''");
}

export async function initDB(): Promise<Database> {
  if (db) return db;

  const SQL = await initSqlJs();

  let buffer: Buffer | undefined;
  if (fs.existsSync(DB_PATH)) {
    buffer = fs.readFileSync(DB_PATH);
  }

  db = new SQL.Database(buffer);

  db.exec(`
    CREATE TABLE IF NOT EXISTS clipboard (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL CHECK(type IN ('text', 'image')),
      content TEXT NOT NULL,
      device_name TEXT NOT NULL DEFAULT 'unknown',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      conflict_group_id INTEGER,
      is_merged INTEGER NOT NULL DEFAULT 0
    );
  `);

  const cols = db.exec(`PRAGMA table_info(clipboard)`);
  const colNames = new Set(cols[0]?.values.map((r) => r[1] as string) ?? []);
  if (!colNames.has('conflict_group_id')) {
    db.exec(`ALTER TABLE clipboard ADD COLUMN conflict_group_id INTEGER;`);
  }
  if (!colNames.has('is_merged')) {
    db.exec(`ALTER TABLE clipboard ADD COLUMN is_merged INTEGER NOT NULL DEFAULT 0;`);
  }

  db.exec(`CREATE INDEX IF NOT EXISTS idx_clipboard_type ON clipboard(type);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_clipboard_created_at ON clipboard(created_at DESC);`);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_clipboard_conflict_group ON clipboard(conflict_group_id);`);

  saveDB();
  return db;
}

export function saveDB(): void {
  if (!db) return;
  const data = db.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
}

export interface ClipboardItem {
  id: number;
  type: 'text' | 'image';
  content: string;
  device_name: string;
  created_at: string;
  conflict_group_id: number | null;
  is_merged: boolean;
}

let conflictGroupSeq = 0;

export function getNextConflictGroupId(): number {
  if (!db) throw new Error('Database not initialized');
  const result = db.exec(`SELECT MAX(conflict_group_id) AS max_id FROM clipboard`);
  const maxId = (result[0]?.values[0]?.[0] as number | null) ?? 0;
  conflictGroupSeq = Math.max(conflictGroupSeq, maxId || 0);
  conflictGroupSeq += 1;
  return conflictGroupSeq;
}

export function insertClipboard(
  type: 'text' | 'image',
  content: string,
  deviceName: string,
  conflictGroupId: number | null = null
): ClipboardItem {
  if (!db) throw new Error('Database not initialized');

  const cgId = conflictGroupId === null ? 'NULL' : String(conflictGroupId);
  const sql = `INSERT INTO clipboard (type, content, device_name, conflict_group_id) VALUES ('${escapeStr(type)}', '${escapeStr(content)}', '${escapeStr(deviceName)}', ${cgId});`;

  db.exec(sql);
  saveDB();

  const result = db.exec(`SELECT MAX(id) AS id FROM clipboard`);
  const id = result[0]?.values[0]?.[0] as number;

  if (!id) {
    throw new Error(`Failed to insert clipboard item, MAX(id)=${id}`);
  }

  const item = getClipboardById(id);
  if (!item) {
    throw new Error(`Failed to retrieve inserted item with id ${id}`);
  }
  return item;
}

export function getClipboardById(id: number): ClipboardItem | null {
  if (!db) throw new Error('Database not initialized');
  const result = db.exec(
    `SELECT id, type, content, device_name, created_at, conflict_group_id, is_merged FROM clipboard WHERE id = ${id}`
  );
  if (!result[0]?.values?.[0]) return null;
  const [rowId, rowType, rowContent, rowDeviceName, rowCreatedAt, rowConflictGroupId, rowIsMerged] = result[0].values[0];
  return {
    id: rowId as number,
    type: rowType as 'text' | 'image',
    content: rowContent as string,
    device_name: rowDeviceName as string,
    created_at: rowCreatedAt as string,
    conflict_group_id: rowConflictGroupId as number | null,
    is_merged: Boolean(rowIsMerged),
  };
}

export function getConflictingItems(conflictGroupId: number): ClipboardItem[] {
  if (!db) throw new Error('Database not initialized');
  const result = db.exec(
    `SELECT id, type, content, device_name, created_at, conflict_group_id, is_merged FROM clipboard WHERE conflict_group_id = ${conflictGroupId} ORDER BY created_at ASC`
  );
  const items: ClipboardItem[] = [];
  if (result[0]?.values) {
    for (const row of result[0].values) {
      items.push({
        id: row[0] as number,
        type: row[1] as 'text' | 'image',
        content: row[2] as string,
        device_name: row[3] as string,
        created_at: row[4] as string,
        conflict_group_id: row[5] as number | null,
        is_merged: Boolean(row[6]),
      });
    }
  }
  return items;
}

export function resolveConflictKeep(conflictGroupId: number, keepId: number): boolean {
  if (!db) throw new Error('Database not initialized');
  db.exec(`DELETE FROM clipboard WHERE conflict_group_id = ${conflictGroupId} AND id != ${keepId};`);
  db.exec(`UPDATE clipboard SET conflict_group_id = NULL WHERE id = ${keepId};`);
  saveDB();
  return true;
}

export function resolveConflictMerge(conflictGroupId: number, separator: string = '\n\n---\n\n'): ClipboardItem | null {
  if (!db) throw new Error('Database not initialized');
  const items = getConflictingItems(conflictGroupId);
  if (items.length < 2) return null;

  const textItems = items.filter((i) => i.type === 'text');
  if (textItems.length < 2) return null;

  const mergedContent = textItems.map((i) => i.content).join(separator);

  for (const item of items) {
    db.exec(`DELETE FROM clipboard WHERE id = ${item.id};`);
  }

  db.exec(
    `INSERT INTO clipboard (type, content, device_name, is_merged) VALUES ('text', '${escapeStr(mergedContent)}', 'merged', 1);`
  );
  saveDB();

  const row = db.exec(`SELECT MAX(id) AS id FROM clipboard`);
  const newId = row[0]?.values[0]?.[0] as number;
  if (!newId) return null;
  return getClipboardById(newId);
}

export function clearConflictGroup(id: number): boolean {
  if (!db) throw new Error('Database not initialized');
  db.exec(`UPDATE clipboard SET conflict_group_id = NULL WHERE id = ${id};`);
  saveDB();
  return true;
}

export function setConflictGroupId(id: number, groupId: number): boolean {
  if (!db) throw new Error('Database not initialized');
  db.exec(`UPDATE clipboard SET conflict_group_id = ${groupId} WHERE id = ${id};`);
  saveDB();
  return true;
}

const CONTENT_THRESHOLD = 51200;

export function getContentSummary(content: string, type: 'text' | 'image'): {
  content: string;
  contentSize: number;
  contentPreview: string;
} {
  const size = Buffer.byteLength(content, 'utf-8');
  if (size <= CONTENT_THRESHOLD) {
    return { content, contentSize: size, contentPreview: '' };
  }
  const preview = type === 'text'
    ? content.slice(0, 200)
    : '';
  return { content: '', contentSize: size, contentPreview: preview };
}

export interface ClipboardItemSummary {
  id: number;
  type: 'text' | 'image';
  content: string;
  contentSize: number;
  contentPreview: string;
  device_name: string;
  created_at: string;
  conflict_group_id: number | null;
  is_merged: boolean;
}

export function getClipboardListSummary(
  type: string = 'all',
  keyword: string = '',
  page: number = 1,
  limit: number = 20
): { items: ClipboardItemSummary[]; total: number } {
  if (!db) throw new Error('Database not initialized');

  let whereClauses: string[] = [];

  if (type !== 'all') {
    whereClauses.push(`type = '${escapeStr(type)}'`);
  }
  if (keyword) {
    whereClauses.push(`type = 'text' AND content LIKE '%${escapeStr(keyword)}%'`);
  }

  const whereStr = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

  const countResult = db.exec(`SELECT COUNT(*) AS total FROM clipboard ${whereStr}`);
  const total = (countResult[0]?.values[0]?.[0] as number) || 0;

  const offset = (page - 1) * limit;
  const itemsResult = db.exec(
    `SELECT id, type, content, device_name, created_at, conflict_group_id, is_merged FROM clipboard ${whereStr} ORDER BY created_at DESC LIMIT ${limit} OFFSET ${offset}`
  );

  const items: ClipboardItemSummary[] = [];
  if (itemsResult[0]?.values) {
    for (const row of itemsResult[0].values) {
      const rawContent = row[2] as string;
      const itemType = row[1] as 'text' | 'image';
      const summary = getContentSummary(rawContent, itemType);
      items.push({
        id: row[0] as number,
        type: itemType,
        ...summary,
        device_name: row[3] as string,
        created_at: row[4] as string,
        conflict_group_id: row[5] as number | null,
        is_merged: Boolean(row[6]),
      });
    }
  }

  return { items, total };
}

export function deleteClipboard(id: number): boolean {
  if (!db) throw new Error('Database not initialized');
  db.exec(`DELETE FROM clipboard WHERE id = ${id};`);
  saveDB();
  return true;
}
