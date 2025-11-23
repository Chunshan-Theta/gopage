'use client';

import { useState } from 'react';
import { Clock, CheckCircle2 } from 'lucide-react';

interface PhaseFourProps {
  taskId: string;
  onComplete: () => void;
}

export default function PhaseFour({ taskId, onComplete }: PhaseFourProps) {
  const [wantSchedule, setWantSchedule] = useState<boolean | null>(null);
  const [scheduleType, setScheduleType] = useState<'hourly' | 'daily' | 'monthly'>('daily');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSetupSchedule = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/tasks/${taskId}/schedule`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduleType }),
      });

      const result = await response.json();
      if (result.success) {
        setSuccess(true);
        setTimeout(() => {
          onComplete();
        }, 2000);
      }
    } catch (error) {
      console.error('Schedule setup failed:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
        <h2 className="text-2xl font-bold mb-6 text-gray-800 dark:text-white">
          Phase 4: 自動化排程
        </h2>

        {wantSchedule === null && (
          <div className="text-center">
            <Clock className="mx-auto mb-4 text-blue-600 dark:text-blue-400" size={64} />
            <p className="text-lg mb-6 text-gray-700 dark:text-gray-300">
              是否要將此任務轉為自動排程？
            </p>
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => setWantSchedule(false)}
                className="px-8 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
              >
                不需要
              </button>
              <button
                onClick={() => setWantSchedule(true)}
                className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                是的，設定排程
              </button>
            </div>
          </div>
        )}

        {wantSchedule === false && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto mb-4 text-green-600 dark:text-green-400" size={64} />
            <h3 className="text-xl font-semibold mb-4 text-gray-800 dark:text-white">
              流程完成！
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              您的爬蟲任務已成功完成
            </p>
            <button
              onClick={onComplete}
              className="px-8 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              返回首頁
            </button>
          </div>
        )}

        {wantSchedule === true && !success && (
          <div>
            <h3 className="text-lg font-semibold mb-4 text-gray-700 dark:text-gray-300">
              設定排程參數
            </h3>
            <div className="space-y-4 mb-6">
              <button
                onClick={() => setScheduleType('hourly')}
                className={`w-full p-4 rounded-lg border-2 transition-all ${
                  scheduleType === 'hourly'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                }`}
              >
                <h4 className="font-semibold text-gray-800 dark:text-white">每小時</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  每小時整點執行一次
                </p>
              </button>
              <button
                onClick={() => setScheduleType('daily')}
                className={`w-full p-4 rounded-lg border-2 transition-all ${
                  scheduleType === 'daily'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                }`}
              >
                <h4 className="font-semibold text-gray-800 dark:text-white">每日</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  每天午夜 00:00 執行
                </p>
              </button>
              <button
                onClick={() => setScheduleType('monthly')}
                className={`w-full p-4 rounded-lg border-2 transition-all ${
                  scheduleType === 'monthly'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                }`}
              >
                <h4 className="font-semibold text-gray-800 dark:text-white">每月</h4>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  每月 1 號 00:00 執行
                </p>
              </button>
            </div>
            <button
              onClick={handleSetupSchedule}
              disabled={loading}
              className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 
                       disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? '設定中...' : '確認設定'}
            </button>
          </div>
        )}

        {success && (
          <div className="text-center">
            <CheckCircle2 className="mx-auto mb-4 text-green-600 dark:text-green-400" size={64} />
            <h3 className="text-xl font-semibold mb-4 text-gray-800 dark:text-white">
              排程設定完成！
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-2">
              您的任務將按照設定的時間自動執行
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-500 mb-6">
              排程類型: <strong>{scheduleType}</strong>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

