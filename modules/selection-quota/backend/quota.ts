// 每日分类精选配额：每个分类按北京时间自然日、评分从高到低保留前 N 条（按事件事实计卡片）。
// 文章量不足时，够公开资格的已评分文章按现有分数补足，不被分级门槛卡住；超出目标时把较低分的
// 当日精选降回“全部动态”。配额修改保存在 settings（selection_quota），下一次定时运行生效。
import { addDays, beijingDate, beijingMidnight } from "@aihot/contracts/time";
import { CATEGORIES } from "@aihot/industry/taxonomy";
import { DAILY_QUOTA, SELECTION } from "@aihot/industry/selection";
import { sql, type Db } from "@aihot/backend/db";
import { setAutomaticSelection } from "@aihot/backend/admin/content";
import { audit } from "@aihot/backend/audit";

export const QUOTA_ACTOR = "selection-quota";
export const QUOTA_SETTINGS_KEY = "selection_quota";

export interface QuotaSettings {
  enabled: boolean;
  /** 分类 key → 每天保留的精选卡片数（按评分从高到低；0 表示不选）。 */
  categories: Record<string, number>;
}

const CATEGORY_KEYS = new Set<string>(CATEGORIES.map((c) => c.key));

export function defaultQuotaSettings(): QuotaSettings {
  const categories: Record<string, number> = {};
  for (const key of CATEGORY_KEYS) categories[key] = DAILY_QUOTA[key] ?? 15;
  return { enabled: true, categories };
}

function normalizeQuotaSettings(value: unknown): QuotaSettings {
  const defaults = defaultQuotaSettings();
  if (!value || typeof value !== "object" || Array.isArray(value)) return defaults;
  const raw = value as { enabled?: unknown; categories?: unknown };
  const enabled = typeof raw.enabled === "boolean" ? raw.enabled : defaults.enabled;
  const categories = { ...defaults.categories };
  if (raw.categories && typeof raw.categories === "object" && !Array.isArray(raw.categories)) {
    for (const [key, target] of Object.entries(raw.categories as Record<string, unknown>)) {
      if (!CATEGORY_KEYS.has(key)) continue;
      if (typeof target !== "number" || !Number.isInteger(target) || target < 0) continue;
      categories[key] = target;
    }
  }
  return { enabled, categories };
}

export async function loadQuotaSettings(db: Db = sql): Promise<QuotaSettings> {
  const [row] = await db<{ value: unknown }[]>`SELECT value FROM settings WHERE key = ${QUOTA_SETTINGS_KEY}`;
  return normalizeQuotaSettings(row?.value);
}

/** 动态修改配额（立即写入 settings，下一次 rebalance 生效）；不改的字段保持原值。 */
export async function saveQuotaSettings(input: { enabled?: boolean; categories?: Record<string, number> }, actor: string): Promise<QuotaSettings> {
  const current = await loadQuotaSettings();
  const next: QuotaSettings = { ...current, categories: { ...current.categories } };
  if (input.enabled !== undefined) {
    if (typeof input.enabled !== "boolean") throw new Error("enabled 必须是 true 或 false");
    next.enabled = input.enabled;
  }
  for (const [key, target] of Object.entries(input.categories ?? {})) {
    if (!CATEGORY_KEYS.has(key)) throw new Error(`未知分类：${key}`);
    if (!Number.isInteger(target) || target < 0 || target > 1000) throw new Error(`${key} 的每日目标必须是非负整数`);
    next.categories[key] = target;
  }
  const [before] = await sql<{ value: unknown }[]>`SELECT value FROM settings WHERE key = ${QUOTA_SETTINGS_KEY}`;
  await sql`
    INSERT INTO settings (key, value, updated_by) VALUES (${QUOTA_SETTINGS_KEY}, ${sql.json(next as never)}, ${actor})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()`;
  await audit(actor, "selection_quota.update", `settings:${QUOTA_SETTINGS_KEY}`, null, before?.value ?? null, next);
  return next;
}

interface CandidateRow {
  article_id: string;
  category: string;
  score: number | string | null;
  fact_id: number | string | null;
  selected: boolean;
  timeline_at: Date;
  selection_adds_value: boolean | null;
  tier: string;
  override_fields: Record<string, unknown> | null;
  override_updated_by: string | null;
}

export interface CategoryQuotaResult {
  target: number;
  selectedFacts: number;
  promoted: number;
  demoted: number;
}

export interface RebalanceResult {
  day: string;
  changed: number;
  categories: Record<string, CategoryQuotaResult>;
}

function factKey(row: Pick<CandidateRow, "article_id" | "fact_id">): string {
  return row.fact_id === null || row.fact_id === undefined ? `a:${row.article_id}` : `f:${String(row.fact_id)}`;
}

function scoreOf(row: CandidateRow): number | null {
  if (row.score === null || row.score === undefined) return null;
  const n = Number(row.score);
  return Number.isFinite(n) ? n : null;
}

/** 同分类当日的候选及应选/应撤动作；纯函数，便于测试。 */
export interface Candidate {
  id: string;
  factKey: string;
  score: number | null;
  selected: boolean;
  /** 手工 override（其他 updated_by）不归配额管理。 */
  manual: boolean;
  addsValue: boolean | null;
  timelineMs: number;
}

export function planCategory(target: number, rows: readonly Candidate[]): { select: string[]; deselect: string[]; selectedFacts: number } {
  const select: string[] = [];
  const deselect: string[] = [];
  // 手工设定了选稿（或其它人工字段）的条目固定，并按其事实占用配额。
  const lockedFacts = new Set<string>();
  for (const row of rows) if (row.manual && row.selected) lockedFacts.add(row.factKey);

  const ranked = rows
    .filter((r) => !r.manual && r.addsValue !== false && r.score !== null)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || b.timelineMs - a.timelineMs || a.id.localeCompare(b.id));
  const bestByFact = new Map<string, Candidate>();
  for (const row of ranked) if (!bestByFact.has(row.factKey)) bestByFact.set(row.factKey, row);

  const desiredFacts = new Set(lockedFacts);
  let remaining = Math.max(0, target - desiredFacts.size);
  for (const row of ranked) {
    if (remaining <= 0) break;
    if (desiredFacts.has(row.factKey)) continue;
    desiredFacts.add(row.factKey);
    remaining--;
  }

  for (const row of rows) {
    if (row.manual) continue;
    if (!desiredFacts.has(row.factKey)) {
      if (row.selected) deselect.push(row.id);
      continue;
    }
    // 目标事实里保证分数最高的候选是精选；已有的同胞入选条目保留。
    if (bestByFact.get(row.factKey) === row && !row.selected) select.push(row.id);
  }
  return { select, deselect, selectedFacts: desiredFacts.size };
}

function applyQuotaOverride(articleId: string, selected: boolean, reason: string): Promise<boolean> {
  return setAutomaticSelection(articleId, { selected, reason, actor: QUOTA_ACTOR });
}

export async function rebalanceDailyQuota(now: Date = new Date(), day: string = beijingDate(now)): Promise<RebalanceResult> {
  const settings = await loadQuotaSettings();
  const empty: RebalanceResult = { day, changed: 0, categories: {} };
  if (!settings.enabled) return empty;
  const targets = Object.entries(settings.categories).filter(([key, target]) => CATEGORY_KEYS.has(key) && target > 0);
  if (!targets.length) return empty;
  const categoryKeys = targets.map(([key]) => key);
  const scoredTiers = Object.keys(SELECTION.thresholds);
  const start = beijingMidnight(day);
  const end = beijingMidnight(addDays(day, 1));

  const rows = await sql<CandidateRow[]>`
    SELECT p.article_id, p.category, p.score, p.fact_id, p.selected, p.timeline_at,
           a.selection_adds_value, s.tier,
           o.fields AS override_fields, o.updated_by AS override_updated_by
    FROM publications p
    JOIN articles a ON a.id = p.article_id
    JOIN sources s ON s.id = p.source_id
    JOIN LATERAL (
      SELECT selected, relevance FROM analyses an
      WHERE an.article_id = p.article_id ORDER BY an.input_revision DESC, an.id DESC LIMIT 1
    ) an ON true
    LEFT JOIN editorial_overrides o ON o.article_id = p.article_id
    WHERE p.visibility = 'public' AND p.eligible AND an.relevance = 'pass'
      AND p.category = ANY(${categoryKeys}::text[])
      AND p.timeline_at >= ${start} AND p.timeline_at < ${end}
      AND a.grouping_status = 'complete'
      AND s.tier = ANY(${scoredTiers}::text[])`;

  const result: RebalanceResult = { day, changed: 0, categories: {} };
  for (const [category, target] of targets) {
    const categoryRows = rows.filter((row) => row.category === category).map<Candidate>((row) => ({
      id: row.article_id,
      factKey: factKey(row),
      score: scoreOf(row),
      selected: row.selected,
      manual: row.override_updated_by !== null && row.override_updated_by !== QUOTA_ACTOR,
      addsValue: row.selection_adds_value,
      timelineMs: row.timeline_at.getTime(),
    }));
    const plan = planCategory(target, categoryRows);
    const reason = `每日配额：${category} 目标 ${target} 条（按评分从高到低）`;
    let promoted = 0;
    let demoted = 0;
    for (const id of plan.select) {
      if (await applyQuotaOverride(id, true, reason)) {
        promoted++;
        result.changed++;
      }
    }
    for (const id of plan.deselect) {
      if (await applyQuotaOverride(id, false, reason)) {
        demoted++;
        result.changed++;
      }
    }
    result.categories[category] = { target, selectedFacts: plan.selectedFacts, promoted, demoted };
  }
  return result;
}
