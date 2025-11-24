import cron from 'node-cron';
import { prisma } from './prisma';
import { scraper } from './scraper';

interface ScheduleConfig {
  taskId: string;
  type: 'hourly' | 'daily' | 'monthly';
}

class SchedulerService {
  private tasks: Map<string, cron.ScheduledTask> = new Map();

  getCronExpression(type: string): string {
    switch (type) {
      case 'hourly':
        return '0 * * * *'; // 每小時整點
      case 'daily':
        return '0 0 * * *'; // 每天 00:00
      case 'monthly':
        return '0 0 1 * *'; // 每月 1 號 00:00
      default:
        return '0 0 * * *'; // 預設每天
    }
  }

  async scheduleTask(config: ScheduleConfig) {
    const cronExpression = this.getCronExpression(config.type);
    
    const task = cron.schedule(cronExpression, async () => {
      await this.executeTask(config.taskId);
    });

    this.tasks.set(config.taskId, task);
    
    // 更新下次執行時間
    await this.updateNextRun(config.taskId, config.type);
  }

  async executeTask(taskId: string) {
    const task = await prisma.scrapingTask.findUnique({
      where: { id: taskId },
    });

    if (!task) return;

    // 創建執行記錄
    const execution = await prisma.execution.create({
      data: {
        taskId,
        status: 'running',
      },
    });

    try {
      // 執行爬蟲
      const result = await scraper.scrape({
        url: task.url,
        mode: task.mode as 'single' | 'list',
        prompt: (task as any).prompt as string | undefined,
        targetFields: task.targetFields as Record<string, string>, // 保留兼容性
      });

      // 构建 job 数据（與手動執行保持一致）
      const jobData = {
        prompt: (task as any).prompt || '',
        apiResponse: result.metadata?.rawResponse || null,
        llmResponse: result.llmResponse?.rawText || null,
        parsedResponse: result.llmResponse?.parsedCsv || result.llmResponse?.parsedTxt || result.llmResponse?.parsedData || null,
        metadata: result.metadata || null,
      };

      // 更新執行記錄（保存完整的執行資料）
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

      // 只更新任務的 lastRun 時間，不覆蓋其他資料
      await prisma.scrapingTask.update({
        where: { id: taskId },
        data: {
          lastRun: new Date(),
          // 不更新 status、results、error、jobData，保持任務層級的資料獨立
        },
      });

      // 更新下次執行時間
      await this.updateNextRun(taskId, task.scheduleType || 'daily');
    } catch (error: any) {
      // 執行失敗時，只更新執行記錄，不影響任務層級資料
      await prisma.execution.update({
        where: { id: execution.id },
        data: {
          status: 'failed',
          error: error.message,
          completedAt: new Date(),
        },
      });
      
      // 仍然更新 lastRun，記錄執行時間
      await prisma.scrapingTask.update({
        where: { id: taskId },
        data: {
          lastRun: new Date(),
        },
      });
    }
  }

  async updateNextRun(taskId: string, scheduleType: string) {
    const now = new Date();
    let nextRun = new Date();

    switch (scheduleType) {
      case 'hourly':
        nextRun.setHours(now.getHours() + 1, 0, 0, 0);
        break;
      case 'daily':
        nextRun.setDate(now.getDate() + 1);
        nextRun.setHours(0, 0, 0, 0);
        break;
      case 'monthly':
        nextRun.setMonth(now.getMonth() + 1, 1);
        nextRun.setHours(0, 0, 0, 0);
        break;
    }

    await prisma.scrapingTask.update({
      where: { id: taskId },
      data: { nextRun },
    });
  }

  stopTask(taskId: string) {
    const task = this.tasks.get(taskId);
    if (task) {
      task.stop();
      this.tasks.delete(taskId);
    }
  }

  async loadScheduledTasks() {
    const scheduledTasks = await prisma.scrapingTask.findMany({
      where: { isScheduled: true },
    });

    for (const task of scheduledTasks) {
      if (task.scheduleType) {
        await this.scheduleTask({
          taskId: task.id,
          type: task.scheduleType as 'hourly' | 'daily' | 'monthly',
        });
      }
    }
  }
}

export const scheduler = new SchedulerService();

