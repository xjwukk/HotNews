import assert from "node:assert/strict";
import { test } from "node:test";
import Fastify from "fastify";
import { fetchWeekly, parseSearchJson, parseTrendingHtml, weekWindow } from "../backend/weekly.ts";
import { tidyIntro, withIntros, type IntroDeps } from "../backend/intro.ts";
import {
  detectReadmeLanguage, linkedChineseReadmes, loadReadme, pickReadmeFile, readmeNameKind, renderReadme, type ReadmeFetch,
} from "../backend/readme.ts";
import serverModule from "../server.ts";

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

const repoFile = (name: string, type = "file", repo = "acme/rocket") => ({
  name,
  path: name,
  type,
  download_url: `https://raw.githubusercontent.com/${repo}/main/${name}`,
});

test("pickReadmeFile prefers Chinese READMEs, then the default README, then English ones", () => {
  assert.equal(pickReadmeFile([repoFile("README.md"), repoFile("README.en.md"), repoFile("README.zh-CN.md")])?.name, "README.zh-CN.md");
  assert.equal(pickReadmeFile([repoFile("README.md"), repoFile("README_EN.md")])?.name, "README.md");
  assert.equal(pickReadmeFile([repoFile("README.md", "dir"), repoFile("README_EN.md")])?.name, "README_EN.md");
  assert.equal(pickReadmeFile([repoFile("CONTRIBUTING.md")]), null);
  assert.equal(readmeNameKind("README.zh-CN.md"), "zh");
  assert.equal(readmeNameKind("README_CN.md"), "zh");
  assert.equal(readmeNameKind("README-en.md"), "en");
  assert.equal(readmeNameKind("README.md"), "plain");
});

test("linkedChineseReadmes finds a Chinese translation linked from the default README", () => {
  const horizon = "**English** · [简体中文](docs/i18n/README.zh.md) · [日本語](docs/i18n/README.ja.md)";
  assert.deepEqual(linkedChineseReadmes(horizon, "Thysrael/Horizon", "README.md"), ["docs/i18n/README.zh.md"]);
  const absolute = "[简体中文](https://github.com/acme/rocket/blob/main/docs/zh/README.md)";
  assert.deepEqual(linkedChineseReadmes(absolute, "acme/rocket", "README.md"), ["docs/zh/README.md"]);
  assert.deepEqual(linkedChineseReadmes("[中文](docs/assets/logo.png)", "acme/rocket", "README.md"), []);
});

test("detectReadmeLanguage tells Chinese README text from English", () => {
  const zh = "# 项目介绍\n\n这是一个用于处理数据的开源工具，支持多种输入格式，安装后即可直接使用。".repeat(3);
  const en = "# Project\n\nAn open-source toolkit for processing data with many input formats.";
  assert.equal(detectReadmeLanguage(zh), "zh");
  assert.equal(detectReadmeLanguage(en), "en");
  assert.equal(detectReadmeLanguage(""), "other");
});

test("renderReadme resolves relative links and images and drops unsafe markup", () => {
  const html = renderReadme(
    "# 项目\n\n[指南](docs/guide.md#start) [坏](javascript:alert)\n\n![示意图](docs/demo.png)\n\n<script>alert(1)</script>\n\n## 安装\n\n内容",
    "acme/rocket",
    "README.zh-CN.md",
  );
  assert.match(html, /<h2 id="项目">项目<\/h2>/);
  assert.match(html, /href="https:\/\/github\.com\/acme\/rocket\/blob\/HEAD\/docs\/guide\.md#start"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /src="https:\/\/raw\.githubusercontent\.com\/acme\/rocket\/HEAD\/docs\/demo\.png"/);
  assert.match(html, /<h2 id="安装">安装<\/h2>/);
  assert.doesNotMatch(html, /<script|javascript:/i);
});

function fakeReadmeFetch(handlers: Record<string, () => { status: number; text: string; truncated?: boolean }>) {
  const calls: Array<{ url: string; headers: Record<string, string> }> = [];
  const fetch: ReadmeFetch = async (url, headers) => {
    calls.push({ url, headers });
    const key = url in handlers ? url : Object.keys(handlers).find((prefix) => url.startsWith(prefix));
    if (!key) throw new Error(`unexpected fetch ${url}`);
    return handlers[key]!();
  };
  return { fetch, calls };
}

test("loadReadme downloads the Chinese README first and caches the result", async () => {
  const repo = "acme/zh-readme-test";
  const listing = [
    repoFile("README.md", "file", repo),
    repoFile("README.zh-CN.md", "file", repo),
  ];
  const { fetch, calls } = fakeReadmeFetch({
    [`https://api.github.com/repos/${repo}/contents/README.zh-CN.md`]: () => ({
      status: 200,
      text: "# 中文说明\n\n这是一个用于处理数据的开源工具，支持多种输入格式，安装后即可直接使用。".repeat(2),
    }),
    "https://api.github.com/": () => ({ status: 200, text: JSON.stringify(listing) }),
  });
  const now = 1_800_000_000_000;
  const first = await loadReadme(repo, { fetch, token: "secret-token", now });
  assert.equal(first?.path, "README.zh-CN.md");
  assert.equal(first?.language, "zh");
  assert.match(first!.html, /中文说明/);
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.headers.authorization === "Bearer secret-token"));

  const again = await loadReadme(repo, { fetch, token: "secret-token", now: now + 1000 });
  assert.deepEqual(again, first);
  assert.equal(calls.length, 2);
});

test("loadReadme falls back to the raw download URL when the Contents API cannot serve the file", async () => {
  const repo = "acme/raw-fallback-test";
  const listing = [repoFile("README.md", "file", repo)];
  const { fetch, calls } = fakeReadmeFetch({
    [`https://api.github.com/repos/${repo}/contents/README.md`]: () => ({ status: 403, text: "too large" }),
    [`https://api.github.com/repos/${repo}/contents/`]: () => ({ status: 200, text: JSON.stringify(listing) }),
    "https://raw.githubusercontent.com/": () => ({
      status: 200,
      text: "# Project\n\nAn open-source toolkit for processing data with many input formats.",
    }),
  });
  const readme = await loadReadme(repo, { fetch, token: "secret-token" });
  assert.equal(readme?.path, "README.md");
  assert.equal(calls.length, 3);
  assert.equal(calls.find((c) => c.url.startsWith("https://raw.githubusercontent.com/"))?.headers.authorization, undefined);
});

test("loadReadme follows a Chinese translation linked from the default README", async () => {
  const repo = "acme/linked-zh-test";
  const listing = [repoFile("README.md", "file", repo)];
  const defaultMd = `**English** · [简体中文](docs/i18n/README.zh.md) · [日本語](docs/i18n/README.ja.md)\n\n${"An open-source toolkit for processing data. ".repeat(5)}`;
  const zhMd = `# 中文说明\n\n${"这是一个用于处理数据的开源工具，支持多种输入格式。".repeat(5)}`;
  const { fetch, calls } = fakeReadmeFetch({
    [`https://api.github.com/repos/${repo}/contents/README.md`]: () => ({ status: 200, text: defaultMd }),
    [`https://api.github.com/repos/${repo}/contents/docs/i18n/README.zh.md`]: () => ({ status: 200, text: zhMd }),
    "https://api.github.com/": () => ({ status: 200, text: JSON.stringify(listing) }),
  });
  const readme = await loadReadme(repo, { fetch, token: null });
  assert.equal(readme?.path, "docs/i18n/README.zh.md");
  assert.equal(readme?.language, "zh");
  assert.match(readme!.html, /中文说明/);
  assert.match(readme!.url, /\/blob\/HEAD\/docs\/i18n\/README\.zh\.md$/);
  assert.equal(calls.length, 3);
});

test("loadReadme falls back to the default English README when there is no Chinese one", async () => {
  const repo = "acme/en-readme-test";
  const listing = [repoFile("README.md", "file", repo)];
  const { fetch } = fakeReadmeFetch({
    [`https://api.github.com/repos/${repo}/contents/README.md`]: () => ({
      status: 200,
      text: "# Project\n\nAn open-source toolkit for processing data with many input formats.",
    }),
    "https://api.github.com/": () => ({ status: 200, text: JSON.stringify(listing) }),
  });
  const readme = await loadReadme(repo, { fetch, token: null });
  assert.equal(readme?.path, "README.md");
  assert.equal(readme?.language, "en");
});

test("loadReadme uses GitHub's default lookup for a README outside the repository root", async () => {
  const repo = "acme/docs-readme-test";
  const { fetch, calls } = fakeReadmeFetch({
    [`https://api.github.com/repos/${repo}/contents/.github/README.md`]: () => ({
      status: 200,
      text: "# Project\n\nAn open-source toolkit for processing data with many input formats.",
    }),
    [`https://api.github.com/repos/${repo}/contents/`]: () => ({ status: 200, text: "[]" }),
    [`https://api.github.com/repos/${repo}/readme`]: () => ({
      status: 200,
      text: JSON.stringify({ path: ".github/README.md", download_url: `https://raw.githubusercontent.com/${repo}/main/.github/README.md` }),
    }),
  });
  const readme = await loadReadme(repo, { fetch, token: null });
  assert.equal(readme?.path, ".github/README.md");
  assert.match(readme!.url, /\/blob\/HEAD\/\.github\/README\.md$/);
  assert.equal(calls.length, 3);
});

test("loadReadme returns null when the repository has no README", async () => {
  const repo = "acme/no-readme-test";
  const { fetch } = fakeReadmeFetch({
    "https://api.github.com/": () => ({ status: 404, text: "{}" }),
  });
  assert.equal(await loadReadme(repo, { fetch, token: null }), null);
});

test("the README endpoint rejects an invalid repository name", async () => {
  const app = Fastify();
  serverModule.http?.(app);
  const res = await app.inject({ method: "GET", url: "/api/modules/github-weekly/readme?repo=not-a-repo" });
  assert.equal(res.statusCode, 400);
  assert.equal(res.headers["cache-control"], "no-store");
  assert.deepEqual(res.json(), { error: "invalid_repo" });
  await app.close();
});
