'use client';

import { useState } from 'react';
import PhaseOne from '@/components/PhaseOne';
import PhaseTwo from '@/components/PhaseTwo';
import PhaseThree from '@/components/PhaseThree';
import PhaseFour from '@/components/PhaseFour';

export default function Home() {
  const [currentPhase, setCurrentPhase] = useState<1 | 2 | 3 | 4>(1);
  const [url, setUrl] = useState('');
  const [taskId, setTaskId] = useState('');

  const handlePhaseOneComplete = (targetUrl: string) => {
    setUrl(targetUrl);
    setCurrentPhase(2);
  };

  const handlePhaseTwoComplete = (id: string) => {
    setTaskId(id);
    setCurrentPhase(3);
  };

  const handlePhaseThreeComplete = () => {
    setCurrentPhase(4);
  };

  const handlePhaseFourComplete = () => {
    // 重置到開始
    setCurrentPhase(1);
    setUrl('');
    setTaskId('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 py-12 px-4">
      <div className="max-w-6xl mx-auto">
        <header className="text-center mb-12">
          <div className="flex items-center justify-center gap-4 mb-4">
            <h1 className="text-4xl font-bold text-gray-900 dark:text-white">
              GoPage
            </h1>
            <a
              href="/jobs"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
            >
              Job 儀表板
            </a>
          </div>
          <p className="text-gray-600 dark:text-gray-400">
            智能網頁爬蟲平台
          </p>
        </header>

        {/* 進度指示器 */}
        <div className="mb-12">
          <div className="flex justify-between items-center max-w-3xl mx-auto">
            {[1, 2, 3, 4].map((phase) => (
              <div key={phase} className="flex items-center">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center font-bold ${
                    currentPhase === phase
                      ? 'bg-blue-600 text-white'
                      : currentPhase > phase
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-300 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                  }`}
                >
                  {phase}
                </div>
                {phase < 4 && (
                  <div
                    className={`w-24 h-1 mx-2 ${
                      currentPhase > phase
                        ? 'bg-green-600'
                        : 'bg-gray-300 dark:bg-gray-700'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-between max-w-3xl mx-auto mt-2 text-sm text-gray-600 dark:text-gray-400">
            <span className="w-12 text-center">倫理</span>
            <span className="w-12 text-center">歸檔</span>
            <span className="w-12 text-center">分析</span>
            <span className="w-12 text-center">排程</span>
          </div>
        </div>

        {/* 階段內容 */}
        <div className="mt-8">
          {currentPhase === 1 && <PhaseOne onComplete={handlePhaseOneComplete} />}
          {currentPhase === 2 && <PhaseTwo url={url} onComplete={handlePhaseTwoComplete} />}
          {currentPhase === 3 && <PhaseThree taskId={taskId} onComplete={handlePhaseThreeComplete} />}
          {currentPhase === 4 && <PhaseFour taskId={taskId} onComplete={handlePhaseFourComplete} />}
        </div>
      </div>
    </div>
  );
}

