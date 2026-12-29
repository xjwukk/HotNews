import { tag } from "../../../tests/setup.ts";
import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closeDb, sql } from "@aihot/backend/db";
import { stopBoss } from "@aihot/backend/jobs/queue";
import { planCategory, QUOTA_ACTOR, rebalanceDailyQuota, saveQuotaSettings, type Candidate } from "../backend/quota.ts";

after(async () => { await stopBoss(); await closeDb(); });

const candidate = (id: string, fact: string, score: number | null, extra: Partial<Candidate> = {}): Candidate => ({
  id, factKey: fact, score, selected: false, manual: false, addsValue: null, timelineMs: 0, ...extra,
});

test("planCategory keeps the top N distinct facts and demotes the rest", () => {
  const plan = planCategory(2, [
    candidate("a", "f1", 80, { selected: true }),
    candidate("b", "f2", 70, { selected: true }),
    candidate("c", "f3", 30, { selected: true }),
  ]);
  assert.deepEqual(plan.deselect, ["c"]);
  assert.deepEqual(plan.select, []);
  assert.equal(plan.selectedFacts, 2);
});

test("planCategory fills a short day even with low scores and never duplicates a fact", () => {
  const plan = planCategory(3, [
    candidate("a", "f1", 10),
    candidate("b", "f2", 5),
    candidate("c", "f1", 90),
  ]);
  assert.deepEqual(plan.select.sort(), ["b", "c"]);
  assert.equal(plan.selectedFacts, 2);
});

test("planCategory respects manual selections and ignores rejected duplicates", () => {
  const plan = planCategory(1, [
    candidate("manual", "fm", 1, { selected: true, manual: true }),
    candidate("high", "fh", 99, { selected: true }),
    candidate("dup", "fd", 88, { addsValue: false }),
  ]);
  assert.deepEqual(plan.deselect, ["high"]);
  assert.deepEqual(plan.select, []);
  assert.equal(plan.selectedFacts, 1);
});

async function seed(sourceId: string, id: string, category: string, score: number, selected: boolean, at: Date) {
  await sql`INSERT INTO articles (id, source_id, identity_key, url, title, timeline_at, discovered_at, published_at, grouping_status, grouped_at)
    VALUES (${id}, ${sourceId}, ${id}, ${`https://example.org/${id}`}, ${`title ${id}`}, ${at}, ${at}, ${at}, 'complete', ${at})`;
  const [analysis] = await sql<{ id: number }[]>`
    INSERT INTO analyses (article_id, input_revision, origin, relevance, category, title_zh, summary_zh, score, selected)
    VALUES (${id}, 1, 'rule', 'pass', ${category}, ${`title ${id}`}, ${`summary ${id}`}, ${score}, ${selected}) RETURNING id`;
  await sql`INSERT INTO publications (article_id, analysis_id, source_id, title, summary, url, channel, first_party, timeline_at, discovered_at, published_at, sort_at,
      selected, eligible, visible_after, tags, body_mode, score, category)
    VALUES (${id}, ${analysis!.id}, ${sourceId}, ${`title ${id}`}, ${`summary ${id}`}, ${`https://example.org/${id}`}, 'news', true, ${at}, ${at}, ${at}, ${at},
      ${selected}, true, ${selected ? at : null}, '{}', 'summary', ${score}, ${category})`;
  return id;
}

test("rebalanceDailyQuota caps a busy category, tops up a scarce one, and leaves manual selections alone", async () => {
  const suffix = tag();
  const sourceId = `quota-${suffix}`;
  await sql`INSERT INTO sources (id, name, kind, tier, participation_mode, config, next_fetch_at)
    VALUES (${sourceId}, 'quota source', 'rss', 'T2', 'editorial', '{}', '2100-01-01')`;
  const day = new Date("2026-12-29T04:00:00+08:00");
  const security = await Promise.all([
    seed(sourceId, `sec-low-${suffix}`, "security", 30, true, day),
    seed(sourceId, `sec-high-${suffix}`, "security", 80, true, day),
    seed(sourceId, `sec-mid-${suffix}`, "security", 70, true, day),
  ]);
  const consumer = await Promise.all([
    seed(sourceId, `con-a-${suffix}`, "consumer", 8, false, day),
    seed(sourceId, `con-b-${suffix}`, "consumer", 12, false, day),
  ]);
  const socialManual = await seed(sourceId, `soc-manual-${suffix}`, "social", 1, true, day);
  const socialHigh = await seed(sourceId, `soc-high-${suffix}`, "social", 99, false, day);
  await sql`INSERT INTO editorial_overrides (article_id, fields, reason, version, updated_by)
    VALUES (${socialManual}, ${sql.json({ selected: true })}, 'manual', 1, 'editor')`;

  await saveQuotaSettings({ enabled: true, categories: { security: 2, consumer: 3, social: 1 } }, "test");
  const result = await rebalanceDailyQuota(day);
  assert.equal(result.categories.security.demoted, 1);
  assert.equal(result.categories.consumer.promoted, 2);
  assert.equal(result.categories.social.promoted, 0);

  const selected = await sql<{ article_id: string; selected: boolean }[]>`
    SELECT article_id, selected FROM publications WHERE article_id = ANY(${[...security, ...consumer, socialManual, socialHigh]}::text[])`;
  const byId = new Map(selected.map((row) => [row.article_id, row.selected]));
  assert.equal(byId.get(security[0]!), false, "the lowest-scoring security article is demoted");
  assert.equal(byId.get(security[1]!), true);
  assert.equal(byId.get(security[2]!), true);
  assert.equal(byId.get(consumer[0]!), true, "a low-scoring consumer article fills the quota");
  assert.equal(byId.get(consumer[1]!), true);
  assert.equal(byId.get(socialManual), true, "a manual selection stays selected");
  assert.equal(byId.get(socialHigh), false, "manual selection occupies the social quota");

  const overrides = await sql<{ article_id: string; fields: Record<string, unknown>; updated_by: string }[]>`
    SELECT article_id, fields, updated_by FROM editorial_overrides WHERE article_id = ANY(${[...security, ...consumer, socialManual, socialHigh]}::text[])`;
  const byOverride = new Map(overrides.map((row) => [row.article_id, row]));
  assert.equal(byOverride.get(security[0]!)?.updated_by, QUOTA_ACTOR);
  assert.equal(byOverride.get(security[0]!)?.fields.selected, false);
  assert.equal(byOverride.get(consumer[0]!)?.fields.selected, true);
  assert.equal(byOverride.get(socialManual)?.updated_by, "editor", "manual override is not rewritten");
  assert.equal(byOverride.get(socialHigh), undefined);
});
