/**
 * 报告生成器单元测试
 */

import {
  generateMarkdownReport,
  generateHtmlReport,
  generateSuggestions,
  ReportData,
} from './reportGenerator';

describe('reportGenerator', () => {
  const mockReportData: ReportData = {
    deptId: 'D001',
    deptName: '心内科',
    seasonId: '2026-22',
    seasonPeriod: {
      startDate: '2026-05-26',
      endDate: '2026-06-01',
    },
    totalScore: 78,
    rank: 3,
    relegationRisk: 'safe',
    baseScore: 32,
    turnoverScore: 31,
    riskScore: 15,
    bedUtilization: 0.85,
    turnoverEfficiency: 75,
    avgTurnoverTime: 5.2,
    queueLength: 0.8,
    emptyBedFragmentation: 0.25,
    bedUtilizationTrend: [82, 85, 83, 86, 88, 85, 84],
    turnoverTrend: [72, 75, 73, 76, 78, 75, 74],
    suggestions: [],
  };

  describe('generateMarkdownReport', () => {
    it('should generate markdown report with correct structure', () => {
      const md = generateMarkdownReport(mockReportData);

      expect(md).toContain('科室运营赛季报告单');
      expect(md).toContain('心内科');
      expect(md).toContain('2026-22');
      expect(md).toContain('78 分');
      expect(md).toContain('第 3 名');
      expect(md).toContain('安全区');
      expect(md).toContain('85.0%');
    });

    it('should include score breakdown', () => {
      const md = generateMarkdownReport(mockReportData);

      expect(md).toContain('基础分（床位使用率）：32 分');
      expect(md).toContain('周转效率分：31 分');
      expect(md).toContain('保级风险分：15 分');
    });
  });

  describe('generateHtmlReport', () => {
    it('should generate valid HTML', () => {
      const html = generateHtmlReport(mockReportData);

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('科室运营赛季报告单');
      expect(html).toContain('心内科');
    });

    it('should include CSS styles', () => {
      const html = generateHtmlReport(mockReportData);

      expect(html).toContain('.report-container');
      expect(html).toContain('.summary-cards');
      expect(html).toContain('@media print');
    });

    it('should render risk badge with correct color', () => {
      const html = generateHtmlReport(mockReportData);

      expect(html).toContain('#52c41a'); // safe color
      expect(html).toContain('安全区');
    });
  });

  describe('generateSuggestions', () => {
    it('should generate suggestions for low utilization', () => {
      const data = { ...mockReportData, bedUtilization: 0.5 };
      const suggestions = generateSuggestions(data);

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions.some(s => s.includes('偏低'))).toBe(true);
    });

    it('should generate suggestions for high utilization', () => {
      const data = { ...mockReportData, bedUtilization: 0.98 };
      const suggestions = generateSuggestions(data);

      expect(suggestions.some(s => s.includes('过高'))).toBe(true);
    });

    it('should generate suggestions for danger zone', () => {
      const data = { ...mockReportData, relegationRisk: 'danger' as const };
      const suggestions = generateSuggestions(data);

      expect(suggestions.some(s => s.includes('保级危险区'))).toBe(true);
    });

    it('should return default suggestion when all metrics are good', () => {
      const data = {
        ...mockReportData,
        bedUtilization: 0.85,
        queueLength: 0.1,
        emptyBedFragmentation: 0.1,
        turnoverEfficiency: 90,
        relegationRisk: 'safe' as const,
      };
      const suggestions = generateSuggestions(data);

      expect(suggestions.some(s => s.includes('表现良好'))).toBe(true);
    });
  });
});