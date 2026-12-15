import { defineModule } from "@aihot/contracts/modules";

export default defineModule({
  name: "github-weekly",
  pages: [{ path: "github-weekly", file: "web/github-weekly.tsx" }],
  apiPaths: [/^\/api\/modules\/github-weekly(?:\/|$)/],
});
