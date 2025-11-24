import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { scraper } from '@/lib/scraper';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const task = await prisma.scrapingTask.findUnique({
      where: { id: params.id },
    });

    if (!task) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      );
    }

    // 更新任務狀態
    await prisma.scrapingTask.update({
      where: { id: params.id },
      data: { status: 'running' },
    });

    // 創建執行記錄
    const execution = await prisma.execution.create({
      data: {
        taskId: params.id,
        status: 'running',
      },
    });

    // 執行爬蟲
    const result = await scraper.scrape({
      url: task.url,
      mode: task.mode as 'single' | 'list',
      prompt: (task as any).prompt as string | undefined,
      targetFields: task.targetFields as Record<string, string>, // 保留兼容性
    });

    // 构建 job 数据
    const jobData = {
      prompt: (task as any).prompt || '',
      apiResponse: result.metadata?.rawResponse || null,
      llmResponse: result.llmResponse?.rawText || null,
      parsedResponse: result.llmResponse?.parsedCsv || result.llmResponse?.parsedTxt || result.llmResponse?.parsedData || null,
      metadata: result.metadata || null,
    };

    // 更新執行記錄
    await prisma.execution.update({
      where: { id: execution.id },
      data: {
        status: result.success ? 'completed' : 'failed',
        results: result.data,
        error: result.error,
        itemsScraped: result.itemsScraped || 0,
        jobData: jobData,
        completedAt: new Date(),
      },
    });

    // 更新任務
    await prisma.scrapingTask.update({
      where: { id: params.id },
      data: {
        status: result.success ? 'completed' : 'failed',
        results: result.data,
        error: result.error,
        jobData: jobData,
      },
    });

    return NextResponse.json({
      success: result.success,
      execution,
      data: result.data,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

