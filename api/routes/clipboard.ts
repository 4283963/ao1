import express, { type Request, type Response, type NextFunction } from 'express';
import {
  getClipboardListSummary,
  getClipboardById,
  getConflictingItems,
  deleteClipboard,
  resolveConflictKeep,
  resolveConflictMerge,
  type ClipboardItemSummary,
} from '../db.js';

const router = express.Router();

interface ListQuery {
  type?: string;
  keyword?: string;
  page?: string;
  limit?: string;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

router.get(
  '/',
  (req: Request<{}, {}, {}, ListQuery>, res: Response, _next: NextFunction): void => {
    try {
      const { type = 'all', keyword = '', page = '1', limit = '20' } = req.query;
      const pageNum = Math.max(1, parseInt(page) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20));

      const result = getClipboardListSummary(type, keyword, pageNum, limitNum);

      const items = result.items.map((item: ClipboardItemSummary) => ({
        id: item.id,
        type: item.type,
        content: item.content,
        contentSize: item.contentSize,
        contentPreview: item.contentPreview,
        contentLoaded: item.content !== '',
        deviceName: item.device_name,
        createdAt: item.created_at,
        conflictGroupId: item.conflict_group_id,
        isMerged: item.is_merged,
      }));

      res.json({
        items,
        total: result.total,
        page: pageNum,
        limit: limitNum,
      });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to fetch clipboard history' });
    }
  }
);

router.get(
  '/conflict/:groupId',
  (req: Request<{ groupId: string }>, res: Response, _next: NextFunction): void => {
    try {
      const groupId = parseInt(req.params.groupId);
      if (isNaN(groupId)) {
        res.status(400).json({ success: false, error: 'Invalid groupId' });
        return;
      }

      const items = getConflictingItems(groupId);
      res.json({
        conflictGroupId: groupId,
        items: items.map((item) => ({
          id: item.id,
          type: item.type,
          content: item.content,
          contentSize: Buffer.byteLength(item.content, 'utf-8'),
          deviceName: item.device_name,
          createdAt: item.created_at,
          conflictGroupId: item.conflict_group_id,
          isMerged: item.is_merged,
        })),
      });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to fetch conflict items' });
    }
  }
);

router.post(
  '/conflict/:groupId/resolve',
  (req: Request<{ groupId: string }>, res: Response, _next: NextFunction): void => {
    try {
      const groupId = parseInt(req.params.groupId);
      if (isNaN(groupId)) {
        res.status(400).json({ success: false, error: 'Invalid groupId' });
        return;
      }

      const { action, keepId } = req.body as { action: 'keep' | 'merge'; keepId?: number };

      if (action === 'keep') {
        if (!keepId || isNaN(keepId)) {
          res.status(400).json({ success: false, error: 'keepId is required for keep action' });
          return;
        }
        resolveConflictKeep(groupId, keepId);
        res.json({ success: true, action: 'keep', keptId: keepId });
      } else if (action === 'merge') {
        const mergedItem = resolveConflictMerge(groupId);
        if (!mergedItem) {
          res.status(400).json({ success: false, error: 'Cannot merge: need at least 2 text items' });
          return;
        }
        const contentSize = Buffer.byteLength(mergedItem.content, 'utf-8');
        res.json({
          success: true,
          action: 'merge',
          mergedItem: {
            id: mergedItem.id,
            type: mergedItem.type,
            content: mergedItem.content,
            contentSize,
            deviceName: mergedItem.device_name,
            createdAt: mergedItem.created_at,
            isMerged: true,
          },
        });
      } else {
        res.status(400).json({ success: false, error: 'Invalid action, use "keep" or "merge"' });
      }
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to resolve conflict' });
    }
  }
);

router.get(
  '/:id/content',
  (req: Request<{ id: string }>, res: Response, _next: NextFunction): void => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        res.status(400).json({ success: false, error: 'Invalid id' });
        return;
      }

      const item = getClipboardById(id);
      if (!item) {
        res.status(404).json({ success: false, error: 'Item not found' });
        return;
      }

      res.json({
        id: item.id,
        type: item.type,
        content: item.content,
        contentSize: Buffer.byteLength(item.content, 'utf-8'),
        sizeLabel: formatSize(Buffer.byteLength(item.content, 'utf-8')),
      });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to fetch content' });
    }
  }
);

router.delete(
  '/:id',
  (req: Request<{ id: string }>, res: Response, _next: NextFunction): void => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        res.status(400).json({ success: false, error: 'Invalid id' });
        return;
      }

      deleteClipboard(id);
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false, error: 'Failed to delete item' });
    }
  }
);

export default router;
