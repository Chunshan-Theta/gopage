export async function checkEthics(url: string): Promise<{
  passed: boolean;
  reasons: string[];
  recommendations?: string[];
  robotsTxt?: string;
}> {
  const blockedDomains = [
    'facebook.com',
    'instagram.com',
    'twitter.com',
    'x.com',
    // 可擴展的黑名單
  ];

  const reasons: string[] = [];
  const recommendations: string[] = [];
  let robotsTxtContent: string | null = null;

  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;

    // 檢查是否在黑名單中
    if (blockedDomains.some(domain => hostname.includes(domain))) {
      reasons.push('該網站在禁止爬取列表中');
      reasons.push('社交媒體平台通常有嚴格的 TOS 限制');
      return { passed: false, reasons };
    }

    const analyzeRobotsPolicy = (robotsTxt: string, targets: string[]) => {
      const lines = robotsTxt.split(/\r?\n/);
      let appliesToUs = false;

      const escapeRegex = (value: string) =>
        value.replace(/[-/\\^$+?.()|[\]{}]/g, '\\$&');

      for (const rawLine of lines) {
        const line = rawLine.trim();

        if (!line) {
          // 空行表示一個新的規則區塊
          appliesToUs = false;
          continue;
        }

        if (line.startsWith('#')) continue;

        const lower = line.toLowerCase();

        if (lower.startsWith('user-agent:')) {
          const agents = line
            .slice('user-agent:'.length)
            .split(',')
            .map(agent => agent.trim().toLowerCase());

          appliesToUs = agents.some(agent => agent === '*' || agent === 'gopage-bot');
          continue;
        }

        if (appliesToUs && lower.startsWith('disallow:')) {
          const pathRule = line.slice('disallow:'.length).trim();
          if (!pathRule) continue;

          if (pathRule === '/' || pathRule === '/*') {
            return { globalDisallow: true, pathDisallow: false, matchedRule: pathRule };
          }

          const regex = new RegExp(
            `^${escapeRegex(pathRule).replace(/\\\*/g, '.*')}`
          );

          if (targets.some(target => regex.test(target))) {
            return { globalDisallow: false, pathDisallow: true, matchedRule: pathRule };
          }
        }
      }

      return { globalDisallow: false, pathDisallow: false, matchedRule: null };
    };

    // 檢查 robots.txt（支援 user-agent 分組）
    try {
      const robotsUrl = `${urlObj.protocol}//${urlObj.hostname}/robots.txt`;
      const response = await fetch(robotsUrl);

      if (response.ok) {
        robotsTxtContent = await response.text();

        const targets = [
          urlObj.pathname || '/',
          `${urlObj.pathname || '/'}${urlObj.search || ''}`,
        ];
        const robotsAnalysis = analyzeRobotsPolicy(robotsTxtContent, targets);

        if (robotsAnalysis.globalDisallow) {
          reasons.push('robots.txt 禁止爬取');
          reasons.push(robotsTxtContent);
          recommendations.push('建議聯繫網站所有者取得許可');
          return { passed: false, reasons, recommendations, robotsTxt: robotsTxtContent };
        }

        if (robotsAnalysis.pathDisallow && robotsAnalysis.matchedRule) {
          reasons.push(`robots.txt 禁止目標路徑（規則：${robotsAnalysis.matchedRule}）`);
          reasons.push('目標 URL 位於禁止的子目錄，請勿非法使用');
          recommendations.push('請調整爬取範圍或尋求網站授權');
          return { passed: false, reasons, recommendations, robotsTxt: robotsTxtContent };
        }
      } else {
        robotsTxtContent = `無法取得 robots.txt（HTTP ${response.status}）`;
      }
    } catch (e) {
      robotsTxtContent = 'robots.txt 不存在或無法連線';
    }

    // 通過所有檢查
    recommendations.push('建議遵守合理的爬取頻率（例如：每秒不超過 1 次請求）');
    recommendations.push('建議在 User-Agent 中標識自己');
    
    return {
      passed: true,
      reasons: ['通過倫理審查'],
      recommendations,
      robotsTxt: robotsTxtContent ?? 'robots.txt 不存在或無法取得',
    };
  } catch (error) {
    return {
      passed: false,
      reasons: ['無效的 URL'],
    };
  }
}

