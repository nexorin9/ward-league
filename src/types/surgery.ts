/**
 * 手术数据类型定义
 * 描述手术预约、进行、接台相关的数据结构
 */

export type SurgeryStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled' | 'postponed' | 'advanced';

export interface SurgeryRecord {
  /** 手术唯一标识 */
  surgeryId: string;
  /** 科室ID */
  deptId: string;
  /** 科室名称 */
  deptName: string;
  /** 患者ID */
  patientId: string;
  /** 患者姓名 */
  patientName: string;
  /** 手术名称 */
  surgeryName: string;
  /** 主刀医生 */
  surgeonId: string;
  /** 主刀医生姓名 */
  surgeonName: string;
  /** 手术室编号 */
  operatingRoom: string;
  /** 计划开始时间 */
  plannedStartTime: string;
  /** 计划结束时间 */
  plannedEndTime: string;
  /** 实际开始时间 */
  actualStartTime?: string;
  /** 实际结束时间 */
  actualEndTime?: string;
  /** 接台间隔（分钟） */
  turnoverInterval?: number;
  /** 手术状态 */
  status: SurgeryStatus;
  /** 手术类型（急诊/择期） */
  surgeryType: 'emergency' | 'elective';
  /** 备注 */
  remark?: string;
}

export interface SurgerySchedule {
  /** 日期 */
  date: string;
  /** 手术室编号 */
  operatingRoom: string;
  /** 科室ID */
  deptId: string;
  /** 科室名称 */
  deptName: string;
  /** 当日手术总数 */
  totalSurgeries: number;
  /** 已完成数 */
  completedSurgeries: number;
  /** 进行中数 */
  inProgressSurgeries: number;
  /** 取消数 */
  cancelledSurgeries: number;
  /** 推迟数 */
  postponedSurgeries: number;
  /** 平均接台间隔（分钟） */
  averageTurnoverInterval: number;
}

export interface TurnoverMetric {
  /** 统计日期 */
  date: string;
  /** 科室ID */
  deptId: string;
  /** 科室名称 */
  deptName: string;
  /** 手术室编号 */
  operatingRoom: string;
  /** 总手术数 */
  totalSurgeries: number;
  /** 平均接台间隔（分钟） */
  averageTurnoverInterval: number;
  /** 最长接台间隔（分钟） */
  maxTurnoverInterval: number;
  /** 最短接台间隔（分钟） */
  minTurnoverInterval: number;
  /** 手术室利用率（%） */
  utilizationRate: number;
  /** 计划外延时手术数 */
  delayedSurgeries: number;
}

export interface SurgeryQueryParams {
  /** 科室ID（可选） */
  deptId?: string;
  /** 开始日期 */
  startDate: string;
  /** 结束日期 */
  endDate: string;
  /** 手术室（可选） */
  operatingRoom?: string;
  /** 主刀医生（可选） */
  surgeonId?: string;
  /** 手术状态（可选） */
  status?: SurgeryStatus;
}