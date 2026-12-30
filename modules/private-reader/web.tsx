import { defineWebModule } from "@aihot/web/modules";
import { L } from "@aihot/web/lib/i18n";
import { IconUser } from "@aihot/web/components/icons";

export default defineWebModule({
  name: "private-reader",
  itemPage: () => import("./web/item-part.tsx"),
  tools: [{ to: "/private-login", label: L("管理员登录", "Admin sign in"), icon: <IconUser size={20} /> }],
});
