import { useState } from 'react';
import { AlertTriangle, Check, GitMerge, X, Copy, Loader2 } from 'lucide-react';
import type { ClipboardItem } from '../../shared/types';
import { truncateText, copyToClipboard, formatSize } from '@/utils/clipboard';
import { resolveConflict } from '@/services/api';
import { useClipboardStore } from '@/store/clipboardStore';

interface Props {
  conflictGroupId: number;
  items: ClipboardItem[];
  onClose: () => void;
}

export default function ConflictResolver({ conflictGroupId, items, onClose }: Props) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [resolving, setResolving] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const resolveConflictKeep = useClipboardStore((s) => s.resolveConflictKeep);
  const replaceConflictWithMerged = useClipboardStore((s) => s.replaceConflictWithMerged);

  const canMerge = items.filter((i) => i.type === 'text').length >= 2;

  const handleKeep = async () => {
    if (!selectedId) return;
    setResolving(true);
    try {
      await resolveConflict(conflictGroupId, 'keep', selectedId);
      resolveConflictKeep(conflictGroupId, selectedId);
      onClose();
    } catch (err) {
      alert('解决冲突失败');
    } finally {
      setResolving(false);
    }
  };

  const handleMerge = async () => {
    setResolving(true);
    try {
      const resp = await resolveConflict(conflictGroupId, 'merge');
      if (resp.action === 'merge') {
        replaceConflictWithMerged(conflictGroupId, resp.mergedItem);
      }
      onClose();
    } catch (err) {
      alert('合并失败：需要至少两条文字内容');
    } finally {
      setResolving(false);
    }
  };

  const handleCopyItem = async (item: ClipboardItem) => {
    const success = await copyToClipboard(item.content);
    if (success) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden animate-zoomIn">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-amber-50">
          <div className="flex items-center gap-2">
            <AlertTriangle size={20} className="text-amber-600" />
            <h3 className="text-lg font-semibold text-amber-800">解决冲突</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-amber-100 text-amber-600 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[50vh]">
          <p className="text-sm text-stone-500 mb-4">
            以下内容由不同设备在 1 秒内同时发送，请选择保留哪一条，或将它们合并：
          </p>

          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedId(item.id)}
                className={`relative rounded-xl border-2 p-4 cursor-pointer transition-all ${
                  selectedId === item.id
                    ? 'border-teal-500 bg-teal-50 ring-2 ring-teal-200'
                    : 'border-stone-200 bg-white hover:border-stone-300'
                }`}
              >
                {selectedId === item.id && (
                  <div className="absolute top-3 right-3">
                    <div className="w-6 h-6 bg-teal-500 rounded-full flex items-center justify-center">
                      <Check size={14} className="text-white" />
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-medium text-stone-500">{item.deviceName}</span>
                  <span className="text-xs text-stone-400">{formatSize(item.contentSize)}</span>
                  <span className="text-xs text-stone-300">
                    {new Date(item.createdAt).toLocaleTimeString('zh-CN')}
                  </span>
                </div>

                <div className="text-sm text-stone-700">
                  {item.type === 'text' ? (
                    <p className="whitespace-pre-wrap break-words">
                      {truncateText(item.content, 200)}
                    </p>
                  ) : (
                    <img
                      src={item.content}
                      alt="conflict"
                      className="h-20 w-auto object-contain rounded"
                    />
                  )}
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopyItem(item);
                  }}
                  className={`mt-2 flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                    copiedId === item.id
                      ? 'bg-green-100 text-green-700'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {copiedId === item.id ? (
                    <><Check size={12} /> 已复制</>
                  ) : (
                    <><Copy size={12} /> 复制</>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-stone-200 bg-stone-50 flex items-center justify-between gap-3">
          <button
            onClick={handleMerge}
            disabled={!canMerge || resolving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {resolving ? (
              <><Loader2 size={14} className="animate-spin" /> 处理中...</>
            ) : (
              <><GitMerge size={14} /> 合并全部</>
            )}
          </button>

          <button
            onClick={handleKeep}
            disabled={!selectedId || resolving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {resolving ? (
              <><Loader2 size={14} className="animate-spin" /> 处理中...</>
            ) : (
              <><Check size={14} /> 保留选中</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
