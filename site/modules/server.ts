// The backend of the site's modules, installed by the api and the worker when they start (site/modules/index.ts).
import type { ServerModule } from "@aihot/backend/modules";
import githubWeekly from "@aihot/github-weekly/server";
import selectionQuota from "@aihot/selection-quota/server";
import privateReader from "@aihot/private-reader/server";

export const SERVER_MODULES: readonly ServerModule[] = [githubWeekly, selectionQuota, privateReader];
