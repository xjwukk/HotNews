import { defineWebModule } from "@aihot/web/modules";

export default defineWebModule({
  name: "private-reader",
  itemPage: () => import("./web/item-part.tsx"),
});
