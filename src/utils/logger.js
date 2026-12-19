import { appendFile } from 'node:fs/promises';
import { join } from 'node:path';

const LOG_FILE = join('runs', 'night-shift.log');

export async function log(message) {
  const timestamp = new Date().toISOString();
  const entry = `[${timestamp}] ${message}\n`;
  await appendFile(LOG_FILE, entry);
  console.log(entry.trim());
}
