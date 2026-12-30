import { useEffect, useState } from "react";
import { useLoaderData, type MetaFunction } from "react-router";
import type { GitHubWeeklyEntry, GitHubWeeklyReadme, GitHubWeeklyResponse } from "@aihot/github-weekly/types";
import { useT, L, localeOf, translator } from "@aihot/web/lib/i18n";
import { cachedPage, loadOr404 } from "@aihot/web/lib/api.server";
import { pageReuse } from "@aihot/web/lib/page-reuse";
import { breadcrumbLd, pageMeta } from "@aihot/web/lib/seo";
import { AsideCard, EmptyState, ReadingLayout } from "@aihot/web/components/ui/Page";
import { PhoneBar } from "@aihot/web/components/shell/PhoneBar";
import { IconGithub, IconExternal } from "@aihot/web/components/icons";
import { Sheet } from "@aihot/web/components/ui/Sheet";
import { ArticleBody } from "@aihot/web/features/item/ArticleBody";
import { Link } from "@aihot/web/lib/link";
import { formatCount } from "@aihot/web/lib/format";
import type { Screen } from "@aihot/web/components/shell/screens";

export const handle: Screen = { tab: "github-weekly", name: L("GitHub 周榜", "GitHub Weekly") };
export { pageHeaders as headers } from "@aihot/web/lib/api.server";
export const { clientLoader, shouldRevalidate } = pageReuse<typeof loader>();

export async function loader({ request }: { request: Request }) {
  const week = new URL(request.url).searchParams.get("week");
  const query = week ? `?week=${encodeURIComponent(week)}` : "";
  return cachedPage(300, await loadOr404<GitHubWeeklyResponse>(`/api/modules/github-weekly${query}`, { signal: request.signal }));
}

export const meta: MetaFunction = ({ location }) => {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  return pageMeta({
    locale,
    title: t("GitHub 周榜：每周热点项目 Top10", "GitHub Weekly: Top 10 trending projects"),
    description: t(
      "每周 GitHub 热点项目 Top10：按 GitHub Trending 周榜或官方 Search API 汇总，含仓库简介、语言、Star 总数与本周新增。",
      "The top 10 trending GitHub projects each week, with descriptions, languages and star counts.",
    ),
    path: "/github-weekly",
    jsonLd: breadcrumbLd([{ name: L("GitHub 周榜", "GitHub Weekly"), path: "/github-weekly" }], locale),
  });
};

function weekRange(start: string, end: string): string {
  return `${start} ~ ${end}`;
}

type ReadmeState =
  | { status: "loading" }
  | { status: "ready"; data: GitHubWeeklyReadme }
  | { status: "error" };

function ReadmePanel({ entry }: { entry: GitHubWeeklyEntry }) {
  const t = useT();
  const [state, setState] = useState<ReadmeState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    fetch(`/api/modules/github-weekly/readme?repo=${encodeURIComponent(entry.repo)}`, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as GitHubWeeklyReadme;
        if (!controller.signal.aborted) setState({ status: "ready", data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });
    return () => controller.abort();
  }, [entry.repo]);

  if (state.status === "loading") {
    return <div className="px-5 py-8 text-ui-label text-ink-3">{t("正在读取 README…", "Loading README…")}</div>;
  }
  if (state.status === "error") {
    return (
      <div className="px-5 py-8">
        <p className="text-ui-label leading-[1.75] text-ink-2">
          {t(
            "暂时无法读取这个项目的 README，请稍后再试，或到 GitHub 查看仓库。",
            "Could not load this project's README. Try again later or open the repository on GitHub.",
          )}
        </p>
        <a
          href={entry.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1 text-ui-label font-medium text-accent hover:underline"
        >
          {t("在 GitHub 打开", "Open on GitHub")}
          <IconExternal size={13} />
        </a>
      </div>
    );
  }
  const { data } = state;
  return (
    <div className="px-5 pb-6">
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-caption text-ink-3">
        <span>{data.path}</span>
        {data.language === "zh" ? <span>{t("中文版", "Chinese")}</span> : data.language === "en" ? <span>English</span> : null}
        <a
          href={entry.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-accent hover:underline"
        >
          {t("在 GitHub 打开", "Open on GitHub")}
          <IconExternal size={12} />
        </a>
      </div>
      {data.truncated ? (
        <p className="mb-4 text-ui-caption leading-[1.7] text-ink-4">
          {t(
            "README 过长，这里只显示前一部分，完整内容请到 GitHub 查看。",
            "This README is long; only the beginning is shown here. Open GitHub for the full file.",
          )}
        </p>
      ) : null}
      <ArticleBody html={data.html} bodyKey={`readme:${entry.repo}:${data.path}`} />
    </div>
  );
}

export default function GitHubWeeklyPage() {
  const t = useT();
  const data = useLoaderData<typeof loader>() as GitHubWeeklyResponse;
  const issue = data.issue;
  const weeks = data.weeks;
  const [readmeEntry, setReadmeEntry] = useState<GitHubWeeklyEntry | null>(null);
  const [readmeOpen, setReadmeOpen] = useState(false);
  const openReadme = (entry: GitHubWeeklyEntry) => {
    setReadmeEntry(entry);
    setReadmeOpen(true);
  };

  const aside = (
    <>
      <AsideCard title={t("往期榜单", "Past issues")}>
        {weeks.length === 0 ? (
          <p className="text-ui-label leading-[1.75] text-ink-3">{t("还没有往期记录。", "No past issues yet.")}</p>
        ) : (
          <nav aria-label={t("往期榜单", "Past issues")} className="-mx-2 -mb-1">
            {weeks.map((w) => {
              const active = issue?.weekStart === w.weekStart;
              return (
                <Link
                  key={w.weekStart}
                  to={`/github-weekly?week=${w.weekStart}`}
                  className={`flex items-center justify-between rounded-control px-2 py-2 text-ui-label-lg transition-colors ${active ? "bg-well font-medium text-ink" : "text-ink-2 hover:bg-bg-sunk hover:text-ink"}`}
                >
                  <span>{weekRange(w.weekStart, w.weekEnd)}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </AsideCard>
      <AsideCard title={t("榜单说明", "About this list")}>
        <p className="text-ui-label leading-[1.75] text-ink-3">
          {t(
            "每周一更新上一周的热门项目：优先读取 GitHub Trending 周榜，读取失败时回退到 GitHub 官方 Search API，按当周新建仓库的 Star 数排序。",
            "Updated every Monday for the previous week. It reads GitHub Trending (weekly) first, falling back to GitHub's official Search API sorted by stars of repositories created that week.",
          )}
        </p>
      </AsideCard>
    </>
  );

  return (
    <>
      <PhoneBar title={t("GitHub 周榜", "GitHub Weekly")} />
      <ReadingLayout aside={aside}>
        <header className="pb-5">
          <h1 data-page-title="" className="flex items-center gap-2.5 text-ui-heading-lg font-semibold leading-[1.3] text-ink">
            <IconGithub size={28} />
            {t("GitHub 周榜", "GitHub Weekly")}
          </h1>
          <p className="mt-1.5 text-ui-label text-ink-3">
            {t(
              "每周热点项目 Top10，按当周热度整理。点击项目名查看完整 README（优先中文，其次英文）。",
              "The top 10 trending projects of the week. Click a project to read its full README (Chinese first, then English).",
            )}
          </p>
        </header>

        {!issue ? (
          <div className="card">
            <EmptyState title={t("本周榜单还没更新", "No issue yet")}>
              {t("每周一自动更新一次，稍后再来看看。", "The list updates every Monday. Check back soon.")}
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-caption text-ink-3">
              <span className="font-medium text-ink-2">{weekRange(issue.weekStart, issue.weekEnd)}</span>
              <span>{issue.source === "search" ? t("来源：GitHub Search API", "Source: GitHub Search API") : t("来源：GitHub Trending 周榜", "Source: GitHub Trending (weekly)")}</span>
              <span>{t(`更新于 ${issue.fetchedAt.slice(0, 16).replace("T", " ")} UTC`, `Updated ${issue.fetchedAt.slice(0, 16).replace("T", " ")} UTC`)}</span>
            </div>
            <ol className="card divide-y divide-line-soft overflow-hidden">
              {issue.entries.map((e) => (
                <li key={`${e.rank}-${e.repo}`} className="flex gap-4 px-4 py-4 sm:px-5">
                  <span className="num w-6 shrink-0 pt-0.5 text-ui-body-lg font-bold text-accent">{e.rank}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openReadme(e)}
                        className="inline-flex min-w-0 max-w-full items-center gap-1 break-all text-left text-ui-body font-semibold text-ink transition-colors hover:text-accent"
                      >
                        <span className="truncate">{e.repo}</span>
                      </button>
                      <a
                        href={e.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={t(`${e.repo} 在 GitHub 打开`, `Open ${e.repo} on GitHub`)}
                        className="shrink-0 text-ink-4 transition-colors hover:text-accent"
                      >
                        <IconExternal size={13} />
                      </a>
                    </div>
                    {e.introZh ? <p className="mt-1.5 text-ui-label leading-[1.75] text-ink-2">{e.introZh}</p> : null}
                    {e.description ? <p className="mt-1 line-clamp-1 text-ui-caption leading-[1.7] text-ink-4">{e.description}</p> : null}
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-ui-caption text-ink-4">
                      {e.language ? <span className="rounded-full bg-bg-sunk px-2 py-0.5 text-ink-3">{e.language}</span> : null}
                      {e.starsTotal !== null ? <span>{t(`Star ${formatCount(e.starsTotal)}`, `${formatCount(e.starsTotal)} stars`)}</span> : null}
                      {e.starsWeek !== null ? <span>{t(`本周新增 ${formatCount(e.starsWeek)}`, `+${formatCount(e.starsWeek)} this week`)}</span> : null}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </>
        )}
      </ReadingLayout>
      <Sheet
        open={readmeOpen}
        onClose={() => setReadmeOpen(false)}
        title={readmeEntry?.repo ?? t("项目 README", "Project README")}
        centered
        wide
      >
        {readmeEntry ? <ReadmePanel entry={readmeEntry} /> : null}
      </Sheet>
    </>
  );
}
