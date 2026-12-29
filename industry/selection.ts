// 精选的门槛。评分标准本身写在 prompts/selection-score.md；这里只决定“多少分算入选”。
// 每篇资料由评分模型独立打两次分（0–100），两次之和 ≥ 2 × 门槛才成为精选候选；
// 确认新闻身份与新增价值后，由发布规则决定展示（见 docs/selection.md），卡片上显示两次的平均分。
// 门槛按信源分级区分：官方一手信源的门槛低一些，媒体和个人的高一些；信源类别再把某些官方信源的门槛抬高。
// 改了门槛或评分提示词，用 scripts/eval-selection.ts 在你自己标注的样本上重跑一遍，再决定上线（见 docs/selection.md）。

export const SELECTION = {
  /**
   * 信源分级 → 入选门槛（平均分）。分级在后台“信源”里给每个源设置：
   *   T1 官方一手（官网、官方博客、机构）· T1_5 官方账号、准官方创作者 · T2 媒体与个人
   * 分级 EXCLUDE_MP 以及这里没有列出的分级，不参与精选评分（只进“全部动态”）。
   */
  thresholds: { T1: 60, T1_5: 62, T2: 68 } as Record<string, number>,
  /**
   * 信源类别 → 门槛下限。分级只说明来源是不是官方、一手；有些官方信源的日常内容主要写给研究者或业内，
   * 读者要看的只是其中的大事，就在后台“信源”里给它一个类别，门槛抬到不低于这里的数。
   * 只抬不降：分级门槛本来就更高的（媒体）不受影响。没有类别的信源只按分级。
   *   research 研究/数据机构：行业研究报告、统计与排名机构，只收有普遍影响力的结论
   */
  classes: {
    research: { label: "研究/数据机构", threshold: 70 },
  } as Record<string, { label: string; threshold: number }>,
  /**
   * 没入选、但平均分高于这个数的资料，也用精选的写法（内容理解：标题、摘要、推荐理由）来写，
   * 其余用更便宜的“标题摘要翻译”。
   */
  understandFloor: 50,
  /**
   * 浏览“全部动态”（网页列表、接口和 RSS 的全部模式）只出平均分不低于这个数的资料，没评上分的照常出；
   * 搜索仍覆盖全部。低于 30 分的多是转述和资讯账号的刷屏。
   */
  browseFloor: 30,
} as const;

/**
 * 每天每个分类的精选目标数量（北京时间自然日）。由 modules/selection-quota 按评分从高到低取前 N 条；
 * 当天够资格的条目不足时按现有条目补足，不因为分数低于分级门槛而落选。
 * 运行中的目标保存在 settings（key = selection_quota），这里是没有设置时的默认值。
 */
export const DAILY_QUOTA: Readonly<Record<string, number>> = {
  ai: 15, compute: 15, consumer: 15, social: 15, industry: 15, security: 10, cs2: 15,
};
