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
