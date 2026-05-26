/**
 * 排队论引擎 - 基于 M/M/c 模型计算床位周转效率
 *
 * 输入：床位使用数据（到达率λ、服务率μ、通道数c）
 * 输出：各科室的床位占用率、平均周转时间、排队长度、空床碎片化程度
 */

export interface QueueInput {
  arrivalRate: number;    // λ - 到达率（每天出院人数/新入院人数）
  serviceRate: number;    // μ - 服务率（平均住院天数的倒数）
  numBeds: number;        // c - 通道数（病床数）
}

export interface QueueOutput {
  bedUtilization: number;           // 床位占用率
  avgTurnoverTime: number;           // 平均周转时间（天）
  queueLength: number;               // 排队长度（稳态）
  avgWaitingTime: number;            // 平均等待时间（天）
  avgBedsOccupied: number;           // 平均占用床位数
  emptyBedFragmentation: number;    // 空床碎片化指数（0-1，越高表示空床越分散）
}

export interface BedDailyData {
  date: string;
  deptId: string;
  totalBeds: number;
  occupiedBeds: number;
  admissions: number;
  discharges: number;
  avgLengthOfStay: number;
}

/**
 * 计算稳态概率 P0（系统中有 0 个患者的概率）
 * 用于 M/M/c 排队模型的初始概率计算
 *
 * 公式：P0 = 1 / [Σ(n=0 to c-1) (λ/μ)^n / n! + (λ/μ)^c / (c! * (1 - ρ))]
 * 其中 ρ = λ / (c * μ) 为利用率
 */
export function calcP0(input: QueueInput): number {
  const { arrivalRate, serviceRate, numBeds } = input;
  const rho = arrivalRate / (numBeds * serviceRate);

  if (rho >= 1) {
    // 系统饱和，返回一个很小的正值避免除零
    return 0.001;
  }

  const lambda = arrivalRate;
  const mu = serviceRate;
  const c = numBeds;

  // 计算 Σ(n=0 to c-1) (λ/μ)^n / n!
  let sumPart = 0;
  for (let n = 0; n < c; n++) {
    const term = Math.pow(lambda / mu, n) / factorial(n);
    sumPart += term;
  }

  // 计算 (λ/μ)^c / (c! * (1 - ρ))
  const criticalPart = Math.pow(lambda / mu, c) / (factorial(c) * (1 - rho));

  const p0 = 1 / (sumPart + criticalPart);
  return isFinite(p0) ? p0 : 0.001;
}

/**
 * 计算平均队长 Ls（系统中平均患者数）
 *
 * 公式：Ls = Lq + λ/μ
 * 其中 Lq 为平均排队长度
 */
export function calcLs(input: QueueInput, p0: number): number {
  const { arrivalRate, serviceRate, numBeds } = input;
  const lambda = arrivalRate;
  const mu = serviceRate;
  const c = numBeds;
  const rho = lambda / (c * mu);

  if (rho >= 1) {
    return c * mu / (mu - lambda / c); // 近似饱和态
  }

  const lq = calcLq(input, p0);
  return lq + lambda / mu;
}

/**
 * 计算平均逗留时间 Ws（天）
 *
 * 公式：Ws = Wq + 1/μ
 */
export function calcWs(input: QueueInput, p0: number): number {
  const { serviceRate } = input;
  const wq = calcWq(input, p0);
  return wq + 1 / serviceRate;
}

/**
 * 计算平均排队长度 Lq（等待床位的患者数）
 *
 * 公式：Lq = (P0 * (λ/μ)^c * ρ) / (c! * (1 - ρ)^2)
 */
export function calcLq(input: QueueInput, p0: number): number {
  const { arrivalRate, serviceRate, numBeds } = input;
  const lambda = arrivalRate;
  const mu = serviceRate;
  const c = numBeds;
  const rho = lambda / (c * mu);

  if (rho >= 1) {
    return (c * mu - lambda) / (mu - lambda / c); // 饱和态近似
  }

  const numerator = p0 * Math.pow(lambda / mu, c) * rho;
  const denominator = factorial(c) * Math.pow(1 - rho, 2);

  const lq = numerator / denominator;
  return isFinite(lq) ? lq : 0;
}

/**
 * 计算平均等待时间 Wq（天）
 *
 * 公式：Wq = Lq / λ
 */
export function calcWq(input: QueueInput, p0: number): number {
  const { arrivalRate } = input;
  const lq = calcLq(input, p0);
  return lq / arrivalRate;
}

/**
 * 计算床位效率综合评分（0-100）
 *
 * 综合考虑：占用率、周转效率、排队情况
 * 占用率过高或过低都扣分
 */
export function calcBedEfficiencyScore(output: QueueOutput, idealUtilization = 0.85): number {
  // 理想占用率约 85%，偏离则扣分
  const utilDeviation = Math.abs(output.bedUtilization - idealUtilization);
  const utilScore = Math.max(0, 100 - utilDeviation * 200);

  // 周转效率：平均周转时间越低越好（相对于平均住院天数）
  const turnoverScore = Math.max(0, 100 - output.avgTurnoverTime * 10);

  // 排队情况：排队长度越低越好
  const queueScore = Math.max(0, 100 - output.queueLength * 50);

  // 空床碎片化：越低越好（集中在少数床位更高效）
  const fragmentationScore = Math.max(0, 100 - output.emptyBedFragmentation * 100);

  // 加权平均
  return Math.round(
    utilScore * 0.35 +
    turnoverScore * 0.25 +
    queueScore * 0.25 +
    fragmentationScore * 0.15
  );
}

/**
 * 计算空床碎片化指数
 * 用于衡量空床是否集中（1个连续空床区 vs 多个分散空床）
 *
 * 模拟：基于床位占用率的标准差计算分散度
 * 假设床位按房间/病区排列，占用率标准差越大表示碎片化越严重
 */
export function calcEmptyBedFragmentation(
  bedData: BedDailyData[],
  deptId: string
): number {
  const deptData = bedData.filter(d => d.deptId === deptId);

  if (deptData.length < 2) {
    return 0; // 数据不足，假设无碎片化
  }

  // 计算每天的「伪碎片化」：占用率偏离均值的程度
  const utilizationRates = deptData.map(d =>
    d.totalBeds > 0 ? d.occupiedBeds / d.totalBeds : 0
  );

  const meanUtil = utilizationRates.reduce((a, b) => a + b, 0) / utilizationRates.length;

  // 标准差作为碎片化指数的代理
  const variance = utilizationRates.reduce((sum, u) =>
    sum + Math.pow(u - meanUtil, 2), 0
  ) / utilizationRates.length;

  const stdDev = Math.sqrt(variance);

  // 将标准差映射到 0-1（假设标准差 0.3 以上为严重碎片化）
  return Math.min(1, stdDev / 0.3);
}

/**
 * 从床位数据计算排队论指标
 * 这是主入口函数，整合所有计算
 */
export function calculateQueueMetrics(
  bedData: BedDailyData[],
  deptId: string
): QueueOutput | null {
  const deptData = bedData.filter(d => d.deptId === deptId);

  if (deptData.length === 0) {
    return null;
  }

  // 计算汇总指标
  const totalBeds = deptData.reduce((sum, d) => sum + d.totalBeds, 0);
  const totalDays = deptData.length;

  if (totalBeds === 0) {
    return null;
  }

  const avgBeds = totalBeds / totalDays;
  const totalOccupied = deptData.reduce((sum, d) => sum + d.occupiedBeds, 0);
  const totalAdmissions = deptData.reduce((sum, d) => sum + d.admissions, 0);
  const totalLOS = deptData.reduce((sum, d) => sum + d.avgLengthOfStay, 0);

  // 到达率 λ（日均新入院人数）
  const arrivalRate = totalAdmissions / totalDays;
  // 服务率 μ（平均住院天数的倒数）
  const avgLOS = totalLOS / totalDays;
  const serviceRate = avgLOS > 0 ? 1 / avgLOS : 0.1;
  // 通道数 c（可用床位数）
  const numBeds = Math.round(avgBeds);

  if (numBeds === 0 || arrivalRate === 0 || serviceRate === 0) {
    return null;
  }

  const input: QueueInput = { arrivalRate, serviceRate, numBeds };
  const p0 = calcP0(input);

  const avgTurnoverTime = avgLOS;
  const queueLength = calcLq(input, p0);
  const avgWaitingTime = calcWq(input, p0);
  const avgBedsOccupied = calcLs(input, p0);
  const bedUtilization = totalOccupied / totalBeds;
  const emptyBedFragmentation = calcEmptyBedFragmentation(bedData, deptId);

  return {
    bedUtilization: Math.min(1, bedUtilization),
    avgTurnoverTime,
    queueLength: Math.max(0, queueLength),
    avgWaitingTime: Math.max(0, avgWaitingTime),
    avgBedsOccupied: Math.min(numBeds, avgBedsOccupied),
    emptyBedFragmentation
  };
}

/**
 * 计算所有科室的排队论指标
 */
export function calculateAllDeptMetrics(
  bedData: BedDailyData[]
): Map<string, QueueOutput> {
  const deptIds = [...new Set(bedData.map(d => d.deptId))];
  const results = new Map<string, QueueOutput>();

  for (const deptId of deptIds) {
    const metrics = calculateQueueMetrics(bedData, deptId);
    if (metrics) {
      results.set(deptId, metrics);
    }
  }

  return results;
}

// 辅助函数：阶乘
function factorial(n: number): number {
  if (n <= 1) return 1;
  let result = 1;
  for (let i = 2; i <= n; i++) {
    result *= i;
  }
  return result;
}

/**
 * 从单个时刻数据计算排队论指标（简化版本）
 * 用于从汇总统计数据直接计算指标
 */
export function calculateQueueMetricsFromStats(
  arrivalRate: number,    // 日均新入院人数
  serviceRate: number,    // 服务率（住院天数的倒数）
  numBeds: number,       // 床位数
  bedUtilization: number // 当前占用率
): QueueOutput {
  const input: QueueInput = { arrivalRate, serviceRate, numBeds };
  const p0 = calcP0(input);

  const avgTurnoverTime = 1 / serviceRate;
  const queueLength = calcLq(input, p0);
  const avgWaitingTime = calcWq(input, p0);
  const avgBedsOccupied = calcLs(input, p0);

  return {
    bedUtilization,
    avgTurnoverTime,
    queueLength: Math.max(0, queueLength),
    avgWaitingTime: Math.max(0, avgWaitingTime),
    avgBedsOccupied: Math.min(numBeds, avgBedsOccupied),
    emptyBedFragmentation: 0, // 简化版本不计算碎片化
  };
}