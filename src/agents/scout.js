import { log } from '../utils/logger.js';

export async function scout(sonarProjectKey) {
  log(`Scouting issues for project: ${sonarProjectKey}...`);
  // Implementation will use omega-sdk/sonar-mcp to list issues
  return [{ id: 'issue-1', title: 'Fix bug A', attempts: 0 }];
}
