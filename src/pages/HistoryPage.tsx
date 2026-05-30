import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import ClipboardCard from '@/components/ClipboardCard';
import { fetchClipboardHistory } from '@/services/api';
import type { ClipboardItem, ClipboardType } from '../../shared/types';
import { Search, ChevronLeft, ChevronRight, Clock } from 'lucide-react';

interface OutletContext {
  onResolveConflict: (groupId: number) => void;
}

const FILTERS: { key: ClipboardType | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'text', label: '文字' },
  { key: 'image', label: '图片' },
];

export default function HistoryPage() {
  const { onResolveConflict } = useOutletContext<OutletContext>();
  const [items, setItems] = useState<ClipboardItem[]>([]);
  const [total, setTotal] = useState(0);
  const [type, setType] = useState<ClipboardType | 'all'>('all');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const limit = 20;

  useEffect(() => {
    const loadHistory = async () => {
      setLoading(true);
      try {
        const resp = await fetchClipboardHistory(type, keyword, page, limit);
        setItems(resp.items);
        setTotal(resp.total);
      } catch (err) {
        console.error('Failed to load history:', err);
      } finally {
        setLoading(false);
      }
    };
    loadHistory();
  }, [type, keyword, page]);

  const totalPages = Math.ceil(total / limit);

  return (
    <div className="flex flex-col h-full">
      <header className="bg-white border-b border-stone-200 px-6 py-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-lg font-semibold text-stone-800 flex items-center gap-2">
              <Clock size={20} /> 历史记录
            </h2>
            <p className="text-xs text-stone-400 mt-0.5">按时间倒序查看所有剪贴板内容</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1 bg-stone-100 rounded-full p-1">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => {
                  setType(f.key);
                  setPage(1);
                }}
                className={`px-4 py-1 rounded-full text-sm font-medium transition-colors ${
                  type === f.key
                    ? 'bg-white text-teal-700 shadow-sm'
                    : 'text-stone-500 hover:text-stone-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex-1 max-w-md relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPage(1);
              }}
              placeholder="搜索文字内容..."
              className="w-full pl-9 pr-4 py-1.5 rounded-full border border-stone-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
            />
          </div>

          <div className="text-sm text-stone-500">共 {total} 条记录</div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="animate-pulse text-stone-400">加载中...</div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-stone-400">
            <Clock size={48} className="mb-4 opacity-50" />
            <p>暂无历史记录</p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-3">
            {items.map((item) => (
              <ClipboardCard key={item.id} item={item} onResolveConflict={onResolveConflict} />
            ))}
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="border-t border-stone-200 bg-white px-6 py-3 flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="p-2 rounded-lg hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="text-sm text-stone-600">
            第 {page} / {totalPages} 页
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="p-2 rounded-lg hover:bg-stone-100 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
