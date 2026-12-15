import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchWeekly, parseSearchJson, parseTrendingHtml, weekWindow } from "../backend/weekly.ts";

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
