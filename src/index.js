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
    await runShiftLoop(checkpoint, SHIFT_START);
  } catch (err) {
    log(`Critical failure: ${err.message}`);
  }
}

async function fetchNewIssues(checkpoint, pollNumber) {
  try {
    const fetched = await scout(process.env.SONAR_PROJECT_KEY);
    const seen = new Set(checkpoint.history.map((h) => h.key || h.id));
    const fresh = fetched.filter((i) => !seen.has(i.key || i.id));
    checkpoint.queue = fresh;
    log(`Scout [Poll #${pollNumber}]: ${fetched.length} open, ${fresh.length} new.`);
    if (fresh.length > 0) checkpoint.phase = 'remediating';
    await saveCheckpoint(checkpoint);
  } catch (err) {
    log(`Scout [Poll #${pollNumber}] warning: ${err.message}`);
  }
}

async function processNextIssue(checkpoint, shiftStart, maxRetries) {
  const issue = checkpoint.queue.shift();
  const key = issue.key || issue.id;
  issue.attempts = (issue.attempts || 0) + 1;
  if (issue.attempts > maxRetries) {
    issue.status = 'skipped';
    issue.reason = 'Exceeded max retries';
    checkpoint.history.push(issue);
    await saveCheckpoint(checkpoint);
    return;
  }
  checkpoint.inProgressTask = issue;
  await saveCheckpoint(checkpoint);
  try {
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
  } catch (err) {
    checkpoint.stats.rollbacks++;
    issue.status = 'failed';
    issue.reason = err.message;
    log(`Task error on ${key}: ${err.message}`);
  }
  checkpoint.history.push(issue);
  delete checkpoint.inProgressTask;
  await saveCheckpoint(checkpoint);
  await briefer(checkpoint, shiftStart);
}

async function runShiftLoop(checkpoint, defaultStart) {
  const shiftHours = Number(process.env.SHIFT_DURATION_HOURS || 6.05);
  const pollMinutes = Number(process.env.POLL_INTERVAL_MINUTES || 15);
  const maxRetries = Number(process.env.MAX_RETRIES || 3);
  const startIso = checkpoint.stats.start_time || defaultStart.toISOString();
  checkpoint.stats.start_time = startIso;
  const shiftStart = new Date(startIso);
  const endMs = shiftStart.getTime() + shiftHours * 3600000;
  const pollMs = pollMinutes * 60000;
  if (checkpoint.phase === 'completed') {
    await briefer(checkpoint, shiftStart);
    log('NightShift already completed.');
    return;
  }
  log(`NightShift started: ${shiftHours}h shift (ends ${new Date(endMs).toISOString()}), polling every ${pollMinutes}m.`);
  let polls = 0;
  while (Date.now() < endMs) {
    if (checkpoint.phase === 'scouting' || !checkpoint.queue?.length) {
      polls++;
      await fetchNewIssues(checkpoint, polls);
    }
    while (checkpoint.phase === 'remediating' && checkpoint.queue.length > 0 && Date.now() < endMs) {
      await processNextIssue(checkpoint, shiftStart, maxRetries);
    }
    checkpoint.phase = 'scouting';
    await saveCheckpoint(checkpoint);
    const remainingMs = endMs - Date.now();
    if (remainingMs <= 0) break;
    const waitMs = Math.min(pollMs, remainingMs);
    const elapsedHrs = ((Date.now() - shiftStart.getTime()) / 3600000).toFixed(2);
    log(`Heartbeat: ${elapsedHrs}h/${shiftHours}h | Fixes: ${checkpoint.stats.fixes_applied} | Rollbacks: ${checkpoint.stats.rollbacks} | Recoveries: ${checkpoint.stats.crash_recovery_events}. Next poll in ${(waitMs / 60000).toFixed(1)}m.`);
    await new Promise((r) => setTimeout(r, waitMs));
  }
  checkpoint.phase = 'reporting';
  await briefer(checkpoint, shiftStart);
  checkpoint.phase = 'completed';
  await saveCheckpoint(checkpoint);
  log('NightShift 6-hour shift complete.');
}

main().catch((err) => { log('Fatal error: ' + err.message); process.exitCode = 1; });
