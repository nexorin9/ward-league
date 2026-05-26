/**
 * 手术数据采集接口
 * 从手术麻醉系统 API 或 CSV/JSON 文件读取手术接台记录
 */

import * as fs from 'fs';
import * as path from 'path';
import { SurgeryRecord, SurgeryQueryParams, TurnoverMetric, SurgerySchedule } from '../types/surgery';

const DATA_DIR = path.join(__dirname, '../../data');

export interface SurgeryConfig {
  apiUrl?: string;
  apiKey?: string;
  useLocalData: boolean;
}

export class SurgeryCollector {
  constructor(_config: Partial<SurgeryConfig> = {}) {
    // Configuration stored for future use when real API is integrated
  }

  /**
   * 获取手术记录
   */
  async getSurgeryRecords(params: SurgeryQueryParams): Promise<SurgeryRecord[]> {
    return collectSurgeryData(params);
  }
}

/**
 * 从 CSV 文件加载手术数据
 */
function loadFromCSV(filePath: string): SurgeryRecord[] {
  const records: SurgeryRecord[] = [];

  if (!fs.existsSync(filePath)) {
    console.warn(`CSV file not found: ${filePath}`);
    return records;
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.trim().split('\n');

  if (lines.length < 2) {
    return records;
  }

  // 跳过表头
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const parts = line.split(',');
    if (parts.length < 14) {
      console.warn(`Invalid line at ${i}: ${line}`);
      continue;
    }

    try {
      const record: SurgeryRecord = {
        surgeryId: parts[0].trim(),
        deptId: parts[1].trim(),
        deptName: parts[2].trim(),
        patientId: parts[3].trim(),
        patientName: parts[4].trim(),
        surgeryName: parts[5].trim(),
        surgeonId: parts[6].trim(),
        surgeonName: parts[7].trim(),
        operatingRoom: parts[8].trim(),
        plannedStartTime: parts[9].trim(),
        plannedEndTime: parts[10].trim(),
        actualStartTime: parts[11].trim() || undefined,
        actualEndTime: parts[12].trim() || undefined,
        turnoverInterval: parts[13].trim() ? parseInt(parts[13].trim(), 10) : undefined,
        status: (parts[14].trim() as SurgeryRecord['status']) || 'scheduled',
        surgeryType: (parts[15].trim() as 'emergency' | 'elective') || 'elective',
        remark: parts[16]?.trim() || undefined,
      };

      // 验证必需字段
      if (!record.surgeryId || !record.deptId || !record.plannedStartTime) {
        console.warn(`Missing required fields at line ${i}`);
        continue;
      }

      records.push(record);
    } catch (err) {
      console.warn(`Failed to parse line ${i}: ${err}`);
    }
  }

  return records;
}

/**
 * 从 JSON 文件加载手术数据
 */
function loadFromJSON(filePath: string): SurgeryRecord[] {
  if (!fs.existsSync(filePath)) {
    console.warn(`JSON file not found: ${filePath}`);
    return [];
  }

  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(content);
    return Array.isArray(data) ? data : [];
  } catch (err) {
    console.warn(`Failed to load JSON from ${filePath}: ${err}`);
    return [];
  }
}

/**
 * 采集手术数据
 * @param params 查询参数
 * @returns 手术记录数组
 */
export async function collectSurgeryData(params: SurgeryQueryParams): Promise<SurgeryRecord[]> {
  const { startDate, endDate, deptId, operatingRoom, surgeonId, status } = params;

  // 优先从 CSV 加载，若无则尝试 JSON
  const csvPath = path.join(DATA_DIR, 'sample-surgery-data.csv');
  const jsonPath = path.join(DATA_DIR, 'sample-surgery-data.json');

  let records: SurgeryRecord[] = [];

  if (fs.existsSync(csvPath)) {
    records = loadFromCSV(csvPath);
  } else if (fs.existsSync(jsonPath)) {
    records = loadFromJSON(jsonPath);
  } else {
    // 无真实接口时返回模拟数据
    console.warn('No real surgery data source, using mock data');
    records = generateMockData();
  }

  // 过滤
  return records.filter((record) => {
    // 日期过滤
    if (record.plannedStartTime < startDate || record.plannedStartTime > endDate) {
      return false;
    }

    // 科室过滤
    if (deptId && record.deptId !== deptId) {
      return false;
    }

    // 手术室过滤
    if (operatingRoom && record.operatingRoom !== operatingRoom) {
      return false;
    }

    // 主刀医生过滤
    if (surgeonId && record.surgeonId !== surgeonId) {
      return false;
    }

    // 状态过滤
    if (status && record.status !== status) {
      return false;
    }

    return true;
  });
}

/**
 * 生成模拟手术数据（当无真实数据源时）
 */
function generateMockData(): SurgeryRecord[] {
  const records: SurgeryRecord[] = [];
  const departments = [
    { id: 'D001', name: '骨科' },
    { id: 'D002', name: '普外科' },
    { id: 'D003', name: '神经外科' },
    { id: 'D004', name: '泌尿外科' },
    { id: 'D005', name: '心外科' },
    { id: 'D006', name: '胸外科' },
    { id: 'D007', name: '烧伤科' },
    { id: 'D008', name: '妇科' },
    { id: 'D009', name: '眼科' },
    { id: 'D010', name: '耳鼻喉科' },
  ];

  const surgeons = [
    { id: 'S001', name: '张主任' },
    { id: 'S002', name: '王教授' },
    { id: 'S003', name: '李医生' },
    { id: 'S004', name: '赵医生' },
  ];

  const surgeries = ['阑尾切除术', '胆囊切除术', '骨折复位术', '疝气修补术', '结肠切除术'];
  const operatingRooms = ['OR1', 'OR2', 'OR3', 'OR4', 'OR5'];

  // 生成 30 天数据
  for (let day = 0; day < 30; day++) {
    const date = new Date(2024, 0, 1 + day);
    const dateStr = date.toISOString().split('T')[0];

    // 每天每科室 2-5 台手术
    for (const dept of departments) {
      const numSurgeries = 2 + Math.floor(Math.random() * 4);

      for (let s = 0; s < numSurgeries; s++) {
        const startHour = 8 + s * 2;
        const plannedStart = `${dateStr} ${String(startHour).padStart(2, '0')}:00:00`;
        const plannedEnd = `${dateStr} ${String(startHour + 1).padStart(2, '0')}:30:00`;

        const surgeon = surgeons[Math.floor(Math.random() * surgeons.length)];
        const surgery = surgeries[Math.floor(Math.random() * surgeries.length)];
        const room = operatingRooms[Math.floor(Math.random() * operatingRooms.length)];

        // 80% 正常完成，10% 取消，10% 推迟
        const rand = Math.random();
        let status: SurgeryRecord['status'] = 'completed';
        if (rand > 0.9) status = 'cancelled';
        else if (rand > 0.8) status = 'postponed';

        const record: SurgeryRecord = {
          surgeryId: `SUR-${dateStr.replace(/-/g, '')}-${dept.id}-${String(s + 1).padStart(2, '0')}`,
          deptId: dept.id,
          deptName: dept.name,
          patientId: `P${String(1000 + Math.floor(Math.random() * 9000))}`,
          patientName: `患者${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`,
          surgeryName: surgery,
          surgeonId: surgeon.id,
          surgeonName: surgeon.name,
          operatingRoom: room,
          plannedStartTime: plannedStart,
          plannedEndTime: plannedEnd,
          actualStartTime: status === 'completed' ? plannedStart : undefined,
          actualEndTime: status === 'completed' ? plannedEnd : undefined,
          turnoverInterval: 15 + Math.floor(Math.random() * 30), // 15-45 分钟接台间隔
          status,
          surgeryType: day < 5 ? 'emergency' : 'elective',
        };

        records.push(record);
      }
    }
  }

  return records;
}

/**
 * 从日期时间字符串中提取日期部分
 * 支持 '2024-01-01T08:00:00' 和 '2024-01-01 08:00:00' 两种格式
 */
function extractDate(dt: string): string {
  if (dt.includes('T')) {
    return dt.split('T')[0];
  }
  return dt.split(' ')[0];
}

/**
 * 计算接台指标
 */
export function calculateTurnoverMetrics(records: SurgeryRecord[]): TurnoverMetric[] {
  const metricsByDeptAndRoom: Map<string, TurnoverMetric> = new Map();

  for (const record of records) {
    if (record.status !== 'completed' || !record.turnoverInterval) {
      continue;
    }

    const dateStr = extractDate(record.plannedStartTime);
    const key = `${record.deptId}-${record.operatingRoom}-${dateStr}`;
    const existing = metricsByDeptAndRoom.get(key);

    if (existing) {
      existing.totalSurgeries += 1;
      existing.averageTurnoverInterval =
        (existing.averageTurnoverInterval * (existing.totalSurgeries - 1) + record.turnoverInterval) /
        existing.totalSurgeries;
      existing.maxTurnoverInterval = Math.max(existing.maxTurnoverInterval, record.turnoverInterval);
      existing.minTurnoverInterval = Math.min(existing.minTurnoverInterval, record.turnoverInterval);
    } else {
      metricsByDeptAndRoom.set(key, {
        date: record.plannedStartTime.split('T')[0],
        deptId: record.deptId,
        deptName: record.deptName,
        operatingRoom: record.operatingRoom,
        totalSurgeries: 1,
        averageTurnoverInterval: record.turnoverInterval,
        maxTurnoverInterval: record.turnoverInterval,
        minTurnoverInterval: record.turnoverInterval,
        utilizationRate: 0, // 待后续计算
        delayedSurgeries: 0,
      });
    }
  }

  return Array.from(metricsByDeptAndRoom.values());
}

/**
 * 计算手术安排表
 */
export function calculateSurgerySchedule(records: SurgeryRecord[]): SurgerySchedule[] {
  const schedulesByDateAndRoom: Map<string, SurgerySchedule> = new Map();

  for (const record of records) {
    const dateStr = extractDate(record.plannedStartTime);
    const key = `${dateStr}-${record.operatingRoom}`;
    const existing = schedulesByDateAndRoom.get(key);

    if (existing) {
      existing.totalSurgeries += 1;
      if (record.status === 'completed') existing.completedSurgeries += 1;
      else if (record.status === 'in_progress') existing.inProgressSurgeries += 1;
      else if (record.status === 'cancelled') existing.cancelledSurgeries += 1;
      else if (record.status === 'postponed') existing.postponedSurgeries += 1;
    } else {
      schedulesByDateAndRoom.set(key, {
        date: record.plannedStartTime.split('T')[0],
        operatingRoom: record.operatingRoom,
        deptId: record.deptId,
        deptName: record.deptName,
        totalSurgeries: 1,
        completedSurgeries: record.status === 'completed' ? 1 : 0,
        inProgressSurgeries: record.status === 'in_progress' ? 1 : 0,
        cancelledSurgeries: record.status === 'cancelled' ? 1 : 0,
        postponedSurgeries: record.status === 'postponed' ? 1 : 0,
        averageTurnoverInterval: 0,
      });
    }
  }

  return Array.from(schedulesByDateAndRoom.values());
}

/**
 * 获取手术数据（同步版本，用于 CLI）
 */
export function getSurgeryDataSync(params: SurgeryQueryParams): SurgeryRecord[] {
  const csvPath = path.join(DATA_DIR, 'sample-surgery-data.csv');
  const jsonPath = path.join(DATA_DIR, 'sample-surgery-data.json');

  let records: SurgeryRecord[] = [];

  if (fs.existsSync(csvPath)) {
    records = loadFromCSV(csvPath);
  } else if (fs.existsSync(jsonPath)) {
    records = loadFromJSON(jsonPath);
  } else {
    records = generateMockData();
  }

  // 过滤
  return records.filter((record) => {
    if (record.plannedStartTime < params.startDate || record.plannedStartTime > params.endDate) {
      return false;
    }
    if (params.deptId && record.deptId !== params.deptId) {
      return false;
    }
    if (params.operatingRoom && record.operatingRoom !== params.operatingRoom) {
      return false;
    }
    if (params.surgeonId && record.surgeonId !== params.surgeonId) {
      return false;
    }
    if (params.status && record.status !== params.status) {
      return false;
    }
    return true;
  });
}