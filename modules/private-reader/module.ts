import { defineModule } from "@aihot/contracts/modules";

export default defineModule({
  name: "private-reader",
  pages: [{ path: "private-login", file: "web/login.tsx" }],
  apiPaths: [/^\/api\/modules\/private-reader(?:\/|$)/],
});
