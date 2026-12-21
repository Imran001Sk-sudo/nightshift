import { log } from '../utils/logger.js';

export async function scout(sonarProjectKey) {
  const host = process.env.SONAR_HOST_URL;
  const token = process.env.SONAR_TOKEN;

  if (!host || !token || !sonarProjectKey) {
    throw new Error('SonarQube credentials missing. Check .env configuration.');
  }

  log(`Scouting issues for project: ${sonarProjectKey}...`);
  
  const response = await fetch(`${host}/api/issues/search?componentKeys=${sonarProjectKey}&statuses=OPEN`, {
    headers: { 'Authorization': `Bearer ${token}` }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch issues: ${response.statusText}`);
  }

  const data = await response.json();
  
  // Normalize and prioritize
  const severityMap = { 'BLOCKER': 4, 'CRITICAL': 3, 'MAJOR': 2, 'MINOR': 1 };
  
  return data.issues
    .map(issue => ({
      key: issue.key,
      rule: issue.rule,
      severity: issue.severity,
      component: issue.component,
      filePath: issue.component.split(':').slice(1).join(':'),
      line: issue.line,
      message: issue.message,
      attempts: 0,
      maxRetries: Number.parseInt(process.env.MAX_RETRIES || '3', 10)
    }))
    .sort((a, b) => severityMap[b.severity] - severityMap[a.severity]);
}
