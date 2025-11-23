import OpenAI from 'openai';
import axios from 'axios';

export interface ScraperOptions {
  url: string;
  mode: 'single' | 'list' | 'api';
  prompt?: string; // 用户自定义 prompt
  targetFields?: Record<string, string>; // 保留兼容性，但不再使用
}

export interface ScraperResult {
  success: boolean;
  data?: any;
  error?: string;
  itemsScraped?: number;
  // 新增：结构化响应
  metadata?: {
    webSearchCall?: any;
    message?: any;
    rawResponse?: any;
  };
  llmResponse?: {
    rawText?: string;
    parsedCsv?: string; // CSV 格式的解析结果
    parsedData?: any[]; // 解析后的数据数组（用于兼容性）
    parseError?: string;
  };
}

export class Scraper {
  private openai: OpenAI | null = null;

  private getOpenAI(): OpenAI {
    if (!this.openai) {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) {
        throw new Error('OPENAI_API_KEY environment variable is required');
      }
      this.openai = new OpenAI({ apiKey });
    }
    return this.openai;
  }

  async scrape(options: ScraperOptions): Promise<ScraperResult> {
    try {
      // 生成 prompt
      const prompt = this.generatePrompt(options);
      
      // 调用 OpenAI responses API (web_search_preview)
      const openai = this.getOpenAI();
      const apiKey = process.env.OPENAI_API_KEY!;
      
      // 使用 responses API 端点
      const response = await axios.post(
        'https://api.openai.com/v1/responses',
        {
          model: 'gpt-4o-mini',
          tools: [
            {
              type: 'web_search_preview',
            },
          ],
          input: prompt,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
          },
        }
      );

      const responseData = response.data;
      
      // 提取 metadata 和 LLM 响应
      let metadata: any = {};
      let rawText: string | null = null;
      let messageObj: any = null;
      
      // 查找 message 类型的对象
      if (Array.isArray(responseData)) {
        // 保存完整响应用于调试
        metadata.rawResponse = responseData;
        
        // 提取 web_search_call 元数据
        const webSearchCall = responseData.find(
          (item: any) => item.type === 'web_search_call'
        );
        if (webSearchCall) {
          metadata.webSearchCall = {
            id: webSearchCall.id,
            type: webSearchCall.type,
            status: webSearchCall.status,
            action: webSearchCall.action,
          };
        }
        
        // 提取 message 对象
        messageObj = responseData.find(
          (item: any) => item.type === 'message' && item.status === 'completed'
        );
        if (messageObj) {
          metadata.message = {
            id: messageObj.id,
            type: messageObj.type,
            status: messageObj.status,
            role: messageObj.role,
          };
          
          if (messageObj.content && Array.isArray(messageObj.content)) {
            // 查找 output_text 类型的内容
            const textContent = messageObj.content.find(
              (c: any) => c.type === 'output_text'
            );
            if (textContent && textContent.text) {
              rawText = textContent.text;
            }
          }
        }
        
        // 如果 metadata 为空，至少保存 rawResponse
        if (Object.keys(metadata).length === 0) {
          metadata.rawResponse = responseData;
        }
      } else if (responseData.output) {
        rawText = typeof responseData.output === 'string' 
          ? responseData.output 
          : JSON.stringify(responseData.output);
        metadata.rawResponse = responseData;
      } else if (responseData.choices && responseData.choices[0]?.message?.content) {
        rawText = responseData.choices[0].message.content;
        metadata.rawResponse = responseData;
      } else if (responseData.content) {
        rawText = typeof responseData.content === 'string'
          ? responseData.content
          : JSON.stringify(responseData.content);
        metadata.rawResponse = responseData;
      } else {
        // 如果都不匹配，保存整个响应
        metadata.rawResponse = responseData;
      }

      if (!rawText) {
        throw new Error('No content returned from OpenAI API. Response: ' + JSON.stringify(responseData));
      }

      // 解析 CSV（从 rawText 中提取，rawText 来自 message.content[0].text）
      const parseResult = this.parseCsv(rawText);
      
      // 构建结构化响应
      const result: ScraperResult = {
        success: true,
        metadata,
        llmResponse: {
          rawText,
        },
      };

      // 如果解析成功，添加 parsedCsv；如果失败，添加 parseError
      if (parseResult.error) {
        // 解析失败
        if (result.llmResponse) {
          result.llmResponse.parseError = parseResult.error;
        }
        result.data = { rawContent: rawText, error: parseResult.error };
      } else {
        // 解析成功
        if (result.llmResponse) {
          result.llmResponse.parsedCsv = parseResult.csv;
          result.llmResponse.parsedData = parseResult.data;
        }
        // data 字段保留解析后的数据（用于兼容性）
        result.data = parseResult.data;
        result.itemsScraped = Array.isArray(parseResult.data) ? parseResult.data.length : 1;
      }

      return result;
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Unknown error occurred',
      };
    }
  }

  private generatePrompt(options: ScraperOptions): string {
    // 如果用户提供了自定义 prompt，直接使用
    if (options.prompt) {
      return `${options.prompt}\n\n目標網址: ${options.url}`;
    }

    // 根据模式生成默认 prompt
    switch (options.mode) {
      case 'single':
        return this.generateSinglePrompt(options);
      case 'list':
        return this.generateListPrompt(options);
      case 'api':
        return this.generateApiPrompt(options);
      default:
        throw new Error('Invalid scraping mode');
    }
  }

  private generateSinglePrompt(options: ScraperOptions): string {
    const fields = options.targetFields
      ? Object.keys(options.targetFields).join('、')
      : '標題、內容、作者、日期';

    return `請訪問並分析以下網頁，提取以下欄位的資訊：${fields}

目標網址: ${options.url}

# 輸出要求
- 使用繁體中文
- 以 CSV 格式輸出，第一行為欄位名稱，第二行為數據
- CSV 格式範例：
標題,內容,作者,日期
"文章標題","文章內容...","作者名稱","2025/10/31"
- 如果某個欄位無法找到，請留空
- 確保所有網址都是正確且可訪問的
- 輸出要完整且準確，不要產生幻覺內容
- 欄位值如果包含逗號、引號或換行，請用雙引號包裹`;
  }

  private generateListPrompt(options: ScraperOptions): string {
    const fields = options.targetFields
      ? Object.keys(options.targetFields).filter(k => k !== 'listSelector').join('、')
      : '標題、連結、日期';

    return `請訪問以下網頁，提取列表中的所有項目。

目標網址: ${options.url}

每個列表項目需要提取以下欄位：${fields}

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
- 欄位值如果包含逗號、引號或換行，請用雙引號包裹`;
  }

  private generateApiPrompt(options: ScraperOptions): string {
    return `請訪問以下 API 端點，獲取並解析返回的數據。

目標網址: ${options.url}

# 輸出要求
- 使用繁體中文
- 將 API 返回的 JSON 數據轉換為 CSV 格式
- 第一行為欄位名稱，後續每行為數據
- 如果 API 返回的是陣列，每個元素為一行
- 如果 API 返回的是物件，轉換為單行 CSV
- 確保數據完整且準確
- 欄位值如果包含逗號、引號或換行，請用雙引號包裹`;
  }

  /**
   * 解析 CSV 格式的响应
   * 从 rawText 中提取 CSV（可能在 markdown 代码块中）
   */
  private parseCsv(content: string): { csv: string; data: any[]; error?: string } {
    try {
      let csvContent: string | null = null;
      
      // 处理转义字符（如果内容是 JSON 字符串格式）
      let processedContent = content;
      if (content.includes('\\n') || content.includes('\\"')) {
        // 手动处理转义字符
        processedContent = content
          .replace(/\\n/g, '\n')
          .replace(/\\"/g, '"')
          .replace(/\\t/g, '\t')
          .replace(/\\\\/g, '\\');
      }
      
      // 优先匹配 ```csv ... ``` 或 ``` ... ``` 格式
      const csvCodeBlockMatch = processedContent.match(/```(?:csv)?\s*([\s\S]*?)\s*```/);
      if (csvCodeBlockMatch) {
        csvContent = csvCodeBlockMatch[1].trim();
      } else {
        // 尝试直接查找 CSV 格式（以逗号分隔的多行）
        const lines = processedContent.split('\n').filter(line => line.trim().includes(','));
        if (lines.length >= 2) {
          // 至少要有标题行和数据行
          csvContent = lines.join('\n');
        } else {
          // 如果整个内容看起来像 CSV
          if (processedContent.includes(',') && processedContent.split('\n').length >= 2) {
            csvContent = processedContent.trim();
          }
        }
      }

      if (!csvContent) {
        return {
          csv: '',
          data: [],
          error: '無法找到 CSV 格式的內容',
        };
      }

      // 清理 CSV 内容（移除多余的空白行）
      csvContent = csvContent.split('\n').filter(line => line.trim()).join('\n');

      // 解析 CSV
      const parsed = this.parseCsvString(csvContent);
      
      if (parsed.length === 0) {
        return {
          csv: csvContent,
          data: [],
          error: 'CSV 解析後沒有數據',
        };
      }
      
      return {
        csv: csvContent,
        data: parsed,
      };
    } catch (error: any) {
      return {
        csv: '',
        data: [],
        error: `CSV 解析失敗: ${error.message}`,
      };
    }
  }

  /**
   * 解析 CSV 字符串为对象数组
   */
  private parseCsvString(csv: string): any[] {
    const lines = csv.split('\n').filter(line => line.trim());
    if (lines.length < 2) {
      return [];
    }

    // 解析标题行
    const headers = this.parseCsvLine(lines[0]);
    
    // 解析数据行
    const data: any[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values = this.parseCsvLine(lines[i]);
      const row: any = {};
      headers.forEach((header, index) => {
        row[header.trim()] = values[index]?.trim() || '';
      });
      data.push(row);
    }

    return data;
  }

  /**
   * 解析 CSV 行（处理引号包裹的值）
   */
  private parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // 转义的引号
          current += '"';
          i++; // 跳过下一个引号
        } else {
          // 切换引号状态
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        // 字段分隔符
        result.push(current);
        current = '';
      } else {
        current += char;
      }
    }
    
    // 添加最后一个字段
    result.push(current);
    
    return result;
  }
}

export const scraper = new Scraper();
