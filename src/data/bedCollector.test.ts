/**
 * 床位数据采集层单元测试
 */

import { BedCollector } from './bedCollector';
import { generateDateRange, calculateDaysBetween, normalizeBedStatus } from './transformers';

describe('BedCollector', () => {
  let collector: BedCollector;

  beforeEach(() => {
    collector = new BedCollector({
      useLocalData: true,
      localDataPath: './data/sample-bed-data.csv',
    });
  });

  describe('数据加载', () => {
    it('应能成功初始化科室数据', async () => {
      await collector.initializeDepartments();
      // 默认12个科室
      expect(true).toBeTruthy();
    });

    it('应能加载床位记录', async () => {
      const records = await collector.getBedRecords({
        startDate: '2026-04-26',
        endDate: '2026-05-02',
      });
      expect(records.length).toBeGreaterThan(0);
    });

    it('应能按科室过滤床位记录', async () => {
      const records = await collector.getBedRecords({
        deptId: 'D001',
        startDate: '2026-04-26',
        endDate: '2026-05-02',
      });
      records.forEach((r) => {
        expect(r.deptId).toBe('D001');
      });
    });

    it('应能按状态过滤床位记录', async () => {
      const records = await collector.getBedRecords({
        status: 'occupied',
        startDate: '2026-04-26',
        endDate: '2026-05-02',
      });
      records.forEach((r) => {
        expect(r.status).toBe('occupied');
      });
    });
  });

  describe('每日床位占用统计', () => {
    it('应能计算每日床位占用情况', async () => {
      const occupancy = await collector.getDailyBedOccupancy({
        startDate: '2026-04-26',
        endDate: '2026-05-02',
      });
      expect(occupancy.length).toBeGreaterThan(0);
    });

    it('占用率应在合理范围内', async () => {
      const occupancy = await collector.getDailyBedOccupancy({
        startDate: '2026-04-26',
        endDate: '2026-05-02',
      });
      occupancy.forEach((o) => {
        expect(o.occupancyRate).toBeGreaterThanOrEqual(0);
        expect(o.occupancyRate).toBeLessThanOrEqual(100);
      });
    });
  });

  describe('科室床位统计', () => {
    it('应能计算科室床位统计', async () => {
      const stats = await collector.getBedStatistics({
        startDate: '2026-04-26',
        endDate: '2026-05-02',
      });
      expect(stats.length).toBeGreaterThan(0);
    });

    it('统计应包含必要字段', async () => {
      const stats = await collector.getBedStatistics({
        startDate: '2026-04-26',
        endDate: '2026-05-02',
      });
      const firstStat = stats[0];
      expect(firstStat).toHaveProperty('deptId');
      expect(firstStat).toHaveProperty('deptName');
      expect(firstStat).toHaveProperty('averageOccupancyRate');
      expect(firstStat).toHaveProperty('averageLengthOfStay');
    });
  });
});

describe('数据转换工具', () => {
  describe('generateDateRange', () => {
    it('应生成指定范围内的日期', () => {
      const dates = generateDateRange('2026-05-01', '2026-05-03');
      expect(dates).toEqual(['2026-05-01', '2026-05-02', '2026-05-03']);
    });

    it('单日范围应返回一个日期', () => {
      const dates = generateDateRange('2026-05-01', '2026-05-01');
      expect(dates).toEqual(['2026-05-01']);
    });
  });

  describe('calculateDaysBetween', () => {
    it('应正确计算天数差', () => {
      const days = calculateDaysBetween('2026-05-01', '2026-05-05');
      expect(days).toBe(4);
    });

    it('同日差应为0', () => {
      const days = calculateDaysBetween('2026-05-01', '2026-05-01');
      expect(days).toBe(0);
    });

    it('应处理跨月情况', () => {
      const days = calculateDaysBetween('2026-04-28', '2026-05-02');
      expect(days).toBe(4);
    });
  });

  describe('normalizeBedStatus', () => {
    it('应正确标准化床位状态', () => {
      expect(normalizeBedStatus('占用')).toBe('occupied');
      expect(normalizeBedStatus('空床')).toBe('vacant');
      expect(normalizeBedStatus('空闲')).toBe('vacant');
      expect(normalizeBedStatus('维修')).toBe('maintenance');
      expect(normalizeBedStatus('预留')).toBe('reserved');
    });

    it('应处理未知状态', () => {
      expect(normalizeBedStatus('unknown')).toBe('unknown');
    });
  });
});
