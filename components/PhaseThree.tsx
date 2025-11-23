'use client';

import { useState, useEffect } from 'react';
import { Download, FileJson, FileText } from 'lucide-react';

interface PhaseThreeProps {
  taskId: string;
  onComplete: () => void;
}

export default function PhaseThree({ taskId, onComplete }: PhaseThreeProps) {
  const [taskData, setTaskData] = useState<any>(null);
  const [format, setFormat] = useState<'json' | 'csv' | 'text'>('json');

  useEffect(() => {
    fetchTaskData();
  }, [taskId]);

  const fetchTaskData = async () => {
    try {
      const response = await fetch(`/api/tasks?id=${taskId}`);
      const tasks = await response.json();
      const task = tasks.find((t: any) => t.id === taskId);
      setTaskData(task);
    } catch (error) {
      console.error('Failed to fetch task data:', error);
    }
  };

  const handleExport = () => {
    if (!taskData?.results) return;

    let content = '';
    let filename = '';

    switch (format) {
      case 'json':
        content = JSON.stringify(taskData.results, null, 2);
        filename = `scrape-${taskId}.json`;
        break;
      case 'csv':
        // 簡單的 CSV 轉換
        const data = Array.isArray(taskData.results) ? taskData.results : [taskData.results];
        const headers = Object.keys(data[0] || {});
        const csv = [
          headers.join(','),
          ...data.map((row: any) => headers.map((h) => `"${row[h] || ''}"`).join(',')),
        ].join('\n');
        content = csv;
        filename = `scrape-${taskId}.csv`;
        break;
      case 'text':
        content = JSON.stringify(taskData.results, null, 2);
        filename = `scrape-${taskId}.txt`;
        break;
    }

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!taskData) {
    return <div className="text-center py-8">載入中...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
        <h2 className="text-2xl font-bold mb-6 text-gray-800 dark:text-white">
          Phase 3: 整合分析與產出
        </h2>

        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-700 dark:text-gray-300">
            爬取結果
          </h3>
          <div className="bg-gray-50 dark:bg-gray-900 p-6 rounded-lg">
            <div className="mb-4 flex justify-between items-center">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  <strong>URL:</strong> {taskData.url}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  <strong>模式:</strong> {taskData.mode}
                </p>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  <strong>狀態:</strong> {taskData.status}
                </p>
                {taskData.executions?.[0] && (
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    <strong>抓取項目數:</strong> {taskData.executions[0].itemsScraped}
                  </p>
                )}
              </div>
            </div>
            <pre className="text-sm text-gray-600 dark:text-gray-400 overflow-auto max-h-96">
              {JSON.stringify(taskData.results, null, 2)}
            </pre>
          </div>
        </div>

        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-700 dark:text-gray-300">
            選擇輸出格式
          </h3>
          <div className="flex gap-4 mb-4">
            <button
              onClick={() => setFormat('json')}
              className={`px-6 py-3 rounded-lg flex items-center gap-2 ${
                format === 'json'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
              }`}
            >
              <FileJson size={20} />
              JSON
            </button>
            <button
              onClick={() => setFormat('csv')}
              className={`px-6 py-3 rounded-lg flex items-center gap-2 ${
                format === 'csv'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
              }`}
            >
              <FileText size={20} />
              CSV
            </button>
            <button
              onClick={() => setFormat('text')}
              className={`px-6 py-3 rounded-lg flex items-center gap-2 ${
                format === 'text'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
              }`}
            >
              <FileText size={20} />
              TEXT
            </button>
          </div>
        </div>

        <div className="flex gap-4">
          <button
            onClick={handleExport}
            className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 
                     flex items-center justify-center gap-2"
          >
            <Download size={20} />
            下載報告
          </button>
          <button
            onClick={onComplete}
            className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            繼續至排程設定
          </button>
        </div>
      </div>
    </div>
  );
}

