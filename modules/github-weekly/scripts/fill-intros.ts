// Writes the Chinese introductions missing from the stored issues (a list fetched before the module had them,
// or one whose README or model answer failed). In the project folder:
//   node --env-file=.env modules/github-weekly/scripts/fill-intros.ts
import { closeDb } from "@aihot/backend/db";
import { installModules } from "@aihot/backend/modules";
import { fillMissingIntros } from "../backend/intro.ts";
import serverModule from "../server.ts";

// The model step this module registers is only known to the backend once the module is installed.
installModules([serverModule]);

try {
  const { missing, filled } = await fillMissingIntros();
  console.log(`intros: ${filled} written, ${missing - filled} still missing (of ${missing} without one)`);
} finally {
  await closeDb();
}
