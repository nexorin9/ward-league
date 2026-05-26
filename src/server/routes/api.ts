import { Router, Request, Response } from 'express';
import { BedCollector } from '../../data/bedCollector';
import { BedStatus } from '../../types/bed';
import { SurgeryCollector } from '../../data/surgeryCollector';
import {
  calculateDeptScore,
  generateLeaderboard,
  generateCurrentSeasonId,
  getCurrentSeasonPeriod,
  DEFAULT_SEASON_CONFIG,
} from '../../engine/seasonEngine';
import { calculateQueueMetricsFromStats } from '../../engine/queueTheory';
import { SeasonStore } from '../../data/seasonStore';
import { sendSeasonReport } from '../../push/wechatPush';
import { generateHtmlReport } from '../../report/reportGenerator';

const router = Router();

// 数据采集器实例
const bedCollector = new BedCollector({ useLocalData: true });
const surgeryCollector = new SurgeryCollector({ useLocalData: true });
const seasonStore = new SeasonStore();

// 初始化数据
(async () => {
  await bedCollector.initializeDepartments();
})();

/**
 * GET /api/beds - 床位数据查询
 */
router.get('/beds', async (req: Request, res: Response) => {
  try {
    const { deptId, status, startDate, endDate } = req.query;

    const params = {
      deptId: deptId as string | undefined,
      status: status as BedStatus | undefined,
      startDate: (startDate as string) || getCurrentSeasonPeriod().startDate,
      endDate: (endDate as string) || getCurrentSeasonPeriod().endDate,
    };

    const records = await bedCollector.getBedRecords(params);
    res.json({
      code: 0,
      data: records,
      total: records.length,
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

/**
 * GET /api/beds/occupancy - 床位占用数据
 */
router.get('/beds/occupancy', async (req: Request, res: Response) => {
  try {
    const { deptId, startDate, endDate } = req.query;

    const params = {
      deptId: deptId as string | undefined,
      startDate: (startDate as string) || getCurrentSeasonPeriod().startDate,
      endDate: (endDate as string) || getCurrentSeasonPeriod().endDate,
    };

    const occupancy = await bedCollector.getDailyBedOccupancy(params);
    res.json({
      code: 0,
      data: occupancy,
      total: occupancy.length,
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

/**
 * GET /api/beds/statistics - 床位统计数据
 */
router.get('/beds/statistics', async (req: Request, res: Response) => {
  try {
    const { deptId, startDate, endDate } = req.query;

    const params = {
      deptId: deptId as string | undefined,
      startDate: (startDate as string) || getCurrentSeasonPeriod().startDate,
      endDate: (endDate as string) || getCurrentSeasonPeriod().endDate,
    };

    const statistics = await bedCollector.getBedStatistics(params);
    res.json({
      code: 0,
      data: statistics,
      total: statistics.length,
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

/**
 * GET /api/surgeries - 手术接台数据查询
 */
router.get('/surgeries', async (req: Request, res: Response) => {
  try {
    const { deptId, startDate, endDate } = req.query;

    const params = {
      deptId: deptId as string | undefined,
      startDate: (startDate as string) || getCurrentSeasonPeriod().startDate,
      endDate: (endDate as string) || getCurrentSeasonPeriod().endDate,
    };

    const records = await surgeryCollector.getSurgeryRecords(params);
    res.json({
      code: 0,
      data: records,
      total: records.length,
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

/**
 * GET /api/departments - 科室列表
 */
router.get('/departments', async (_req: Request, res: Response) => {
  try {
    // 从 bedCollector 获取科室信息
    const occupancy = await bedCollector.getDailyBedOccupancy({
      startDate: getCurrentSeasonPeriod().startDate,
      endDate: getCurrentSeasonPeriod().endDate,
    });

    // 去重获取科室列表
    const deptMap = new Map<string, {
      deptId: string;
      deptName: string;
      totalBeds: number;
      occupiedBeds: number;
      vacantBeds: number;
      occupancyRate: number;
    }>();
    occupancy.forEach((o) => {
      if (!deptMap.has(o.deptId)) {
        deptMap.set(o.deptId, {
          deptId: o.deptId,
          deptName: o.deptName,
          totalBeds: o.totalBeds,
          occupiedBeds: o.occupiedBeds,
          vacantBeds: o.vacantBeds,
          occupancyRate: o.occupancyRate,
        });
      }
    });

    const departments = Array.from(deptMap.values());
    res.json({
      code: 0,
      data: departments,
      total: departments.length,
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

/**
 * GET /api/season/info - 获取当前赛季信息
 */
router.get('/season/info', async (_req: Request, res: Response) => {
  try {
    const period = getCurrentSeasonPeriod();
    const seasonId = generateCurrentSeasonId();

    // 计算剩余天数
    const now = new Date();
    const endDate = new Date(period.endDate);
    const daysLeft = Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));

    res.json({
      code: 0,
      data: {
        name: `第${seasonId}赛季`,
        startDate: period.startDate,
        endDate: period.endDate,
        daysLeft,
      },
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

/**
 * GET /api/season/score - 当前赛季积分和排名
 */
router.get('/season/score', async (req: Request, res: Response) => {
  try {
    const { deptId } = req.query;
    const period = getCurrentSeasonPeriod();
    const seasonId = generateCurrentSeasonId();

    // 获取床位统计数据
    const stats = await bedCollector.getBedStatistics({
      deptId: deptId as string | undefined,
      startDate: period.startDate,
      endDate: period.endDate,
    });

    // 计算每个科室的积分
    const deptScores = stats.map((stat) => {
      // 计算排队论指标
      const arrivalRate = stat.totalAdmissions / 30; // 假设30天
      const serviceRate = stat.averageLengthOfStay > 0 ? 1 / stat.averageLengthOfStay : 0.1;
      // 估算床位数：从占用率和入院人数推算
      const avgOccupiedBeds = (stat.averageOccupancyRate / 100) * 50; // 假设总床位50
      const numBeds = Math.max(1, Math.round(avgOccupiedBeds / (stat.averageOccupancyRate / 100) || 50));
      const queueMetrics = calculateQueueMetricsFromStats(
        arrivalRate,
        serviceRate,
        numBeds,
        stat.averageOccupancyRate / 100
      );

      return calculateDeptScore(stat.deptId, stat.deptName, queueMetrics, DEFAULT_SEASON_CONFIG);
    });

    // 生成排行榜
    const leaderboard = generateLeaderboard(deptScores);

    // 如果指定了科室，返回该科室详情
    if (deptId) {
      const deptScore = leaderboard.find((s) => s.deptId === deptId);
      if (!deptScore) {
        res.status(404).json({ code: 1, message: '科室不存在' });
        return;
      }
      res.json({
        code: 0,
        data: {
          seasonId,
          period,
          score: deptScore,
        },
      });
      return;
    }

    res.json({
      code: 0,
      data: {
        seasonId,
        period,
        scores: leaderboard,
      },
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

/**
 * GET /api/season/leaderboard - 排行榜
 */
router.get('/season/leaderboard', async (_req: Request, res: Response) => {
  try {
    const period = getCurrentSeasonPeriod();
    const seasonId = generateCurrentSeasonId();

    // 尝试从存储加载
    const stored = await seasonStore.loadSeasonData(seasonId);
    if (stored) {
      res.json({
        code: 0,
        data: {
          seasonId,
          period: stored.period,
          scores: stored.scores,
          generatedAt: stored.generatedAt,
        },
      });
      return;
    }

    // 计算积分
    const stats = await bedCollector.getBedStatistics({
      startDate: period.startDate,
      endDate: period.endDate,
    });

    const deptScores = stats.map((stat) => {
      const arrivalRate = stat.totalAdmissions / 30;
      const serviceRate = stat.averageLengthOfStay > 0 ? 1 / stat.averageLengthOfStay : 0.1;
      const avgOccupiedBeds = (stat.averageOccupancyRate / 100) * 50;
      const numBeds = Math.max(1, Math.round(avgOccupiedBeds / (stat.averageOccupancyRate / 100) || 50));
      const queueMetrics = calculateQueueMetricsFromStats(
        arrivalRate,
        serviceRate,
        numBeds,
        stat.averageOccupancyRate / 100
      );
      return calculateDeptScore(stat.deptId, stat.deptName, queueMetrics, DEFAULT_SEASON_CONFIG);
    });

    const leaderboard = generateLeaderboard(deptScores);

    res.json({
      code: 0,
      data: {
        seasonId,
        period,
        scores: leaderboard,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

/**
 * GET /api/season/report/:deptId - 科室赛季报告单
 */
router.get('/season/report/:deptId', async (req: Request, res: Response) => {
  try {
    const { deptId } = req.params;
    const acceptHeader = req.headers.accept || '';
    const wantsHtml = acceptHeader.includes('text/html');

    const period = getCurrentSeasonPeriod();
    const seasonId = generateCurrentSeasonId();

    // 获取该科室的统计数据
    const stats = await bedCollector.getBedStatistics({
      deptId,
      startDate: period.startDate,
      endDate: period.endDate,
    });

    if (stats.length === 0) {
      res.status(404).json({ code: 1, message: '科室数据不存在' });
      return;
    }

    const stat = stats[0];

    // 计算排队论指标
    const arrivalRate = stat.totalAdmissions / 30;
    const serviceRate = stat.averageLengthOfStay > 0 ? 1 / stat.averageLengthOfStay : 0.1;
    const avgOccupiedBeds = (stat.averageOccupancyRate / 100) * 50;
    const numBeds = Math.max(1, Math.round(avgOccupiedBeds / (stat.averageOccupancyRate / 100) || 50));
    const queueMetrics = calculateQueueMetricsFromStats(
      arrivalRate,
      serviceRate,
      numBeds,
      stat.averageOccupancyRate / 100
    );

    // 计算积分
    const deptScore = calculateDeptScore(stat.deptId, stat.deptName, queueMetrics, DEFAULT_SEASON_CONFIG);

    // 生成排行榜以获取排名
    const allStats = await bedCollector.getBedStatistics({
      startDate: period.startDate,
      endDate: period.endDate,
    });

    const allScores = allStats.map((s) => {
      const ar = s.totalAdmissions / 30;
      const sr = s.averageLengthOfStay > 0 ? 1 / s.averageLengthOfStay : 0.1;
      const avgOcc = (s.averageOccupancyRate / 100) * 50;
      const nb = Math.max(1, Math.round(avgOcc / (s.averageOccupancyRate / 100) || 50));
      const qm = calculateQueueMetricsFromStats(ar, sr, nb, s.averageOccupancyRate / 100);
      return calculateDeptScore(s.deptId, s.deptName, qm, DEFAULT_SEASON_CONFIG);
    });

    const leaderboard = generateLeaderboard(allScores);
    const rankedScore = leaderboard.find((s) => s.deptId === deptId) || deptScore;

    // 获取趋势数据
    const occupancy = await bedCollector.getDailyBedOccupancy({
      deptId,
      startDate: period.startDate,
      endDate: period.endDate,
    });

    // 内容协商：若请求 text/html，返回完整 HTML 报告单
    if (wantsHtml) {
      // 构建报告数据并生成 HTML
      const reportData = {
        deptId: stat.deptId,
        deptName: stat.deptName,
        seasonId,
        seasonPeriod: period,
        totalScore: rankedScore.totalScore,
        rank: rankedScore.rank,
        relegationRisk: rankedScore.relegationRisk,
        baseScore: rankedScore.baseScore,
        turnoverScore: rankedScore.turnoverScore,
        riskScore: rankedScore.riskScore,
        bedUtilization: stat.averageOccupancyRate / 100,
        turnoverEfficiency: rankedScore.turnoverEfficiency,
        avgTurnoverTime: stat.averageLengthOfStay,
        queueLength: queueMetrics.queueLength,
        emptyBedFragmentation: 0.3,
        bedUtilizationTrend: occupancy.map((o) => o.occupancyRate),
        turnoverTrend: occupancy.map(() => Math.min(100, 100 / (stat.averageLengthOfStay || 5))),
        suggestions: [] as string[],
      };

      // 生成建议
      if (reportData.bedUtilization < 0.6) {
        reportData.suggestions.push('床位占用率偏低，建议分析患者来源，加强与急诊、门诊的协作，提高入院转化率');
      } else if (reportData.bedUtilization > 0.95) {
        reportData.suggestions.push('床位占用率过高，存在医疗安全隐患，建议加快周转或扩展床位');
      }
      if (queueMetrics.queueLength > 2) {
        reportData.suggestions.push('排队患者较多，建议优化入院流程，分析瓶颈环节，提高床位周转效率');
      }
      if (reportData.turnoverEfficiency < 60) {
        reportData.suggestions.push('周转效率偏低，建议关注平均住院日，优化诊疗路径，缩短非必要住院时长');
      }
      if (rankedScore.relegationRisk === 'danger') {
        reportData.suggestions.push('当前处于保级危险区，建议立即分析积分短板，制定专项提升计划');
      } else if (rankedScore.relegationRisk === 'attention') {
        reportData.suggestions.push('当前处于关注区，建议持续监控关键指标，防止滑入保级区');
      }
      if (reportData.suggestions.length === 0) {
        reportData.suggestions.push('各项指标表现良好，建议保持当前运营策略，持续优化');
      }

      const html = generateHtmlReport(reportData);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
      return;
    }

    // 默认返回 JSON
    res.json({
      code: 0,
      data: {
        seasonId,
        period,
        department: {
          deptId: stat.deptId,
          deptName: stat.deptName,
        },
        score: rankedScore,
        statistics: stat,
        occupancyTrend: occupancy.map((o) => ({
          date: o.date,
          occupancyRate: o.occupancyRate,
          admissions: o.admissions,
          discharges: o.discharges,
        })),
      },
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

/**
 * POST /api/push - 触发企业微信推送
 */
router.post('/push', async (req: Request, res: Response) => {
  try {
    const { deptId, type } = req.body;

    // 这里调用企业微信推送服务
    // 由于没有真实账号，使用 mock 模式
    const result = await sendSeasonReport(deptId, type || 'weekly');

    res.json({
      code: 0,
      data: result,
      message: '推送任务已提交',
    });
  } catch (error) {
    res.status(500).json({ code: 1, message: (error as Error).message });
  }
});

export { router as apiRouter };