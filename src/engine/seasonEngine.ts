/**
 * 赛季积分引擎 - 管理赛季周期、计算积分、判定保级区
 *
 * 积分规则：基础分（床位使用率×40）+ 周转效率分（M/M/c 效率指标×40）+ 保级风险分（占用率过高或过低×20）
 */

import { QueueOutput } from './queueTheory';

export interface SeasonPeriod {
  startDate: string;  // ISO 日期
  endDate: string;
  periodType: 'weekly' | 'monthly';
}

export interface DeptScore {
  deptId: string;
  deptName: string;
  baseScore: number;       // 基础分（床位使用率×40）
  turnoverScore: number;  // 周转效率分
  riskScore: number;       // 保级风险分
  totalScore: number;      // 总分
  rank: number;            // 排名
  relegationRisk: 'safe' | 'attention' | 'danger';  // 保级风险等级
  bedUtilization: number;  // 床位占用率
  turnoverEfficiency: number;  // 周转效率指标
}

export interface SeasonData {
  seasonId: string;
  period: SeasonPeriod;
  scores: DeptScore[];
  generatedAt: string;
}

export interface SeasonConfig {
  baseScoreWeight: number;      // 基础分权重（默认40）
  turnoverScoreWeight: number;   // 周转效率分权重（默认40）
  riskScoreWeight: number;      // 保级风险分权重（默认20）
  safeThreshold: number;         // 安全线（默认60）
  attentionThreshold: number;   // 关注线（默认40）
  // dangerThreshold 隐式为 attentionThreshold 以下
  idealUtilization: number;     // 理想床位占用率（默认0.85）
}

// 默认赛季配置
export const DEFAULT_SEASON_CONFIG: SeasonConfig = {
  baseScoreWeight: 40,
  turnoverScoreWeight: 40,
  riskScoreWeight: 20,
  safeThreshold: 60,
  attentionThreshold: 40,
  idealUtilization: 0.85,
};

/**
 * 解析赛季 ID 格式：YYYY-WW（年-周）或 YYYY-MM（年-月）
 */
export function parseSeasonId(seasonId: string): { year: number; period: number } {
  const parts = seasonId.split('-');
  return {
    year: parseInt(parts[0], 10),
    period: parseInt(parts[1], 10),
  };
}

/**
 * 生成当前赛季 ID
 */
export function generateCurrentSeasonId(periodType: 'weekly' | 'monthly' = 'weekly'): string {
  const now = new Date();
  const year = now.getFullYear();

  if (periodType === 'monthly') {
    const month = now.getMonth() + 1;
    return `${year}-${month.toString().padStart(2, '0')}`;
  } else {
    // 周数计算
    const startOfYear = new Date(year, 0, 1);
    const days = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const week = Math.ceil((days + startOfYear.getDay() + 1) / 7);
    return `${year}-${week.toString().padStart(2, '0')}`;
  }
}

/**
 * 获取赛季周期
 */
export function getCurrentSeasonPeriod(periodType: 'weekly' | 'monthly' = 'weekly'): SeasonPeriod {
  const now = new Date();
  const year = now.getFullYear();

  if (periodType === 'monthly') {
    const month = now.getMonth() + 1;
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);  // 月最后一天
    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      periodType,
    };
  } else {
    // 周起始和结束
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const startDate = new Date(now);
    startDate.setDate(now.getDate() + diffToMonday);
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + 6);
    return {
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      periodType,
    };
  }
}

/**
 * 计算基础分（床位使用率×40）
 * 占用率越接近理想值（85%），基础分越高
 */
export function calcBaseScore(bedUtilization: number, config: SeasonConfig = DEFAULT_SEASON_CONFIG): number {
  const ideal = config.idealUtilization;
  const deviation = Math.abs(bedUtilization - ideal);

  // 占用率在理想值附近得分高，偏离则扣分
  // 最大偏差0.5时得分为0
  const score = Math.max(0, 40 - deviation * 80);
  return Math.round(score);
}

/**
 * 计算周转效率分（M/M/c效率指标×40）
 * 周转效率综合评分已经在 queueTheory 中计算为 0-100
 * 这里取其前40%作为周转效率分
 */
export function calcTurnoverScore(queueMetrics: QueueOutput | null, config: SeasonConfig = DEFAULT_SEASON_CONFIG): number {
  if (!queueMetrics) {
    return 0;
  }

  // 床位效率综合评分已经是 0-100，转换为40分制
  const efficiencyScore = calcBedEfficiencyScore(queueMetrics, config.idealUtilization);
  const score = (efficiencyScore / 100) * config.turnoverScoreWeight;
  return Math.round(score);
}

/**
 * 计算保级风险分（占用率过高或过低×20）
 * 占用率过低（<60%）或过高（>95%）都是风险
 */
export function calcRiskScore(bedUtilization: number, _config: SeasonConfig = DEFAULT_SEASON_CONFIG): number {
  let score = 20;  // 起始20分

  // 占用率过低（<60%）扣分
  if (bedUtilization < 0.6) {
    score -= Math.round((0.6 - bedUtilization) * 50);
  }

  // 占用率过高（>95%）扣分（过度拥挤）
  if (bedUtilization > 0.95) {
    score -= Math.round((bedUtilization - 0.95) * 100);
  }

  // 占用率在70%-90%之间是最佳区间，不扣分
  if (bedUtilization >= 0.7 && bedUtilization <= 0.9) {
    score = 20;
  } else if (bedUtilization > 0.9 && bedUtilization <= 0.95) {
    score = 10;
  }

  return Math.max(0, Math.min(20, score));
}

/**
 * 计算保级预警等级
 */
export function calcRelegationRisk(totalScore: number, config: SeasonConfig = DEFAULT_SEASON_CONFIG): 'safe' | 'attention' | 'danger' {
  if (totalScore >= config.safeThreshold) {
    return 'safe';
  } else if (totalScore >= config.attentionThreshold) {
    return 'attention';
  } else {
    return 'danger';
  }
}

/**
 * 计算单个科室的赛季积分
 */
export function calculateDeptScore(
  deptId: string,
  deptName: string,
  queueMetrics: QueueOutput | null,
  config: SeasonConfig = DEFAULT_SEASON_CONFIG
): DeptScore {
  const bedUtilization = queueMetrics?.bedUtilization ?? 0;
  const baseScore = calcBaseScore(bedUtilization, config);
  const turnoverScore = calcTurnoverScore(queueMetrics, config);
  const riskScore = calcRiskScore(bedUtilization, config);
  const totalScore = baseScore + turnoverScore + riskScore;
  const relegationRisk = calcRelegationRisk(totalScore, config);
  const turnoverEfficiency = queueMetrics
    ? calcBedEfficiencyScore(queueMetrics, config.idealUtilization)
    : 0;

  return {
    deptId,
    deptName,
    baseScore,
    turnoverScore,
    riskScore,
    totalScore,
    rank: 0,  // 排名稍后统一计算
    relegationRisk,
    bedUtilization,
    turnoverEfficiency,
  };
}

/**
 * 生成积分排行榜
 */
export function generateLeaderboard(scores: DeptScore[]): DeptScore[] {
  // 按总分降序排列
  const sorted = [...scores].sort((a, b) => b.totalScore - a.totalScore);

  // 分配排名
  return sorted.map((score, index) => ({
    ...score,
    rank: index + 1,
  }));
}

/**
 * 计算保级区（最后3名或低于关注线的科室）
 */
export function calcRelegationZone(scores: DeptScore[]): string[] {
  const sorted = [...scores].sort((a, b) => a.totalScore - b.totalScore);
  const relegationZone: string[] = [];

  for (const score of sorted) {
    if (score.relegationRisk === 'danger' || score.rank > sorted.length - 3) {
      relegationZone.push(score.deptId);
    }
    // 到达安全区后停止
    if (score.relegationRisk === 'safe' && score.rank <= sorted.length - 3) {
      break;
    }
  }

  return relegationZone;
}

/**
 * 生成完整的赛季数据
 */
export function generateSeasonData(
  deptScores: DeptScore[],
  seasonId: string,
  period: SeasonPeriod
): SeasonData {
  const rankedScores = generateLeaderboard(deptScores);
  return {
    seasonId,
    period,
    scores: rankedScores,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * 计算床位效率综合评分（从 queueTheory 导入并增强）
 */
function calcBedEfficiencyScore(output: QueueOutput, idealUtilization = 0.85): number {
  const utilDeviation = Math.abs(output.bedUtilization - idealUtilization);
  const utilScore = Math.max(0, 100 - utilDeviation * 200);
  const turnoverScore = Math.max(0, 100 - output.avgTurnoverTime * 10);
  const queueScore = Math.max(0, 100 - output.queueLength * 50);
  const fragmentationScore = Math.max(0, 100 - output.emptyBedFragmentation * 100);

  return Math.round(
    utilScore * 0.35 +
    turnoverScore * 0.25 +
    queueScore * 0.25 +
    fragmentationScore * 0.15
  );
}

/**
 * 获取赛季配置（从配置文件加载或返回默认）
 */
export function loadSeasonConfig(_configPath?: string): SeasonConfig {
  // TODO: 后续从配置文件加载
  return DEFAULT_SEASON_CONFIG;
}