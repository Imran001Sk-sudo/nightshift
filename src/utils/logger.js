import fs from 'node:fs';
import path from 'node:path';

const LOG_PATH = process.env.NIGHTSHIFT_LOG_FILE || path.join('runs', 'night-shift.log');

export function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  try {
    fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
    fs.appendFileSync(LOG_PATH, line + '\n', 'utf8');
  } catch (err) {
    console.error(`Logger write error: ${err.message}`);
  }
}
