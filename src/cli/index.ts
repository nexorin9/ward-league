#!/usr/bin/env node
import { program } from 'commander';
import axios from 'axios';

const API_BASE = process.env.WARD_LEAGUE_API || 'http://localhost:3000';

interface SeasonScore {
  deptId: string;
  deptName: string;
  totalScore: number;
  baseScore: number;
  turnoverScore: number;
  riskScore: number;
  rank: number;
  relegationRisk: 'safe' | 'concern' | 'danger';
}

interface LeaderboardEntry {
  rank: number;
  deptId: string;
  deptName: string;
  totalScore: number;
  relegationRisk: 'safe' | 'concern' | 'danger';
}

interface SeasonStatus {
  seasonId: string;
  startDate: string;
  endDate: string;
  daysRemaining: number;
  topThree: LeaderboardEntry[];
  relegationZone: LeaderboardEntry[];
  totalDepartments: number;
}

interface OccupancyData {
  deptId: string;
  deptName: string;
  occupancyRate: number;
}

// Color codes for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  cyan: '\x1b[36m',
  magenta: '\x1b[35m',
};

function colorize(text: string, color: keyof typeof colors): string {
  return `${colors[color]}${text}${colors.reset}`;
}

function getRiskColor(risk: string): keyof typeof colors {
  if (risk === 'safe') return 'green';
  if (risk === 'concern') return 'yellow';
  return 'red';
}

function formatScore(score: number): string {
  return score.toFixed(1);
}

async function fetchSeasonStatus(): Promise<SeasonStatus> {
  const response = await axios.get<SeasonStatus>(`${API_BASE}/api/season/leaderboard`);
  return response.data;
}

async function fetchDepartmentScore(deptId: string): Promise<SeasonScore> {
  const response = await axios.get<SeasonScore>(`${API_BASE}/api/season/score`, {
    params: { deptId },
  });
  return response.data;
}

// ward-league status - View current season status
program
  .command('status')
  .description('View current season status (top 3 + relegation zone)')
  .action(async () => {
    try {
      console.log(colorize('\n=== 当前赛季状态 ===\n', 'bright'));

      const status = await fetchSeasonStatus();

      console.log(`赛季ID: ${status.seasonId}`);
      console.log(`起止日期: ${status.startDate} ~ ${status.endDate}`);
      console.log(`剩余天数: ${colorize(status.daysRemaining.toString(), 'cyan')} 天`);
      console.log(`参赛科室: ${status.totalDepartments} 个\n`);

      // Top 3 display
      console.log(colorize('【积分榜 TOP 3】', 'bright'));
      if (status.topThree && status.topThree.length > 0) {
        console.log('─────────────────────────────────────');
        status.topThree.forEach((dept, idx) => {
          const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉';
          const riskColor = getRiskColor(dept.relegationRisk);
          console.log(
            `${medal} ${dept.deptName.padEnd(12)} ${colorize(formatScore(dept.totalScore), riskColor)}分`
          );
        });
      } else {
        console.log(' 暂无数据');
      }
      console.log('');

      // Relegation zone display
      console.log(colorize('【保级区】', 'bright'));
      if (status.relegationZone && status.relegationZone.length > 0) {
        console.log('─────────────────────────────────────');
        status.relegationZone.forEach((dept) => {
          const riskColor = getRiskColor(dept.relegationRisk);
          console.log(
            `⚠️  ${dept.deptName.padEnd(12)} ${colorize(formatScore(dept.totalScore), riskColor)}分`
          );
        });
      } else {
        console.log(' 暂无危险科室');
      }
      console.log('');

      console.log(colorize('使用 ward-league score <科室ID> 查看详情', 'cyan'));
    } catch (error) {
      console.error(colorize('无法获取赛季状态，请检查API服务是否运行', 'red'));
      console.error('提示: 确保 ward-league API 服务已启动 (npm run dev)');
      process.exit(1);
    }
  });

// ward-league score <deptId> - View department score details
program
  .command('score <deptId>')
  .description('View detailed score for a specific department')
  .action(async (deptId: string) => {
    try {
      console.log(colorize(`\n=== 科室 ${deptId} 积分详情 ===\n`, 'bright'));

      const score = await fetchDepartmentScore(deptId);

      console.log(`科室名称: ${score.deptName}`);
      console.log(`当前排名: ${colorize(`第${score.rank}名`, 'cyan')}`);
      console.log('');
      console.log('【积分构成】');
      console.log('─────────────────────────────────────');
      console.log(`  基础分 (床位使用率×40%):   ${colorize(formatScore(score.baseScore), 'green')}分`);
      console.log(`  周转效率分 (M/M/c效率×40%): ${colorize(formatScore(score.turnoverScore), 'green')}分`);
      console.log(`  保级风险分 (过高/过低×20%): ${colorize(formatScore(score.riskScore), 'green')}分`);
      console.log('─────────────────────────────────────');
      console.log(`  总计: ${colorize(formatScore(score.totalScore), 'bright')}分`);
      console.log('');

      const riskColor = getRiskColor(score.relegationRisk);
      const riskText = score.relegationRisk === 'safe' ? '安全' :
                       score.relegationRisk === 'concern' ? '关注' : '危险';
      console.log(`保级风险: ${colorize(riskText, riskColor)}`);

      console.log('\n使用 ward-league report <科室ID> 生成报告单');
    } catch (error) {
      console.error(colorize(`无法获取科室 ${deptId} 的积分详情`, 'red'));
      process.exit(1);
    }
  });

// ward-league report <deptId> - Generate and print department report
program
  .command('report <deptId>')
  .description('Generate and print season report for a department')
  .action(async (deptId: string) => {
    try {
      console.log(colorize(`\n正在为科室 ${deptId} 生成赛季报告单...\n`, 'cyan'));

      const response = await axios.get<string>(`${API_BASE}/api/season/report/${deptId}`);

      // Save HTML report to temp file
      const fs = await import('fs');
      const path = await import('path');
      const tempDir = path.join(process.cwd(), 'temp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }
      const reportPath = path.join(tempDir, `report-${deptId}.html`);
      fs.writeFileSync(reportPath, response.data);

      console.log(colorize('报告单已生成!', 'green'));
      console.log(`文件位置: ${reportPath}`);
      console.log('');
      console.log('您可以通过以下方式查看报告:');
      console.log(`  1. 浏览器打开: file://${reportPath}`);
      console.log('  2. 使用打印功能: 在浏览器中按 Ctrl+P 打印为 PDF');
      console.log('');

      // Attempt to open in default browser (cross-platform)
      try {
        const { exec } = await import('child_process');
        if (process.platform === 'win32') {
          exec(`start "${reportPath}"`);
        } else if (process.platform === 'darwin') {
          exec(`open "${reportPath}"`);
        } else {
          exec(`xdg-open "${reportPath}"`);
        }
      } catch {
        // Opening browser failed, but report was generated
      }
    } catch (error) {
      console.error(colorize(`无法生成科室 ${deptId} 的报告单`, 'red'));
      process.exit(1);
    }
  });

// ward-league push - Push weekly season reports to WeChat
program
  .command('push')
  .description('Push weekly season reports to WeChat')
  .action(async () => {
    try {
      console.log(colorize('\n正在推送本周赛季报告单...\n', 'cyan'));

      const response = await axios.post<{ success: boolean; count?: number; message?: string }>(`${API_BASE}/api/push`);

      if (response.data.success) {
        console.log(colorize('✅ 推送成功!', 'green'));
        console.log(`已推送 ${response.data.count} 个科室的报告单`);
      } else {
        console.log(colorize('⚠️ 部分推送可能失败', 'yellow'));
        console.log(response.data.message);
      }
    } catch (error) {
      console.error(colorize('推送失败，请检查企业微信配置', 'red'));
      process.exit(1);
    }
  });

// Queue visualization command
program
  .command('queue-viz')
  .description('Show ASCII queue visualization for bed occupancy')
  .action(async () => {
    try {
      console.log(colorize('\n=== 床位排队态势图 ===\n', 'bright'));

      // Fetch bed occupancy data (grouped by department daily)
      const response = await axios.get<{data: OccupancyData[]}>(`${API_BASE}/api/beds/occupancy`);
      const occupancyData = response.data.data;

      // Group by department
      const deptBeds: Record<string, number[]> = {};
      occupancyData.forEach((item) => {
        if (!deptBeds[item.deptId]) {
          deptBeds[item.deptId] = [];
        }
        deptBeds[item.deptId].push(item.occupancyRate || 0);
      });

      // ASCII characters for occupancy levels
      const asciiChars = ['░', '▒', '▓', '█'];

      console.log('科室        占用率态势');
      console.log('─────────────────────────────────────');

      for (const [deptId, rates] of Object.entries(deptBeds)) {
        const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
        const normalizedIndex = Math.min(3, Math.floor(avgRate / 25));
        const bar = asciiChars[normalizedIndex].repeat(Math.floor(avgRate / 10));
        const rateStr = `${(avgRate * 100).toFixed(0)}%`;
        console.log(`${deptId.padEnd(10)} ${bar.padEnd(10)} ${rateStr}`);
      }
      console.log('');

      console.log('图例: ░<25% ▒25-50% ▓50-75% █>75%');
    } catch (error) {
      console.error(colorize('无法获取床位数据', 'red'));
      process.exit(1);
    }
  });

// Version info
program.version('1.0.0').description('Ward-League CLI - 科室运营赛季管理工具');

program.parse(process.argv);

// If no command provided, show help
if (!process.argv.slice(2).length) {
  program.outputHelp();
}