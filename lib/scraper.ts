import axios from 'axios';
import * as cheerio from 'cheerio';

export interface ScraperOptions {
  url: string;
  mode: 'single' | 'list' | 'api';
  targetFields?: Record<string, string>; // CSS selectors
}

export interface ScraperResult {
  success: boolean;
  data?: any;
  error?: string;
  itemsScraped?: number;
}

export class Scraper {
  async scrape(options: ScraperOptions): Promise<ScraperResult> {
    try {
      switch (options.mode) {
        case 'single':
          return await this.scrapeSingle(options);
        case 'list':
          return await this.scrapeList(options);
        case 'api':
          return await this.scrapeApi(options);
        default:
          throw new Error('Invalid scraping mode');
      }
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
      };
    }
  }

  private async scrapeSingle(options: ScraperOptions): Promise<ScraperResult> {
    const response = await axios.get(options.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const $ = cheerio.load(response.data);
    const data: Record<string, any> = {};

    if (options.targetFields) {
      for (const [key, selector] of Object.entries(options.targetFields)) {
        const element = $(selector);
        data[key] = element.text().trim();
      }
    }

    return {
      success: true,
      data,
      itemsScraped: 1,
    };
  }

  private async scrapeList(options: ScraperOptions): Promise<ScraperResult> {
    const response = await axios.get(options.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    const $ = cheerio.load(response.data);
    const items: any[] = [];

    // 假設 targetFields 中有一個 'listSelector' 來選擇列表項
    const listSelector = options.targetFields?.listSelector || 'article, .item, li';
    
    $(listSelector).each((i, element) => {
      const item: Record<string, any> = {};
      
      if (options.targetFields) {
        for (const [key, selector] of Object.entries(options.targetFields)) {
          if (key !== 'listSelector') {
            const value = $(element).find(selector).text().trim();
            item[key] = value;
          }
        }
      }
      
      items.push(item);
    });

    return {
      success: true,
      data: items,
      itemsScraped: items.length,
    };
  }

  private async scrapeApi(options: ScraperOptions): Promise<ScraperResult> {
    const response = await axios.get(options.url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    return {
      success: true,
      data: response.data,
      itemsScraped: Array.isArray(response.data) ? response.data.length : 1,
    };
  }
}

export const scraper = new Scraper();

