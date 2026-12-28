// GitHub weekly top-10: fetch Trending (weekly), fall back to GitHub Search API, and keep each week's snapshot.
import * as cheerio from "cheerio";
import { addDays, beijingDate, beijingParts } from "@aihot/contracts/time";
import { credential } from "@aihot/backend/config";
import { sql } from "@aihot/backend/db";
import { guardedFetch } from "@aihot/backend/lib/http-fetch";
import type { GitHubWeeklyEntry, GitHubWeeklyIssue, GitHubWeeklyResponse, GitHubWeeklyWeek } from "../types.ts";
import { withIntros } from "./intro.ts";

export interface WeeklySnapshot {
  weekStart: string;
  weekEnd: string;
  source: "trending" | "search";
  fetchedAt: string;
  entries: GitHubWeeklyEntry[];
}

type FetchText = (url: string, headers: Record<string, string>) => Promise<string>;

/** The last completed Beijing calendar week (Monday–Sunday), which a Monday run reports. */
export function weekWindow(now: Date): { weekStart: string; weekEnd: string } {
  const today = beijingDate(now);
  const weekday = beijingParts(now).weekday; // 0 = Sunday
  const daysSinceMonday = weekday === 0 ? 6 : weekday - 1;
  const currentMonday = addDays(today, -daysSinceMonday);
  const weekStart = addDays(currentMonday, -7);
  return { weekStart, weekEnd: addDays(weekStart, 6) };
}

function parseCount(text: string | undefined | null): number | null {
  if (!text) return null;
  const digits = text.replace(/[^\d]/g, "");
  if (!digits) return null;
  const n = Number.parseInt(digits, 10);
  return Number.isFinite(n) ? n : null;
}

export function parseTrendingHtml(html: string): GitHubWeeklyEntry[] {
  const $ = cheerio.load(html);
  const entries: GitHubWeeklyEntry[] = [];
  for (const el of $("article.Box-row").toArray()) {
    if (entries.length >= 10) break;
    const row = $(el);
    const href = row.find("h2 a").first().attr("href") ?? "";
    const path = href.replace(/^https?:\/\/github\.com/i, "").replace(/^\/+|\/+$/g, "");
    const parts = path.split("/").filter(Boolean);
    if (parts.length < 2) continue;
    const repo = `${parts[0]}/${parts[1]}`;
    const description = row.find("p").first().text().replace(/\s+/g, " ").trim() || null;
    const language = row.find('[itemprop="programmingLanguage"]').first().text().trim() || null;
    const starsTotal = parseCount(row.find('a[href$="/stargazers"]').first().text());
    const weekMatch = row.text().match(/([\d,]+)\s+stars?\s+(?:this week|today)/i);
    entries.push({
      rank: entries.length + 1,
      repo,
      url: `https://github.com/${repo}`,
      description,
      language,
      starsTotal,
      starsWeek: parseCount(weekMatch?.[1]),
      introZh: null,
    });
  }
  return entries;
}

export function parseSearchJson(text: string): GitHubWeeklyEntry[] {
  const data = JSON.parse(text) as { items?: Array<Record<string, unknown>> };
  const entries: GitHubWeeklyEntry[] = [];
  for (const item of data.items ?? []) {
    if (entries.length >= 10) break;
    const repo = typeof item.full_name === "string" ? item.full_name : "";
    const url = typeof item.html_url === "string" ? item.html_url : "";
    if (!repo || !url) continue;
    entries.push({
      rank: entries.length + 1,
      repo,
      url,
      description: typeof item.description === "string" && item.description.trim() ? item.description.trim() : null,
      language: typeof item.language === "string" && item.language.trim() ? item.language.trim() : null,
      starsTotal: typeof item.stargazers_count === "number" ? item.stargazers_count : null,
      starsWeek: null,
      introZh: null,
    });
  }
  return entries;
}

export async function fetchWeekly(now = new Date(), opts: { fetchText?: FetchText; token?: string | null } = {}): Promise<WeeklySnapshot> {
  const { weekStart, weekEnd } = weekWindow(now);
  const fetchedAt = now.toISOString();
  const fetchText: FetchText = opts.fetchText ?? (async (url, headers) => {
    const res = await guardedFetch(url, { headers, timeoutMs: 25_000 });
    if (res.status !== 200) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.text();
  });

  let trendingError: unknown = null;
  try {
    const html = await fetchText("https://github.com/trending?since=weekly", {
      accept: "text/html,application/xhtml+xml",
      "user-agent": "HotNewsBot/1.0",
    });
    const entries = parseTrendingHtml(html);
    if (entries.length > 0) return { weekStart, weekEnd, source: "trending", fetchedAt, entries };
    trendingError = new Error("trending page had no repositories");
  } catch (error) {
    trendingError = error;
  }

  const token = opts.token === undefined ? credential("collectors", "GITHUB_TOKEN") : opts.token;
  const query = new URLSearchParams({ q: `created:${weekStart}..${weekEnd}`, sort: "stars", order: "desc", per_page: "10" });
  const headers: Record<string, string> = {
    accept: "application/vnd.github+json",
    "user-agent": "HotNewsBot/1.0",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  try {
    const text = await fetchText(`https://api.github.com/search/repositories?${query.toString()}`, headers);
    const entries = parseSearchJson(text);
    if (entries.length > 0) return { weekStart, weekEnd, source: "search", fetchedAt, entries };
    throw new Error("search API returned no repositories");
  } catch (error) {
    throw new Error(`GitHub weekly fetch failed (trending: ${(trendingError as Error)?.message ?? trendingError}; search: ${(error as Error).message})`);
  }
}

export async function storeWeekly(snapshot: WeeklySnapshot): Promise<void> {
  await sql.begin(async (tx) => {
    await tx`
      INSERT INTO github_weekly_weeks (week_start, week_end, source, fetched_at)
      VALUES (${snapshot.weekStart}::date, ${snapshot.weekEnd}::date, ${snapshot.source}, ${snapshot.fetchedAt}::timestamptz)
      ON CONFLICT (week_start) DO UPDATE
      SET week_end = EXCLUDED.week_end, source = EXCLUDED.source, fetched_at = EXCLUDED.fetched_at`;
    await tx`DELETE FROM github_weekly_entries WHERE week_start = ${snapshot.weekStart}::date`;
    for (const e of snapshot.entries) {
      await tx`
        INSERT INTO github_weekly_entries (week_start, rank, repo, html_url, description, language, stars_total, stars_week, intro_zh)
        VALUES (${snapshot.weekStart}::date, ${e.rank}, ${e.repo}, ${e.url}, ${e.description}, ${e.language}, ${e.starsTotal}, ${e.starsWeek}, ${e.introZh})`;
    }
  });
}

export async function refreshWeekly(now = new Date()): Promise<WeeklySnapshot> {
  const fetched = await fetchWeekly(now);
  const snapshot = { ...fetched, entries: await withIntros(fetched.entries) };
  await storeWeekly(snapshot);
  return snapshot;
}

export async function readWeekly(week?: string | null): Promise<GitHubWeeklyResponse> {
  const weekRows = await sql<{ week_start: string; week_end: string; source: string; fetched_at: Date }[]>`
    SELECT week_start::text AS week_start, week_end::text AS week_end, source, fetched_at
    FROM github_weekly_weeks
    ORDER BY week_start DESC`;
  const weeks: GitHubWeeklyWeek[] = weekRows.map((r) => ({
    weekStart: r.week_start,
    weekEnd: r.week_end,
    source: r.source === "search" ? "search" : "trending",
    fetchedAt: new Date(r.fetched_at).toISOString(),
  }));
  const wanted = week ?? weeks[0]?.weekStart ?? null;
  const meta = wanted ? weeks.find((w) => w.weekStart === wanted) : undefined;
  if (!wanted || !meta) return { issue: null, weeks };

  const rows = await sql<{
    rank: number; repo: string; html_url: string; description: string | null; language: string | null;
    stars_total: number | null; stars_week: number | null; intro_zh: string | null;
  }[]>`
    SELECT rank, repo, html_url, description, language, stars_total, stars_week, intro_zh
    FROM github_weekly_entries
    WHERE week_start = ${wanted}::date
    ORDER BY rank`;
  const issue: GitHubWeeklyIssue = {
    ...meta,
    entries: rows.map((r) => ({
      rank: r.rank,
      repo: r.repo,
      url: r.html_url,
      description: r.description,
      language: r.language,
      starsTotal: r.stars_total,
      starsWeek: r.stars_week,
      introZh: r.intro_zh,
    })),
  };
  return { issue, weeks };
}
