/**
 * 科室运营赛季报告单生成器
 * 生成可打印的「科室运营赛季报告单」
 * 报告内容：科室名称+当前赛季积分+积分排名+保级风险等级+床位占用率/周转效率趋势图+积分构成明细+保级预警说明+下赛季建议
 * 输出格式：HTML（可直接打印）+ PDF（通过 pdfkit）
 */

import * as fs from 'fs';
import * as path from 'path';
import PDFDocument from 'pdfkit';
import { DeptScore } from '../engine/seasonEngine';
import { BedDailyData } from '../engine/queueTheory';

export interface ReportData {
  deptId: string;
  deptName: string;
  seasonId: string;
  seasonPeriod: {
    startDate: string;
    endDate: string;
  };
  // 积分数据
  totalScore: number;
  rank: number;
  relegationRisk: 'safe' | 'attention' | 'danger';
  baseScore: number;
  turnoverScore: number;
  riskScore: number;
  // 床位数据
  bedUtilization: number;
  turnoverEfficiency: number;
  avgTurnoverTime: number;
  queueLength: number;
  emptyBedFragmentation: number;
  // 趋势数据（近30天）
  bedUtilizationTrend: number[];  // 百分比
  turnoverTrend: number[];
  // 建议
  suggestions: string[];
}

export interface ReportGeneratorConfig {
  outputDir: string;
  templateDir: string;
  useMockData: boolean;
}

const DEFAULT_CONFIG: ReportGeneratorConfig = {
  outputDir: path.join(process.cwd(), 'data', 'reports'),
  templateDir: path.join(process.cwd(), 'templates'),
  useMockData: true,
};

/**
 * 风险等级颜色映射
 */
function getRiskColor(risk: 'safe' | 'attention' | 'danger'): string {
  switch (risk) {
    case 'safe': return '#52c41a';
    case 'attention': return '#faad14';
    case 'danger': return '#f5222d';
  }
}

/**
 * 风险等级标签
 */
function getRiskLabel(risk: 'safe' | 'attention' | 'danger'): string {
  switch (risk) {
    case 'safe': return '安全区';
    case 'attention': return '关注区';
    case 'danger': return '危险区（保级区）';
  }
}

/**
 * 生成 Markdown 格式的赛季报告单（用于企业微信推送）
 */
export function generateMarkdownReport(data: ReportData): string {
  const riskLabel = getRiskLabel(data.relegationRisk);

  let md = `# 🏥 科室运营赛季报告单\n\n`;
  md += `## ${data.deptName}\n\n`;
  md += `**赛季**: ${data.seasonId}（${data.seasonPeriod.startDate} ~ ${data.seasonPeriod.endDate}）\n\n`;

  md += `---|---\n`;
  md += `**当前积分** | ${data.totalScore} 分\n`;
  md += `**积分排名** | 第 ${data.rank} 名\n`;
  md += `**保级风险** | ${riskLabel}\n`;
  md += `**床位占用率** | ${(data.bedUtilization * 100).toFixed(1)}%\n`;
  md += `**周转效率评分** | ${data.turnoverEfficiency.toFixed(1)} 分\n`;
  md += `---|---\n\n`;

  md += `### 📊 积分构成\n\n`;
  md += `- 基础分（床位使用率）：${data.baseScore} 分\n`;
  md += `- 周转效率分：${data.turnoverScore} 分\n`;
  md += `- 保级风险分：${data.riskScore} 分\n\n`;

  md += `### 📈 关键指标\n\n`;
  md += `- 平均周转时间：${data.avgTurnoverTime.toFixed(1)} 天\n`;
  md += `- 排队长度：${data.queueLength.toFixed(2)} 人\n`;
  md += `- 空床碎片化指数：${data.emptyBedFragmentation.toFixed(2)}\n\n`;

  if (data.suggestions.length > 0) {
    md += `### 💡 下赛季建议\n\n`;
    data.suggestions.forEach((s, i) => {
      md += `${i + 1}. ${s}\n`;
    });
  }

  md += `\n---\n`;
  md += `*本报告单由 Ward-League 系统自动生成*\n`;

  return md;
}

/**
 * 生成 HTML 格式的赛季报告单
 */
export function generateHtmlReport(data: ReportData): string {
  const riskColor = getRiskColor(data.relegationRisk);
  const riskLabel = getRiskLabel(data.relegationRisk);

  // 生成趋势图 SVG
  const utilizationTrendSvg = generateTrendSvg(data.bedUtilizationTrend, '床位占用率趋势', '#1890ff');
  const turnoverTrendSvg = generateTrendSvg(data.turnoverTrend, '周转效率趋势', '#52c41a');

  // 生成分数构成数据
  const scoreTotal = data.baseScore + data.turnoverScore + data.riskScore;
  const basePercent = scoreTotal > 0 ? (data.baseScore / scoreTotal * 100).toFixed(1) : '0';
  const turnoverPercent = scoreTotal > 0 ? (data.turnoverScore / scoreTotal * 100).toFixed(1) : '0';
  const riskPercent = scoreTotal > 0 ? (data.riskScore / scoreTotal * 100).toFixed(1) : '0';

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>科室运营赛季报告单 - ${data.deptName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
      background: #f0f2f5;
      padding: 20px;
    }
    .report-container {
      max-width: 800px;
      margin: 0 auto;
      background: #fff;
      border-radius: 8px;
      box-shadow: 0 2px 12px rgba(0,0,0,0.1);
      overflow: hidden;
    }
    .report-header {
      background: linear-gradient(135deg, #1890ff 0%, #096dd9 100%);
      color: #fff;
      padding: 24px 32px;
    }
    .report-header h1 {
      font-size: 24px;
      margin-bottom: 8px;
    }
    .report-header .season-info {
      font-size: 14px;
      opacity: 0.9;
    }
    .report-body { padding: 24px 32px; }
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 16px;
      margin-bottom: 24px;
    }
    .summary-card {
      background: #fafafa;
      border-radius: 8px;
      padding: 16px;
      text-align: center;
    }
    .summary-card .value {
      font-size: 32px;
      font-weight: bold;
      color: #1890ff;
    }
    .summary-card .label {
      font-size: 14px;
      color: #666;
      margin-top: 4px;
    }
    .risk-badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 4px;
      color: #fff;
      font-size: 14px;
    }
    .section { margin-bottom: 24px; }
    .section-title {
      font-size: 16px;
      font-weight: 600;
      color: #333;
      margin-bottom: 12px;
      padding-left: 12px;
      border-left: 4px solid #1890ff;
    }
    .score-breakdown {
      display: flex;
      gap: 16px;
      margin-bottom: 16px;
    }
    .score-item {
      flex: 1;
      background: #fafafa;
      border-radius: 8px;
      padding: 16px;
      text-align: center;
    }
    .score-item .value { font-size: 24px; font-weight: bold; }
    .score-item .label { font-size: 12px; color: #666; margin-top: 4px; }
    .score-item.base .value { color: #1890ff; }
    .score-item.turnover .value { color: #52c41a; }
    .score-item.risk .value { color: #f5222d; }
    .chart-container {
      background: #fafafa;
      border-radius: 8px;
      padding: 16px;
      margin-bottom: 16px;
    }
    .chart-title {
      font-size: 14px;
      color: #666;
      margin-bottom: 12px;
    }
    .chart-svg { width: 100%; height: 120px; }
    .suggestions {
      background: #fafafa;
      border-radius: 8px;
      padding: 16px;
    }
    .suggestion-item {
      display: flex;
      align-items: flex-start;
      margin-bottom: 12px;
    }
    .suggestion-item:last-child { margin-bottom: 0; }
    .suggestion-num {
      width: 24px;
      height: 24px;
      background: #1890ff;
      color: #fff;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      margin-right: 12px;
      flex-shrink: 0;
    }
    .suggestion-text { font-size: 14px; color: #333; line-height: 1.6; }
    .report-footer {
      background: #fafafa;
      padding: 16px 32px;
      text-align: center;
      font-size: 12px;
      color: #999;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .report-container { box-shadow: none; border: none; }
      .summary-cards { grid-template-columns: repeat(3, 1fr); }
    }
  </style>
</head>
<body>
  <div class="report-container">
    <div class="report-header">
      <h1>🏥 科室运营赛季报告单</h1>
      <div class="season-info">
        ${data.deptName} · ${data.seasonId}（${data.seasonPeriod.startDate} 至 ${data.seasonPeriod.endDate}）
      </div>
    </div>

    <div class="report-body">
      <div class="summary-cards">
        <div class="summary-card">
          <div class="value">${data.totalScore}</div>
          <div class="label">赛季积分</div>
        </div>
        <div class="summary-card">
          <div class="value">第${data.rank}名</div>
          <div class="label">积分排名</div>
        </div>
        <div class="summary-card">
          <div class="value">
            <span class="risk-badge" style="background: ${riskColor}">${riskLabel}</span>
          </div>
          <div class="label">保级风险</div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">📊 积分构成</div>
        <div class="score-breakdown">
          <div class="score-item base">
            <div class="value">${data.baseScore}</div>
            <div class="label">基础分（${basePercent}%）</div>
          </div>
          <div class="score-item turnover">
            <div class="value">${data.turnoverScore}</div>
            <div class="label">周转效率分（${turnoverPercent}%）</div>
          </div>
          <div class="score-item risk">
            <div class="value">${data.riskScore}</div>
            <div class="label">保级风险分（${riskPercent}%）</div>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">📈 关键指标</div>
        <div class="score-breakdown">
          <div class="score-item">
            <div class="value">${(data.bedUtilization * 100).toFixed(1)}%</div>
            <div class="label">床位占用率</div>
          </div>
          <div class="score-item">
            <div class="value">${data.turnoverEfficiency.toFixed(1)}</div>
            <div class="label">周转效率评分</div>
          </div>
          <div class="score-item">
            <div class="value">${data.avgTurnoverTime.toFixed(1)}天</div>
            <div class="label">平均周转时间</div>
          </div>
        </div>
      </div>

      <div class="section">
        <div class="section-title">📉 趋势分析</div>
        <div class="chart-container">
          <div class="chart-title">近30天床位占用率趋势</div>
          <div class="chart-svg">${utilizationTrendSvg}</div>
        </div>
        <div class="chart-container">
          <div class="chart-title">近30天周转效率趋势</div>
          <div class="chart-svg">${turnoverTrendSvg}</div>
        </div>
      </div>

      ${data.suggestions.length > 0 ? `
      <div class="section">
        <div class="section-title">💡 下赛季建议</div>
        <div class="suggestions">
          ${data.suggestions.map((s, i) => `
          <div class="suggestion-item">
            <span class="suggestion-num">${i + 1}</span>
            <span class="suggestion-text">${s}</span>
          </div>
          `).join('')}
        </div>
      </div>
      ` : ''}
    </div>

    <div class="report-footer">
      本报告单由 Ward-League 系统自动生成 · ${new Date().toLocaleString('zh-CN')}
    </div>
  </div>
</body>
</html>`;
}

/**
 * 生成简单的 SVG 折线图
 */
function generateTrendSvg(data: number[], _title: string, color: string): string {
  if (data.length === 0) {
    return `<svg viewBox="0 0 300 100" xmlns="http://www.w3.org/2000/svg">
      <text x="150" y="50" text-anchor="middle" fill="#999" font-size="12">暂无数据</text>
    </svg>`;
  }

  const width = 300;
  const height = 100;
  const padding = 10;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  const maxVal = Math.max(...data, 100);
  const minVal = Math.min(...data, 0);
  const range = maxVal - minVal || 1;

  const points = data.map((val, i) => {
    const x = padding + (i / (data.length - 1 || 1)) * chartWidth;
    const y = padding + chartHeight - ((val - minVal) / range) * chartHeight;
    return `${x},${y}`;
  }).join(' ');

  const areaPoints = `${padding},${height - padding} ${points} ${width - padding},${height - padding}`;

  return `<svg viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="gradient-${color.slice(1)}" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" style="stop-color:${color};stop-opacity:0.3"/>
        <stop offset="100%" style="stop-color:${color};stop-opacity:0.05"/>
      </linearGradient>
    </defs>
    <polygon points="${areaPoints}" fill="url(#gradient-${color.slice(1)})" />
    <polyline points="${points}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${data.map((val, i) => {
      const x = padding + (i / (data.length - 1 || 1)) * chartWidth;
      const y = padding + chartHeight - ((val - minVal) / range) * chartHeight;
      return `<circle cx="${x}" cy="${y}" r="3" fill="${color}"/>`;
    }).join('')}
  </svg>`;
}

/**
 * 生成 PDF 格式的赛季报告单
 */
export async function generatePdfReport(data: ReportData, outputPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    try {
      // 确保目录存在
      const dir = path.dirname(outputPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const doc = new PDFDocument({ size: 'A4', layout: 'portrait', margin: 50 });
      const stream = fs.createWriteStream(outputPath);

      doc.pipe(stream);

      // 标题
      doc.fontSize(20).fillColor('#1890ff').text('科室运营赛季报告单', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(12).fillColor('#333').text(`${data.deptName} · ${data.seasonId}`, { align: 'center' });
      doc.fontSize(10).fillColor('#666').text(`${data.seasonPeriod.startDate} 至 ${data.seasonPeriod.endDate}`, { align: 'center' });
      doc.moveDown(2);

      // 汇总卡片
      const cardWidth = 160;
      const cardHeight = 70;
      const cardY = doc.y;
      const cardGap = 10;

      // 积分卡片
      doc.rect(doc.page.margins.left, cardY, cardWidth, cardHeight).fill('#fafafa');
      doc.fontSize(24).fillColor('#1890ff').text(`${data.totalScore}`, doc.page.margins.left + 10, cardY + 15);
      doc.fontSize(10).fillColor('#666').text('赛季积分', doc.page.margins.left + 10, cardY + 45);

      // 排名卡片
      doc.rect(doc.page.margins.left + cardWidth + cardGap, cardY, cardWidth, cardHeight).fill('#fafafa');
      doc.fontSize(24).fillColor('#1890ff').text(`第${data.rank}名`, doc.page.margins.left + cardWidth + cardGap + 10, cardY + 15);
      doc.fontSize(10).fillColor('#666').text('积分排名', doc.page.margins.left + cardWidth + cardGap + 10, cardY + 45);

      // 风险卡片
      const riskColor = getRiskColor(data.relegationRisk);
      doc.rect(doc.page.margins.left + (cardWidth + cardGap) * 2, cardY, cardWidth, cardHeight).fill('#fafafa');
      doc.fontSize(14).fillColor(riskColor).text(getRiskLabel(data.relegationRisk), doc.page.margins.left + (cardWidth + cardGap) * 2 + 10, cardY + 25);
      doc.fontSize(10).fillColor('#666').text('保级风险', doc.page.margins.left + (cardWidth + cardGap) * 2 + 10, cardY + 45);

      doc.moveDown(3);

      // 积分构成
      doc.fontSize(14).fillColor('#333').text('积分构成', { underline: true });
      doc.moveDown(0.5);

      const scoreY = doc.y;
      const scoreWidth = 170;

      doc.rect(doc.page.margins.left, scoreY, scoreWidth, 50).fill('#e6f7ff');
      doc.fontSize(20).fillColor('#1890ff').text(`${data.baseScore}`, doc.page.margins.left + 10, scoreY + 10);
      doc.fontSize(9).fillColor('#666').text('基础分', doc.page.margins.left + 10, scoreY + 35);

      doc.rect(doc.page.margins.left + scoreWidth + 5, scoreY, scoreWidth, 50).fill('#f6ffed');
      doc.fontSize(20).fillColor('#52c41a').text(`${data.turnoverScore}`, doc.page.margins.left + scoreWidth + 15, scoreY + 10);
      doc.fontSize(9).fillColor('#666').text('周转效率分', doc.page.margins.left + scoreWidth + 15, scoreY + 35);

      doc.rect(doc.page.margins.left + (scoreWidth + 5) * 2, scoreY, scoreWidth, 50).fill('#fff1f0');
      doc.fontSize(20).fillColor('#f5222d').text(`${data.riskScore}`, doc.page.margins.left + (scoreWidth + 5) * 2 + 10, scoreY + 10);
      doc.fontSize(9).fillColor('#666').text('保级风险分', doc.page.margins.left + (scoreWidth + 5) * 2 + 10, scoreY + 35);

      doc.moveDown(2);

      // 关键指标
      doc.fontSize(14).fillColor('#333').text('关键指标', { underline: true });
      doc.moveDown(0.5);

      const metricsData = [
        ['床位占用率', `${(data.bedUtilization * 100).toFixed(1)}%`],
        ['周转效率评分', data.turnoverEfficiency.toFixed(1)],
        ['平均周转时间', `${data.avgTurnoverTime.toFixed(1)} 天`],
        ['排队长度', data.queueLength.toFixed(2)],
        ['空床碎片化', data.emptyBedFragmentation.toFixed(2)],
      ];

      metricsData.forEach(([label, value]) => {
        doc.fontSize(11).fillColor('#666').text(`${label}:`, doc.page.margins.left, doc.y);
        doc.fillColor('#333').text(value, doc.page.margins.left + 80, doc.y);
        doc.moveDown(0.5);
      });

      doc.moveDown(1);

      // 建议
      if (data.suggestions.length > 0) {
        doc.fontSize(14).fillColor('#333').text('下赛季建议', { underline: true });
        doc.moveDown(0.5);

        data.suggestions.forEach((s, i) => {
          doc.fontSize(11).fillColor('#333').text(`${i + 1}. ${s}`);
          doc.moveDown(0.4);
        });
      }

      // 页脚
      doc.moveDown(2);
      doc.fontSize(9).fillColor('#999').text(
        `本报告单由 Ward-League 系统自动生成 · ${new Date().toLocaleString('zh-CN')}`,
        { align: 'center' }
      );

      doc.end();

      stream.on('finish', resolve);
      stream.on('error', reject);
    } catch (error) {
      reject(error);
    }
  });
}

/**
 * 生成建议
 */
export function generateSuggestions(data: ReportData): string[] {
  const suggestions: string[] = [];

  if (data.bedUtilization < 0.6) {
    suggestions.push('床位占用率偏低，建议分析患者来源，加强与急诊、门诊的协作，提高入院转化率');
  } else if (data.bedUtilization > 0.95) {
    suggestions.push('床位占用率过高，存在医疗安全隐患，建议加快周转或扩展床位');
  }

  if (data.queueLength > 2) {
    suggestions.push('排队患者较多，建议优化入院流程，分析瓶颈环节，提高床位周转效率');
  }

  if (data.emptyBedFragmentation > 0.5) {
    suggestions.push('空床分布碎片化严重，建议加强床位集中管理，提高床位调配效率');
  }

  if (data.turnoverEfficiency < 60) {
    suggestions.push('周转效率偏低，建议关注平均住院日，优化诊疗路径，缩短非必要住院时长');
  }

  if (data.relegationRisk === 'danger') {
    suggestions.push('当前处于保级危险区，建议立即分析积分短板，制定专项提升计划');
  } else if (data.relegationRisk === 'attention') {
    suggestions.push('当前处于关注区，建议持续监控关键指标，防止滑入保级区');
  }

  if (suggestions.length === 0) {
    suggestions.push('各项指标表现良好，建议保持当前运营策略，持续优化');
  }

  return suggestions;
}

/**
 * 主报告生成函数
 */
export async function generateReport(
  deptScore: DeptScore,
  bedData: BedDailyData[],
  seasonId: string,
  seasonPeriod: { startDate: string; endDate: string },
  config: Partial<ReportGeneratorConfig> = {}
): Promise<{ markdown: string; html: string; pdfPath: string }> {
  const fullConfig = { ...DEFAULT_CONFIG, ...config };

  // 计算趋势数据
  const deptBedData = bedData.filter(d => d.deptId === deptScore.deptId);
  const bedUtilizationTrend = deptBedData.map(d =>
    d.totalBeds > 0 ? (d.occupiedBeds / d.totalBeds) * 100 : 0
  );
  const turnoverTrend = deptBedData.map(d => d.avgLengthOfStay > 0 ? Math.min(100, 100 / d.avgLengthOfStay) : 0);

  // 生成建议
  const suggestions = generateSuggestions({
    deptId: deptScore.deptId,
    deptName: deptScore.deptName,
    seasonId,
    seasonPeriod,
    totalScore: deptScore.totalScore,
    rank: deptScore.rank,
    relegationRisk: deptScore.relegationRisk,
    baseScore: deptScore.baseScore,
    turnoverScore: deptScore.turnoverScore,
    riskScore: deptScore.riskScore,
    bedUtilization: deptScore.bedUtilization,
    turnoverEfficiency: deptScore.turnoverEfficiency,
    avgTurnoverTime: deptScore.turnoverEfficiency / 10, // 估算
    queueLength: 0.5, // 简化
    emptyBedFragmentation: 0.3, // 简化
    bedUtilizationTrend,
    turnoverTrend,
    suggestions: [],
  });

  // 构建报告数据
  const reportData: ReportData = {
    deptId: deptScore.deptId,
    deptName: deptScore.deptName,
    seasonId,
    seasonPeriod,
    totalScore: deptScore.totalScore,
    rank: deptScore.rank,
    relegationRisk: deptScore.relegationRisk,
    baseScore: deptScore.baseScore,
    turnoverScore: deptScore.turnoverScore,
    riskScore: deptScore.riskScore,
    bedUtilization: deptScore.bedUtilization,
    turnoverEfficiency: deptScore.turnoverEfficiency,
    avgTurnoverTime: 5.0, // 简化默认值
    queueLength: 0.5,
    emptyBedFragmentation: 0.3,
    bedUtilizationTrend,
    turnoverTrend,
    suggestions,
  };

  // 生成各格式报告
  const markdown = generateMarkdownReport(reportData);
  const html = generateHtmlReport(reportData);

  // 生成 PDF
  const pdfFileName = `report-${deptScore.deptId}-${seasonId}.pdf`;
  const pdfPath = path.join(fullConfig.outputDir, pdfFileName);

  if (!fs.existsSync(fullConfig.outputDir)) {
    fs.mkdirSync(fullConfig.outputDir, { recursive: true });
  }

  await generatePdfReport(reportData, pdfPath);

  return { markdown, html, pdfPath };
}

export default {
  generateReport,
  generateMarkdownReport,
  generateHtmlReport,
  generatePdfReport,
  generateSuggestions,
};