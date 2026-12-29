// What the site's modules add to the web pages (site/modules/index.ts).
import type { WebModule } from "@aihot/web/modules";
import githubWeekly from "@aihot/github-weekly/web";
import privateReader from "@aihot/private-reader/web";

export const WEB_MODULES: readonly WebModule[] = [githubWeekly, privateReader];
