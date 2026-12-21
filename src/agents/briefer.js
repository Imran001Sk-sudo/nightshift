import { mkdir, writeFile } from 'node:fs/promises';
import { log } from '../utils/logger.js';

export async function briefer(checkpoint, shiftStartTime) {
  log(`Briefer: Writing MORNING_REPORT.md...`);
  const now = new Date();
  const start = shiftStartTime ? new Date(shiftStartTime) : new Date(checkpoint.stats?.start_time || now);
  const duration = Math.max(0, (now - start) / (1000 * 60 * 60));
  
  const rows = checkpoint.history.map(h => 
    `| ${h.key || h.id || "-"} | ${h.severity || 'N/A'} | ${h.filePath} | ${h.branch || (h.key ? "nightshift/fix-" + h.key : "-")} | ${h.status} | ${String(h.commitHash || h.reason || '-').trim()} |`
  ).join('\n');

  const report = `# Morning Report
Generated: ${now.toISOString()}
Shift Duration: ${duration.toFixed(2)} hours
Stats:
- Total Fixes: ${checkpoint.stats.fixes_applied}
- Total Rollbacks: ${checkpoint.stats.rollbacks}
- Crash Recovery Events: ${checkpoint.stats.crash_recovery_events}

## Processed Issues
| ID/Key | Severity | File | Branch | Status | Commit/Reason |
| --- | --- | --- | --- | --- | --- |
${rows}

## Morning Review Next Steps
- Verify applied fixes in production.
- Review rollback reasons.
`;
  await writeFile('MORNING_REPORT.md', report);
  await mkdir('runs', { recursive: true });
  await writeFile('runs/MORNING_REPORT.md', report);
}
