/**
 * 数据转换与清洗工具
 */

import * as fs from 'fs';

/**
 * 解析 CSV 文件
 */
export async function parseCSV(filePath: string): Promise<Record<string, string>[]> {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.trim().split('\n');

  if (lines.length < 2) {
    return [];
  }

  // 解析表头
  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));

  // 解析数据行
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    const row: Record<string, string> = {};

    headers.forEach((header, index) => {
      row[header] = values[index]?.trim().replace(/^"|"$/g, '') || '';
    });

    rows.push(row);
  }

  return rows;
}

/**
 * 解析 CSV 行（处理引号内的逗号）
 */
function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }

  result.push(current);
  return result;
}

/**
 * 生成日期范围内的所有日期
 */
export function generateDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const start = new Date(startDate);
  const end = new Date(endDate);

  const current = new Date(start);
  while (current <= end) {
    dates.push(current.toISOString().split('T')[0]);
    current.setDate(current.getDate() + 1);
  }

  return dates;
}

/**
 * 计算两个日期之间的天数
 */
export function calculateDaysBetween(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = Math.abs(end.getTime() - start.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * 清洗床位状态值
 */
export function normalizeBedStatus(status: string): string {
  const statusMap: Record<string, string> = {
    '占用': 'occupied',
    '空床': 'vacant',
    '空闲': 'vacant',
    '维修': 'maintenance',
    '保养': 'maintenance',
    '预留': 'reserved',
    '预约': 'reserved',
  };

  return statusMap[status] || status;
}

/**
 * 清洗日期格式
 */
export function normalizeDate(dateStr: string): string {
  if (!dateStr) return '';

  // 尝试多种日期格式
  const formats = [
    /^(\d{4})-(\d{1,2})-(\d{1,2})$/,           // YYYY-M-D
    /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/,         // YYYY/M/D
    /^(\d{4})(\d{2})(\d{2})$/,                 // YYYYMMDD
  ];

  for (const format of formats) {
    const match = dateStr.match(format);
    if (match) {
      const [, year, month, day] = match;
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
  }

  return dateStr;
}

/**
 * 验证必填字段
 */
export function validateRequired(value: string | undefined, fieldName: string): void {
  if (value === undefined || value === null || value === '') {
    throw new Error(`缺少必填字段: ${fieldName}`);
  }
}

/**
 * 验证日期格式
 */
export function validateDateFormat(dateStr: string, fieldName: string): void {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(dateStr)) {
    throw new Error(`日期格式错误 (${fieldName}): ${dateStr}，期望格式 YYYY-MM-DD`);
  }
}

/**
 * 处理缺失值
 */
export function handleMissingValue<T>(value: T | undefined | null, defaultValue: T): T {
  return value !== undefined && value !== null ? value : defaultValue;
}

/**
 * 异常值检测
 */
export function detectOutliers(values: number[], threshold: number = 3): number[] {
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
  const stdDev = Math.sqrt(variance);

  const outliers: number[] = [];
  values.forEach((v, i) => {
    if (Math.abs(v - mean) > threshold * stdDev) {
      outliers.push(i);
    }
  });

  return outliers;
}

/**
 * 数据脱敏（患者姓名）
 */
export function maskPatientName(name: string): string {
  if (!name || name.length < 2) return '***';
  return name[0] + '*'.repeat(name.length - 1);
}

/**
 * 计算百分比
 */
export function calculatePercentage(value: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((value / total) * 100 * 100) / 100;
}
