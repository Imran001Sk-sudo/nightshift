import { appendFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';

const LOG_FILE = join('runs', 'night-shift.log');

export async function log(message) {
  const timestamp = new Date().toISOString();
  const entry = `[${timestamp}] ${message}\n`;
  
  try {
    await mkdir(dirname(LOG_FILE), { recursive: true });
    await appendFile(LOG_FILE, entry);
  } catch (err) {
    console.error('Logging failed:', err);
  }
  
  console.log(entry.trim());
}
