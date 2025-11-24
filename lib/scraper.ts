import OpenAI from 'openai';
import axios from 'axios';

export interface ScraperOptions {
  url: string;
  mode: 'single' | 'list';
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
    httpStatus?: number;
  };
  llmResponse?: {
    rawText?: string;
    parsedCsv?: string; // CSV 格式的解析结果（列表模式）
    parsedTxt?: string; // TXT 格式的解析结果（单页模式）
    parsedData?: any; // 解析后的数据（用于兼容性）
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
      
      // 调用 OpenAI responses API（使用 web_search 工具）
      const openai = this.getOpenAI();
      const apiKey = process.env.OPENAI_API_KEY!;
      
      // 使用 responses API 端点
      const response = await axios.post(
        'https://api.openai.com/v1/responses',
        {
          model: 'gpt-4o-mini',
          // 使用 web_search 工具（正式版），替代已下線的 web_search_preview
          tools: [
            {
              type: 'web_search',
            },
          ],
          input: prompt,
          max_output_tokens: 16384, // 增加輸出長度限制，避免內容被截斷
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
      
      // responses API 可能返回兩種結構：
      // 1) 直接是一個陣列：[web_search_call, message, ...]
      // 2) 包在 output 裡：{ output: [web_search_call, message, ...], ... }
      let items: any[] | null = null;
      
      if (Array.isArray(responseData)) {
        items = responseData;
        metadata.rawResponse = responseData;
      } else if (Array.isArray(responseData.output)) {
        items = responseData.output;
        metadata.rawResponse = responseData;
      }
      
      if (items) {
        // 提取 web_search_call 元数据
        const webSearchCall = items.find(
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
        
        // 提取 message 對象（通常是陣列的第二個元素）
        messageObj = items.find(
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
            // 查找 output_text 類型的內容
            const textContent = messageObj.content.find(
              (c: any) => c.type === 'output_text'
            );
            if (textContent && textContent.text) {
              rawText = textContent.text;
            }
          }
        }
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

      // 根据模式选择不同的解析方法
      let parseResult: any;
      if (options.mode === 'single') {
        // 单页模式：解析 TXT 格式
        parseResult = this.parseTxt(rawText);
      } else {
        // 列表模式和 API 模式：解析 CSV 格式
        parseResult = this.parseCsv(rawText);
      }
      
      // 构建结构化响应
      const result: ScraperResult = {
        success: true,
        metadata,
        llmResponse: {
          rawText,
        },
      };

      // 如果解析成功，添加相应格式的数据；如果失败，添加 parseError
      if (parseResult.error) {
        // 解析失败
        if (result.llmResponse) {
          result.llmResponse.parseError = parseResult.error;
        }
        result.data = { rawContent: rawText, error: parseResult.error };
      } else {
        // 解析成功
        if (result.llmResponse) {
          if (options.mode === 'single') {
            // 单页模式：返回 TXT 格式
            result.llmResponse.parsedTxt = parseResult.txt;
            result.llmResponse.parsedData = parseResult.data;
          } else {
            // 列表模式：返回 CSV 格式
            result.llmResponse.parsedCsv = parseResult.csv;
            result.llmResponse.parsedData = parseResult.data;
          }
        }
        // data 字段保留解析后的数据（用于兼容性）
        result.data = parseResult.data;
        result.itemsScraped = Array.isArray(parseResult.data) ? parseResult.data.length : 1;
      }

      return result;
    } catch (error: any) {
      // 強化錯誤回傳，包含 OpenAI 的詳細錯誤訊息
      if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const data = error.response?.data as any;

        const message =
          data?.error?.message ||
          data?.message ||
          error.message ||
          'Unknown error occurred';

        return {
          success: false,
          error: message,
          metadata: {
            rawResponse: data,
            httpStatus: status,
          },
        };
      }

      return {
        success: false,
        error: error?.message || 'Unknown error occurred',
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
      default:
        throw new Error('Invalid scraping mode');
    }
  }

  private generateSinglePrompt(options: ScraperOptions): string {
    const fields = options.targetFields
      ? Object.keys(options.targetFields)
      : ['標題', '內容', '作者', '日期'];

    // 构建字段说明
    const fieldDescriptions = fields.map(field => {
      const example = options.targetFields?.[field] || '';
      return `- ${field}: ${example || '（待提取）'}`;
    }).join('\n');

    return `請訪問並分析以下網頁，提取以下欄位的資訊：

目標網址: ${options.url}

需要提取的欄位：
${fieldDescriptions}

# 輸出要求
- 使用繁體中文
- 以純文字（TXT）格式輸出，每個欄位一行，格式如下：
標題：[實際標題]
內容：[實際內容]
作者：[實際作者]
日期：[實際日期]
- 如果某個欄位無法找到，請標示為「未找到」或留空
- 確保所有網址都是正確且可訪問的
- 輸出要完整且準確，不要產生幻覺內容
- 內容欄位可以包含多行文字，請保持原始格式`;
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

  /**
   * 解析 TXT 格式的响应（单页模式）
   * 格式：標題：值\n內容：值\n... 或 標題：[值]\n內容：[值]\n...
   */
  private parseTxt(content: string): { txt: string; data: any; error?: string } {
    try {
      // 清理内容，移除 markdown 代码块标记（如果有）
      let txtContent = content.trim();
      const txtCodeBlockMatch = txtContent.match(/```(?:txt)?\s*([\s\S]*?)\s*```/);
      if (txtCodeBlockMatch) {
        txtContent = txtCodeBlockMatch[1].trim();
      }

      // 解析键值对格式：欄位名：值 或 欄位名：[值]
      const data: any = {};
      const lines = txtContent.split('\n');
      
      let currentKey: string | null = null;
      let currentValue: string[] = [];
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmedLine = line.trim();
        if (!trimmedLine) {
          // 空行：如果当前有字段，继续追加（可能是多行内容的一部分）
          if (currentKey) {
            currentValue.push('');
          }
          continue;
        }
        
        // 匹配 "欄位名：值" 或 "欄位名: 值" 或 "欄位名：[值]" 格式
        // 使用非贪婪匹配，只匹配第一个冒号
        const match = trimmedLine.match(/^([^:：]+?)[:：]\s*(.*)$/);
        if (match) {
          // 如果之前有未完成的字段，先保存
          if (currentKey && currentValue.length > 0) {
            data[currentKey] = currentValue.join('\n').trim();
            currentValue = [];
          }
          
          const key = match[1].trim();
          let value = match[2].trim();
          // 如果值以 [ 开头和 ] 结尾，去掉这些符号
          value = value.replace(/^\[|\]$/g, '');
          
          currentKey = key;
          // 如果值不为空，添加到当前值中
          if (value) {
            currentValue = [value];
          } else {
            currentValue = [];
          }
        } else if (currentKey) {
          // 如果当前行不是新字段，则追加到当前字段的值中（多行内容）
          currentValue.push(line);
        }
      }
      
      // 保存最后一个字段
      if (currentKey && currentValue.length > 0) {
        data[currentKey] = currentValue.join('\n').trim();
      }

      // 如果成功解析出键值对，返回解析后的数据；否则返回原始文本
      if (Object.keys(data).length > 0) {
        return {
          txt: txtContent, // 保留原始文本用于显示
          data: data, // 返回解析后的结构化数据
        };
      } else {
        // 如果没有解析出键值对，返回原始文本
        return {
          txt: txtContent,
          data: { rawContent: txtContent },
        };
      }
    } catch (error: any) {
      return {
        txt: '',
        data: {},
        error: `TXT 解析失敗: ${error.message}`,
      };
    }
  }
}

export const scraper = new Scraper();
