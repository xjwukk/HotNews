import { defineServerModule } from "@aihot/backend/modules";
import { addDays, beijingDate, beijingTime } from "@aihot/contracts/time";
import { rebalanceDailyQuota } from "./backend/quota.ts";

export default defineServerModule({
  name: "selection-quota",
  schedules: [
    {
      name: "selection-quota.rebalance",
      cron: "0 */2 * * *",
      run: () => {
        const now = new Date();
        const today = beijingDate(now);
        // 0 点这一轮给刚结束的一天收尾（延迟到 2 点前执行仍算前一天）；2–22 点处理当天。
        const day = beijingTime(now) < "02:00" ? addDays(today, -1) : today;
        return rebalanceDailyQuota(now, day);
      },
      missed: "once",
      hasWork: (result) => Number((result as { changed?: number } | null)?.changed ?? 0) > 0,
    },
  ],
});
