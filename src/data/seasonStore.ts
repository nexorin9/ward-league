/**
 * 赛季数据持久化 - JSON 文件存储
 */

import * as fs from 'fs';
import * as path from 'path';
import { SeasonData } from '../engine/seasonEngine';
import type { PushLog } from '../push/wechatPush';

const DATA_DIR = path.join(process.cwd(), 'data', 'seasons');

export class SeasonStore {
  constructor(dataDir: string = DATA_DIR) {
    // 确保目录存在
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
  }

  /**
   * 获取赛季文件路径
   */
  private getSeasonFilePath(seasonId: string): string {
    return path.join(DATA_DIR, `${seasonId}.json`);
  }

  /**
   * 保存赛季数据
   */
  async saveSeasonData(seasonId: string, data: SeasonData): Promise<void> {
    const filePath = this.getSeasonFilePath(seasonId);
    const content = JSON.stringify(data, null, 2);
    fs.writeFileSync(filePath, content, 'utf-8');
  }

  /**
   * 加载赛季数据
   */
  async loadSeasonData(seasonId: string): Promise<SeasonData | null> {
    const filePath = this.getSeasonFilePath(seasonId);

    if (!fs.existsSync(filePath)) {
      return null;
    }

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      return JSON.parse(content) as SeasonData;
    } catch (error) {
      console.error(`Failed to load season data for ${seasonId}:`, error);
      return null;
    }
  }

  /**
   * 列出所有赛季
   */
  async listSeasons(): Promise<string[]> {
    if (!fs.existsSync(DATA_DIR)) {
      return [];
    }

    const files = fs.readdirSync(DATA_DIR);
    return files
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace('.json', ''))
      .sort()
      .reverse(); // 最新的在前
  }

  /**
   * 删除赛季数据
   */
  async deleteSeasonData(seasonId: string): Promise<void> {
    const filePath = this.getSeasonFilePath(seasonId);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  /**
   * 保存推送记录
   */
  async savePushLog(data: Omit<PushLog, 'timestamp'>): Promise<void> {
    const logPath = path.join(DATA_DIR, 'push_log.json');
    let logs: PushLog[] = [];

    if (fs.existsSync(logPath)) {
      try {
        logs = JSON.parse(fs.readFileSync(logPath, 'utf-8')) as PushLog[];
      } catch {
        logs = [];
      }
    }

    logs.push({
      timestamp: new Date().toISOString(),
      ...data,
    });

    fs.writeFileSync(logPath, JSON.stringify(logs, null, 2), 'utf-8');
  }

  /**
   * 获取推送记录
   */
  async getPushLogs(limit: number = 50): Promise<PushLog[]> {
    const logPath = path.join(DATA_DIR, 'push_log.json');

    if (!fs.existsSync(logPath)) {
      return [];
    }

    try {
      const logs = JSON.parse(fs.readFileSync(logPath, 'utf-8')) as PushLog[];
      return logs.slice(-limit);
    } catch {
      return [];
    }
  }
}

export default SeasonStore;