import { writeFile, readFile, rename, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';

const CHECKPOINT_FILE = 'checkpoint.json';
const TEMP_FILE = 'checkpoint.json.tmp';

export async function saveCheckpoint(data) {
  await mkdir(dirname(CHECKPOINT_FILE), { recursive: true });
  await writeFile(TEMP_FILE, JSON.stringify(data, null, 2));
  await rename(TEMP_FILE, CHECKPOINT_FILE);
}

export async function loadCheckpoint() {
  try {
    const data = await readFile(CHECKPOINT_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return null;
  }
}

