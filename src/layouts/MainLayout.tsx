import { useEffect, useRef, useState, useCallback } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '@/components/Sidebar';
import ConflictResolver from '@/components/ConflictResolver';
import { connectWebSocket, disconnectWebSocket, onMessage, onConflict, onStatusChange } from '@/services/ws';
import { useClipboardStore } from '@/store/clipboardStore';
import type { ClipboardItem } from '../../shared/types';

interface ConflictState {
  groupId: number;
  items: ClipboardItem[];
}

export default function MainLayout() {
  const addItem = useClipboardStore((s) => s.addItem);
  const setWsConnected = useClipboardStore((s) => s.setWsConnected);
  const [conflict, setConflict] = useState<ConflictState | null>(null);
  const unsubMessageRef = useRef<(() => void) | null>(null);
  const unsubStatusRef = useRef<(() => void) | null>(null);
  const unsubConflictRef = useRef<(() => void) | null>(null);

  const handleConflict = useCallback((conflictGroupId: number, items: ClipboardItem[]) => {
    const store = useClipboardStore.getState();
    for (const item of items) {
      const existing = store.items.find((i) => i.id === item.id);
      if (existing) {
        store.updateItemConflictGroup(item.id, conflictGroupId);
      } else {
        store.addItem({ ...item, conflictGroupId });
      }
    }
    setConflict({ groupId: conflictGroupId, items });
  }, []);

  const handleCloseConflict = useCallback(() => {
    setConflict(null);
  }, []);

  useEffect(() => {
    if (unsubMessageRef.current || unsubStatusRef.current) {
      return;
    }

    unsubMessageRef.current = onMessage((item) => {
      addItem(item);
    });

    unsubStatusRef.current = onStatusChange((connected) => {
      setWsConnected(connected);
    });

    unsubConflictRef.current = onConflict(handleConflict);

    connectWebSocket();

    return () => {
      if (unsubMessageRef.current) {
        unsubMessageRef.current();
        unsubMessageRef.current = null;
      }
      if (unsubStatusRef.current) {
        unsubStatusRef.current();
        unsubStatusRef.current = null;
      }
      if (unsubConflictRef.current) {
        unsubConflictRef.current();
        unsubConflictRef.current = null;
      }
      disconnectWebSocket();
    };
  }, [addItem, setWsConnected, handleConflict]);

  const handleResolveConflict = useCallback((groupId: number) => {
    const items = useClipboardStore.getState().items.filter(
      (i) => i.conflictGroupId === groupId
    );
    if (items.length > 0) {
      setConflict({ groupId, items });
    }
  }, []);

  return (
    <div className="flex h-screen bg-stone-50">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden">
        <Outlet context={{ onResolveConflict: handleResolveConflict }} />
      </main>
      {conflict && (
        <ConflictResolver
          conflictGroupId={conflict.groupId}
          items={conflict.items}
          onClose={handleCloseConflict}
        />
      )}
    </div>
  );
}
