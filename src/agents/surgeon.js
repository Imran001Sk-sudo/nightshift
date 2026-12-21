import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import path from 'node:path';
import { log } from '../utils/logger.js';

const execFileAsync = promisify(execFile);

export async function surgeon(issue) {
  const repoPath = process.env.TARGET_REPO_PATH;
  if (!repoPath) throw new Error('TARGET_REPO_PATH not set');
  
  const branchName = `nightshift/fix-${issue.key}`;
  
  log(`Surgeon: Applying fix for ${issue.key} on branch ${branchName}...`);

  // Checkout clean branch
  await execFileAsync('git', ['checkout', '-b', branchName], { cwd: repoPath });

  // Read target file
  const fullFilePath = path.join(repoPath, issue.filePath);
  const content = await readFile(fullFilePath, 'utf8');
  
  // Call LM Studio
  const response = await fetch(`${process.env.LM_STUDIO_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: process.env.LM_STUDIO_MODEL,
      messages: [
      { role: 'system', content: 'You are a senior JavaScript engineer. Fix ONLY the reported SonarQube issue while preserving all exports, function names, and existing behavior. Return ONLY the complete, valid JavaScript source file?no explanations, no markdown.' },
      { role: 'user', content: `Fix this SonarQube issue (${issue.rule || 'unknown'}): ${issue.message}\n\nCode:\n${content}` }
    ]
    })
  });

  const aiResult = await response.json();
  const rawContent = aiResult.choices[0]?.message?.content || '';
  let extracted = rawContent;
  const fenceStart = rawContent.indexOf('```');
  if (fenceStart !== -1) {
    const firstNewline = rawContent.indexOf('\n', fenceStart);
    const fenceEnd = firstNewline === -1 ? -1 : rawContent.indexOf('```', firstNewline + 1);
    if (firstNewline !== -1 && fenceEnd !== -1) {
      extracted = rawContent.slice(firstNewline + 1, fenceEnd);
    }
  }
  const fixedContent = extracted.trim() + '\n';

  // Apply fix
  await writeFile(fullFilePath, fixedContent);

  return { branch: branchName, status: 'remediated' };
}
