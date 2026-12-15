import { defineWebModule } from "@aihot/web/modules";
import { L } from "@aihot/web/lib/i18n";
import { IconGithub } from "@aihot/web/components/icons";

export default defineWebModule({
  name: "github-weekly",
  sidebar: {
    sectionKey: "discover",
    section: L("发现", "Discover"),
    items: [{ to: "/github-weekly", label: L("GitHub 周榜", "GitHub Weekly"), icon: IconGithub }],
  },
  tools: [{ to: "/github-weekly", label: L("GitHub 周榜", "GitHub Weekly"), icon: <IconGithub size={20} /> }],
});
