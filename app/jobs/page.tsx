'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Calendar, ExternalLink, FileText, List, CheckCircle, XCircle, Clock, Download, Trash2 } from 'lucide-react';

interface JobData {
  prompt: string;
  apiResponse: any;
  llmResponse: string | null;
  parsedResponse: any;
  metadata: any;
}

interface Task {
  id: string;
  url: string;
  name: string | null;
  status: string;
  mode: string;
  prompt: string | null;
  jobData: JobData | null;
  createdAt: string;
  updatedAt: string;
  isScheduled?: boolean;
  scheduleType?: string | null;
  lastRun?: string | null;
  nextRun?: string | null;
  executions?: Array<{
    id: string;
    jobData: JobData | null;
  }>;
}

export default function JobsPage() {
  const router = useRouter();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  useEffect(() => {
    fetchTasks();
  }, []);

  const fetchTasks = async () => {
    try {
      const response = await fetch('/api/tasks');
      const data = await response.json();
      setTasks(data);
    } catch (error) {
      console.error('Failed to fetch tasks:', error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="text-green-500" size={20} />;
      case 'failed':
        return <XCircle className="text-red-500" size={20} />;
      case 'running':
        return <Clock className="text-blue-500 animate-spin" size={20} />;
      default:
        return <Clock className="text-gray-500" size={20} />;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'completed':
        return '已完成';
      case 'failed':
        return '失敗';
      case 'running':
        return '執行中';
      case 'pending':
        return '待處理';
      default:
        return status;
    }
  };

  const getModeIcon = (mode: string) => {
    switch (mode) {
      case 'single':
        return <FileText className="text-blue-500" size={20} />;
      case 'list':
        return <List className="text-green-500" size={20} />;
      default:
        return <FileText size={20} />;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getScheduleTypeText = (type: string | null | undefined) => {
    switch (type) {
      case 'hourly':
        return '每小時';
      case 'daily':
        return '每天';
      case 'monthly':
        return '每月';
      default:
        return '未知';
    }
  };

  const handleDeleteSchedule = async (taskId: string) => {
    if (!confirm('確定要刪除此排程嗎？')) {
      return;
    }

    try {
      const response = await fetch(`/api/tasks/${taskId}/schedule`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('刪除排程失敗');
      }

      // 重新載入任務列表
      await fetchTasks();
      
      // 如果刪除的是當前選中的任務，更新選中任務的狀態
      if (selectedTask?.id === taskId) {
        setSelectedTask((prev) => 
          prev ? { ...prev, isScheduled: false, scheduleType: null, nextRun: null } : null
        );
      }
    } catch (error) {
      console.error('Failed to delete schedule:', error);
      alert('刪除排程失敗');
    }
  };

  // 下载功能
  const handleDownload = (type: 'csv' | 'txt' | 'json' | 'raw' | 'prompt') => {
    if (!selectedTask) return;

    const jobData = selectedTask.jobData || (selectedTask as any).executions?.[0]?.jobData;
    if (!jobData) return;

    let content = '';
    let filename = '';
    let mimeType = 'text/plain';

    switch (type) {
      case 'csv':
        if (jobData.parsedResponse) {
          if (typeof jobData.parsedResponse === 'string') {
            content = jobData.parsedResponse;
          } else if (Array.isArray(jobData.parsedResponse) && jobData.parsedResponse.length > 0) {
            const headers = Object.keys(jobData.parsedResponse[0]);
            const csvRows = jobData.parsedResponse.map((row: any) =>
              headers.map(header => `"${String(row[header] || '').replace(/"/g, '""')}"`).join(',')
            );
            content = [headers.map(h => `"${h}"`).join(','), ...csvRows].join('\n');
          }
        }
        filename = `job-${selectedTask.id}-${Date.now()}.csv`;
        mimeType = 'text/csv';
        break;
      case 'txt':
        if (jobData.parsedResponse) {
          if (typeof jobData.parsedResponse === 'string') {
            content = jobData.parsedResponse;
          } else if (typeof jobData.parsedResponse === 'object') {
            content = Object.entries(jobData.parsedResponse)
              .map(([key, value]) => `${key}: ${value}`)
              .join('\n\n');
          }
        } else if (jobData.llmResponse) {
          content = jobData.llmResponse;
        }
        filename = `job-${selectedTask.id}-${Date.now()}.txt`;
        break;
      case 'json':
        content = JSON.stringify(jobData.parsedResponse || jobData, null, 2);
        filename = `job-${selectedTask.id}-${Date.now()}.json`;
        mimeType = 'application/json';
        break;
      case 'raw':
        if (jobData.llmResponse) {
          content = jobData.llmResponse;
        }
        filename = `job-${selectedTask.id}-raw-${Date.now()}.txt`;
        break;
      case 'prompt':
        content = jobData.prompt || selectedTask.prompt || '';
        filename = `job-${selectedTask.id}-prompt-${Date.now()}.txt`;
        break;
    }

    if (!content) {
      alert('無可下載的內容');
      return;
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  // 构建预览数据结构（兼容 PhaseTwo 的显示格式）
  const buildPreviewData = (task: Task) => {
    const jobData = task.jobData || (task as any).executions?.[0]?.jobData;
    if (!jobData) return null;

    // 处理 parsedResponse：如果是字符串，尝试解析为数组（CSV）或对象（TXT）
    let parsedData = jobData.parsedResponse;
    if (typeof parsedData === 'string') {
      // 如果是 CSV 格式的字符串，尝试解析
      if (task.mode === 'list') {
        try {
          const lines = parsedData.split('\n').filter((l: string) => l.trim());
          if (lines.length >= 2) {
            const headers = lines[0].split(',').map((h: string) => h.trim().replace(/^"|"$/g, ''));
            const data = lines.slice(1).map((line: string) => {
              const values = line.split(',').map((v: string) => v.trim().replace(/^"|"$/g, ''));
              const row: any = {};
              headers.forEach((header, index) => {
                row[header] = values[index] || '';
              });
              return row;
            });
            parsedData = data;
          }
        } catch (e) {
          // 解析失败，保持原样
        }
      }
    }

    return {
      metadata: jobData.metadata || null,
      llmResponse: {
        rawText: jobData.llmResponse || null,
        parsedCsv: task.mode === 'list' && jobData.parsedResponse ? 
          (typeof jobData.parsedResponse === 'string' ? jobData.parsedResponse : null) : null,
        parsedTxt: task.mode === 'single' && jobData.parsedResponse ? 
          (typeof jobData.parsedResponse === 'string' ? jobData.parsedResponse : null) : null,
        parsedData: parsedData || null,
        parseError: null,
      },
    };
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 py-12 px-4">
        <div className="max-w-7xl mx-auto">
          <div className="text-center">載入中...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.push('/')}
              className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
            >
              <ArrowLeft size={24} />
            </button>
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Job 儀表板</h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">查看所有爬蟲任務的執行記錄</p>
            </div>
          </div>
        </div>

        {/* Jobs List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Jobs List */}
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
              <h2 className="text-xl font-semibold mb-4 text-gray-800 dark:text-white">
                任務列表 ({tasks.length})
              </h2>
              <div className="space-y-3 max-h-[calc(100vh-200px)] overflow-y-auto">
                {tasks.length === 0 ? (
                  <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                    尚無任務記錄
                  </div>
                ) : (
                  tasks.map((task) => (
                    <div
                      key={task.id}
                      onClick={() => setSelectedTask(task)}
                      className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                        selectedTask?.id === task.id
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                          : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(task.status)}
                          {getModeIcon(task.mode)}
                        </div>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          {formatDate(task.createdAt)}
                        </span>
                      </div>
                      <h3 className="font-medium text-sm text-gray-800 dark:text-white mb-1 truncate">
                        {task.name || task.url}
                      </h3>
                      <p className="text-xs text-gray-600 dark:text-gray-400 truncate mb-2">
                        {task.url}
                      </p>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs px-2 py-1 rounded bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                          {getStatusText(task.status)}
                        </span>
                        <span className="text-xs px-2 py-1 rounded bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
                          {task.mode === 'single' ? '單頁' : '清單'}
                        </span>
                        {task.isScheduled && task.scheduleType && (
                          <span className="text-xs px-2 py-1 rounded bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center gap-1">
                            <Calendar size={12} />
                            {getScheduleTypeText(task.scheduleType)}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right: Job Details */}
          <div className="lg:col-span-2">
            {selectedTask ? (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-2xl font-bold text-gray-800 dark:text-white">任務詳情</h2>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        {getStatusIcon(selectedTask.status)}
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                          {getStatusText(selectedTask.status)}
                        </span>
                      </div>
                      {/* 下载按钮组 */}
                      {(() => {
                        const jobData = selectedTask.jobData || (selectedTask as any).executions?.[0]?.jobData;
                        if (!jobData) return null;
                        return (
                          <div className="flex items-center gap-2 flex-wrap">
                            {selectedTask.mode === 'list' && jobData.parsedResponse && (
                              <button
                                onClick={() => handleDownload('csv')}
                                className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 transition-colors flex items-center gap-1"
                                title="下載 CSV"
                              >
                                <Download size={16} />
                                CSV
                              </button>
                            )}
                            {selectedTask.mode === 'single' && jobData.parsedResponse && (
                              <button
                                onClick={() => handleDownload('txt')}
                                className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-1"
                                title="下載 TXT"
                              >
                                <Download size={16} />
                                TXT
                              </button>
                            )}
                            {jobData.parsedResponse && (
                              <button
                                onClick={() => handleDownload('json')}
                                className="px-3 py-1.5 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-1"
                                title="下載 JSON"
                              >
                                <Download size={16} />
                                JSON
                              </button>
                            )}
                            {jobData.llmResponse && (
                              <button
                                onClick={() => handleDownload('raw')}
                                className="px-3 py-1.5 bg-gray-600 text-white text-sm rounded-lg hover:bg-gray-700 transition-colors flex items-center gap-1"
                                title="下載原始文本"
                              >
                                <Download size={16} />
                                原始
                              </button>
                            )}
                            {(jobData.prompt || selectedTask.prompt) && (
                              <button
                                onClick={() => handleDownload('prompt')}
                                className="px-3 py-1.5 bg-orange-600 text-white text-sm rounded-lg hover:bg-orange-700 transition-colors flex items-center gap-1"
                                title="下載 Prompt"
                              >
                                <Download size={16} />
                                Prompt
                              </button>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-600 dark:text-gray-400">URL</label>
                      <div className="mt-1 flex items-center gap-2">
                        <a
                          href={selectedTask.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 dark:text-blue-400 hover:underline truncate"
                        >
                          {selectedTask.url}
                        </a>
                        <ExternalLink size={16} className="text-gray-400" />
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-600 dark:text-gray-400">模式</label>
                      <div className="mt-1 text-gray-800 dark:text-white">
                        {selectedTask.mode === 'single' ? '單頁模式' : '清單模式'}
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-600 dark:text-gray-400">建立時間</label>
                      <div className="mt-1 text-gray-800 dark:text-white">
                        {formatDate(selectedTask.createdAt)}
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-gray-600 dark:text-gray-400">更新時間</label>
                      <div className="mt-1 text-gray-800 dark:text-white">
                        {formatDate(selectedTask.updatedAt)}
                      </div>
                    </div>
                    {(selectedTask as any).executions?.[0]?.itemsScraped !== undefined && (
                      <div>
                        <label className="text-sm font-medium text-gray-600 dark:text-gray-400">抓取項目數</label>
                        <div className="mt-1 text-gray-800 dark:text-white">
                          {(selectedTask as any).executions[0].itemsScraped}
                        </div>
                      </div>
                    )}
                    {(selectedTask as any).executions?.[0]?.completedAt && (
                      <div>
                        <label className="text-sm font-medium text-gray-600 dark:text-gray-400">執行完成時間</label>
                        <div className="mt-1 text-gray-800 dark:text-white">
                          {formatDate((selectedTask as any).executions[0].completedAt)}
                        </div>
                      </div>
                    )}
                    {selectedTask.isScheduled && (
                      <>
                        <div>
                          <label className="text-sm font-medium text-gray-600 dark:text-gray-400">排程狀態</label>
                          <div className="mt-1 flex items-center gap-2">
                            <span className="text-blue-600 dark:text-blue-400 font-semibold">
                              {getScheduleTypeText(selectedTask.scheduleType)}
                            </span>
                            <button
                              onClick={() => handleDeleteSchedule(selectedTask.id)}
                              className="px-2 py-1 bg-red-500 text-white text-xs rounded hover:bg-red-600 transition-colors flex items-center gap-1"
                              title="刪除排程"
                            >
                              <Trash2 size={14} />
                              刪除排程
                            </button>
                          </div>
                        </div>
                        {selectedTask.lastRun && (
                          <div>
                            <label className="text-sm font-medium text-gray-600 dark:text-gray-400">上次執行時間</label>
                            <div className="mt-1 text-gray-800 dark:text-white">
                              {formatDate(selectedTask.lastRun)}
                            </div>
                          </div>
                        )}
                        {selectedTask.nextRun && (
                          <div>
                            <label className="text-sm font-medium text-gray-600 dark:text-gray-400">下次執行時間</label>
                            <div className="mt-1 text-gray-800 dark:text-white">
                              {formatDate(selectedTask.nextRun)}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* 预览显示（和 PhaseTwo 一样） */}
                {(() => {
                  const previewData = buildPreviewData(selectedTask);
                  if (!previewData) {
                    return (
                      <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                        此任務尚無執行記錄
                      </div>
                    );
                  }

                  // 获取 jobData 以显示 Prompt
                  const jobData = selectedTask.jobData || (selectedTask as any).executions?.[0]?.jobData;
                  
                  return (
                    <div className="space-y-4 mb-6">
                      {/* Prompt 部分 */}
                      {(jobData?.prompt || selectedTask.prompt) && (
                        <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-4">
                          <h4 className="font-medium mb-3 text-purple-800 dark:text-purple-200 flex items-center gap-2">
                            <span>📝</span> Prompt（發送給 LLM 的指令）
                          </h4>
                          <div className="bg-white dark:bg-gray-800 p-3 rounded border border-purple-200 dark:border-purple-700">
                            <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap font-mono overflow-auto max-h-64">
                              {jobData?.prompt || selectedTask.prompt || '無'}
                            </pre>
                          </div>
                        </div>
                      )}

                      {/* Metadata 部分 */}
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

                          {/* 解析后的 CSV（列表模式） */}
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
                    </div>
                  );
                })()}

                {!selectedTask.jobData && !(selectedTask as any).executions?.[0]?.jobData && (
                  <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                    此任務尚無執行記錄
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-12 text-center">
                <p className="text-gray-500 dark:text-gray-400">請從左側選擇一個任務查看詳情</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

