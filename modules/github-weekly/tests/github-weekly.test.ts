import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchWeekly, parseSearchJson, parseTrendingHtml, weekWindow } from "../backend/weekly.ts";
import { tidyIntro, withIntros, type IntroDeps } from "../backend/intro.ts";

const TRENDING_HTML = `
<article class="Box-row">
  <h2 class="h3 lh-condensed"><a href="/acme/rocket">acme / rocket</a></h2>
  <p class="col-9 color-fg-muted my-1 pr-4">A fast open-source toolkit for shipping agents.</p>
  <span itemprop="programmingLanguage">TypeScript</span>
  <a href="/acme/rocket/stargazers">12,345</a>
  <span class="d-inline-block float-sm-right">1,204 stars this week</span>
</article>
<article class="Box-row">
  <h2 class="h3 lh-condensed"><a href="/beta/ledger">beta / ledger</a></h2>
  <p class="col-9 color-fg-muted my-1 pr-4">Payments reconciliation in Go.</p>
  <span itemprop="programmingLanguage">Go</span>
  <a href="/beta/ledger/stargazers">900</a>
  <span class="d-inline-block float-sm-right">320 stars this week</span>
</article>
`;

const SEARCH_JSON = JSON.stringify({
  items: [{
    full_name: "gamma/notes",
    html_url: "https://github.com/gamma/notes",
    description: "Local-first notes",
    language: "Rust",
    stargazers_count: 800,
  }],
});

test("weekWindow reports the last completed Beijing week", () => {
  assert.deepEqual(weekWindow(new Date("2026-12-15T00:30:00Z")), { weekStart: "2026-12-07", weekEnd: "2026-12-13" });
  assert.deepEqual(weekWindow(new Date("2026-12-13T17:00:00Z")), { weekStart: "2026-12-07", weekEnd: "2026-12-13" });
});

test("parseTrendingHtml reads rank, language, stars and weekly stars", () => {
  const entries = parseTrendingHtml(TRENDING_HTML);
  assert.equal(entries.length, 2);
  assert.deepEqual(entries[0], {
    rank: 1,
    repo: "acme/rocket",
    url: "https://github.com/acme/rocket",
    description: "A fast open-source toolkit for shipping agents.",
    language: "TypeScript",
    starsTotal: 12345,
    starsWeek: 1204,
    introZh: null,
  });
  assert.equal(entries[1]?.repo, "beta/ledger");
  assert.equal(entries[1]?.starsWeek, 320);
});

test("parseSearchJson maps GitHub search repositories", () => {
  assert.deepEqual(parseSearchJson(SEARCH_JSON), [{
    rank: 1,
    repo: "gamma/notes",
    url: "https://github.com/gamma/notes",
    description: "Local-first notes",
    language: "Rust",
    starsTotal: 800,
    starsWeek: null,
    introZh: null,
  }]);
});

test("fetchWeekly uses Trending first and falls back to Search API", async () => {
  const seen: string[] = [];
  const snapshot = await fetchWeekly(new Date("2026-12-15T00:30:00Z"), {
    token: null,
    fetchText: async (url) => {
      seen.push(url);
      return TRENDING_HTML;
    },
  });
  assert.equal(snapshot.source, "trending");
  assert.equal(snapshot.weekStart, "2026-12-07");
  assert.equal(snapshot.entries.length, 2);
  assert.deepEqual(seen, ["https://github.com/trending?since=weekly"]);

  const fallbackSeen: Array<{ url: string; auth?: string }> = [];
  const fallback = await fetchWeekly(new Date("2026-12-15T00:30:00Z"), {
    token: "test-token",
    fetchText: async (url, headers) => {
      fallbackSeen.push({ url, auth: headers.authorization });
      if (url.includes("github.com/trending")) throw new Error("blocked");
      return SEARCH_JSON;
    },
  });
  assert.equal(fallback.source, "search");
  assert.equal(fallback.entries[0]?.repo, "gamma/notes");
  assert.equal(fallbackSeen.length, 2);
  assert.match(fallbackSeen[1]!.url, /api\.github\.com\/search\/repositories\?q=created%3A2026-12-07\.\.2026-12-13/);
  assert.equal(fallbackSeen[1]!.auth, "Bearer test-token");
});

const entry = (rank: number, repo: string) => ({ rank, repo, url: `https://github.com/${repo}`, description: null, language: null, starsTotal: null, starsWeek: null, introZh: null });

test("withIntros writes an introduction from each project README", async () => {
  const seen: Array<{ repo: string; readme: string }> = [];
  const deps: IntroDeps = {
    readme: async (repo) => `# ${repo}\nA toolkit.\n`,
    write: async ({ repo, readme }) => { seen.push({ repo, readme }); return `${repo} 的中文介绍`; },
  };
  const entries = await withIntros([entry(1, "acme/rocket"), entry(2, "beta/ledger")], deps);
  assert.deepEqual(entries.map((e) => e.introZh), ["acme/rocket 的中文介绍", "beta/ledger 的中文介绍"]);
  assert.deepEqual(seen, [{ repo: "acme/rocket", readme: "# acme/rocket\nA toolkit.\n" }, { repo: "beta/ledger", readme: "# beta/ledger\nA toolkit.\n" }]);
});

test("withIntros leaves a project without an introduction and goes on with the rest", async () => {
  const deps: IntroDeps = {
    readme: async (repo) => (repo === "acme/rocket" ? null : "readme"),
    write: async ({ repo }) => { if (repo === "beta/ledger") throw new Error("model unavailable"); return "有介绍"; },
  };
  const entries = await withIntros([entry(1, "acme/rocket"), entry(2, "beta/ledger"), entry(3, "gamma/notes")], deps);
  assert.deepEqual(entries.map((e) => e.introZh), [null, null, "有介绍"]);
});

test("withIntros keeps an introduction a project already has", async () => {
  const asked: string[] = [];
  const deps: IntroDeps = { readme: async (repo) => { asked.push(repo); return "readme"; }, write: async () => "新的介绍" };
  const entries = await withIntros([{ ...entry(1, "acme/rocket"), introZh: "已有介绍" }], deps);
  assert.deepEqual(entries.map((e) => e.introZh), ["已有介绍"]);
  assert.deepEqual(asked, []);
});

test("tidyIntro makes one plain paragraph and gives up on an empty answer", () => {
  assert.equal(tidyIntro("  第一句。\n\n- 第二句。  "), "第一句。 - 第二句。");
  assert.equal(tidyIntro("   \n "), null);
  const long = tidyIntro("字".repeat(400));
  assert.ok(long && long.length <= 161 && long.endsWith("…"));
});
