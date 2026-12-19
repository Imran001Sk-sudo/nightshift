import { scout } from './agents/scout.js';
import { surgeon } from './agents/surgeon.js';
import { gatekeeper } from './agents/gatekeeper.js';
import { briefer } from './agents/briefer.js';
import { loadCheckpoint, saveCheckpoint } from './utils/omega.js';
import { log } from './utils/logger.js';
import { execSync } from 'node:child_process';
import path from 'node:path';

// Load .env
if (typeof process.loadEnvFile === 'function') {
  process.loadEnvFile();
}

async function main() {
  let checkpoint = await loadCheckpoint() || {
    phase: 'scouting',
    queue: [],
    history: [],
    stats: { fixes_applied: 0, rollbacks: 0, crash_recovery_events: 0, start_time: new Date().toISOString() }
  };

  // Recovery logic
  if (checkpoint.inProgressTask) {
    checkpoint.stats.crash_recovery_events++;
    const repoPath = process.env.TARGET_REPO_PATH;
    try {
      execSync('git reset --hard', { cwd: repoPath });
      log(`Recovered from crash for task ${checkpoint.inProgressTask.key}`);
    } catch (e) {
      log(`Recovery reset failed: ${e.message}`);
    }
    checkpoint.queue.unshift(checkpoint.inProgressTask);
    delete checkpoint.inProgressTask;
    await saveCheckpoint(checkpoint);
  }

  log('Starting NightShift Sentinel loop...');

  try {
    if (checkpoint.phase === 'scouting') {
      checkpoint.queue = await scout(process.env.SONAR_PROJECT_KEY);
      checkpoint.phase = 'remediating';
      await saveCheckpoint(checkpoint);
    }

    if (checkpoint.phase === 'remediating' && checkpoint.queue.length > 0) {
      const issue = checkpoint.queue.shift();
      checkpoint.inProgressTask = issue;
      await saveCheckpoint(checkpoint);
      
      const result = await surgeon(issue);
      const verification = await gatekeeper(issue, result);
      
      if (verification.passed) {
        checkpoint.stats.fixes_applied++;
      } else {
        checkpoint.stats.rollbacks++;
      }
      delete checkpoint.inProgressTask;
      await saveCheckpoint(checkpoint);
    }

    checkpoint.phase = 'reporting';
    await briefer(checkpoint);
    checkpoint.phase = 'completed';
    await saveCheckpoint(checkpoint);
    
    log('NightShift complete.');
  } catch (err) {
    log(`Critical failure: ${err.message}`);
  }
}

main();
