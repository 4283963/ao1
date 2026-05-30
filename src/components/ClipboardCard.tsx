import { useState } from 'react';
import { Copy, Check, Trash2, ZoomIn, FileText, ImageIcon, Download, Loader2, AlertTriangle, GitMerge } from 'lucide-react';
import type { ClipboardItem } from '../../shared/types';
import { formatTime, copyToClipboard, truncateText, formatSize } from '@/utils/clipboard';
import { deleteClipboardItem, fetchClipboardContent } from '@/services/api';
import { useClipboardStore } from '@/store/clipboardStore';

interface Props {
  item: ClipboardItem;
  isNew?: boolean;
  onResolveConflict?: (groupId: number) => void;
}

export default function ClipboardCard({ item, isNew = false, onResolveConflict }: Props) {
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [localContent, setLocalContent] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const deleteItem = useClipboardStore((s) => s.deleteItem);
  const updateItemContent = useClipboardStore((s) => s.updateItemContent);

  const displayContent = localContent ?? item.content;
  const isLarge = !item.contentLoaded;
  const isConflicted = item.conflictGroupId !== null;

  const handleLoadContent = async () => {
    if (loading || localContent) return;
    setLoading(true);
    try {
      const resp = await fetchClipboardContent(item.id);
      setLocalContent(resp.content);
      updateItemContent(item.id, resp.content);
    } catch (err) {
      alert('加载内容失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!displayContent) {
      await handleLoadContent();
      return;
    }
    const success = await copyToClipboard(displayContent);
    if (success) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    }
  };

  const handleDelete = async () => {
    if (!confirm('确定要删除这条剪贴板记录吗？')) return;
    try {
      await deleteClipboardItem(item.id);
      deleteItem(item.id);
    } catch (err) {
      alert('删除失败');
    }
  };

  const handleToggleExpand = () => {
    setExpanded(!expanded);
  };

  return (
    <>
      <div
        className={`group relative bg-white rounded-xl p-4 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 ${
          isConflicted
            ? 'border-2 border-amber-300 ring-1 ring-amber-100'
            : 'border border-stone-200'
        } ${isNew ? 'animate-slideIn' : ''}`}
      >
        {isConflicted && (
          <div
            className="flex items-center justify-between mb-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 cursor-pointer hover:bg-amber-100 transition-colors"
            onClick={() => onResolveConflict?.(item.conflictGroupId!)}
          >
            <div className="flex items-center gap-1.5 text-amber-700 text-xs font-medium">
              <AlertTriangle size={14} />
              <span>冲突 — 多设备同时发送</span>
            </div>
            <button className="text-xs text-amber-600 hover:text-amber-800 font-medium underline">
              点击解决
            </button>
          </div>
        )}

        {item.isMerged && !isConflicted && (
          <div className="flex items-center gap-1.5 mb-2 px-3 py-1.5 rounded-lg bg-violet-50 border border-violet-200">
            <GitMerge size={14} className="text-violet-600" />
            <span className="text-violet-700 text-xs font-medium">合并内容</span>
          </div>
        )}

        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                item.type === 'text'
                  ? 'bg-teal-50 text-teal-700'
                  : 'bg-orange-50 text-orange-700'
              }`}
            >
              {item.type === 'text' ? <FileText size={12} /> : <ImageIcon size={12} />}
              {item.type === 'text' ? '文字' : '图片'}
            </span>
            <span className="text-xs text-stone-400">{item.deviceName}</span>
            {item.contentSize > 0 && (
              <span className="text-xs text-stone-300">{formatSize(item.contentSize)}</span>
            )}
          </div>
          <span className="text-xs text-stone-400">{formatTime(item.createdAt)}</span>
        </div>

        <div className="min-h-[60px] mb-3">
          {isLarge ? (
            <LargeContentPlaceholder
              type={item.type}
              contentPreview={item.contentPreview}
              contentSize={item.contentSize}
              loading={loading}
              onLoad={handleLoadContent}
            />
          ) : item.type === 'text' ? (
            <>
              <p className="text-stone-700 text-sm leading-relaxed whitespace-pre-wrap break-words">
                {expanded ? displayContent : truncateText(displayContent, 300)}
              </p>
              {displayContent && displayContent.length > 300 && (
                <button
                  onClick={handleToggleExpand}
                  className="text-xs text-teal-600 hover:text-teal-800 mt-1"
                >
                  {expanded ? '收起' : '展开全部'}
                </button>
              )}
            </>
          ) : (
            <div className="flex gap-3">
              {displayContent && (
                <img
                  src={displayContent}
                  alt="clipboard image"
                  loading="lazy"
                  className="h-24 w-auto object-contain rounded border border-stone-200 cursor-pointer hover:opacity-90 transition-opacity"
                  onClick={() => setPreviewImage(displayContent)}
                />
              )}
              {displayContent && (
                <button
                  onClick={() => setPreviewImage(displayContent)}
                  className="text-xs text-teal-600 hover:text-teal-800 self-start flex items-center gap-1"
                >
                  <ZoomIn size={12} /> 查看大图
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            disabled={(!displayContent && !isLarge) || isConflicted}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-300 ${
              copiedId === item.id
                ? 'bg-green-500 text-white'
                : 'bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed'
            }`}
          >
            {copiedId === item.id ? (
              <><Check size={14} /> 已复制</>
            ) : isLarge && !displayContent ? (
              <><Download size={14} /> 加载并复制</>
            ) : (
              <><Copy size={14} /> 复制</>
            )}
          </button>
          <button
            onClick={handleDelete}
            className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 px-2 py-1.5 rounded-full text-sm text-stone-500 hover:text-red-600 hover:bg-red-50"
          >
            <Trash2 size={14} /> 删除
          </button>
        </div>
      </div>

      {previewImage && (
        <div
          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-8 animate-fadeIn"
          onClick={() => setPreviewImage(null)}
        >
          <img
            src={previewImage}
            alt="preview"
            className="max-w-full max-h-full object-contain rounded-lg animate-zoomIn"
          />
          <p className="absolute bottom-8 text-white/60 text-sm">点击任意位置关闭</p>
        </div>
      )}
    </>
  );
}

function LargeContentPlaceholder({
  type,
  contentPreview,
  contentSize,
  loading,
  onLoad,
}: {
  type: 'text' | 'image';
  contentPreview: string;
  contentSize: number;
  loading: boolean;
  onLoad: () => void;
}) {
  return (
    <div className="rounded-lg border-2 border-dashed border-stone-200 bg-stone-50 p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 text-stone-500">
          {type === 'image' ? (
            <ImageIcon size={18} className="text-orange-400" />
          ) : (
            <FileText size={18} className="text-teal-400" />
          )}
          <span className="text-sm font-medium">
            {type === 'image' ? '大图片' : '大文本'}
          </span>
          <span className="text-xs text-stone-400">{formatSize(contentSize)}</span>
        </div>
        <button
          onClick={onLoad}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? (
            <><Loader2 size={14} className="animate-spin" /> 加载中...</>
          ) : (
            <><Download size={14} /> 加载内容</>
          )}
        </button>
      </div>
      {type === 'text' && contentPreview && (
        <p className="text-xs text-stone-400 leading-relaxed whitespace-pre-wrap break-words line-clamp-3">
          {contentPreview}...
        </p>
      )}
      {type === 'image' && (
        <div className="flex items-center justify-center h-16 text-stone-300">
          <ImageIcon size={32} />
        </div>
      )}
    </div>
  );
}
