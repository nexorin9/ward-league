/**
 * 床位数据采集层
 * 从 HIS API 或 CSV/JSON 文件读取床位占用数据
 */

import * as fs from 'fs';
import * as path from 'path';
import { BedRecord, BedOccupancy, BedStatistics, BedQueryParams, BedStatus } from '../types/bed';
import { Department } from '../types/department';
import { parseCSV, generateDateRange, calculateDaysBetween } from './transformers';

export interface HISConfig {
  /** HIS API 地址 */
  apiUrl?: string;
  /** API 密钥 */
  apiKey?: string;
  /** 使用本地 CSV 数据 */
  useLocalData: boolean;
  /** 本地数据路径 */
  localDataPath: string;
}

export class BedCollector {
  private config: HISConfig;
  private departments: Map<string, Department> = new Map();

  constructor(config: Partial<HISConfig> = {}) {
    this.config = {
      useLocalData: true,
      localDataPath: path.join(process.cwd(), 'data', 'sample-bed-data.csv'),
      ...config,
    };
  }

  /**
   * 初始化科室数据
   */
  async initializeDepartments(): Promise<void> {
    const deptDataPath = path.join(process.cwd(), 'data', 'departments.json');

    if (fs.existsSync(deptDataPath)) {
      const deptData = JSON.parse(fs.readFileSync(deptDataPath, 'utf-8'));
      deptData.forEach((dept: Department) => {
        this.departments.set(dept.deptId, dept);
      });
    } else {
      // 默认科室数据
      const defaultDepts = this.getDefaultDepartments();
      defaultDepts.forEach((dept) => {
        this.departments.set(dept.deptId, dept);
      });
    }
  }

  /**
   * 获取床位记录
   */
  async getBedRecords(params: BedQueryParams): Promise<BedRecord[]> {
    if (this.config.useLocalData) {
      return this.getBedRecordsFromCSV(params);
    }
    return this.getBedRecordsFromAPI(params);
  }

  /**
   * 从 CSV 文件读取床位记录
   */
  private async getBedRecordsFromCSV(params: BedQueryParams): Promise<BedRecord[]> {
    const filePath = this.config.localDataPath;

    if (!fs.existsSync(filePath)) {
      throw new Error(`数据文件不存在: ${filePath}`);
    }

    const csvData = await parseCSV(filePath);
    const records: BedRecord[] = [];

    for (const row of csvData) {
      const record: BedRecord = {
        bedId: row.bed_id || row.bedId || '',
        deptId: row.dept_id || row.deptId || '',
        deptName: row.dept_name || row.deptName || '',
        wardNo: row.ward_no || row.wardNo || '',
        bedNo: row.bed_no || row.bedNo || '',
        patientId: row.patient_id || row.patientId,
        patientName: row.patient_name || row.patientName,
        admissionDate: row.admission_date || row.admissionDate || '',
        expectedDischargeDate: row.expected_discharge_date || row.expectedDischargeDate,
        actualDischargeDate: row.actual_discharge_date || row.actualDischargeDate,
        status: (row.status as BedStatus) || 'occupied',
        mainDiagnosis: row.main_diagnosis || row.mainDiagnosis,
      };

      // 过滤条件
      if (params.deptId && record.deptId !== params.deptId) continue;
      if (params.status && record.status !== params.status) continue;

      // 日期范围过滤
      const recordDate = record.admissionDate;
      if (recordDate < params.startDate || recordDate > params.endDate) continue;

      records.push(record);
    }

    return records;
  }

  /**
   * 从 HIS API 读取床位记录
   */
  private async getBedRecordsFromAPI(params: BedQueryParams): Promise<BedRecord[]> {
    if (!this.config.apiUrl) {
      throw new Error('HIS API URL 未配置');
    }

    const url = new URL(`${this.config.apiUrl}/beds`);
    url.searchParams.set('startDate', params.startDate);
    url.searchParams.set('endDate', params.endDate);
    if (params.deptId) url.searchParams.set('deptId', params.deptId);
    if (params.status) url.searchParams.set('status', params.status);

    const response = await fetch(url.toString(), {
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`HIS API 请求失败: ${response.status}`);
    }

    return response.json();
  }

  /**
   * 获取每日床位占用情况
   */
  async getDailyBedOccupancy(params: BedQueryParams): Promise<BedOccupancy[]> {
    const records = await this.getBedRecords(params);
    const dates = generateDateRange(params.startDate, params.endDate);
    const occupancyList: BedOccupancy[] = [];

    for (const date of dates) {
      const dateRecords = records.filter((r) => {
        const admission = r.admissionDate;
        const discharge = r.actualDischargeDate || r.expectedDischargeDate || '';
        return admission <= date && (discharge === '' || discharge >= date);
      });

      // 按科室分组统计
      const deptGroups = new Map<string, BedRecord[]>();
      dateRecords.forEach((r) => {
        const list = deptGroups.get(r.deptId) || [];
        list.push(r);
        deptGroups.set(r.deptId, list);
      });

      for (const [deptId, deptRecords] of deptGroups) {
        const dept = this.departments.get(deptId);
        const totalBeds = dept?.totalBeds || 50;
        const occupiedBeds = deptRecords.filter((r) => r.status === 'occupied').length;
        const vacantBeds = totalBeds - occupiedBeds;
        const maintenanceBeds = deptRecords.filter((r) => r.status === 'maintenance').length;

        occupancyList.push({
          date,
          deptId,
          deptName: dept?.deptName || deptRecords[0]?.deptName || '未知科室',
          totalBeds,
          occupiedBeds,
          vacantBeds,
          maintenanceBeds,
          occupancyRate: totalBeds > 0 ? (occupiedBeds / totalBeds) * 100 : 0,
          averageLengthOfStay: this.calculateAverageLOS(deptRecords),
          bedTurnover: this.calculateBedTurnover(deptRecords, date),
          admissions: deptRecords.filter((r) => r.admissionDate === date).length,
          discharges: deptRecords.filter((r) => r.actualDischargeDate === date).length,
        });
      }
    }

    return occupancyList;
  }

  /**
   * 获取科室床位统计
   */
  async getBedStatistics(params: BedQueryParams): Promise<BedStatistics[]> {
    const occupancy = await this.getDailyBedOccupancy(params);
    const statsMap = new Map<string, BedOccupancy[]>();

    occupancy.forEach((o) => {
      const list = statsMap.get(o.deptId) || [];
      list.push(o);
      statsMap.set(o.deptId, list);
    });

    const stats: BedStatistics[] = [];

    for (const [deptId, deptOccupancy] of statsMap) {
      const rates = deptOccupancy.map((o) => o.occupancyRate);
      const avgLOS = deptOccupancy.reduce((sum, o) => sum + o.averageLengthOfStay, 0) / deptOccupancy.length;
      const totalAdmissions = deptOccupancy.reduce((sum, o) => sum + o.admissions, 0);
      const totalDischarges = deptOccupancy.reduce((sum, o) => sum + o.discharges, 0);

      stats.push({
        deptId,
        deptName: deptOccupancy[0]?.deptName || '未知科室',
        startDate: params.startDate,
        endDate: params.endDate,
        averageOccupancyRate: rates.reduce((sum, r) => sum + r, 0) / rates.length,
        maxOccupancyRate: Math.max(...rates),
        minOccupancyRate: Math.min(...rates),
        averageLengthOfStay: avgLOS,
        totalAdmissions,
        totalDischarges,
        totalBedTurnover: totalAdmissions / (this.departments.get(deptId)?.totalBeds || 1),
      });
    }

    return stats;
  }

  /**
   * 计算平均住院天数
   */
  private calculateAverageLOS(records: BedRecord[]): number {
    if (records.length === 0) return 0;

    let totalDays = 0;
    let count = 0;

    for (const record of records) {
      if (record.admissionDate) {
        const endDate = record.actualDischargeDate || record.expectedDischargeDate || new Date().toISOString().split('T')[0];
        const days = calculateDaysBetween(record.admissionDate, endDate);
        if (days > 0) {
          totalDays += days;
          count++;
        }
      }
    }

    return count > 0 ? totalDays / count : 0;
  }

  /**
   * 计算床位周转次数
   */
  private calculateBedTurnover(records: BedRecord[], date: string): number {
    const discharges = records.filter((r) => r.actualDischargeDate === date).length;
    const totalBeds = this.departments.get(records[0]?.deptId)?.totalBeds || 50;
    return discharges / totalBeds;
  }

  /**
   * 获取默认科室数据
   */
  private getDefaultDepartments(): Department[] {
    return [
      { deptId: 'D001', deptName: '心内科', deptCode: 'CCU', deptType: 'internal', ward: 'A楼3层', totalBeds: 45, openBeds: 42, active: true },
      { deptId: 'D002', deptName: '呼吸内科', deptCode: 'RESP', deptType: 'internal', ward: 'A楼4层', totalBeds: 50, openBeds: 48, active: true },
      { deptId: 'D003', deptName: '消化内科', deptCode: 'GI', deptType: 'internal', ward: 'A楼5层', totalBeds: 40, openBeds: 38, active: true },
      { deptId: 'D004', deptName: '神经内科', deptCode: 'NEURO', deptType: 'neurologic', ward: 'B楼3层', totalBeds: 45, openBeds: 43, active: true },
      { deptId: 'D005', deptName: '普外科', deptCode: 'GSURG', deptType: 'surgical', ward: 'B楼4层', totalBeds: 55, openBeds: 52, active: true },
      { deptId: 'D006', deptName: '骨科', deptCode: 'ORTHO', deptType: 'surgical', ward: 'B楼5层', totalBeds: 50, openBeds: 48, active: true },
      { deptId: 'D007', deptName: '泌尿外科', deptCode: 'UROL', deptType: 'surgical', ward: 'C楼2层', totalBeds: 35, openBeds: 33, active: true },
      { deptId: 'D008', deptName: '神经外科', deptCode: 'NEUROSURG', deptType: 'surgical', ward: 'C楼3层', totalBeds: 40, openBeds: 38, active: true },
      { deptId: 'D009', deptName: 'ICU', deptCode: 'ICU', deptType: 'icu', ward: 'C楼4层', totalBeds: 25, openBeds: 24, active: true },
      { deptId: 'D010', deptName: '儿科', deptCode: 'PED', deptType: 'pediatric', ward: 'D楼2层', totalBeds: 60, openBeds: 58, active: true },
      { deptId: 'D011', deptName: '产科', deptCode: 'OBST', deptType: 'obstetric', ward: 'D楼3层', totalBeds: 40, openBeds: 38, active: true },
      { deptId: 'D012', deptName: '急诊内科', deptCode: 'EINT', deptType: 'emergency', ward: 'E楼1层', totalBeds: 30, openBeds: 28, active: true },
    ];
  }
}

export default BedCollector;
