/**
 * 赛季积分引擎单元测试
 */

import {
  calcBaseScore,
  calcRiskScore,
  calcRelegationRisk,
  calculateDeptScore,
  generateLeaderboard,
  calcRelegationZone,
  generateSeasonData,
  generateCurrentSeasonId,
  getCurrentSeasonPeriod,
} from './seasonEngine';

import { QueueOutput } from './queueTheory';

describe('赛季积分引擎', () => {
  describe('calcBaseScore - 基础分计算', () => {
    it('理想占用率85%应得满分40分', () => {
      const score = calcBaseScore(0.85);
      expect(score).toBe(40);
    });

    it('占用率80%应得36分', () => {
      const score = calcBaseScore(0.80);
      expect(score).toBe(36);
    });

    it('占用率90%应得36分', () => {
      const score = calcBaseScore(0.90);
      expect(score).toBe(36);
    });

    it('占用率70%应得28分', () => {
      const score = calcBaseScore(0.70);
      expect(score).toBe(28);
    });

    it('占用率60%应得20分（偏离0.25×80=20）', () => {
      const score = calcBaseScore(0.60);
      expect(score).toBe(20);
    });

    it('占用率50%应得12分（偏离0.35×80=28）', () => {
      const score = calcBaseScore(0.50);
      expect(score).toBe(12);
    });
  });

  describe('calcRiskScore - 保级风险分计算', () => {
    it('占用率85%应得满分20分', () => {
      const score = calcRiskScore(0.85);
      expect(score).toBe(20);
    });

    it('占用率70%-90%区间应得20分', () => {
      expect(calcRiskScore(0.70)).toBe(20);
      expect(calcRiskScore(0.80)).toBe(20);
      expect(calcRiskScore(0.90)).toBe(20);
    });

    it('占用率91%-95%应得10分', () => {
      expect(calcRiskScore(0.91)).toBe(10);
      expect(calcRiskScore(0.93)).toBe(10);
      expect(calcRiskScore(0.95)).toBe(10);
    });

    it('占用率50%应得15分', () => {
      const score = calcRiskScore(0.50);
      expect(score).toBe(15);
    });

    it('占用率30%应得5分', () => {
      const score = calcRiskScore(0.30);
      expect(score).toBe(5);
    });

    it('占用率96%应得19分', () => {
      const score = calcRiskScore(0.96);
      expect(score).toBe(19);
    });
  });

  describe('calcRelegationRisk - 保级预警等级', () => {
    it('总分>=60为安全', () => {
      expect(calcRelegationRisk(60)).toBe('safe');
      expect(calcRelegationRisk(80)).toBe('safe');
    });

    it('总分40-59为关注', () => {
      expect(calcRelegationRisk(40)).toBe('attention');
      expect(calcRelegationRisk(50)).toBe('attention');
      expect(calcRelegationRisk(59)).toBe('attention');
    });

    it('总分<40为危险', () => {
      expect(calcRelegationRisk(39)).toBe('danger');
      expect(calcRelegationRisk(20)).toBe('danger');
      expect(calcRelegationRisk(0)).toBe('danger');
    });
  });

  describe('calculateDeptScore - 单科室积分计算', () => {
    it('正常队列指标应计算正确的积分', () => {
      const queueMetrics: QueueOutput = {
        bedUtilization: 0.85,
        avgTurnoverTime: 7,
        queueLength: 0.5,
        avgWaitingTime: 0.2,
        avgBedsOccupied: 85,
        emptyBedFragmentation: 0.2,
      };

      const score = calculateDeptScore('DEPT001', '内科', queueMetrics);

      expect(score.deptId).toBe('DEPT001');
      expect(score.deptName).toBe('内科');
      expect(score.baseScore).toBe(40);  // 占用率85%得40分
      expect(score.turnoverScore).toBeGreaterThan(0);
      expect(score.riskScore).toBe(20);  // 85%占用率无风险
      expect(score.totalScore).toBe(score.baseScore + score.turnoverScore + score.riskScore);
      expect(score.relegationRisk).toBe('safe');
    });

    it('空队列指标应返回0分', () => {
      const score = calculateDeptScore('DEPT002', '外科', null);

      expect(score.deptId).toBe('DEPT002');
      expect(score.baseScore).toBe(0);
      expect(score.turnoverScore).toBe(0);
      expect(score.totalScore).toBeLessThan(40);
    });
  });

  describe('generateLeaderboard - 积分排行榜', () => {
    it('应按总分降序排列并分配排名', () => {
      const scores = [
        { deptId: 'A', deptName: '科室A', baseScore: 30, turnoverScore: 20, riskScore: 20, totalScore: 70, rank: 0, relegationRisk: 'safe' as const, bedUtilization: 0.8, turnoverEfficiency: 70 },
        { deptId: 'B', deptName: '科室B', baseScore: 20, turnoverScore: 15, riskScore: 10, totalScore: 45, rank: 0, relegationRisk: 'attention' as const, bedUtilization: 0.5, turnoverEfficiency: 50 },
        { deptId: 'C', deptName: '科室C', baseScore: 40, turnoverScore: 30, riskScore: 20, totalScore: 90, rank: 0, relegationRisk: 'safe' as const, bedUtilization: 0.85, turnoverEfficiency: 85 },
      ];

      const leaderboard = generateLeaderboard(scores);

      expect(leaderboard[0].deptId).toBe('C');  // 90分第1
      expect(leaderboard[0].rank).toBe(1);
      expect(leaderboard[1].deptId).toBe('A');  // 70分第2
      expect(leaderboard[1].rank).toBe(2);
      expect(leaderboard[2].deptId).toBe('B');  // 45分第3
      expect(leaderboard[2].rank).toBe(3);
    });
  });

  describe('calcRelegationZone - 保级区计算', () => {
    it('应返回危险等级或最后3名的科室', () => {
      const scores = [
        { deptId: 'A', deptName: '科室A', baseScore: 40, turnoverScore: 30, riskScore: 20, totalScore: 90, rank: 1, relegationRisk: 'safe' as const, bedUtilization: 0.85, turnoverEfficiency: 85 },
        { deptId: 'B', deptName: '科室B', baseScore: 20, turnoverScore: 15, riskScore: 20, totalScore: 55, rank: 2, relegationRisk: 'attention' as const, bedUtilization: 0.7, turnoverEfficiency: 60 },
        { deptId: 'C', deptName: '科室C', baseScore: 10, turnoverScore: 10, riskScore: 5, totalScore: 25, rank: 3, relegationRisk: 'danger' as const, bedUtilization: 0.4, turnoverEfficiency: 30 },
        { deptId: 'D', deptName: '科室D', baseScore: 15, turnoverScore: 12, riskScore: 8, totalScore: 35, rank: 4, relegationRisk: 'danger' as const, bedUtilization: 0.5, turnoverEfficiency: 40 },
      ];

      const relegationZone = calcRelegationZone(scores);

      // C和D都是danger
      expect(relegationZone).toContain('C');
      expect(relegationZone).toContain('D');
      // B虽然是attention但也在最后3名中，应被包含
      expect(relegationZone).toContain('B');
    });
  });

  describe('generateSeasonData - 赛季数据生成', () => {
    it('应生成完整的赛季数据', () => {
      const deptScores = [
        { deptId: 'A', deptName: '科室A', baseScore: 40, turnoverScore: 30, riskScore: 20, totalScore: 90, rank: 1, relegationRisk: 'safe' as const, bedUtilization: 0.85, turnoverEfficiency: 85 },
      ];

      const period = getCurrentSeasonPeriod('weekly');
      const seasonId = generateCurrentSeasonId('weekly');
      const seasonData = generateSeasonData(deptScores, seasonId, period);

      expect(seasonData.seasonId).toBe(seasonId);
      expect(seasonData.period).toEqual(period);
      expect(seasonData.scores).toHaveLength(1);
      expect(seasonData.scores[0].rank).toBe(1);
      expect(seasonData.generatedAt).toBeDefined();
    });
  });

  describe('赛季周期管理', () => {
    it('应生成当前赛季ID（周）', () => {
      const seasonId = generateCurrentSeasonId('weekly');
      expect(seasonId).toMatch(/^\d{4}-\d{2}$/);
    });

    it('应生成当前赛季ID（月）', () => {
      const seasonId = generateCurrentSeasonId('monthly');
      expect(seasonId).toMatch(/^\d{4}-\d{2}$/);
    });

    it('应返回当前赛季周期', () => {
      const period = getCurrentSeasonPeriod('weekly');
      expect(period.startDate).toBeDefined();
      expect(period.endDate).toBeDefined();
      expect(period.periodType).toBe('weekly');
    });

    it('应返回当月赛季周期', () => {
      const period = getCurrentSeasonPeriod('monthly');
      expect(period.periodType).toBe('monthly');
      // 检查日期合理性
      const start = new Date(period.startDate);
      const end = new Date(period.endDate);
      expect(end >= start).toBe(true);
    });
  });
});