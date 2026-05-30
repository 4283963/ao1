import { create } from 'zustand';
import type { ClipboardItem, ClipboardType } from '../../shared/types';

interface ClipboardState {
  items: ClipboardItem[];
  wsConnected: boolean;
  deviceName: string;
  addItem: (item: ClipboardItem) => void;
  setItems: (items: ClipboardItem[]) => void;
  deleteItem: (id: number) => void;
  deleteItemsByConflictGroup: (groupId: number) => void;
  updateItemContent: (id: number, content: string) => void;
  updateItemConflictGroup: (id: number, conflictGroupId: number | null) => void;
  resolveConflictKeep: (groupId: number, keepId: number) => void;
  replaceConflictWithMerged: (groupId: number, mergedItem: ClipboardItem) => void;
  markConflictResolved: (groupId: number) => void;
  setWsConnected: (connected: boolean) => void;
  setDeviceName: (name: string) => void;
}

const defaultDeviceName = `Device-${Math.floor(Math.random() * 10000)}`;

function ensureItemFields(item: Partial<ClipboardItem> & { id: number; type: ClipboardType }): ClipboardItem {
  return {
    content: item.content ?? '',
    contentSize: item.contentSize ?? 0,
    contentPreview: item.contentPreview ?? '',
    contentLoaded: item.contentLoaded ?? true,
    deviceName: item.deviceName ?? 'unknown',
    createdAt: item.createdAt ?? new Date().toISOString(),
    conflictGroupId: item.conflictGroupId ?? null,
    isMerged: item.isMerged ?? false,
    ...item,
  };
}

export const useClipboardStore = create<ClipboardState>((set, get) => ({
  items: [],
  wsConnected: false,
  deviceName: localStorage.getItem('deviceName') || defaultDeviceName,

  addItem: (item: ClipboardItem) => {
    const existing = get().items.find((i) => i.id === item.id);
    if (existing) return;
    set((state) => ({
      items: [ensureItemFields(item), ...state.items],
    }));
  },

  setItems: (items: ClipboardItem[]) => set({ items: items.map(ensureItemFields) }),

  deleteItem: (id: number) =>
    set((state) => ({
      items: state.items.filter((i) => i.id !== id),
    })),

  deleteItemsByConflictGroup: (groupId: number) =>
    set((state) => ({
      items: state.items.filter((i) => i.conflictGroupId !== groupId),
    })),

  updateItemContent: (id: number, content: string) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id
          ? { ...item, content, contentLoaded: true }
          : item
      ),
    })),

  updateItemConflictGroup: (id: number, conflictGroupId: number | null) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === id
          ? { ...item, conflictGroupId }
          : item
      ),
    })),

  resolveConflictKeep: (groupId: number, keepId: number) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.conflictGroupId === groupId
          ? item.id === keepId
            ? { ...item, conflictGroupId: null }
            : item
          : item
      ).filter((item) => item.conflictGroupId !== groupId || item.id === keepId),
    })),

  replaceConflictWithMerged: (groupId: number, mergedItem: ClipboardItem) =>
    set((state) => ({
      items: [
        ensureItemFields(mergedItem),
        ...state.items.filter((i) => i.conflictGroupId !== groupId),
      ],
    })),

  markConflictResolved: (groupId: number) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.conflictGroupId === groupId
          ? { ...item, conflictGroupId: null }
          : item
      ),
    })),

  setWsConnected: (connected: boolean) => set({ wsConnected: connected }),

  setDeviceName: (name: string) => {
    localStorage.setItem('deviceName', name);
    set({ deviceName: name });
  },
}));

export const getDeviceName = (): string => {
  return useClipboardStore.getState().deviceName;
};
