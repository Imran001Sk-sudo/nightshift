import { scout } from './agents/scout.js';
import { surgeon } from './agents/surgeon.js';
import { gatekeeper } from './agents/gatekeeper.js';
import { briefer } from './agents/briefer.js';
import { loadCheckpoint, saveCheckpoint } from './utils/omega.js';
import { log } from './utils/logger.js';

async function main() {
  const checkpoint = await loadCheckpoint() || {
    phase: 'scouting',
    queue: [],
    history: [],
    stats: { fixes_applied: 0, rollbacks: 0, crash_recovery_events: 0, start_time: new Date().toISOString() }
  };

  log('Starting NightShift Sentinel loop...');

  try {
    if (checkpoint.phase === 'scouting') {
      checkpoint.queue = await scout(process.env.SONAR_PROJECT_KEY);
      checkpoint.phase = 'remediating';
      await saveCheckpoint(checkpoint);
    }

    if (checkpoint.phase === 'remediating' && checkpoint.queue.length > 0) {
      const issue = checkpoint.queue.shift();
      const result = await surgeon(issue);
      const verification = await gatekeeper(issue, result);
      
      if (verification.passed) {
        checkpoint.stats.fixes_applied++;
      } else {
        checkpoint.stats.rollbacks++;
      }
      await saveCheckpoint(checkpoint);
    }

    checkpoint.phase = 'reporting';
    await briefer(checkpoint);
    checkpoint.phase = 'completed';
    await saveCheckpoint(checkpoint);
    
    log('NightShift complete.');
  } catch {
    log(`Critical failure during night-shift loop.`);
  }
}

main();
