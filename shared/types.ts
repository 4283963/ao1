export type ClipboardType = 'text' | 'image';

export interface ClipboardItem {
  id: number;
  type: ClipboardType;
  content: string;
  contentSize: number;
  contentPreview: string;
  contentLoaded: boolean;
  deviceName: string;
  createdAt: string;
  conflictGroupId: number | null;
  isMerged: boolean;
}

export interface ClipboardListResponse {
  items: ClipboardItem[];
  total: number;
  page: number;
  limit: number;
}

export interface ClipboardContentResponse {
  id: number;
  type: ClipboardType;
  content: string;
  contentSize: number;
  sizeLabel: string;
}

export interface ConflictItem {
  id: number;
  type: ClipboardType;
  content: string;
  contentSize: number;
  deviceName: string;
  createdAt: string;
  isMerged: boolean;
}

export interface ConflictGroupResponse {
  conflictGroupId: number;
  items: ConflictItem[];
}

export interface ConflictResolveKeepResponse {
  success: boolean;
  action: 'keep';
  keptId: number;
}

export interface ConflictResolveMergeResponse {
  success: boolean;
  action: 'merge';
  mergedItem: ClipboardItem;
}

export type ConflictResolveResponse = ConflictResolveKeepResponse | ConflictResolveMergeResponse;

export interface WsClientMessage {
  type: 'clipboard:new';
  payload: {
    contentType: ClipboardType;
    content: string;
    deviceName: string;
  };
}

export interface WsConflictPayload {
  conflictGroupId: number;
  items: ClipboardItem[];
}

export interface WsServerMessage {
  type: 'clipboard:broadcast' | 'clipboard:created' | 'clipboard:conflict';
  payload: ClipboardItem | WsConflictPayload;
}
