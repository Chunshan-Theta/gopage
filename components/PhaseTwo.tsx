'use client';

import { useState } from 'react';
import { FileText, List, Code, Play, Loader2, Sparkles } from 'lucide-react';

interface PhaseTwoProps {
  url: string;
  onComplete: (taskId: string) => void;
}

export default function PhaseTwo({ url, onComplete }: PhaseTwoProps) {
  const [selectedMode, setSelectedMode] = useState<'single' | 'list' | 'api' | null>(null);
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);

  const modes = [
    {
      id: 'single' as const,
      title: '單頁模式',
      description: '分析單篇連結的內容',
      icon: FileText,
      color: 'blue',
      defaultPrompt: `請訪問並分析以下網頁，提取以下欄位的資訊：標題、內容、作者、日期

# 輸出要求
- 使用繁體中文
- 以 CSV 格式輸出，第一行為欄位名稱，第二行為數據
- CSV 格式範例：
標題,內容,作者,日期
"文章標題","文章內容...","作者名稱","2025/10/31"
- 如果某個欄位無法找到，請留空
- 確保所有網址都是正確且可訪問的
- 輸出要完整且準確，不要產生幻覺內容
- 欄位值如果包含逗號、引號或換行，請用雙引號包裹`,
    },
    {
      id: 'list' as const,
      title: '清單模式',
      description: '抓取列表或全站內容',
      icon: List,
      color: 'green',
      defaultPrompt: `請訪問以下網頁，提取列表中的所有項目。

每個列表項目需要提取以下欄位：標題、連結、日期

# 輸出要求
- 使用繁體中文
- 以 CSV 格式輸出，第一行為欄位名稱，後續每行為一個列表項目的數據
- CSV 格式範例：
標題,連結,日期
"文章標題1","https://example.com/article1","2025/10/31"
"文章標題2","https://example.com/article2","2025/09/30"
- 如果某個欄位無法找到，請留空
- 確保所有網址都是正確且可訪問的
- 輸出要完整且準確，不要產生幻覺內容
- 盡可能提取所有列表項目
- 欄位值如果包含逗號、引號或換行，請用雙引號包裹`,
    },
    {
      id: 'api' as const,
      title: 'API 模式',
      description: '直接從 API 獲取數據',
      icon: Code,
      color: 'purple',
      defaultPrompt: `請訪問以下 API 端點，獲取並解析返回的數據。

# 輸出要求
- 使用繁體中文
- 將 API 返回的 JSON 數據轉換為 CSV 格式
- 第一行為欄位名稱，後續每行為數據
- 如果 API 返回的是陣列，每個元素為一行
- 如果 API 返回的是物件，轉換為單行 CSV
- 確保數據完整且準確
- 欄位值如果包含逗號、引號或換行，請用雙引號包裹`,
    },
  ];

  const handleModeSelect = (mode: typeof modes[0]) => {
    setSelectedMode(mode.id);
    if (!prompt || prompt.trim() === '') {
      setPrompt(mode.defaultPrompt);
    }
  };

  const handlePreview = async () => {
    if (!selectedMode || !prompt.trim()) return;

    setLoading(true);
    try {
      const response = await fetch('/api/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          mode: selectedMode,
          prompt: prompt.trim(),
        }),
      });

      const result = await response.json();
      if (result.success) {
        // 使用整个 result 对象，包含 metadata 和 llmResponse
        setPreviewData(result);
      } else {
        alert(`預覽失敗: ${result.error}`);
      }
    } catch (error) {
      console.error('Preview failed:', error);
      alert('預覽失敗，請檢查網路連線');
    } finally {
      setLoading(false);
    }
  };

  const handleExecute = async () => {
    if (!selectedMode || !prompt.trim()) return;

    setLoading(true);
    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          mode: selectedMode,
          prompt: prompt.trim(),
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <Sparkles className="text-purple-600" size={20} />
              <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300">
                設定 Prompt 指令
            </h3>
            </div>
            <div className="space-y-4">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="輸入你的 prompt 指令..."
                rows={12}
                className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg 
                         bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                         focus:ring-2 focus:ring-blue-500 focus:border-transparent
                         font-mono text-sm"
              />
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                <p className="text-sm text-blue-800 dark:text-blue-200">
                  <strong>💡 提示：</strong>
                  {selectedMode === 'single' && ' 你可以指定要提取的欄位，例如：標題、內容、作者、日期等'}
                  {selectedMode === 'list' && ' 你可以指定列表項目的欄位，例如：標題、連結、日期、描述等'}
                  {selectedMode === 'api' && ' 你可以指定要解析的 API 數據結構'}
                </p>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-2">
                  <strong>範例：</strong>「請提取所有文章的標題、連結和發布日期，並以 CSV 格式輸出」
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-4">
          <button
            onClick={handlePreview}
            disabled={loading || !selectedMode || !prompt.trim()}
            className="flex-1 px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 
                     disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Play size={20} />}
            預覽
          </button>
          <button
            onClick={handleExecute}
            disabled={loading || !selectedMode || !prompt.trim()}
            className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 
                     disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : <Play size={20} />}
            執行歸檔
          </button>
        </div>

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

                {/* 解析后的 CSV */}
                {previewData.llmResponse.parsedCsv && (
                  <div className="mb-4">
                    <strong className="text-sm text-green-600 dark:text-green-400 block mb-2">
                      ✅ 解析後的 CSV：
                    </strong>
                    <div className="bg-white dark:bg-gray-800 p-3 rounded border border-green-200 dark:border-green-800 overflow-auto max-h-96">
                      {/* CSV 表格显示 */}
                      {previewData.llmResponse.parsedData && 
                       Array.isArray(previewData.llmResponse.parsedData) && 
                       previewData.llmResponse.parsedData.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="min-w-full text-xs border-collapse border border-gray-300 dark:border-gray-600">
                            <thead>
                              <tr className="bg-gray-100 dark:bg-gray-700">
                                {Object.keys(previewData.llmResponse.parsedData[0]).map((key) => (
                                  <th key={key} className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-left font-semibold text-gray-700 dark:text-gray-200">
                                    {key}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {previewData.llmResponse.parsedData.map((row: any, index: number) => (
                                <tr key={index} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                                  {Object.keys(previewData.llmResponse.parsedData[0]).map((key, cellIndex: number) => (
                                    <td key={cellIndex} className="border border-gray-300 dark:border-gray-600 px-3 py-2 text-gray-600 dark:text-gray-300">
                                      {row[key] || <span className="text-gray-400">-</span>}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div>
                          <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">無法解析為表格，顯示原始 CSV：</p>
                          <pre className="text-xs whitespace-pre-wrap font-mono">
                            {previewData.llmResponse.parsedCsv}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                )}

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
