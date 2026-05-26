/**
 * 科室数据类型定义
 * 描述科室信息和管理相关数据结构
 */

export interface Department {
  /** 科室ID */
  deptId: string;
  /** 科室名称 */
  deptName: string;
  /** 科室代码 */
  deptCode: string;
  /** 科室类型 */
  deptType: DeptType;
  /** 病区 */
  ward: string;
  /** 床位数 */
  totalBeds: number;
  /** 开放床位数 */
  openBeds: number;
  /** 科室主任 */
  director?: string;
  /** 护士长 */
  headNurse?: string;
  /** 科室联系电话 */
  phone?: string;
  /** 是否启用 */
  active: boolean;
}

export type DeptType =
  | 'internal'       // 内科
  | 'surgical'       // 外科
  | 'pediatric'      // 儿科
  | 'obstetric'      // 产科
  | 'gynecologic'    // 妇科
  | 'icu'            // 重症医学科
  | 'emergency'      // 急诊科
  | 'ent'            // 耳鼻喉科
  | 'ophthalmologic' // 眼科
  | 'dermatologic'   // 皮肤科
  | 'neurologic'     // 神经科
  | 'psychiatric'    // 精神科
  | 'rehabilitation'  // 康复科
  | 'anesthesiology'  // 麻醉科
  | 'radiology'      // 放射科
  | 'laboratory'     // 检验科
  | 'other';         // 其他

export interface DepartmentMetrics {
  /** 科室ID */
  deptId: string;
  /** 科室名称 */
  deptName: string;
  /** 统计周期 */
  period: string;
  /** 床位使用率 */
  bedUtilizationRate: number;
  /** 平均住院日 */
  averageLengthOfStay: number;
  /** 床位周转次数 */
  bedTurnover: number;
  /** 入院人次 */
  admissions: number;
  /** 出院人次 */
  discharges: number;
  /** 危重患者比例 */
  criticalPatientRatio: number;
  /** 死亡率 */
  mortalityRate: number;
}
