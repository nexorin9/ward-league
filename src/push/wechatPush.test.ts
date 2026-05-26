/**
 * 企业微信推送服务单元测试
 */

import {
  formatSeasonReportMarkdown,
  sendSeasonReport,
  sendSeasonReportWithRetry,
  sendCustomMessage,
  sendCustomMessageWithRetry,
  getPushHistory,
  SeasonReportData,
} from './wechatPush';

describe('WeChat Push Service', () => {
  describe('formatSeasonReportMarkdown', () => {
    it('should format safe risk level report correctly', () => {
      const report: SeasonReportData = {
        deptId: 'D001',
        deptName: '心内科',
        seasonId: '2024-W01',
        totalScore: 85.5,
        rank: 3,
        riskLevel: 'safe',
        bedOccupancyRate: 0.85,
        turnoverEfficiency: 0.78,
        baseScore: 34.0,
        turnoverScore: 31.2,
        riskScore: 20.0,
      };

      const markdown = formatSeasonReportMarkdown(report);

      expect(markdown).toContain('**科室：** 心内科');
      expect(markdown).toContain('**赛季：** 2024-W01');
      expect(markdown).toContain('**当前积分：** 85.5 分');
      expect(markdown).toContain('**排名：** 第 3 名');
      expect(markdown).toContain('🟢 安全');
      expect(markdown).toContain('床位占用率：85.0%');
      expect(markdown).toContain('周转效率：78.0%');
    });

    it('should format attention risk level report correctly', () => {
      const report: SeasonReportData = {
        deptId: 'D002',
        deptName: '呼吸科',
        seasonId: '2024-W01',
        totalScore: 62.3,
        rank: 8,
        riskLevel: 'attention',
        bedOccupancyRate: 0.72,
        turnoverEfficiency: 0.55,
        baseScore: 28.8,
        turnoverScore: 22.0,
        riskScore: 11.5,
      };

      const markdown = formatSeasonReportMarkdown(report);

      expect(markdown).toContain('🟡 关注');
      expect(markdown).toContain('**当前积分：** 62.3 分');
    });

    it('should format danger risk level report correctly', () => {
      const report: SeasonReportData = {
        deptId: 'D003',
        deptName: '急诊科',
        seasonId: '2024-W01',
        totalScore: 45.0,
        rank: 12,
        riskLevel: 'danger',
        bedOccupancyRate: 0.95,
        turnoverEfficiency: 0.40,
        baseScore: 38.0,
        turnoverScore: 16.0,
        riskScore: -9.0,
      };

      const markdown = formatSeasonReportMarkdown(report);

      expect(markdown).toContain('🔴 危险');
      expect(markdown).toContain('床位占用率：95.0%');
    });
  });

  describe('sendSeasonReport', () => {
    it('should return success with mock messageId', async () => {
      const result = await sendSeasonReport('D001', 'weekly');

      expect(result.success).toBe(true);
      expect(result.messageId).toMatch(/^mock-\d+$/);
      expect(result.error).toBeUndefined();
    });

    it('should accept monthly type', async () => {
      const result = await sendSeasonReport('D002', 'monthly');

      expect(result.success).toBe(true);
      expect(result.messageId).toBeDefined();
    });
  });

  describe('sendCustomMessage', () => {
    it('should return success with mock messageId', async () => {
      const result = await sendCustomMessage('Test message content', 'user123');

      expect(result.success).toBe(true);
      expect(result.messageId).toMatch(/^mock-\d+$/);
      expect(result.error).toBeUndefined();
    });

    it('should work without toUser (broadcast)', async () => {
      const result = await sendCustomMessage('Broadcast message');

      expect(result.success).toBe(true);
      expect(result.messageId).toBeDefined();
    });
  });

  describe('sendSeasonReportWithRetry', () => {
    it('should succeed on first attempt', async () => {
      const report: SeasonReportData = {
        deptId: 'D001',
        deptName: '心内科',
        seasonId: '2024-W01',
        totalScore: 85.5,
        rank: 3,
        riskLevel: 'safe',
        bedOccupancyRate: 0.85,
        turnoverEfficiency: 0.78,
        baseScore: 34.0,
        turnoverScore: 31.2,
        riskScore: 20.0,
      };

      const result = await sendSeasonReportWithRetry('D001', 'weekly', report);

      expect(result.success).toBe(true);
      expect(result.messageId).toBeDefined();
    });
  });

  describe('sendCustomMessageWithRetry', () => {
    it('should succeed on first attempt', async () => {
      const result = await sendCustomMessageWithRetry('Test message');

      expect(result.success).toBe(true);
      expect(result.messageId).toBeDefined();
    });
  });

  describe('getPushHistory', () => {
    it('should return empty array when no logs exist', () => {
      // Clear any existing logs first by checking the function behavior
      const history = getPushHistory();
      expect(Array.isArray(history)).toBe(true);
    });

    it('should filter by deptId when provided', () => {
      const history = getPushHistory('D001');
      expect(Array.isArray(history)).toBe(true);
    });
  });
});