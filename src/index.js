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
  const SHIFT_START = new Date();

  // Graceful shutdown
  const shutdown = async () => {
    log('NightShift shutting down...');
    await saveCheckpoint(checkpoint);
    await briefer(checkpoint, SHIFT_START);
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    if (checkpoint.phase === 'scouting') {
      checkpoint.queue = await scout(process.env.SONAR_PROJECT_KEY);
      checkpoint.phase = 'remediating';
      await saveCheckpoint(checkpoint);
    }

    if (checkpoint.phase === 'remediating' && checkpoint.queue.length > 0) {
      const issue = checkpoint.queue.shift();
      issue.attempts = (issue.attempts || 0) + 1;
      
      if (issue.attempts > process.env.MAX_RETRIES) {
        log(`Issue ${issue.id} exceeded retries. Skipping.`);
        await saveCheckpoint(checkpoint);
        return;
      }

      checkpoint.inProgressTask = issue;
      await saveCheckpoint(checkpoint);
      
      const result = await surgeon(issue);
      const verification = await gatekeeper(issue, result);
      
      if (verification.passed) {
        checkpoint.stats.fixes_applied++;
        issue.status = 'fixed';
        issue.commitHash = verification.commitHash;
      } else {
        checkpoint.stats.rollbacks++;
        issue.status = 'failed';
        issue.reason = verification.reason;
      }
      checkpoint.history.push(issue);
      delete checkpoint.inProgressTask;
      await saveCheckpoint(checkpoint);
    }

    checkpoint.phase = 'reporting';
    await briefer(checkpoint, SHIFT_START);
    checkpoint.phase = 'completed';
    await saveCheckpoint(checkpoint);
    
    log('NightShift complete.');
  } catch (err) {
    log(`Critical failure: ${err.message}`);
  }
}

main();
