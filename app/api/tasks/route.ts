import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { scraper } from '@/lib/scraper';

export async function GET(request: NextRequest) {
  try {
    const tasks = await prisma.scrapingTask.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        executions: {
          orderBy: { createdAt: 'desc' },
          take: 1, // 只取最新的执行记录
        },
      },
    });

    return NextResponse.json(tasks);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { url, name, mode, prompt, targetFields } = body;

    if (!url || !mode) {
      return NextResponse.json(
        { error: 'URL and mode are required' },
        { status: 400 }
      );
    }

    // 創建任務
    const task = await prisma.scrapingTask.create({
      data: {
        url,
        name: name || url,
        mode,
        prompt,
        targetFields, // 保留兼容性
        status: 'pending',
        ethicsCheck: true,
      },
    });

    return NextResponse.json(task);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

