import { createOmega } from '@future-agi/omega-sdk';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHECKPOINT_FILE = path.resolve(process.cwd(), '.nightshift-checkpoint.json');

export const omega = createOmega({
  name: 'nightshift-sentinel',
  version: '1.5.0'
});

export async function saveCheckpoint(data) {
  if (typeof omega?.checkpoint?.save === 'function') {
    await omega.checkpoint.save(data);
    return;
  }
  const tmpFile = `${CHECKPOINT_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, CHECKPOINT_FILE);
}

export async function loadCheckpoint() {
  try {
    let data = null;
    if (typeof omega?.checkpoint?.load === 'function') {
      data = await omega.checkpoint.load();
    } else if (fs.existsSync(CHECKPOINT_FILE)) {
      data = JSON.parse(fs.readFileSync(CHECKPOINT_FILE, 'utf8'));
    }
    if (!data) return null;

    if (data?.inProgressTask) {
      data.stats = data.stats || {};
      data.stats.crash_recovery_events = (data.stats.crash_recovery_events || 0) + 1;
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
      const maxRetries = Number(process.env.MAX_RETRIES || 3);
      if (data.inProgressTask.attempts < maxRetries) {
        data.queue = data.queue || [];
        data.queue.unshift(data.inProgressTask);
      }
      delete data.inProgressTask;
      await saveCheckpoint(data);
    }
    return data;
  } catch {
    return null;
  }
}