'use client';

import { useState } from 'react';
import { FileText, List, Code, Play, Loader2, Wand2 } from 'lucide-react';
import VisualSelector from './VisualSelector';

interface PhaseTwoProps {
  url: string;
  onComplete: (taskId: string) => void;
}

export default function PhaseTwo({ url, onComplete }: PhaseTwoProps) {
  const [selectedMode, setSelectedMode] = useState<'single' | 'list' | 'api' | null>(null);
  const [targetFields, setTargetFields] = useState<Record<string, string>>({});
  const [fieldKey, setFieldKey] = useState('');
  const [fieldSelector, setFieldSelector] = useState('');
  const [loading, setLoading] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [showVisualSelector, setShowVisualSelector] = useState(false);

  const modes = [
    {
      id: 'single' as const,
      title: '單頁模式',
      description: '分析單篇連結的內容',
      icon: FileText,
      color: 'blue',
    },
    {
      id: 'list' as const,
      title: '清單模式',
      description: '抓取列表或全站內容',
      icon: List,
      color: 'green',
    },
    {
      id: 'api' as const,
      title: 'API 模式',
      description: '直接從 API 獲取數據',
      icon: Code,
      color: 'purple',
    },
  ];

  const handleAddField = () => {
    if (fieldKey && fieldSelector) {
      setTargetFields({ ...targetFields, [fieldKey]: fieldSelector });
      setFieldKey('');
      setFieldSelector('');
    }
  };

  const handleVisualSelectorComplete = (fields: Record<string, string>) => {
    setTargetFields(fields);
    setShowVisualSelector(false);
  };

  const handlePreview = async () => {
    if (!selectedMode) return;

    setLoading(true);
    try {
      const response = await fetch('/api/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          mode: selectedMode,
          targetFields,
        }),
      });

      const result = await response.json();
      setPreviewData(result.data);
    } catch (error) {
      console.error('Preview failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleExecute = async () => {
    if (!selectedMode) return;

    setLoading(true);
    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          mode: selectedMode,
          targetFields,
          name: `${url} - ${selectedMode}`,
        }),
      });

      const task = await response.json();

      // 執行任務
      const executeResponse = await fetch(`/api/tasks/${task.id}/execute`, {
        method: 'POST',
      });

      const result = await executeResponse.json();
      
      if (result.success) {
        onComplete(task.id);
      }
    } catch (error) {
      console.error('Execution failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
        <h2 className="text-2xl font-bold mb-6 text-gray-800 dark:text-white">
          Phase 2: 系統性歸檔
        </h2>

        <div className="mb-8">
          <h3 className="text-lg font-semibold mb-4 text-gray-700 dark:text-gray-300">
            選擇探索模式
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {modes.map((mode) => (
              <button
                key={mode.id}
                onClick={() => setSelectedMode(mode.id)}
                className={`p-6 rounded-lg border-2 transition-all ${
                  selectedMode === mode.id
                    ? `border-${mode.color}-500 bg-${mode.color}-50 dark:bg-${mode.color}-900/20`
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                }`}
              >
                <mode.icon
                  className={`mx-auto mb-3 ${
                    selectedMode === mode.id
                      ? `text-${mode.color}-600 dark:text-${mode.color}-400`
                      : 'text-gray-400'
                  }`}
                  size={32}
                />
                <h4 className="font-semibold mb-2 text-gray-800 dark:text-white">
                  {mode.title}
                </h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {mode.description}
                </p>
              </button>
            ))}
          </div>
        </div>

        {selectedMode && selectedMode !== 'api' && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300">
                設定目標欄位
              </h3>
              <button
                onClick={() => setShowVisualSelector(true)}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg 
                         hover:bg-purple-700 transition-colors"
              >
                <Wand2 size={18} />
                使用可視化選擇器
              </button>
            </div>
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={fieldKey}
                  onChange={(e) => setFieldKey(e.target.value)}
                  placeholder="欄位名稱 (例: title)"
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                           bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                <input
                  type="text"
                  value={fieldSelector}
                  onChange={(e) => setFieldSelector(e.target.value)}
                  placeholder="CSS Selector (例: h1.title)"
                  className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                           bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
                <button
                  onClick={handleAddField}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  新增
                </button>
              </div>

              {Object.keys(targetFields).length > 0 && (
                <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg">
                  <h4 className="font-medium mb-2 text-gray-700 dark:text-gray-300">
                    目標欄位：
                  </h4>
                  <ul className="space-y-1">
                    {Object.entries(targetFields).map(([key, selector]) => (
                      <li
                        key={key}
                        className="text-sm text-gray-600 dark:text-gray-400 flex justify-between"
                      >
                        <span>
                          <strong>{key}</strong>: {selector}
                        </span>
                        <button
                          onClick={() => {
                            const newFields = { ...targetFields };
                            delete newFields[key];
                            setTargetFields(newFields);
                          }}
                          className="text-red-600 hover:text-red-700"
                        >
                          刪除
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex gap-4">
          <button
            onClick={handlePreview}
            disabled={loading || !selectedMode}
            className="flex-1 px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 
                     disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Play size={20} />}
            預覽
          </button>
          <button
            onClick={handleExecute}
            disabled={loading || !selectedMode}
            className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 
                     disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Play size={20} />}
            執行歸檔
          </button>
        </div>

        {previewData && (
          <div className="mt-6 bg-gray-50 dark:bg-gray-900 p-4 rounded-lg">
            <h4 className="font-medium mb-2 text-gray-700 dark:text-gray-300">預覽結果：</h4>
            <pre className="text-sm text-gray-600 dark:text-gray-400 overflow-auto">
              {JSON.stringify(previewData, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {showVisualSelector && selectedMode && (
        <VisualSelector
          url={url}
          mode={selectedMode}
          onComplete={handleVisualSelectorComplete}
          onCancel={() => setShowVisualSelector(false)}
        />
      )}
    </div>
  );
}

