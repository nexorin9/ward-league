/**
 * 床位数据类型定义
 * 描述医院床位占用、流转相关的数据结构
 */

export type BedStatus = 'occupied' | 'vacant' | 'maintenance' | 'reserved';

export interface BedRecord {
  /** 床位唯一标识 */
  bedId: string;
  /** 科室ID */
  deptId: string;
  /** 科室名称 */
  deptName: string;
  /** 病房号 */
  wardNo: string;
  /** 床位号 */
  bedNo: string;
  /** 患者ID（占用时） */
  patientId?: string;
  /** 患者姓名（占用时） */
  patientName?: string;
  /** 入院日期 */
  admissionDate: string;
  /** 预计出院日期 */
  expectedDischargeDate?: string;
  /** 实际出院日期 */
  actualDischargeDate?: string;
  /** 当前状态 */
  status: BedStatus;
  /** 入住时长（天） */
  lengthOfStay?: number;
  /** 诊断（主要） */
  mainDiagnosis?: string;
  /** 住院天数（累计） */
  totalDays?: number;
}

export interface BedOccupancy {
  /** 统计日期 */
  date: string;
  /** 科室ID */
  deptId: string;
  /** 科室名称 */
  deptName: string;
  /** 床位总数 */
  totalBeds: number;
  /** 占用床位数 */
  occupiedBeds: number;
  /** 空床数 */
  vacantBeds: number;
  /** 维修中床位 */
  maintenanceBeds: number;
  /** 占用率（%） */
  occupancyRate: number;
  /** 平均住院天数 */
  averageLengthOfStay: number;
  /** 床位周转次数 */
  bedTurnover: number;
  /** 入出院人数 */
  admissions: number;
  discharges: number;
}

export interface BedStatistics {
  /** 科室ID */
  deptId: string;
  /** 科室名称 */
  deptName: string;
  /** 统计周期开始 */
  startDate: string;
  /** 统计周期结束 */
  endDate: string;
  /** 平均占用率 */
  averageOccupancyRate: number;
  /** 最高占用率 */
  maxOccupancyRate: number;
  /** 最低占用率 */
  minOccupancyRate: number;
  /** 平均住院天数 */
  averageLengthOfStay: number;
  /** 总入院人数 */
  totalAdmissions: number;
  /** 总出院人数 */
  totalDischarges: number;
  /** 床位周转次数 */
  totalBedTurnover: number;
}

export interface BedQueryParams {
  /** 科室ID（可选） */
  deptId?: string;
  /** 开始日期 */
  startDate: string;
  /** 结束日期 */
  endDate: string;
  /** 床位状态 */
  status?: BedStatus;
}
