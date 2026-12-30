// Public data shapes shared by the module's api and its web page.
export interface GitHubWeeklyEntry {
  rank: number;
  repo: string;
  url: string;
  description: string | null;
  language: string | null;
  starsTotal: number | null;
  starsWeek: number | null;
  /** A Chinese introduction written from the project's README; null when it has none yet. */
  introZh: string | null;
}

export interface GitHubWeeklyIssue {
  weekStart: string;
  weekEnd: string;
  source: "trending" | "search";
  fetchedAt: string;
  entries: GitHubWeeklyEntry[];
}

export interface GitHubWeeklyWeek {
  weekStart: string;
  weekEnd: string;
  source: "trending" | "search";
  fetchedAt: string;
}

export interface GitHubWeeklyResponse {
  issue: GitHubWeeklyIssue | null;
  weeks: GitHubWeeklyWeek[];
}

export type GitHubReadmeLanguage = "zh" | "en" | "other";

/** A project's full README, rendered to sanitized HTML; Chinese versions are preferred when the repo has one. */
export interface GitHubWeeklyReadme {
  repo: string;
  path: string;
  language: GitHubReadmeLanguage;
  html: string;
  url: string;
  truncated: boolean;
}
