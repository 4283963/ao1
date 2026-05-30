import { useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import ClipboardCard from '@/components/ClipboardCard';
import ClipboardInput from '@/components/ClipboardInput';
import { useClipboardStore } from '@/store/clipboardStore';
import { fetchClipboardHistory } from '@/services/api';
import { ClipboardCopy } from 'lucide-react';

interface OutletContext {
  onResolveConflict: (groupId: number) => void;
}

export default function SyncPage() {
  const items = useClipboardStore((s) => s.items);
  const setItems = useClipboardStore((s) => s.setItems);
  const wsConnected = useClipboardStore((s) => s.wsConnected);
  const { onResolveConflict } = useOutletContext<OutletContext>();

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const resp = await fetchClipboardHistory('all', '', 1, 20);
        setItems(resp.items);
      } catch (err) {
        console.error('Failed to load clipboard:', err);
      }
    };
    loadInitial();
  }, [setItems]);

  return (
    <div className="flex flex-col h-full">
      <header className="bg-white border-b border-stone-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-stone-800">实时同步</h2>
          <p className="text-xs text-stone-400 mt-0.5">
            {wsConnected
              ? '其他设备发送的内容将自动显示在这里'
              : 'WebSocket 未连接，正在重试...'}
          </p>
        </div>
        <div className="text-sm text-stone-500">
          共 {items.length} 条记录
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-stone-400">
            <ClipboardCopy size={48} className="mb-4 opacity-50" />
            <p>暂无剪贴板内容</p>
            <p className="text-xs mt-1">下方输入框发送第一条内容试试</p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-3">
            {items.map((item, idx) => (
              <ClipboardCard key={item.id} item={item} isNew={idx === 0} onResolveConflict={onResolveConflict} />
            ))}
          </div>
        )}
      </div>

      <ClipboardInput />
    </div>
  );
}
