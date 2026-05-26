/**
 * ASCII Visualizer for Queue State
 * Outputs ASCII character matrix for bed occupancy visualization
 */

export interface QueueVisualizationOptions {
  departmentId?: string;
  startDate?: string;
  endDate?: string;
  width?: number;
}

export interface BedData {
  deptId: string;
  deptName: string;
  bedId: string;
  occupancyRate: number;
  date: string;
}

/**
 * Map occupancy rate to ASCII character
 * @param rate - occupancy rate (0-1)
 * @returns ASCII character representing occupancy level
 */
export function rateToAscii(rate: number): string {
  if (rate < 0.25) return '░';
  if (rate < 0.5) return '▒';
  if (rate < 0.75) return '▓';
  return '█';
}

/**
 * Generate a visual bar using ASCII characters
 * @param rate - occupancy rate (0-1)
 * @param width - bar width in characters
 * @returns ASCII bar string
 */
export function generateAsciiBar(rate: number, width: number = 10): string {
  const filledWidth = Math.floor(rate * width);
  return '█'.repeat(filledWidth) + '░'.repeat(width - filledWidth);
}

/**
 * Format occupancy rate as percentage string
 * @param rate - occupancy rate (0-1)
 * @returns formatted percentage string
 */
export function formatRate(rate: number): string {
  return `${(rate * 100).toFixed(0)}%`;
}

/**
 * Generate ASCII visualization for a single department
 * @param beds - array of bed data
 * @param options - visualization options
 * @returns ASCII string for the department
 */
export function visualizeDepartment(beds: BedData[], options: QueueVisualizationOptions = {}): string {
  const lines: string[] = [];
  const deptName = beds[0]?.deptName || options.departmentId || 'Unknown';
  const rates = beds.map(b => b.occupancyRate);
  const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;

  lines.push(`${deptName}`);
  lines.push('─'.repeat(30));
  lines.push(`占用率: ${formatRate(avgRate)}`);
  lines.push(`态势: ${generateAsciiBar(avgRate)}`);
  lines.push('');

  return lines.join('\n');
}

/**
 * Generate ASCII visualization for multiple departments
 * @param beds - array of bed data grouped by department
 * @param options - visualization options
 * @returns ASCII string for all departments
 */
export function visualizeAllDepartments(bedsByDept: Record<string, BedData[]>, options: QueueVisualizationOptions = {}): string {
  const lines: string[] = [];
  const width = options.width || 10;

  lines.push('=== 床位排队态势图 ===');
  lines.push('');
  lines.push('科室        占用率态势');
  lines.push('─'.repeat(30));

  for (const [deptId, beds] of Object.entries(bedsByDept)) {
    const rates = beds.map(b => b.occupancyRate);
    const avgRate = rates.reduce((a, b) => a + b, 0) / rates.length;
    const bar = generateAsciiBar(avgRate, width);
    const rateStr = formatRate(avgRate);
    lines.push(`${deptId.padEnd(10)} ${bar} ${rateStr}`);
  }

  lines.push('');
  lines.push('图例: ░<25% ▒25-50% ▓50-75% █>75%');

  return lines.join('\n');
}

/**
 * Generate time-series ASCII visualization
 * @param beds - array of bed data with dates
 * @param options - visualization options
 * @returns ASCII string with time dimension
 */
export function visualizeTimeSeries(beds: BedData[], options: QueueVisualizationOptions = {}): string {
  const lines: string[] = [];
  const width = options.width || 20;

  // Group by date
  const byDate: Record<string, BedData[]> = {};
  beds.forEach(bed => {
    if (!byDate[bed.date]) byDate[bed.date] = [];
    byDate[bed.date].push(bed);
  });

  // Sort dates
  const dates = Object.keys(byDate).sort();

  lines.push('=== 床位周转时序图 ===');
  lines.push('');

  for (const date of dates) {
    const dayBeds = byDate[date];
    const avgRate = dayBeds.reduce((a, b) => a + b.occupancyRate, 0) / dayBeds.length;
    const bar = generateAsciiBar(avgRate, width);
    lines.push(`${date} ${bar} ${formatRate(avgRate)}`);
  }

  lines.push('');
  lines.push(`图例: ${'░'.repeat(width/2)}<50% ${'▓'.repeat(width/2)}>50%`);

  return lines.join('\n');
}

/**
 * Generate full ASCII queue state visualization
 * @param beds - array of all bed data
 * @param options - visualization options
 * @returns complete ASCII visualization
 */
export function generateQueueVisualization(beds: BedData[], options: QueueVisualizationOptions = {}): string {
  const lines: string[] = [];

  lines.push('');
  lines.push('\x1b[1m=== 床位排队态势图 ===\x1b[0m');
  lines.push('');

  // Filter by department if specified
  let filteredBeds = beds;
  if (options.departmentId) {
    filteredBeds = beds.filter(b => b.deptId === options.departmentId);
  }

  // Group by department
  const bedsByDept: Record<string, BedData[]> = {};
  filteredBeds.forEach(bed => {
    if (!bedsByDept[bed.deptId]) {
      bedsByDept[bed.deptId] = [];
    }
    bedsByDept[bed.deptId].push(bed);
  });

  // Generate visualization
  lines.push(visualizeAllDepartments(bedsByDept, options));

  return lines.join('\n');
}

/**
 * Legend for ASCII characters
 */
export const ASCII_LEGEND = '图例: ░<25% ▒25-50% ▓50-75% █>75%';

/**
 * Export all ASCII characters for custom mapping
 */
export const ASCII_CHARS = {
  empty: '░',
  low: '▒',
  medium: '▓',
  high: '█',
};