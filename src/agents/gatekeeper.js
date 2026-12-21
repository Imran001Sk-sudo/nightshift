import { log } from '../utils/logger.js';
import { runGit, runNpmTest } from '../utils/exec.js';
import { readFileSync } from 'node:fs';
import path from 'node:path';

export async function gatekeeper(issue, result) {
  const repoPath = process.env.TARGET_REPO_PATH;
  log(`Gatekeeper: Verifying issue ${(issue.key || issue.id)} on branch ${result.branch}...`);

  try {
    const pkg = JSON.parse(readFileSync(path.join(repoPath, 'package.json'), 'utf8'));
    if (pkg.scripts?.test && !pkg.scripts.test.includes('no test specified')) {
      runNpmTest(repoPath);
    }

    runGit(['add', '.'], repoPath);
    runGit(['commit', '-m', `Fix: ${issue.key}`], repoPath);
    const commitHash = runGit(['rev-parse', '--short', 'HEAD'], repoPath).trim();
    
    runGit(['checkout', 'main'], repoPath);
    return { passed: true, commitHash: commitHash.trim() };
  } catch (error) {
    log(`Gatekeeper: Failed for ${(issue.key || issue.id)}: ${error.message}`);
    runGit(['reset', '--hard'], repoPath);
    runGit(['clean', '-fd'], repoPath);
    runGit(['checkout', 'main'], repoPath);
    runGit(['branch', '-D', result.branch], repoPath);
    return { passed: false, reason: error.message };
  }
}
