import { log } from '../utils/logger.js';
import { execFileSync, execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export async function gatekeeper(issue, result) {
  const repoPath = process.env.TARGET_REPO_PATH;
  log(`Gatekeeper: Verifying issue ${(issue.key || issue.id)} on branch ${result.branch}...`);

  try {
    const pkg = JSON.parse(readFileSync(path.join(repoPath, 'package.json'), 'utf8'));
    if (pkg.scripts?.test && !pkg.scripts.test.includes('no test specified')) {
      execSync('npm test', { cwd: repoPath });
    }

    execFileSync('git', ['add', '.'], { cwd: repoPath });
    execFileSync('git', ['commit', '-m', `Fix: ${issue.key}`], { cwd: repoPath });
    const commitHash = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repoPath, encoding: 'utf8' }).trim();
    
    execFileSync('git', ['checkout', 'main'], { cwd: repoPath });
    return { passed: true, commitHash: commitHash.trim() };
  } catch (error) {
    log(`Gatekeeper: Failed for ${(issue.key || issue.id)}: ${error.message}`);
    execFileSync('git', ['reset', '--hard'], { cwd: repoPath });
    execFileSync('git', ['clean', '-fd'], { cwd: repoPath });
    execFileSync('git', ['checkout', 'main'], { cwd: repoPath });
    execFileSync('git', ['branch', '-D', result.branch], { cwd: repoPath });
    return { passed: false, reason: error.message };
  }
}
