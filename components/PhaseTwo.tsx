'use client';

import { useState } from 'react';
import { FileText, List, Play, Loader2, Sparkles, Plus, X, ChevronDown, ChevronUp, Settings } from 'lucide-react';
import { buildPrompt, PromptField } from '../lib/promptBuilder';
import ParsedCsvPreview from './ParsedCsvPreview';

interface PhaseTwoProps {
  url: string;
  onComplete: (taskId: string) => void;
}

type Field = PromptField;

const PRESET_FIELDS: Field[] = [
  { name: '標題', example: '文章標題' },
  { name: '連結', example: 'https://example.com/article' },
  { name: '日期', example: '2025/10/31' },
  { name: '作者', example: '作者名稱' },
  { name: '標籤', example: '科技,AI,創新' },
];

export default function PhaseTwo({ url, onComplete }: PhaseTwoProps) {
  const [selectedMode, setSelectedMode] = useState<'single' | 'list' | null>(null);
  const [fields, setFields] = useState<Field[]>([]);
  const [prompt, setPrompt] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [previewTaskId, setPreviewTaskId] = useState<string | null>(null); // 存储预览创建的 task ID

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
  ];

  // 生成 prompt
  const generatePrompt = (): string => {
    if (!selectedMode) {
      return '';
    }

    const customPrompt =
      showAdvanced && prompt.trim() ? prompt : undefined;

    return buildPrompt({
      url,
      mode: selectedMode,
      fields,
      customPrompt,
    });
  };

  const handleModeSelect = (mode: typeof modes[0]) => {
    setSelectedMode(mode.id);
    // 如果是列表模式，默认添加常用字段
    if (mode.id === 'list' && fields.length === 0) {
      setFields([
        { name: '標題', example: '文章標題' },
        { name: '連結', example: 'https://example.com/article' },
        { name: '日期', example: '2025/10/31' },
      ]);
    } else if (mode.id === 'single' && fields.length === 0) {
      setFields([
        { name: '標題', example: '文章標題' },
        { name: '內容', example: '文章內容摘要...' },
        { name: '作者', example: '作者名稱' },
        { name: '日期', example: '2025/10/31' },
      ]);
    }
  };

  const addField = (field: Field) => {
    // 检查是否已存在
    if (fields.some(f => f.name === field.name)) {
      return;
    }
    setFields([...fields, { ...field }]);
  };

  const removeField = (index: number) => {
    setFields(fields.filter((_, i) => i !== index));
  };

  const updateField = (index: number, updates: Partial<Field>) => {
    const newFields = [...fields];
    newFields[index] = { ...newFields[index], ...updates };
    setFields(newFields);
  };

  const handlePreview = async () => {
    if (!selectedMode) {
      alert('請先選擇模式（單頁或清單）');
      return;
    }

    if (!url || url.trim() === '') {
      alert('URL 不能為空');
      return;
    }

    const finalPrompt = generatePrompt();
    if (!finalPrompt.trim()) {
      alert('Prompt 不能為空');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          mode: selectedMode,
          prompt: finalPrompt.trim(),
        }),
      });

      const result = await response.json();
      
      if (!response.ok) {
        // 處理 HTTP 錯誤狀態碼（400, 500 等）
        const errorMessage = result.error || `Request failed with status code ${response.status}`;
        alert(`預覽失敗: ${errorMessage}`);
        return;
      }

      if (result.success) {
        setPreviewData(result);
        // 保存预览创建的 task ID
        if (result.taskId) {
          setPreviewTaskId(result.taskId);
        }
      } else {
        alert(`預覽失敗: ${result.error || '未知錯誤'}`);
      }
    } catch (error: any) {
      console.error('Preview failed:', error);
      const errorMessage = error.message || '請檢查網路連線';
      alert(`預覽失敗: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  const handleExecute = async () => {
    // 必须先预览
    if (!previewData || !previewTaskId) {
      alert('請先點擊「預覽」按鈕進行預覽，確認結果後再執行歸檔');
      return;
    }

    if (!selectedMode) return;

    setLoading(true);
    try {
      // 使用预览时创建的 task ID 执行归档
      const executeResponse = await fetch(`/api/tasks/${previewTaskId}/execute`, {
        method: 'POST',
      });

      const result = await executeResponse.json();
      
      if (result.success) {
        onComplete(previewTaskId);
      } else {
        alert(`執行失敗: ${result.error || '未知錯誤'}`);
      }
    } catch (error) {
      console.error('Execution failed:', error);
      alert('執行失敗，請檢查網路連線');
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {modes.map((mode) => (
              <button
                key={mode.id}
                onClick={() => handleModeSelect(mode)}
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

        {selectedMode && (
          <>
            {/* 字段选择器 */}
          <div className="mb-8">
            <h3 className="text-lg font-semibold mb-4 text-gray-700 dark:text-gray-300">
                選擇要採集的欄位
            </h3>
              
              {/* 预设字段按钮 */}
              <div className="mb-4">
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
                  點擊下方按鈕快速添加常用欄位：
                </p>
                <div className="flex flex-wrap gap-2">
                  {PRESET_FIELDS.map((field) => (
                    <button
                      key={field.name}
                      onClick={() => addField(field)}
                      disabled={fields.some(f => f.name === field.name)}
                      className="px-4 py-2 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 
                               rounded-lg hover:bg-blue-200 dark:hover:bg-blue-900/50 
                               disabled:opacity-50 disabled:cursor-not-allowed 
                               transition-colors text-sm font-medium"
                    >
                      <Plus size={16} className="inline mr-1" />
                      {field.name}
                    </button>
                  ))}
                  <button
                    onClick={() => addField({ name: '', example: '' })}
                    className="px-4 py-2 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 
                             rounded-lg hover:bg-purple-200 dark:hover:bg-purple-900/50 
                             transition-colors text-sm font-medium border-2 border-dashed border-purple-300 dark:border-purple-700"
                  >
                    <Plus size={16} className="inline mr-1" />
                    自訂欄位
                  </button>
                </div>
              </div>

              {/* 已选择的字段列表 */}
              {fields.length > 0 && (
                <div className="space-y-3">
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    已選擇的欄位（可編輯範例值）：
                  </p>
                  {fields.map((field, index) => (
                    <div
                      key={index}
                      className="flex gap-3 items-center p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg border border-gray-200 dark:border-gray-600"
                    >
                      <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          欄位名稱
                        </label>
                <input
                  type="text"
                          value={field.name}
                          onChange={(e) => updateField(index, { name: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                                   bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                                   focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                          placeholder="欄位名稱"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                          範例值
                        </label>
                <input
                  type="text"
                          value={field.example}
                          onChange={(e) => updateField(index, { example: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                                   bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                                   focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                          placeholder="範例值"
                        />
                      </div>
                <button
                        onClick={() => removeField(index)}
                        className="p-2 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 
                                 rounded-lg transition-colors mt-6"
                        title="移除欄位"
                      >
                        <X size={20} />
                        </button>
                    </div>
                  ))}
                </div>
              )}

              {fields.length === 0 && (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  <p>請點擊上方按鈕添加要採集的欄位</p>
                </div>
              )}
            </div>

            {/* 进阶设定（可折叠） */}
            <div className="mb-8">
              <button
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700/50 
                         rounded-lg border border-gray-200 dark:border-gray-600 hover:bg-gray-100 
                         dark:hover:bg-gray-700 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <Settings className="text-gray-600 dark:text-gray-400" size={20} />
                  <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300">
                    進階設定
                  </h3>
                </div>
                {showAdvanced ? (
                  <ChevronUp className="text-gray-600 dark:text-gray-400" size={20} />
                ) : (
                  <ChevronDown className="text-gray-600 dark:text-gray-400" size={20} />
                )}
              </button>

              {showAdvanced && (
                <div className="mt-4 space-y-4">
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles className="text-purple-600" size={20} />
                    <h4 className="text-md font-semibold text-gray-700 dark:text-gray-300">
                      自訂 Prompt 指令
                    </h4>
                  </div>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="輸入你的 prompt 指令（留空則使用自動生成的 prompt）..."
                    rows={12}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg 
                             bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                             focus:ring-2 focus:ring-blue-500 focus:border-transparent
                             font-mono text-sm"
                  />
                  <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                    <p className="text-sm text-blue-800 dark:text-blue-200">
                      <strong>💡 提示：</strong>
                      如果留空，系統會根據您選擇的欄位自動生成 prompt。您也可以在此處輸入自訂的 prompt 來覆蓋自動生成的內容。
                    </p>
            </div>
          </div>
        )}
            </div>

        <div className="flex gap-4">
          <button
            onClick={handlePreview}
                disabled={loading || !selectedMode || fields.length === 0}
            className="flex-1 px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 
                     disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Play size={20} />}
            預覽
          </button>
          <button
            onClick={handleExecute}
                disabled={loading || !selectedMode || fields.length === 0 || !previewData}
            className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 
                     disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                title={!previewData ? '請先點擊「預覽」按鈕' : ''}
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Play size={20} />}
            執行歸檔
          </button>
        </div>
          </>
        )}

        {previewData && (
          <div className="mt-6 space-y-4">
            {/* Metadata 部分 - 只在有内容时显示 */}
            {previewData.metadata && (previewData.metadata.webSearchCall || previewData.metadata.message || previewData.metadata.rawResponse) && (
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <h4 className="font-medium mb-3 text-blue-800 dark:text-blue-200 flex items-center gap-2">
                  <span>📊</span> Metadata
                </h4>
                <div className="space-y-2 text-sm">
                  {previewData.metadata.webSearchCall && (
                    <div>
                      <strong className="text-blue-700 dark:text-blue-300">Web Search Call:</strong>
                      <pre className="mt-1 text-xs bg-white dark:bg-gray-800 p-2 rounded overflow-auto">
                        {JSON.stringify(previewData.metadata.webSearchCall, null, 2)}
                      </pre>
                    </div>
                  )}
                  {previewData.metadata.message && (
                    <div>
                      <strong className="text-blue-700 dark:text-blue-300">Message Info:</strong>
                      <pre className="mt-1 text-xs bg-white dark:bg-gray-800 p-2 rounded overflow-auto">
                        {JSON.stringify(previewData.metadata.message, null, 2)}
                      </pre>
                    </div>
                  )}
                  {previewData.metadata.rawResponse && !previewData.metadata.webSearchCall && !previewData.metadata.message && (
                    <div>
                      <strong className="text-blue-700 dark:text-blue-300">Raw Response:</strong>
                      <pre className="mt-1 text-xs bg-white dark:bg-gray-800 p-2 rounded overflow-auto max-h-48">
                        {JSON.stringify(previewData.metadata.rawResponse, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* LLM 响应部分 */}
            {previewData.llmResponse && (
              <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4">
                <h4 className="font-medium mb-3 text-gray-700 dark:text-gray-300 flex items-center gap-2">
                  <span>🤖</span> LLM 回應
                </h4>
                
                {/* 原始文本 */}
                {previewData.llmResponse.rawText && (
                  <div className="mb-4">
                    <strong className="text-sm text-gray-600 dark:text-gray-400 block mb-2">
                      原始文本：
                    </strong>
                    <pre className="text-xs bg-white dark:bg-gray-800 p-3 rounded border border-gray-200 dark:border-gray-700 overflow-auto max-h-48">
                      {previewData.llmResponse.rawText}
                    </pre>
                  </div>
                )}

                {/* 解析后的 TXT（单页模式） */}
                {previewData.llmResponse.parsedTxt && (
                  <div className="mb-4">
                    <strong className="text-sm text-green-600 dark:text-green-400 block mb-2">
                      ✅ 解析後的 TXT：
                    </strong>
                    <div className="bg-white dark:bg-gray-800 p-3 rounded border border-green-200 dark:border-green-800 overflow-auto max-h-96">
                      {previewData.llmResponse.parsedData && 
                       typeof previewData.llmResponse.parsedData === 'object' && 
                       !Array.isArray(previewData.llmResponse.parsedData) &&
                       !previewData.llmResponse.parsedData.rawContent ? (
                        <div className="space-y-3">
                          {Object.entries(previewData.llmResponse.parsedData).map(([key, value]: [string, any]) => (
                            <div key={key} className="border-b border-gray-200 dark:border-gray-700 pb-2 last:border-0">
                              <div className="font-semibold text-sm text-gray-700 dark:text-gray-300 mb-1">
                                {key}:
                              </div>
                              <div className="text-sm text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                                {value || <span className="text-gray-400">未找到</span>}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <pre className="text-xs whitespace-pre-wrap font-mono">
                          {previewData.llmResponse.parsedTxt}
                        </pre>
                      )}
                    </div>
                  </div>
                )}

                <ParsedCsvPreview
                  parsedCsv={previewData.llmResponse.parsedCsv}
                  parsedData={previewData.llmResponse.parsedData}
                />

                {/* 解析错误 */}
                {previewData.llmResponse.parseError && (
                  <div>
                    <strong className="text-sm text-red-600 dark:text-red-400 block mb-2">
                      ❌ 解析錯誤：
                    </strong>
                    <div className="text-xs bg-red-50 dark:bg-red-900/20 p-3 rounded border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300">
                      {previewData.llmResponse.parseError}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 兼容性：如果没有新结构，显示旧格式 */}
            {!previewData.metadata && !previewData.llmResponse && (
              <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-lg">
            <h4 className="font-medium mb-2 text-gray-700 dark:text-gray-300">預覽結果：</h4>
                <pre className="text-sm text-gray-600 dark:text-gray-400 overflow-auto max-h-96">
              {JSON.stringify(previewData, null, 2)}
            </pre>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
