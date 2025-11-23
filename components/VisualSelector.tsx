'use client';

import { useState, useEffect, useRef } from 'react';
import { X, Loader2, MousePointer2 } from 'lucide-react';

interface VisualSelectorProps {
  url: string;
  mode: 'single' | 'list' | 'api';
  onComplete: (fields: Record<string, string>) => void;
  onCancel: () => void;
}

export default function VisualSelector({
  url,
  mode,
  onComplete,
  onCancel,
}: VisualSelectorProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [iframeUrl, setIframeUrl] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    loadSelectorTool();
  }, [url, mode]);

  useEffect(() => {
    // 监听来自 iframe 的消息
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'SELECTOR_COMPLETE') {
        console.log('收到選擇器數據:', event.data.data);
        setLoading(true);
        
        // 延迟关闭以显示反馈
        setTimeout(() => {
          onComplete(event.data.data);
        }, 300);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onComplete]);

  const loadSelectorTool = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/selector-tool', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, mode }),
      });

      if (!response.ok) {
        throw new Error('Failed to load selector tool');
      }

      // 获取 HTML 并创建 blob URL
      const html = await response.text();
      const blob = new Blob([html], { type: 'text/html' });
      const blobUrl = URL.createObjectURL(blob);
      
      setIframeUrl(blobUrl);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleIframeLoad = () => {
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black bg-opacity-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full h-full max-w-7xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <MousePointer2 className="text-blue-600" size={24} />
            <div>
              <h3 className="text-lg font-semibold text-gray-800 dark:text-white">
                可視化選擇器
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                點擊頁面元素來選擇要抓取的欄位
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
          >
            <X className="text-gray-600 dark:text-gray-400" size={20} />
          </button>
        </div>

        {/* Instructions */}
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-200 dark:border-blue-800">
          <div className="flex gap-4 text-sm text-blue-800 dark:text-blue-200">
            <div className="flex-1">
              <strong>步驟 1:</strong> 
              {mode === 'list' 
                ? ' 先點選列表項目的容器（例如整篇文章卡片）'
                : ' 點擊要抓取的元素（例如標題）'
              }
            </div>
            <div className="flex-1">
              <strong>步驟 2:</strong> 
              {mode === 'list'
                ? ' 再點選內部欄位（標題、連結等）'
                : ' 輸入欄位名稱（例如 title, author）'
              }
            </div>
            <div className="flex-1">
              <strong>步驟 3:</strong> 在右上角面板點擊「完成選擇」
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 relative overflow-hidden">
          {loading && (
            <div className="absolute inset-0 flex items-center justify-center bg-white dark:bg-gray-800">
              <div className="text-center">
                <Loader2 className="animate-spin mx-auto mb-4 text-blue-600" size={40} />
                <p className="text-gray-600 dark:text-gray-400">載入選擇工具中...</p>
              </div>
            </div>
          )}

          {error && (
            <div className="absolute inset-0 flex items-center justify-center bg-white dark:bg-gray-800">
              <div className="text-center p-6">
                <div className="text-red-500 mb-4">❌</div>
                <p className="text-gray-800 dark:text-white font-semibold mb-2">
                  載入失敗
                </p>
                <p className="text-gray-600 dark:text-gray-400 text-sm mb-4">
                  {error}
                </p>
                <button
                  onClick={loadSelectorTool}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  重試
                </button>
              </div>
            </div>
          )}

          {iframeUrl && (
            <iframe
              ref={iframeRef}
              src={iframeUrl}
              onLoad={handleIframeLoad}
              className="w-full h-full border-0"
              sandbox="allow-scripts allow-same-origin allow-modals"
              title="Visual Selector"
            />
          )}
        </div>

        {/* Footer hint */}
        <div className="p-3 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700">
          <p className="text-xs text-gray-600 dark:text-gray-400 text-center">
            💡 提示: 滑鼠移過元素時會高亮顯示，點擊後會彈出輸入框讓你命名欄位
          </p>
        </div>
      </div>
    </div>
  );
}

