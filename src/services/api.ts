import type {
  ClipboardListResponse,
  ClipboardContentResponse,
  ConflictGroupResponse,
  ConflictResolveResponse,
  ClipboardType,
} from '../../shared/types';

export async function fetchClipboardHistory(
  type: ClipboardType | 'all' = 'all',
  keyword: string = '',
  page: number = 1,
  limit: number = 20
): Promise<ClipboardListResponse> {
  const params = new URLSearchParams({
    type,
    keyword,
    page: String(page),
    limit: String(limit),
  });

  const res = await fetch(`/api/clipboard?${params.toString()}`);
  if (!res.ok) {
    throw new Error('Failed to fetch clipboard history');
  }
  return res.json();
}

export async function fetchClipboardContent(id: number): Promise<ClipboardContentResponse> {
  const res = await fetch(`/api/clipboard/${id}/content`);
  if (!res.ok) {
    throw new Error('Failed to fetch clipboard content');
  }
  return res.json();
}

export async function fetchConflictGroup(groupId: number): Promise<ConflictGroupResponse> {
  const res = await fetch(`/api/clipboard/conflict/${groupId}`);
  if (!res.ok) {
    throw new Error('Failed to fetch conflict items');
  }
  return res.json();
}

export async function resolveConflict(
  groupId: number,
  action: 'keep' | 'merge',
  keepId?: number
): Promise<ConflictResolveResponse> {
  const res = await fetch(`/api/clipboard/conflict/${groupId}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, keepId }),
  });
  if (!res.ok) {
    throw new Error('Failed to resolve conflict');
  }
  return res.json();
}

export async function deleteClipboardItem(id: number): Promise<{ success: boolean }> {
  const res = await fetch(`/api/clipboard/${id}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Failed to delete item');
  }
  return res.json();
}
