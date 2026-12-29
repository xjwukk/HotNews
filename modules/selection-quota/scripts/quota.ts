// 查看或修改每日分类精选配额（写入 settings，下一次定时任务生效）：
//   node --env-file=.env modules/selection-quota/scripts/quota.ts
//   node --env-file=.env modules/selection-quota/scripts/quota.ts --set security=10 --set consumer=15
//   node --env-file=.env modules/selection-quota/scripts/quota.ts --disable
//   node --env-file=.env modules/selection-quota/scripts/quota.ts --enable
import { closeDb } from "@aihot/backend/db";
import { loadQuotaSettings, saveQuotaSettings } from "../backend/quota.ts";

const args = process.argv.slice(2);
let enabled: boolean | undefined;
const categories: Record<string, number> = {};
for (let i = 0; i < args.length; i++) {
  const arg = args[i]!;
  if (arg === "--enable") enabled = true;
  else if (arg === "--disable") enabled = false;
  else if (arg === "--set" || arg.startsWith("--set=")) {
    const assignment = arg.startsWith("--set=") ? arg.slice("--set=".length) : args[++i];
    const [key, raw] = (assignment ?? "").split("=");
    if (!key || raw === undefined || !/^\d+$/.test(raw)) {
      console.error("用法：--set <分类>=<非负整数>，例如 --set security=10");
      process.exit(1);
    }
    categories[key] = Number(raw);
  } else if (arg === "--help" || arg === "-h") {
    console.log("用法：quota.ts [--enable|--disable] [--set <分类>=<数量> ...]");
    process.exit(0);
  } else {
    console.error(`未知参数：${arg}`);
    process.exit(1);
  }
}

try {
  const next = Object.keys(categories).length || enabled !== undefined
    ? await saveQuotaSettings({ enabled, categories }, "owner:selection-quota")
    : await loadQuotaSettings();
  console.log(JSON.stringify(next, null, 2));
} finally {
  await closeDb();
}
