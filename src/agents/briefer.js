import { writeFile } from 'node:fs/promises';
import { log } from '../utils/logger.js';

export async function briefer(checkpoint) {
  log(`Briefer: Writing MORNING_REPORT.md...`);
  const report = `# Morning Report
Generated: ${new Date().toISOString()}
Stats: ${JSON.stringify(checkpoint.stats, null, 2)}
`;
  await writeFile('MORNING_REPORT.md', report);
}
