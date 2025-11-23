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

    // 檢查 robots.txt（簡化版）
    try {
      const robotsUrl = `${urlObj.protocol}//${urlObj.hostname}/robots.txt`;
      const response = await fetch(robotsUrl);
      
      if (response.ok) {
        const robotsTxt = await response.text();
        
        // 簡單檢查是否禁止所有爬蟲
        if (robotsTxt.includes('User-agent: *') && robotsTxt.includes('Disallow: /')) {
          reasons.push('robots.txt 禁止爬取');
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

