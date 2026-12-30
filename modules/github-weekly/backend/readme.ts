// Full README of a project on the weekly list: a Chinese version when the repository has one, otherwise
// its default README. Rendered to sanitized HTML on the server; readers never trigger a model call.
import * as cheerio from "cheerio";
import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { credential } from "@aihot/backend/config";
import { guardedFetch } from "@aihot/backend/lib/http-fetch";
import type { GitHubReadmeLanguage, GitHubWeeklyReadme } from "../types.ts";

export const GITHUB_REPO_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/;

const USER_AGENT = "HotNewsBot/1.0";
const README_MAX_BYTES = 1024 * 1024;
const README_TTL_MS = 6 * 60 * 60 * 1000;
const README_MISS_TTL_MS = 10 * 60 * 1000;
const README_CACHE_MAX = 200;
const README_EXTENSION = /\.(?:md|markdown|mdx|rst|txt|adoc|org)$/i;

export interface GitHubFile {
  name: string;
  path: string;
  type?: string;
  download_url?: string | null;
}

export interface ReadmeHttpResponse {
  status: number;
  text: string;
  truncated?: boolean;
}

export type ReadmeFetch = (
  url: string,
  headers: Record<string, string>,
  options?: { maxBytes?: number; truncate?: boolean },
) => Promise<ReadmeHttpResponse>;

export interface ReadmeDeps {
  fetch?: ReadmeFetch;
  token?: string | null;
  now?: number;
}

/** "zh" / "en" from a README file name, "plain" for README.md and friends, null when it is not a README. */
export function readmeNameKind(name: string): "zh" | "en" | "plain" | null {
  const lower = name.toLowerCase();
  if (!/^readme(?:[._-]|$)/.test(lower)) return null;
  if (lower !== "readme" && !README_EXTENSION.test(lower)) return null;
  const tail = lower.slice("readme".length);
  if (/[\u3400-\u9fff]/u.test(tail) || /(?:^|[._-])(?:zh|zho|chs|cht|cn|chinese)(?:[._-]|$)/i.test(tail)) return "zh";
  if (/(?:^|[._-])(?:en|eng|english)(?:[._-]|$)/i.test(tail)) return "en";
  return "plain";
}

function readmeTieBreak(name: string, kind: "zh" | "en" | "plain"): number {
  const lower = name.toLowerCase();
  if (kind === "plain") {
    if (lower === "readme.md") return 0;
    if (["readme.markdown", "readme.mdx", "readme.rst", "readme.txt", "readme.adoc", "readme.org", "readme"].includes(lower)) return 1;
    return 2;
  }
  if (kind === "zh") {
    if (/zh[-_]?(?:cn|hans)|[-_.]cn(?:[._-]|$)/i.test(lower)) return 0;
    return 1;
  }
  if (/en[-_]?(?:us|gb)|^readme[._-]en(?:[._-]|$)/i.test(lower)) return 0;
  return 1;
}

/** The README file a repository's root names best: Chinese versions first, then the default, then English. */
export function pickReadmeFile(files: readonly GitHubFile[]): GitHubFile | null {
  const candidates: Array<{ file: GitHubFile; kind: "zh" | "en" | "plain"; tie: number }> = [];
  for (const file of files) {
    if (file.type && file.type !== "file") continue;
    const kind = readmeNameKind(file.name);
    if (!kind) continue;
    candidates.push({ file, kind, tie: readmeTieBreak(file.name, kind) });
  }
  const rank = (kind: "zh" | "en" | "plain") => (kind === "zh" ? 0 : kind === "plain" ? 1 : 2);
  candidates.sort((a, b) => rank(a.kind) - rank(b.kind) || a.tie - b.tie || a.file.name.localeCompare(b.file.name));
  return candidates[0]?.file ?? null;
}

/** Whether the README text itself is mainly Chinese, English, or neither (for an untagged README.md). */
export function detectReadmeLanguage(markdown: string): GitHubReadmeLanguage {
  const sample = markdown.slice(0, 12_000);
  const cjk = (sample.match(/[\u3400-\u9fff]/gu) ?? []).length;
  const latin = (sample.match(/[A-Za-z]/g) ?? []).length;
  if (cjk >= 30 && cjk * 5 >= latin) return "zh";
  if (latin >= 30) return "en";
  return "other";
}

function githubSlug(text: string, used: Map<string, number>): string {
  const base = text.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s+/g, "-").replace(/-+/g, "-");
  if (!base) return "";
  const count = used.get(base) ?? 0;
  used.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}

const ALLOWED_TAGS = [
  "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "blockquote", "pre", "code",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "a", "img", "figure", "figcaption",
  "strong", "em", "b", "i", "u", "s", "del", "sup", "sub", "mark", "span", "dl", "dt", "dd", "details",
  "summary", "kbd", "picture", "video", "source", "input",
];

const ALLOWED_ATTRIBUTES: sanitizeHtml.IOptions["allowedAttributes"] = {
  a: ["href", "title", "target", "rel"],
  img: ["src", "alt", "width", "height", "title"],
  h1: ["id"], h2: ["id"], h3: ["id"], h4: ["id"], h5: ["id"], h6: ["id"],
  code: ["class"],
  pre: ["class"],
  th: ["align", "colspan", "rowspan"],
  td: ["align", "colspan", "rowspan"],
  input: ["type", "checked", "disabled"],
  details: ["open"],
  video: ["src", "poster", "width", "height", "controls", "playsinline", "preload"],
  source: ["src", "type"],
};

/** Markdown to safe HTML for the README sheet: relative links/images point at GitHub and scripts are dropped. */
export function renderReadme(markdown: string, repo: string, readmePath: string): string {
  const dir = readmePath.includes("/") ? readmePath.slice(0, readmePath.lastIndexOf("/") + 1) : "";
  const blobBase = `https://github.com/${repo}/blob/HEAD/${dir}`;
  const rawBase = `https://raw.githubusercontent.com/${repo}/HEAD/${dir}`;
  const $ = cheerio.load(String(marked.parse(markdown, { async: false, gfm: true })), null, false);
  const used = new Map<string, number>();
  $("h1, h2, h3, h4, h5, h6").each((_, el) => {
    const heading = $(el);
    const id = githubSlug(heading.text(), used);
    if (id) heading.attr("id", id);
  });
  const resolve = (value: string, base: string): string => {
    if (!value || value.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith("//")) return value;
    try {
      return new URL(value, base).href;
    } catch {
      return value;
    }
  };
  $("a[href]").each((_, el) => {
    const link = $(el);
    const href = resolve(link.attr("href") ?? "", blobBase);
    link.attr("href", href);
    if (/^https?:\/\//i.test(href)) link.attr({ target: "_blank", rel: "noopener noreferrer" });
  });
  $("img[src]").each((_, el) => {
    const img = $(el);
    img.attr("src", resolve(img.attr("src") ?? "", rawBase));
  });
  return sanitizeHtml($.html(), {
    allowedTags: ALLOWED_TAGS,
    nonTextTags: ["script", "style", "noscript", "textarea", "option", "iframe", "object", "embed", "svg", "math"],
    allowedAttributes: ALLOWED_ATTRIBUTES,
    allowedClasses: { code: [/^language-[\w-]+$/], pre: [/^language-[\w-]+$/] },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https", "data"] },
    allowedSchemesAppliedToAttributes: ["href", "src", "poster"],
    allowProtocolRelative: false,
    transformTags: {
      h1: (_tagName, attribs) => ({ tagName: "h2", attribs }),
    },
  });
}

const defaultFetch: ReadmeFetch = async (url, headers, options) => {
  const res = await guardedFetch(url, {
    headers,
    timeoutMs: 25_000,
    maxBytes: options?.maxBytes,
    truncate: options?.truncate,
  });
  return { status: res.status, text: res.text(), truncated: res.truncated };
};

function repoApiPath(repo: string): string {
  return repo.split("/").map(encodeURIComponent).join("/");
}

function tokenOf(deps: ReadmeDeps): string | null {
  return deps.token === undefined ? credential("collectors", "GITHUB_TOKEN") : deps.token;
}

const CHINESE_PATH_SEGMENT = /^(?:zh(?:[-_](?:cn|hans|hant|tw|hk|mo))?|cn|chinese)$/i;

function isChineseReadmeTarget(path: string, linkText: string): boolean {
  const segments = path.split("/").filter(Boolean);
  const base = segments.at(-1) ?? "";
  const kind = readmeNameKind(base);
  if (kind === "zh") return true;
  if (kind !== null && segments.slice(0, -1).some((segment) => CHINESE_PATH_SEGMENT.test(segment))) return true;
  const markdownLike = kind !== null || README_EXTENSION.test(base);
  return markdownLike && /(?:中文|简体|繁體|繁体|chinese)/i.test(linkText);
}

/**
 * Chinese-language README paths linked from a default README, in document order. Repositories often keep
 * translations under docs/i18n/README.zh.md and link them from the language switcher at the top.
 */
export function linkedChineseReadmes(markdown: string, repo: string, readmePath: string): string[] {
  const dir = readmePath.includes("/") ? readmePath.slice(0, readmePath.lastIndexOf("/") + 1) : "";
  const base = `https://github.com/${repo}/blob/HEAD/${dir}`;
  const repoPath = new URL(`https://github.com/${repo}`).pathname.replace(/\/$/, "").toLowerCase();
  const $ = cheerio.load(String(marked.parse(markdown, { async: false, gfm: true })), null, false);
  const seen = new Set<string>([readmePath.replace(/^\/+/, "").toLowerCase()]);
  const found: Array<{ path: string; rank: number; order: number }> = [];
  let order = 0;
  $("a[href]").each((_, el) => {
    const link = $(el);
    const href = (link.attr("href") ?? "").trim();
    if (!href || href.startsWith("#")) return;
    let url: URL;
    try {
      url = new URL(href, base);
    } catch {
      return;
    }
    if (url.origin !== "https://github.com") return;
    let pathname: string;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return;
    }
    const lower = pathname.toLowerCase();
    let path: string | null = null;
    for (const marker of ["/blob/", "/raw/"]) {
      const prefix = `${repoPath}${marker}`;
      if (!lower.startsWith(prefix)) continue;
      const rest = pathname.slice(prefix.length);
      const slash = rest.indexOf("/");
      if (slash > 0) path = rest.slice(slash + 1);
      break;
    }
    if (!path) return;
    path = path.replace(/^\.?\//, "").replace(/\/+$/, "");
    if (!path || seen.has(path.toLowerCase())) return;
    const linkText = (link.text() || link.find("img").attr("alt") || "").trim();
    if (!isChineseReadmeTarget(path, linkText)) return;
    seen.add(path.toLowerCase());
    const baseName = path.slice(path.lastIndexOf("/") + 1);
    const kind = readmeNameKind(baseName);
    const parentChinese = path.split("/").slice(0, -1).some((segment) => CHINESE_PATH_SEGMENT.test(segment));
    const rank = kind === "zh" ? 0 : parentChinese ? 1 : 2;
    found.push({ path, rank, order: order++ });
  });
  found.sort((a, b) => a.rank - b.rank || a.order - b.order);
  return found.slice(0, 4).map((candidate) => candidate.path);
}

async function fetchMarkdownFile(
  apiPath: string,
  path: string,
  downloadUrl: string | null | undefined,
  fetchText: ReadmeFetch,
  apiHeaders: Record<string, string>,
  rawHeaders: Record<string, string>,
): Promise<{ markdown: string; truncated: boolean } | null> {
  const segments = path.split("/").map(encodeURIComponent).join("/");
  const sources: Array<{ url: string; headers: Record<string, string> }> = [
    { url: `https://api.github.com/repos/${apiPath}/contents/${segments}`, headers: { ...apiHeaders, accept: "application/vnd.github.raw" } },
  ];
  if (downloadUrl && /^https:\/\/raw\.githubusercontent\.com\//i.test(downloadUrl)) {
    sources.push({ url: downloadUrl, headers: rawHeaders });
  } else {
    sources.push({ url: `https://raw.githubusercontent.com/${apiPath}/HEAD/${segments}`, headers: rawHeaders });
  }
  let lastError: unknown = null;
  for (const source of sources) {
    try {
      const res = await fetchText(source.url, source.headers, { maxBytes: README_MAX_BYTES, truncate: true });
      if (res.status === 200 && res.text.trim()) return { markdown: res.text, truncated: res.truncated === true };
      if (res.status !== 404) lastError = new Error(`README fetch failed with HTTP ${res.status}`);
    } catch (error) {
      lastError = error;
    }
  }
  if (lastError) throw lastError;
  return null;
}

async function fetchGitHubReadme(repo: string, deps: ReadmeDeps = {}): Promise<GitHubWeeklyReadme | null> {
  if (!GITHUB_REPO_PATTERN.test(repo)) throw new Error("invalid repo");
  const fetchText = deps.fetch ?? defaultFetch;
  const token = tokenOf(deps);
  const apiPath = repoApiPath(repo);
  const apiHeaders: Record<string, string> = {
    accept: "application/vnd.github+json",
    "user-agent": USER_AGENT,
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  const rawHeaders: Record<string, string> = {
    accept: "text/plain,text/markdown,*/*;q=0.8",
    "user-agent": USER_AGENT,
  };

  let file: { name: string; path: string; download_url?: string | null } | null = null;
  let chinese = false;
  let apiError: unknown = null;
  try {
    const listing = await fetchText(`https://api.github.com/repos/${apiPath}/contents/`, apiHeaders);
    if (listing.status === 404) return null;
    if (listing.status === 200) {
      const items = JSON.parse(listing.text) as unknown;
      if (Array.isArray(items)) {
        const picked = pickReadmeFile(items as GitHubFile[]);
        if (picked) {
          file = { name: picked.name, path: picked.path, download_url: picked.download_url };
          chinese = readmeNameKind(picked.name) === "zh";
        }
      }
    } else if (listing.status === 403 || listing.status === 429 || listing.status >= 500) {
      apiError = new Error(`GitHub API HTTP ${listing.status}`);
    }
  } catch (error) {
    // A failed root listing falls through to GitHub's default README endpoint.
    apiError = error;
  }

  if (!file || (!chinese && readmeNameKind(file.name) !== "plain")) {
    // GitHub's own default lookup also finds README files under .github/ and docs/.
    try {
      const res = await fetchText(`https://api.github.com/repos/${apiPath}/readme`, apiHeaders);
      if (res.status === 200) {
        const parsed = JSON.parse(res.text) as { path?: unknown; download_url?: unknown };
        if (typeof parsed.path === "string") {
          const slash = parsed.path.lastIndexOf("/");
          file = {
            name: slash >= 0 ? parsed.path.slice(slash + 1) : parsed.path,
            path: parsed.path,
            download_url: typeof parsed.download_url === "string" ? parsed.download_url : null,
          };
        }
      } else if (res.status === 404 && !file) {
        if (apiError) throw apiError;
        return null;
      } else if (!file && (res.status === 403 || res.status === 429 || res.status >= 500)) {
        throw new Error(`GitHub API HTTP ${res.status}`);
      }
    } catch (error) {
      if (!file) throw error;
    }
  }
  if (!file) {
    if (apiError) throw apiError;
    return null;
  }

  const initial = await fetchMarkdownFile(apiPath, file.path, file.download_url, fetchText, apiHeaders, rawHeaders);
  if (!initial) return null;

  let selectedPath = file.path;
  let markdown = initial.markdown;
  let truncated = initial.truncated;
  const named = readmeNameKind(file.name);
  let language: GitHubReadmeLanguage = named === "zh" || named === "en" ? named : detectReadmeLanguage(markdown);

  if (language !== "zh") {
    for (const candidatePath of linkedChineseReadmes(markdown, repo, selectedPath)) {
      try {
        const candidate = await fetchMarkdownFile(apiPath, candidatePath, null, fetchText, apiHeaders, rawHeaders);
        if (!candidate) continue;
        selectedPath = candidatePath;
        markdown = candidate.markdown;
        truncated = candidate.truncated;
        language = "zh";
        break;
      } catch {
        // A missing or unreachable translation keeps the default README.
      }
    }
  }

  const segments = selectedPath.split("/").map(encodeURIComponent).join("/");
  return {
    repo,
    path: selectedPath,
    language,
    html: renderReadme(markdown, repo, selectedPath),
    url: `https://github.com/${repo}/blob/HEAD/${segments}`,
    truncated,
  };
}

interface CachedReadme {
  value: GitHubWeeklyReadme | null;
  expiresAt: number;
}

const cache = new Map<string, CachedReadme>();
const pending = new Map<string, Promise<GitHubWeeklyReadme | null>>();

/** Fetches a project's README once and keeps it briefly, sharing an in-flight fetch between readers. */
export async function loadReadme(repo: string, deps: ReadmeDeps = {}): Promise<GitHubWeeklyReadme | null> {
  const now = deps.now ?? Date.now();
  const hit = cache.get(repo);
  if (hit && hit.expiresAt > now) return hit.value;
  if (hit) cache.delete(repo);
  const inflight = pending.get(repo);
  if (inflight) return inflight;

  const task = fetchGitHubReadme(repo, deps)
    .then((value) => {
      cache.delete(repo);
      cache.set(repo, { value, expiresAt: now + (value ? README_TTL_MS : README_MISS_TTL_MS) });
      while (cache.size > README_CACHE_MAX) {
        const oldest = cache.keys().next().value;
        if (oldest === undefined) break;
        cache.delete(oldest);
      }
      return value;
    })
    .finally(() => {
      pending.delete(repo);
    });
  pending.set(repo, task);
  return task;
}
