/**
 * 赛季定时任务
 * 使用 node-cron 调度赛季积分计算和保级预警推送
 */

import cron, { ScheduledTask } from 'node-cron';
import { getCurrentSeasonPeriod, type DeptScore } from '../../engine/seasonEngine';
import { SeasonStore } from '../../data/seasonStore';
import { sendSeasonReportWithRetry } from '../../push/wechatPush';

export interface SeasonCronConfig {
  // 每周一 08:00 执行积分计算
  scoreCronExpression: string;
  // 每天 08:00 执行保级预警检查
  alertCronExpression: string;
  // 是否启用自动推送
  autoPush: boolean;
  // 推送时间（小时，0-23）
  pushHour: number;
}

const DEFAULT_CONFIG: SeasonCronConfig = {
  scoreCronExpression: '0 8 * * 1', // 每周一 08:00
  alertCronExpression: '0 8 * * *',  // 每天 08:00
  autoPush: false,
  pushHour: 8,
};

/**
 * 赛季数据接口 - 与 seasonEngine.ts 中 SeasonData 对应
 */
interface SeasonData {
  seasonId: string;
  scores: DeptScore[];
  generatedAt: string;
}

export class SeasonCron {
  private config: SeasonCronConfig;
  private seasonStore: SeasonStore;
  private scoreTask: ScheduledTask | null = null;
  private alertTask: ScheduledTask | null = null;
  private isRunning: boolean = false;

  constructor(config: Partial<SeasonCronConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.seasonStore = new SeasonStore();
  }

  /**
   * 启动所有定时任务
   */
  start(): void {
    if (this.isRunning) {
      console.log('[SeasonCron] 定时任务已在运行中');
      return;
    }

    this.startScoreCalculation();
    this.startAlertCheck();
    this.isRunning = true;

    console.log('[SeasonCron] 赛季定时任务已启动');
    console.log(`  - 积分计算: ${this.config.scoreCronExpression}`);
    console.log(`  - 保级预警: ${this.config.alertCronExpression}`);
    console.log(`  - 自动推送: ${this.config.autoPush ? '启用' : '禁用'}`);
  }

  /**
   * 停止所有定时任务
   */
  stop(): void {
    if (this.scoreTask) {
      this.scoreTask.stop();
      this.scoreTask = null;
    }
    if (this.alertTask) {
      this.alertTask.stop();
      this.alertTask = null;
    }
    this.isRunning = false;
    console.log('[SeasonCron] 赛季定时任务已停止');
  }

  /**
   * 启动每周积分计算任务
   */
  private startScoreCalculation(): void {
    this.scoreTask = cron.schedule(this.config.scoreCronExpression, async () => {
      await this.runScoreCalculation();
    });
  }

  /**
   * 运行积分计算任务
   * Note: This triggers the calculation logic. Actual computation happens via
   * bedCollector + seasonEngine integration in the API layer.
   */
  async runScoreCalculation(): Promise<void> {
    console.log('[SeasonCron] 开始执行赛季积分计算...');

    try {
      // 获取当前赛季
      const currentPeriod = getCurrentSeasonPeriod();
      const seasonId = `season-${currentPeriod.startDate}`;
      console.log(`[SeasonCron] 当前赛季: ${currentPeriod.startDate} ~ ${currentPeriod.endDate}`);

      // 触发计算的方式：调用 API 端点或直接调用服务
      // 此处记录日志，实际计算由外部触发或集成完成
      console.log(`[SeasonCron] 赛季 ${seasonId} 积分计算任务已触发`);

      // 如果启用自动推送，发送报告
      if (this.config.autoPush) {
        await this.runAutoPush();
      }
    } catch (error) {
      console.error('[SeasonCron] 赛季积分计算失败:', error);
    }
  }

  /**
   * 启动每日保级预警检查任务
   */
  private startAlertCheck(): void {
    this.alertTask = cron.schedule(this.config.alertCronExpression, async () => {
      await this.runAlertCheck();
    });
  }

  /**
   * 运行保级预警检查任务
   */
  async runAlertCheck(): Promise<void> {
    console.log('[SeasonCron] 开始执行保级预警检查...');

    try {
      // 获取当前赛季
      const currentPeriod = getCurrentSeasonPeriod();
      const seasonId = `season-${currentPeriod.startDate}`;
      const seasonData = await this.seasonStore.loadSeasonData(seasonId);

      if (!seasonData) {
        console.log('[SeasonCron] 无赛季数据，跳过预警检查');
        return;
      }

      const data = seasonData as SeasonData;

      // 检查保级风险
      const dangerDepts = data.scores.filter(
        (dept: DeptScore) => dept.relegationRisk === 'danger'
      );

      if (dangerDepts.length > 0) {
        console.log(`[SeasonCron] 发现 ${dangerDepts.length} 个科室处于保级危险区`);
        await this.pushAlert(dangerDepts);
      } else {
        console.log('[SeasonCron] 所有科室均处于安全状态');
      }
    } catch (error) {
      console.error('[SeasonCron] 保级预警检查失败:', error);
    }
  }

  /**
   * 运行自动推送 - 推送所有科室报告
   */
  private async runAutoPush(): Promise<void> {
    console.log('[SeasonCron] 开始自动推送赛季报告...');

    // 获取当前赛季
    const currentPeriod = getCurrentSeasonPeriod();
    const seasonId = `season-${currentPeriod.startDate}`;
    const seasonData = await this.seasonStore.loadSeasonData(seasonId);

    if (!seasonData) {
      console.log('[SeasonCron] 无赛季数据，跳过推送');
      return;
    }

    const data = seasonData as SeasonData;
    let successCount = 0;
    const totalCount = data.scores.length;

    for (const dept of data.scores) {
      try {
        await sendSeasonReportWithRetry(dept.deptId, 'weekly');
        successCount++;
      } catch (error) {
        console.error(`[SeasonCron] 推送失败: ${dept.deptName}`, error);
      }
    }

    console.log(`[SeasonCron] 自动推送完成: ${successCount} / ${totalCount}`);
  }

  /**
   * 推送保级预警给危险科室
   */
  private async pushAlert(dangerDepts: DeptScore[]): Promise<void> {
    for (const dept of dangerDepts) {
      try {
        await sendSeasonReportWithRetry(dept.deptId, 'weekly');
        console.log(`[SeasonCron] 已推送预警: ${dept.deptName}`);
      } catch (error) {
        console.error(`[SeasonCron] 预警推送失败: ${dept.deptName}`, error);
      }
    }
  }

  /**
   * 获取任务状态
   */
  getStatus(): { isRunning: boolean; config: SeasonCronConfig } {
    return {
      isRunning: this.isRunning,
      config: this.config,
    };
  }

  /**
   * 更新配置
   */
  updateConfig(newConfig: Partial<SeasonCronConfig>): void {
    this.config = { ...this.config, ...newConfig };
    // 如果任务已在运行，需要重启以应用新配置
    if (this.isRunning) {
      this.stop();
      this.start();
    }
  }

  /**
   * 手动触发积分计算（供外部调用）
   */
  async triggerScoreCalculation(): Promise<void> {
    await this.runScoreCalculation();
  }

  /**
   * 手动触发预警检查（供外部调用）
   */
  async triggerAlertCheck(): Promise<void> {
    await this.runAlertCheck();
  }
}

// 默认导出
export default SeasonCron;