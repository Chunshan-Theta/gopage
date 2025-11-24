export interface PromptField {
  name: string;
  example?: string;
}

export interface PromptBuilderOptions {
  url: string;
  mode: 'single' | 'list';
  fields?: PromptField[];
  customPrompt?: string;
}

export const buildPrompt = ({
  url,
  mode,
  fields,
  customPrompt,
}: PromptBuilderOptions): string => {
  const trimmed = customPrompt?.trim();
  if (trimmed) {
    return `${trimmed}\n\n目標網址: ${url}`;
  }

  if (mode === 'single') {
    return buildSinglePrompt(url, fields);
  }
  if (mode === 'list') {
    return buildListPrompt(url, fields);
  }

  throw new Error('Invalid scraping mode');
};

const buildSinglePrompt = (url: string, fields?: PromptField[]): string => {
  const hasFields = Array.isArray(fields) && fields.length > 0;
  const fieldDescriptions = hasFields
    ? fields!
        .map(field => `- ${field.name}: ${field.example || '（待提取）'}`)
        .join('\n')
    : `- 標題: 文章標題
- 內容: 文章完整內容
- 作者: 作者名稱
- 日期: 發布日期`;

  return `請訪問並分析以下網頁，提取以下欄位的資訊：

目標網址: ${url}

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
};

const buildListPrompt = (url: string, fields?: PromptField[]): string => {
  const hasFields = Array.isArray(fields) && fields.length > 0;
  const fieldNames = hasFields ? fields!.map(field => field.name).join('、') : '';
  const csvHeader = hasFields ? fields!.map(field => field.name).join(',') : '';
  const fieldExamples = hasFields
    ? fields!.map(field => `"${field.example || ''}"`).join(',')
    : '';

  return `請訪問以下網頁，提取列表中的所有項目。

目標網址: ${url}

每個列表項目需要提取以下欄位：${fieldNames || '標題、連結、日期'}

# 輸出要求
- 使用繁體中文
- 以 CSV 格式輸出，第一行為欄位名稱，後續每行為一個列表項目的數據
- CSV 格式範例：
${csvHeader || '標題,連結,日期'}
${fieldExamples || '"文章標題1","https://example.com/article1","2025/10/31"\n"文章標題2","https://example.com/article2","2025/09/30"'}
- 如果某個欄位無法找到，請留空
- 確保所有網址都是正確且可訪問的
- 輸出要完整且準確，不要產生幻覺內容
- 盡可能提取所有列表項目
- 欄位值如果包含逗號、引號或換行，請用雙引號包裹`;
};

