import { useState, useRef, useCallback } from 'react';
import { Send, Upload, X, FileText, ImageIcon } from 'lucide-react';
import { sendClipboard } from '@/services/ws';
import { fileToBase64 } from '@/utils/clipboard';
import { useClipboardStore, getDeviceName } from '@/store/clipboardStore';
import type { ClipboardType } from '../../shared/types';

export default function ClipboardInput() {
  const [text, setText] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const wsConnected = useClipboardStore((s) => s.wsConnected);

  const handleSend = async () => {
    if (!text.trim() && !imagePreview) return;
    if (!wsConnected) {
      alert('WebSocket 未连接，无法发送');
      return;
    }

    setSending(true);
    try {
      const contentType: ClipboardType = imagePreview ? 'image' : 'text';
      const content = imagePreview || text.trim();
      sendClipboard(contentType, content, getDeviceName());
      setText('');
      setImagePreview(null);
    } catch (err) {
      alert('发送失败');
    } finally {
      setSending(false);
    }
  };

  const handleFileSelect = useCallback(async (file: File) => {
    if (file.type.startsWith('image/')) {
      const base64 = await fileToBase64(file);
      setImagePreview(base64);
      setText('');
    } else {
      alert('请选择图片文件');
    }
  }, []);

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData.items;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) {
          handleFileSelect(file);
        }
        break;
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      handleSend();
    }
  };

  return (
    <div className="border-t border-stone-200 bg-stone-50 p-4">
      {imagePreview ? (
        <div className="relative mb-3 inline-block">
          <img src={imagePreview} alt="preview" className="h-24 rounded-lg" />
          <button
            onClick={() => setImagePreview(null)}
            className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          placeholder="在此输入或粘贴文字，支持 Ctrl/Cmd+V 粘贴图片...（Ctrl/Cmd+Enter 发送）"
          className="w-full resize-none rounded-lg border border-stone-300 bg-white p-3 text-sm placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
          rows={3}
        />
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`mt-2 flex items-center justify-between gap-3 p-2 rounded-lg border-2 border-dashed transition-colors ${
          dragActive ? 'border-teal-500 bg-teal-50' : 'border-stone-200'
        }`}
      >
        <div className="flex items-center gap-2 text-sm text-stone-500">
          <FileText size={16} className="text-teal-600" />
          <span>可粘贴文字</span>
          <span className="text-stone-300">|</span>
          <ImageIcon size={16} className="text-orange-500" />
          <span>或拖拽上传图片</span>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileSelect(file);
            }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm text-stone-600 hover:bg-stone-200 transition-colors"
          >
            <Upload size={14} /> 选择图片
          </button>
          <button
            onClick={handleSend}
            disabled={sending || (!text.trim() && !imagePreview) || !wsConnected}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-medium text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Send size={14} /> {sending ? '发送中...' : '发送'}
          </button>
        </div>
      </div>
    </div>
  );
}
