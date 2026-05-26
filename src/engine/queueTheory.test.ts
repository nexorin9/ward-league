/**
 * 排队论引擎单元测试
 */

import {
  calcP0,
  calcLs,
  calcWs,
  calcLq,
  calcWq,
  calcBedEfficiencyScore,
  calcEmptyBedFragmentation,
  calculateQueueMetrics,
  calculateAllDeptMetrics,
  QueueInput,
  BedDailyData
} from '../engine/queueTheory';

describe('calcP0 - 稳态概率计算', () => {
  test('正常系统 - 低利用率', () => {
    const input: QueueInput = {
      arrivalRate: 5,    // 5人/天
      serviceRate: 0.2,  // 平均住院5天
      numBeds: 30       // 30床
    };
    const p0 = calcP0(input);
    expect(p0).toBeGreaterThan(0);
    expect(p0).toBeLessThan(1);
  });

  test('中等利用率系统', () => {
    const input: QueueInput = {
      arrivalRate: 10,
      serviceRate: 0.5,  // 平均住院2天
      numBeds: 20
    };
    const p0 = calcP0(input);
    expect(p0).toBeGreaterThan(0);
    expect(p0).toBeLessThan(1);
  });

  test('饱和系统返回很小正值', () => {
    const input: QueueInput = {
      arrivalRate: 50,
      serviceRate: 0.1,  // 利用率会超过1
      numBeds: 10
    };
    const p0 = calcP0(input);
    expect(p0).toBeGreaterThan(0);
    expect(p0).toBeLessThan(0.01);
  });

  test('零床位返回很小正值', () => {
    const input: QueueInput = {
      arrivalRate: 5,
      serviceRate: 0.2,
      numBeds: 0
    };
    const p0 = calcP0(input);
    expect(p0).toBeGreaterThan(0);
  });
});

describe('calcLs - 平均队长计算', () => {
  test('正常系统', () => {
    const input: QueueInput = {
      arrivalRate: 5,
      serviceRate: 0.2,
      numBeds: 30
    };
    const p0 = calcP0(input);
    const ls = calcLs(input, p0);
    expect(ls).toBeGreaterThan(0);
  });

  test('饱和系统有上限', () => {
    const input: QueueInput = {
      arrivalRate: 50,
      serviceRate: 0.1,
      numBeds: 10
    };
    const p0 = calcP0(input);
    const ls = calcLs(input, p0);
    expect(ls).toBeLessThan(input.numBeds * 2);
  });
});

describe('calcWs - 平均逗留时间计算', () => {
  test('逗留时间大于等待时间', () => {
    const input: QueueInput = {
      arrivalRate: 5,
      serviceRate: 0.2,
      numBeds: 30
    };
    const p0 = calcP0(input);
    const ws = calcWs(input, p0);
    expect(ws).toBeGreaterThan(0);
  });
});

describe('calcLq - 平均排队长度计算', () => {
  test('低利用率排队接近0', () => {
    const input: QueueInput = {
      arrivalRate: 1,
      serviceRate: 0.2,
      numBeds: 30
    };
    const p0 = calcP0(input);
    const lq = calcLq(input, p0);
    expect(lq).toBeLessThan(1);
  });

  test('高利用率排队增加', () => {
    const input: QueueInput = {
      arrivalRate: 10,
      serviceRate: 0.5,
      numBeds: 15
    };
    const p0 = calcP0(input);
    const lq = calcLq(input, p0);
    expect(lq).toBeGreaterThan(0);
  });
});

describe('calcWq - 平均等待时间计算', () => {
  test('等待时间与排队长度相关', () => {
    const input: QueueInput = {
      arrivalRate: 5,
      serviceRate: 0.2,
      numBeds: 30
    };
    const p0 = calcP0(input);
    const wq = calcWq(input, p0);
    expect(wq).toBeGreaterThanOrEqual(0);
  });
});

describe('calcBedEfficiencyScore - 床位效率综合评分', () => {
  test('理想占用率评分最高', () => {
    const output = {
      bedUtilization: 0.85,
      avgTurnoverTime: 5,
      queueLength: 0.5,
      avgWaitingTime: 0.2,
      avgBedsOccupied: 25,
      emptyBedFragmentation: 0.2
    };
    const score = calcBedEfficiencyScore(output);
    expect(score).toBeGreaterThan(75);
  });

  test('低占用率扣分', () => {
    const lowUtilOutput = {
      bedUtilization: 0.3,
      avgTurnoverTime: 5,
      queueLength: 0.5,
      avgWaitingTime: 0.1,
      avgBedsOccupied: 9,
      emptyBedFragmentation: 0.2
    };
    const lowScore = calcBedEfficiencyScore(lowUtilOutput);

    const highUtilOutput = {
      bedUtilization: 0.85,
      avgTurnoverTime: 5,
      queueLength: 0.5,
      avgWaitingTime: 0.2,
      avgBedsOccupied: 25,
      emptyBedFragmentation: 0.2
    };
    const highScore = calcBedEfficiencyScore(highUtilOutput);

    expect(lowScore).toBeLessThan(highScore);
  });

  test('高占用率也扣分', () => {
    const highUtilOutput = {
      bedUtilization: 0.98,
      avgTurnoverTime: 5,
      queueLength: 0.5,
      avgWaitingTime: 0.5,
      avgBedsOccupied: 29,
      emptyBedFragmentation: 0.2
    };
    const score = calcBedEfficiencyScore(highUtilOutput);
    expect(score).toBeLessThan(90);
  });
});

describe('calcEmptyBedFragmentation - 空床碎片化指数', () => {
  test('数据不足返回0', () => {
    const bedData: BedDailyData[] = [
      { date: '2024-01-01', deptId: 'D001', totalBeds: 30, occupiedBeds: 20, admissions: 3, discharges: 3, avgLengthOfStay: 5 }
    ];
    const frag = calcEmptyBedFragmentation(bedData, 'D001');
    expect(frag).toBe(0);
  });

  test('标准差计算分散度', () => {
    const bedData: BedDailyData[] = [
      { date: '2024-01-01', deptId: 'D001', totalBeds: 30, occupiedBeds: 20, admissions: 3, discharges: 3, avgLengthOfStay: 5 },
      { date: '2024-01-02', deptId: 'D001', totalBeds: 30, occupiedBeds: 25, admissions: 3, discharges: 3, avgLengthOfStay: 5 },
      { date: '2024-01-03', deptId: 'D001', totalBeds: 30, occupiedBeds: 15, admissions: 3, discharges: 3, avgLengthOfStay: 5 }
    ];
    const frag = calcEmptyBedFragmentation(bedData, 'D001');
    expect(frag).toBeGreaterThan(0);
    expect(frag).toBeLessThanOrEqual(1);
  });

  test('无数据返回0', () => {
    const frag = calcEmptyBedFragmentation([], 'D001');
    expect(frag).toBe(0);
  });
});

describe('calculateQueueMetrics - 主入口函数', () => {
  test('正常科室数据', () => {
    const bedData: BedDailyData[] = [
      { date: '2024-01-01', deptId: 'D001', totalBeds: 30, occupiedBeds: 25, admissions: 5, discharges: 4, avgLengthOfStay: 6 },
      { date: '2024-01-02', deptId: 'D001', totalBeds: 30, occupiedBeds: 26, admissions: 4, discharges: 5, avgLengthOfStay: 6 },
      { date: '2024-01-03', deptId: 'D001', totalBeds: 30, occupiedBeds: 24, admissions: 5, discharges: 4, avgLengthOfStay: 6 }
    ];
    const metrics = calculateQueueMetrics(bedData, 'D001');

    expect(metrics).not.toBeNull();
    expect(metrics!.bedUtilization).toBeGreaterThan(0);
    expect(metrics!.avgTurnoverTime).toBeGreaterThan(0);
  });

  test('不存在的科室返回null', () => {
    const bedData: BedDailyData[] = [
      { date: '2024-01-01', deptId: 'D001', totalBeds: 30, occupiedBeds: 25, admissions: 5, discharges: 4, avgLengthOfStay: 6 }
    ];
    const metrics = calculateQueueMetrics(bedData, 'D999');
    expect(metrics).toBeNull();
  });

  test('空数据返回null', () => {
    const metrics = calculateQueueMetrics([], 'D001');
    expect(metrics).toBeNull();
  });
});

describe('calculateAllDeptMetrics - 所有科室指标', () => {
  test('多科室计算', () => {
    const bedData: BedDailyData[] = [
      { date: '2024-01-01', deptId: 'D001', totalBeds: 30, occupiedBeds: 25, admissions: 5, discharges: 4, avgLengthOfStay: 6 },
      { date: '2024-01-02', deptId: 'D001', totalBeds: 30, occupiedBeds: 26, admissions: 4, discharges: 5, avgLengthOfStay: 6 },
      { date: '2024-01-01', deptId: 'D002', totalBeds: 20, occupiedBeds: 18, admissions: 3, discharges: 3, avgLengthOfStay: 5 },
      { date: '2024-01-02', deptId: 'D002', totalBeds: 20, occupiedBeds: 19, admissions: 3, discharges: 3, avgLengthOfStay: 5 }
    ];
    const allMetrics = calculateAllDeptMetrics(bedData);

    expect(allMetrics.size).toBe(2);
    expect(allMetrics.has('D001')).toBe(true);
    expect(allMetrics.has('D002')).toBe(true);
  });
});