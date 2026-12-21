import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CANDIDATE_GIT_PATHS = process.platform === 'win32'
  ? ['C:\\Program Files\\Git\\cmd\\git.exe', 'C:\\Program Files (x86)\\Git\\cmd\\git.exe']
  : ['/usr/bin/git', '/usr/local/bin/git', '/opt/homebrew/bin/git'];

function resolveGitBin() {
  const envPath = process.env.GIT_PATH;
  if (envPath && path.isAbsolute(envPath) && fs.existsSync(envPath)) {
    return envPath;
  }
  for (const candidate of CANDIDATE_GIT_PATHS) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error('Git executable not found. Set an absolute GIT_PATH in .env.');
}

export function runGit(args, cwd) {
  return execFileSync(resolveGitBin(), args, { cwd, encoding: 'utf8' });
}

export function runNpmTest(cwd) {
  const nodeDir = path.dirname(process.execPath);
  const npmCli = process.platform === 'win32'
    ? path.join(nodeDir, 'node_modules', 'npm', 'bin', 'npm-cli.js')
    : path.join(nodeDir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js');
  return execFileSync(process.execPath, [npmCli, 'test'], { cwd, encoding: 'utf8' });
}
