export interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  basePath: string;
  pagesUrl: string;
  settingsUrl: string;
  actionsUrl: string;
}

export function parseGitHubRepoUrl(rawUrl: string): ParsedGitHubRepo | null;
export function detectDefaultEasyBizDbPath(options?: {
  env?: Record<string, string | undefined>;
  repoRoot?: string;
}): string;
export function findLatestBiReport(searchDirs?: string[]): string;
export function snapshotDatabaseCopy(sourceDbPath: string): {
  snapDir: string;
  dbPath: string;
  cleanup: () => void;
};
