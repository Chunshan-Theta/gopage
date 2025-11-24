export async function checkEthics(url: string): Promise<{
  passed: boolean;
  reasons: string[];
  recommendations?: string[];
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

  try {
    const urlObj = new URL(url);
    const hostname = urlObj.hostname;

    // 檢查是否在黑名單中
    if (blockedDomains.some(domain => hostname.includes(domain))) {
      reasons.push('該網站在禁止爬取列表中');
      reasons.push('社交媒體平台通常有嚴格的 TOS 限制');
      return { passed: false, reasons };
    }

    const isGlobalDisallow = (robotsTxt: string) => {
      const lines = robotsTxt.split(/\r?\n/);
      let appliesToUs = false;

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
          const path = line.slice('disallow:'.length).trim();
          // 僅當路徑為根目錄 "/" 時，才視為禁止全部
          if (path === '/' || path === '/*') {
            return true;
          }
        }
      }

      return false;
    };

    // 檢查 robots.txt（支援 user-agent 分組）
    try {
      const robotsUrl = `${urlObj.protocol}//${urlObj.hostname}/robots.txt`;
      const response = await fetch(robotsUrl);
      
      if (response.ok) {
        const robotsTxt = await response.text();
        
        if (isGlobalDisallow(robotsTxt)) {
          reasons.push('robots.txt 禁止爬取');
          reasons.push(robotsTxt);
          recommendations.push('建議聯繫網站所有者取得許可');
          return { passed: false, reasons, recommendations };
        }
      }
    } catch (e) {
      // robots.txt 不存在，繼續
    }

    // 通過所有檢查
    recommendations.push('建議遵守合理的爬取頻率（例如：每秒不超過 1 次請求）');
    recommendations.push('建議在 User-Agent 中標識自己');
    
    return { passed: true, reasons: ['通過倫理審查'], recommendations };
  } catch (error) {
    return {
      passed: false,
      reasons: ['無效的 URL'],
    };
  }
}

