'use client';

import { useState } from 'react';
import { Search, AlertCircle, CheckCircle2 } from 'lucide-react';

interface EthicsResult {
  passed: boolean;
  reasons: string[];
  recommendations?: string[];
  robotsTxt?: string;
}

interface PhaseOneProps {
  onComplete: (url: string, ethicsResult: EthicsResult) => void;
}

export default function PhaseOne({ onComplete }: PhaseOneProps) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [ethicsResult, setEthicsResult] = useState<EthicsResult | null>(null);
  const [checkedUrl, setCheckedUrl] = useState('');

  const handleCheckEthics = async () => {
    if (!url) return;

    setLoading(true);
    try {
      const targetUrl = url;
      const response = await fetch('/api/ethics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl }),
      });

      const result = await response.json();
      setEthicsResult(result);
      setCheckedUrl(targetUrl);
    } catch (error) {
      console.error('Ethics check failed:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmProceed = () => {
    if (!ethicsResult?.passed) return;
    const targetUrl = checkedUrl || url;
    if (!targetUrl) return;
    onComplete(targetUrl, ethicsResult);
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8">
        <h2 className="text-2xl font-bold mb-6 text-gray-800 dark:text-white">
          Phase 1: 倫理審查與目標設定
        </h2>

        <div className="mb-6">
          <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">
            輸入目標網站 URL
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg 
                       bg-white dark:bg-gray-700 text-gray-900 dark:text-white
                       focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleCheckEthics}
              disabled={loading || !url}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 
                       disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Search size={20} />
              {loading ? '檢查中...' : '審查'}
            </button>
          </div>
        </div>

        {ethicsResult && (
          <div
            className={`p-4 rounded-lg ${
              ethicsResult.passed
                ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800'
                : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'
            }`}
          >
            <div className="flex items-start gap-3">
              {ethicsResult.passed ? (
                <CheckCircle2 className="text-green-600 dark:text-green-400 flex-shrink-0" size={24} />
              ) : (
                <AlertCircle className="text-red-600 dark:text-red-400 flex-shrink-0" size={24} />
              )}
              <div className="flex-1">
                <h3
                  className={`font-semibold mb-2 ${
                    ethicsResult.passed
                      ? 'text-green-800 dark:text-green-300'
                      : 'text-red-800 dark:text-red-300'
                  }`}
                >
                  {ethicsResult.passed ? '✓ 通過倫理審查' : '✗ 未通過倫理審查'}
                </h3>
                <ul className="space-y-1 text-sm">
                  {ethicsResult.reasons.map((reason, i) => (
                    <li
                      key={i}
                      className={
                        ethicsResult.passed
                          ? 'text-green-700 dark:text-green-400'
                          : 'text-red-700 dark:text-red-400'
                      }
                    >
                      • {reason}
                    </li>
                  ))}
                </ul>
                {ethicsResult.recommendations && ethicsResult.recommendations.length > 0 && (
                  <div className="mt-3">
                    <p className="font-medium text-sm text-gray-700 dark:text-gray-300 mb-1">
                      建議：
                    </p>
                    <ul className="space-y-1 text-sm">
                      {ethicsResult.recommendations.map((rec, i) => (
                        <li key={i} className="text-gray-600 dark:text-gray-400">
                          • {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {ethicsResult.robotsTxt && (
                  <div className="mt-4">
                    <p className="font-medium text-sm text-gray-700 dark:text-gray-300 mb-1">
                      robots.txt 原始資料
                    </p>
                    <pre className="bg-gray-100 dark:bg-gray-900/40 rounded-lg p-3 text-xs text-gray-800 dark:text-gray-200 whitespace-pre-wrap max-h-64 overflow-y-auto">
                      {ethicsResult.robotsTxt}
                    </pre>
                  </div>
                )}
                {ethicsResult.passed && (
                  <button
                    onClick={handleConfirmProceed}
                    disabled={!checkedUrl}
                    className="mt-4 w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    我已檢視 robots.txt，進入 Phase 2
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

