import { createOmega } from '@future-agi/omega-sdk';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const omega = createOmega({
  name: 'nightshift-sentinel',
  version: '1.5.0'
});

export async function saveCheckpoint(data) {
  await omega.checkpoint.save(data);
}

export async function loadCheckpoint() {
  try {
    const data = await omega.checkpoint.load();
    if (data?.inProgressTask) {
      data.stats.crash_recovery_events++;
      const repoPath = process.env.TARGET_REPO_PATH;
      try {
        execFileSync('git', ['reset', '--hard'], { cwd: repoPath });
        execFileSync('git', ['clean', '-fd'], { cwd: repoPath });
        execFileSync('git', ['checkout', 'main'], { cwd: repoPath });
        execFileSync('git', ['branch', '-D', `nightshift/fix-${data.inProgressTask.key}`], { cwd: repoPath });
      } catch (e) {
        // Log silently
      }
      data.inProgressTask.attempts = (data.inProgressTask.attempts || 0) + 1;
      if (data.inProgressTask.attempts < process.env.MAX_RETRIES) {
        data.queue.unshift(data.inProgressTask);
      }
      delete data.inProgressTask;
    }
    return data;
  } catch {
    return null;
  }
}
