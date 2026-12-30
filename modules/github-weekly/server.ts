import type { FastifyReply, FastifyRequest } from "fastify";
import { defineServerModule } from "@aihot/backend/modules";
import { collectionEnabled } from "@aihot/backend/config";
import { sql } from "@aihot/backend/db";
import { proxyBodyImages } from "@aihot/backend/media/imgproxy";
import { siteUrl } from "@aihot/backend/publication/links";
import { readWeekly, refreshWeekly, weekWindow } from "./backend/weekly.ts";
import { INTRO_STEP } from "./backend/intro.ts";
import { GITHUB_REPO_PATTERN, loadReadme } from "./backend/readme.ts";

export default defineServerModule({
  name: "github-weekly",
  tables: {
    github_weekly_weeks: "core",
    github_weekly_entries: "core",
  },
  models: {
    [INTRO_STEP]: { label: "GitHub 周榜的项目中文介绍（根据 README 写两三句）", env: "GITHUB_WEEKLY_INTRO_MODEL", purposes: ["github_weekly_intro"] },
  },
  schedules: [
    {
      name: "github-weekly.refresh",
      cron: "20 8 * * 1",
      missed: "once",
      when: () => collectionEnabled(),
      hasWork: (result) => Number((result as { count?: number } | null)?.count ?? 0) > 0,
      run: async () => {
        const snapshot = await refreshWeekly();
        return {
          weekStart: snapshot.weekStart, weekEnd: snapshot.weekEnd, source: snapshot.source, count: snapshot.entries.length,
          intros: snapshot.entries.filter((e) => e.introZh).length,
        };
      },
    },
  ],
  start: async () => {
    if (!collectionEnabled()) return;
    const expected = weekWindow(new Date()).weekStart;
    const current = await readWeekly().catch(() => null);
    if (!current?.issue || current.issue.weekStart < expected) {
      await refreshWeekly(new Date()).catch(() => undefined);
    }
  },
  http: (app) => {
    app.get("/api/modules/github-weekly", async (req: FastifyRequest, reply: FastifyReply) => {
      const raw = (req.query as { week?: unknown } | undefined)?.week;
      const week = typeof raw === "string" ? raw : null;
      if (week !== null && !/^\d{4}-\d{2}-\d{2}$/.test(week)) {
        return reply.code(400).header("Cache-Control", "no-store").send({ error: "invalid_week" });
      }
      try {
        const data = await readWeekly(week);
        return reply.header("Cache-Control", "public, max-age=300, s-maxage=300").send(data);
      } catch {
        return reply.code(503).header("Cache-Control", "no-store").send({ error: "unavailable" });
      }
    });

    app.get("/api/modules/github-weekly/readme", async (req: FastifyRequest, reply: FastifyReply) => {
      const raw = (req.query as { repo?: unknown } | undefined)?.repo;
      const repo = typeof raw === "string" ? raw.trim() : "";
      if (!GITHUB_REPO_PATTERN.test(repo)) {
        return reply.code(400).header("Cache-Control", "no-store").send({ error: "invalid_repo" });
      }
      try {
        const listed = await sql`SELECT 1 FROM github_weekly_entries WHERE repo = ${repo} LIMIT 1`;
        if (listed.length === 0) {
          return reply.code(404).header("Cache-Control", "no-store").send({ error: "not_in_weekly_list" });
        }
        const readme = await loadReadme(repo);
        if (!readme) {
          return reply.code(404).header("Cache-Control", "no-store").send({ error: "readme_not_found" });
        }
        return reply.header("Cache-Control", "public, max-age=600, s-maxage=600").send({
          ...readme,
          html: proxyBodyImages(readme.html),
        });
      } catch (error) {
        req.log.error({ err: error, repo }, "github weekly readme error");
        return reply.code(503).header("Cache-Control", "no-store").send({ error: "unavailable" });
      }
    });
  },
  llms: () => ({
    pages: [`- [GitHub 周榜](${siteUrl("/github-weekly")}): 每周 GitHub 热点项目 Top10，含中文介绍、仓库简介、语言与 Star 数据`],
  }),
  sitemap: {
    entries: async () => {
      const latest = await readWeekly().catch(() => null);
      return [{
        loc: "/github-weekly",
        lastmod: latest?.issue ? new Date(latest.issue.fetchedAt) : null,
        changefreq: "weekly",
        priority: 0.7,
      }];
    },
  },
});
