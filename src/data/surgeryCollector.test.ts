/**
 * 手术数据采集器单元测试
 */

import {
  collectSurgeryData,
  calculateTurnoverMetrics,
  calculateSurgerySchedule,
  getSurgeryDataSync,
} from './surgeryCollector';
import { SurgeryRecord } from '../types/surgery';

describe('surgeryCollector', () => {
  describe('collectSurgeryData', () => {
    it('should load surgery data from CSV', async () => {
      const result = await collectSurgeryData({
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      });

      expect(result.length).toBeGreaterThan(0);
    });

    it('should filter by department', async () => {
      const result = await collectSurgeryData({
        startDate: '2024-01-01',
        endDate: '2024-01-31',
        deptId: 'D001',
      });

      expect(result.every((r) => r.deptId === 'D001')).toBe(true);
    });

    it('should filter by operating room', async () => {
      const result = await collectSurgeryData({
        startDate: '2024-01-01',
        endDate: '2024-01-31',
        operatingRoom: 'OR1',
      });

      expect(result.every((r) => r.operatingRoom === 'OR1')).toBe(true);
    });

    it('should filter by surgeon', async () => {
      const result = await collectSurgeryData({
        startDate: '2024-01-01',
        endDate: '2024-01-31',
        surgeonId: 'S001',
      });

      expect(result.every((r) => r.surgeonId === 'S001')).toBe(true);
    });

    it('should filter by status', async () => {
      const result = await collectSurgeryData({
        startDate: '2024-01-01',
        endDate: '2024-01-31',
        status: 'completed',
      });

      expect(result.every((r) => r.status === 'completed')).toBe(true);
    });

    it('should filter by date range', async () => {
      const result = await collectSurgeryData({
        startDate: '2024-01-01',
        endDate: '2024-01-02',
      });

      for (const record of result) {
        const recordDate = record.plannedStartTime.split(' ')[0];
        expect(recordDate >= '2024-01-01').toBe(true);
        expect(recordDate <= '2024-01-02').toBe(true);
      }
    });
  });

  describe('calculateTurnoverMetrics', () => {
    it('should calculate turnover metrics correctly', () => {
      const mockRecords: SurgeryRecord[] = [
        {
          surgeryId: 'SUR-001',
          deptId: 'D001',
          deptName: '骨科',
          patientId: 'P001',
          patientName: '张三',
          surgeryName: '骨折手术',
          surgeonId: 'S001',
          surgeonName: '张主任',
          operatingRoom: 'OR1',
          plannedStartTime: '2024-01-01 08:00:00',
          plannedEndTime: '2024-01-01 09:30:00',
          actualStartTime: '2024-01-01 08:00:00',
          actualEndTime: '2024-01-01 09:25:00',
          turnoverInterval: 20,
          status: 'completed',
          surgeryType: 'elective',
        },
        {
          surgeryId: 'SUR-002',
          deptId: 'D001',
          deptName: '骨科',
          patientId: 'P002',
          patientName: '李四',
          surgeryName: '关节手术',
          surgeonId: 'S001',
          surgeonName: '张主任',
          operatingRoom: 'OR1',
          plannedStartTime: '2024-01-01 10:00:00',
          plannedEndTime: '2024-01-01 11:30:00',
          actualStartTime: '2024-01-01 10:00:00',
          actualEndTime: '2024-01-01 11:25:00',
          turnoverInterval: 30,
          status: 'completed',
          surgeryType: 'elective',
        },
      ];

      const metrics = calculateTurnoverMetrics(mockRecords);

      expect(metrics.length).toBe(1); // D001 + OR1 on date 2024-01-01
      expect(metrics[0].totalSurgeries).toBe(2);
      expect(metrics[0].averageTurnoverInterval).toBe(25); // (20 + 30) / 2
      expect(metrics[0].maxTurnoverInterval).toBe(30);
      expect(metrics[0].minTurnoverInterval).toBe(20);
    });

    it('should ignore cancelled surgeries', () => {
      const mockRecords: SurgeryRecord[] = [
        {
          surgeryId: 'SUR-001',
          deptId: 'D001',
          deptName: '骨科',
          patientId: 'P001',
          patientName: '张三',
          surgeryName: '骨折手术',
          surgeonId: 'S001',
          surgeonName: '张主任',
          operatingRoom: 'OR1',
          plannedStartTime: '2024-01-01 08:00:00',
          plannedEndTime: '2024-01-01 09:30:00',
          turnoverInterval: 20,
          status: 'cancelled',
          surgeryType: 'elective',
        },
      ];

      const metrics = calculateTurnoverMetrics(mockRecords);

      expect(metrics.length).toBe(0);
    });
  });

  describe('calculateSurgerySchedule', () => {
    it('should calculate surgery schedule correctly', () => {
      const mockRecords: SurgeryRecord[] = [
        {
          surgeryId: 'SUR-001',
          deptId: 'D001',
          deptName: '骨科',
          patientId: 'P001',
          patientName: '张三',
          surgeryName: '骨折手术',
          surgeonId: 'S001',
          surgeonName: '张主任',
          operatingRoom: 'OR1',
          plannedStartTime: '2024-01-01 08:00:00',
          plannedEndTime: '2024-01-01 09:30:00',
          status: 'completed',
          surgeryType: 'elective',
        },
        {
          surgeryId: 'SUR-002',
          deptId: 'D001',
          deptName: '骨科',
          patientId: 'P002',
          patientName: '李四',
          surgeryName: '关节手术',
          surgeonId: 'S001',
          surgeonName: '张主任',
          operatingRoom: 'OR1',
          plannedStartTime: '2024-01-01 10:00:00',
          plannedEndTime: '2024-01-01 11:30:00',
          status: 'completed',
          surgeryType: 'elective',
        },
        {
          surgeryId: 'SUR-003',
          deptId: 'D001',
          deptName: '骨科',
          patientId: 'P003',
          patientName: '王五',
          surgeryName: '脊柱手术',
          surgeonId: 'S002',
          surgeonName: '王教授',
          operatingRoom: 'OR1',
          plannedStartTime: '2024-01-01 12:00:00',
          plannedEndTime: '2024-01-01 14:00:00',
          status: 'cancelled',
          surgeryType: 'elective',
        },
      ];

      const schedules = calculateSurgerySchedule(mockRecords);

      expect(schedules.length).toBe(1); // OR1 on 2024-01-01
      expect(schedules[0].totalSurgeries).toBe(3);
      expect(schedules[0].completedSurgeries).toBe(2);
      expect(schedules[0].cancelledSurgeries).toBe(1);
    });
  });

  describe('getSurgeryDataSync', () => {
    it('should return data synchronously', () => {
      const result = getSurgeryDataSync({
        startDate: '2024-01-01',
        endDate: '2024-01-31',
      });

      expect(result.length).toBeGreaterThan(0);
    });

    it('should filter correctly with sync function', () => {
      const result = getSurgeryDataSync({
        startDate: '2024-01-01',
        endDate: '2024-01-02',
        deptId: 'D001',
      });

      for (const record of result) {
        expect(record.deptId).toBe('D001');
        const dateStr = record.plannedStartTime.split(' ')[0];
        expect(dateStr >= '2024-01-01').toBe(true);
        expect(dateStr <= '2024-01-02').toBe(true);
      }
    });
  });
});