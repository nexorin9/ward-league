/**
 * 企业微信推送服务
 * 用于将赛季报告单推送给科室负责人
 */

import * as fs from 'fs';
import * as path from 'path';

export interface PushResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface PushLog {
  timestamp: string;
  deptId: string;
  type: 'weekly' | 'monthly';
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface SeasonReportData {
  deptId: string;
  deptName: string;
  seasonId: string;
  totalScore: number;
  rank: number;
  riskLevel: 'safe' | 'attention' | 'danger';
  bedOccupancyRate: number;
  turnoverEfficiency: number;
  baseScore: number;
  turnoverScore: number;
  riskScore: number;
}

const LOG_DIR = path.join(__dirname, '..', '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'push_log.json');
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

function ensureLogDir(): void {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
}

function readPushLog(): PushLog[] {
  ensureLogDir();
  if (!fs.existsSync(LOG_FILE)) {
    return [];
  }
  try {
    const data = fs.readFileSync(LOG_FILE, 'utf-8');
    return JSON.parse(data) as PushLog[];
  } catch {
    return [];
  }
}

function writePushLog(logs: PushLog[]): void {
  ensureLogDir();
  fs.writeFileSync(LOG_FILE, JSON.stringify(logs, null, 2), 'utf-8');
}

function appendPushLog(entry: PushLog): void {
  const logs = readPushLog();
  logs.push(entry);
  writePushLog(logs);
}

/**
 * 格式化赛季报告单为 Markdown 消息
 */
export function formatSeasonReportMarkdown(report: SeasonReportData): string {
  const riskEmoji = report.riskLevel === 'safe' ? '🟢' : report.riskLevel === 'attention' ? '🟡' : '🔴';
  const riskText = report.riskLevel === 'safe' ? '安全' : report.riskLevel === 'attention' ? '关注' : '危险';

  return `**【科室运营赛季报告单】**

**科室：** ${report.deptName}
**赛季：** ${report.seasonId}
**当前积分：** ${report.totalScore} 分
**排名：** 第 ${report.rank} 名
**保级风险：** ${riskEmoji} ${riskText}

---

**📊 积分构成**
| 项目 | 分值 |
|------|------|
| 基础分（床位使用率） | ${report.baseScore.toFixed(1)} |
| 周转效率分 | ${report.turnoverScore.toFixed(1)} |
| 保级风险分 | ${report.riskScore.toFixed(1)} |

---

**🛏️ 床位运营指标**
- 床位占用率：${(report.bedOccupancyRate * 100).toFixed(1)}%
- 周转效率：${(report.turnoverEfficiency * 100).toFixed(1)}%

---

> 📌 本报告由 Ward-League 系统自动生成
> 如有疑问请联系医务科`;
}

/**
 * 发送赛季报告单到企业微信（mock模式）
 */
export async function sendSeasonReport(
  deptId: string,
  type: 'weekly' | 'monthly' = 'weekly'
): Promise<PushResult> {
  console.log(`[Mock WeChat Push] Sending ${type} report to department ${deptId}`);

  // Mock实现：无真实账号时打印到控制台
  return {
    success: true,
    messageId: `mock-${Date.now()}`,
  };
}

/**
 * 发送赛季报告单到企业微信（带重试机制）
 */
export async function sendSeasonReportWithRetry(
  deptId: string,
  type: 'weekly' | 'monthly' = 'weekly',
  reportData?: SeasonReportData
): Promise<PushResult> {
  let lastError: string = '';

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const result = await sendSeasonReport(deptId, type);

      // Log success
      appendPushLog({
        timestamp: new Date().toISOString(),
        deptId,
        type,
        success: true,
        messageId: result.messageId,
      });

      // If reportData provided, also log formatted message to console
      if (reportData) {
        console.log('\n' + formatSeasonReportMarkdown(reportData) + '\n');
      }

      return result;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      console.error(`[WeChat Push] Attempt ${attempt} failed: ${lastError}`);

      if (attempt < MAX_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * attempt));
      }
    }
  }

  // Log failure
  appendPushLog({
    timestamp: new Date().toISOString(),
    deptId,
    type,
    success: false,
    error: lastError,
  });

  return {
    success: false,
    error: `Failed after ${MAX_RETRIES} attempts: ${lastError}`,
  };
}

/**
 * 发送自定义消息到企业微信
 */
export async function sendCustomMessage(
  content: string,
  _toUser?: string
): Promise<PushResult> {
  console.log(`[Mock WeChat Push] Sending custom message: ${content}`);

  return {
    success: true,
    messageId: `mock-${Date.now()}`,
  };
}

/**
 * 发送自定义消息到企业微信（带重试机制）
 */
export async function sendCustomMessageWithRetry(
  content: string,
  toUser?: string
): Promise<PushResult> {
  let lastError: string = '';

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const result = await sendCustomMessage(content, toUser);

      appendPushLog({
        timestamp: new Date().toISOString(),
        deptId: toUser || 'broadcast',
        type: 'weekly',
        success: true,
        messageId: result.messageId,
      });

      return result;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      console.error(`[WeChat Push] Attempt ${attempt} failed: ${lastError}`);

      if (attempt < MAX_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS * attempt));
      }
    }
  }

  appendPushLog({
    timestamp: new Date().toISOString(),
    deptId: toUser || 'broadcast',
    type: 'weekly',
    success: false,
    error: lastError,
  });

  return {
    success: false,
    error: `Failed after ${MAX_RETRIES} attempts: ${lastError}`,
  };
}

/**
 * 获取推送历史记录
 */
export function getPushHistory(deptId?: string): PushLog[] {
  const logs = readPushLog();
  if (deptId) {
    return logs.filter(log => log.deptId === deptId);
  }
  return logs;
}

export default {
  sendSeasonReport,
  sendSeasonReportWithRetry,
  sendCustomMessage,
  sendCustomMessageWithRetry,
  getPushHistory,
  formatSeasonReportMarkdown,
};