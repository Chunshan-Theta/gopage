import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { scheduler } from '@/lib/scheduler';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { scheduleType } = await request.json();

    if (!scheduleType || !['hourly', 'daily', 'monthly'].includes(scheduleType)) {
      return NextResponse.json(
        { error: 'Valid schedule type is required' },
        { status: 400 }
      );
    }

    const task = await prisma.scrapingTask.findUnique({
      where: { id: params.id },
    });

    if (!task) {
      return NextResponse.json(
        { error: 'Task not found' },
        { status: 404 }
      );
    }

    // 更新任務為排程任務
    await prisma.scrapingTask.update({
      where: { id: params.id },
      data: {
        isScheduled: true,
        scheduleType,
      },
    });

    // 啟動排程
    await scheduler.scheduleTask({
      taskId: params.id,
      type: scheduleType as 'hourly' | 'daily' | 'monthly',
    });

    return NextResponse.json({
      success: true,
      message: 'Task scheduled successfully',
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // 停止排程
    scheduler.stopTask(params.id);

    // 更新任務
    await prisma.scrapingTask.update({
      where: { id: params.id },
      data: {
        isScheduled: false,
        scheduleType: null,
        nextRun: null,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Schedule removed successfully',
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}

