import { NextRequest, NextResponse } from 'next/server';
import { scraper } from '@/lib/scraper';
import { prisma } from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, mode, prompt, targetFields } = body;

    // 詳細的驗證和錯誤信息
    if (!url || typeof url !== 'string' || url.trim() === '') {
      return NextResponse.json(
        { error: 'URL is required and must be a non-empty string' },
        { status: 400 }
      );
    }

    if (!mode || !['single', 'list'].includes(mode)) {
      return NextResponse.json(
        { error: `Mode is required and must be either 'single' or 'list'. Received: ${mode}` },
        { status: 400 }
      );
    }

    const result = await scraper.scrape({
      url,
      mode,
      prompt,
      targetFields, // 保留兼容性
    });

    // 构建完整的 job 数据
    const jobData = {
      prompt: prompt || '',
      apiResponse: result.metadata?.rawResponse || null,
      llmResponse: result.llmResponse?.rawText || null,
      parsedResponse: result.llmResponse?.parsedCsv || result.llmResponse?.parsedTxt || result.llmResponse?.parsedData || null,
      metadata: result.metadata || null,
    };

    // 创建或更新 job 记录（总是创建新任务用于预览）
    const task = await prisma.scrapingTask.create({
      data: {
        url,
        name: `${url} - ${mode} - 預覽`,
        mode,
        prompt,
        targetFields,
        status: result.success ? 'completed' : 'failed',
        results: result.data,
        error: result.error,
        jobData: jobData, // 确保保存完整的 job 数据
        ethicsCheck: true,
      },
    });

    return NextResponse.json({
      ...result,
      taskId: task.id, // 返回 task ID，用于后续归档
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

