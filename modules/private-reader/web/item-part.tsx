import { useEffect, useState, type ReactNode } from "react";
import type { SiteItemDetail } from "@aihot/contracts/site";
import type { ItemPagePart } from "@aihot/web/modules";
import { ArticleBody } from "@aihot/web/features/item/ArticleBody";
import { IconExternal } from "@aihot/web/components/icons";
import { useT } from "@aihot/web/lib/i18n";

interface PrivateBody {
  html: string;
  bodyLanguage: "zh" | "original";
  outline: unknown[];
}

type State = { auth: "checking" | "out" | "in"; body: PrivateBody | null };

/** Full text for the signed-in owner, loaded in the browser so the public page and its cache never carry it. */
function OwnerBody({ item, fallback }: { item: SiteItemDetail; fallback: ReactNode }) {
  const t = useT();
  const [state, setState] = useState<State>({ auth: "checking", body: null });

  useEffect(() => {
    if (item.channel !== "news" || item.readingMode === "summary-only" || item.body) return;
    let cancelled = false;
    const load = async () => {
      const me = await fetch("/api/modules/private-reader/me", {
        credentials: "same-origin",
        cache: "no-store",
        headers: { accept: "application/json" },
      });
      if (cancelled) return;
      if (!me.ok) {
        setState({ auth: "out", body: null });
        return;
      }
      const res = await fetch(`/api/modules/private-reader/items/${encodeURIComponent(item.id)}/body`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: { accept: "application/json" },
      });
      if (cancelled) return;
      if (res.ok) {
        const body = (await res.json()) as PrivateBody;
        if (!cancelled) setState({ auth: "in", body });
      } else {
        setState({ auth: res.status === 401 || res.status === 503 ? "out" : "in", body: null });
      }
    };
    void load().catch(() => {
      if (!cancelled) setState({ auth: "out", body: null });
    });
    return () => {
      cancelled = true;
    };
  }, [item.id, item.channel, item.readingMode, item.body]);

  const originalLink = item.channel === "news" && !item.body ? (
    <p className="mt-7 rounded-control bg-bg-sunk px-4 py-3 text-ui-label-lg leading-relaxed text-ink-3">
      <a
        href={item.links.original}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
      >
        {t("原文链接", "Original article")}
        <IconExternal size={13} />
      </a>
    </p>
  ) : fallback;

  if (state.auth !== "in" || !state.body) return <>{originalLink}</>;
  return (
    <section className="mt-9 border-t border-line pt-4 xl:mt-10">
      <div className="mb-6 flex items-center justify-between gap-3">
        <span className="text-ui-caption text-ink-4">{t("正文", "Full text")}</span>
      </div>
      <ArticleBody bodyKey={`${item.id}:private`} html={state.body.html} />
    </section>
  );
}

export default {
  AfterSummary({ item, summaryOnlyNotice }) {
    return <OwnerBody item={item} fallback={summaryOnlyNotice} />;
  },
} satisfies ItemPagePart;
