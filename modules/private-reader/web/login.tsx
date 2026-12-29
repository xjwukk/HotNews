import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { pageMeta } from "@aihot/web/lib/seo";
import { buttonClass } from "@aihot/web/components/ui/Controls";
import { ReadingLayout } from "@aihot/web/components/ui/Page";
import { localeOf, translator, useT } from "@aihot/web/lib/i18n";
import type { Screen } from "@aihot/web/components/shell/screens";

export const handle: Screen = { tab: "me" };

export function headers() {
  return { "Cache-Control": "private, no-store" };
}

export function meta({ location }: { location: { pathname: string } }) {
  const locale = localeOf(location.pathname);
  const t = translator(locale);
  return pageMeta({
    locale,
    title: t("管理员登录", "Admin sign in"),
    description: t("仅站主本人使用的登录入口。", "A sign-in page for the site owner only."),
    path: "/private-login",
    noindex: true,
  });
}

type Status = "checking" | "out" | "in";

export default function PrivateLoginPage() {
  const t = useT();
  const [params] = useSearchParams();
  const [status, setStatus] = useState<Status>("checking");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/modules/private-reader/me", { credentials: "same-origin", cache: "no-store", headers: { accept: "application/json" } })
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          const data = (await res.json()) as { name?: string };
          setName(data.name ?? "");
          setStatus("in");
        } else {
          setStatus("out");
        }
      })
      .catch(() => {
        if (!cancelled) setStatus("out");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/modules/private-reader/login", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (res.ok) {
        setPassword("");
        const next = params.get("next");
        if (next && next.startsWith("/") && !next.startsWith("//")) {
          window.location.assign(next);
          return;
        }
        const data = (await res.json()) as { name?: string };
        setName(data.name ?? username);
        setStatus("in");
      } else if (res.status === 401) {
        setError(t("用户名或密码不正确。", "Incorrect username or password."));
      } else if (res.status === 429) {
        setError(t("尝试次数过多，请稍后再试。", "Too many attempts. Try again later."));
      } else if (res.status === 503) {
        setError(t("登录尚未配置。", "Sign-in is not configured."));
      } else {
        setError(t("登录失败，请稍后再试。", "Sign-in failed. Try again later."));
      }
    } catch {
      setError(t("登录失败，请稍后再试。", "Sign-in failed. Try again later."));
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    setBusy(true);
    setError("");
    try {
      await fetch("/api/modules/private-reader/logout", { method: "POST", credentials: "same-origin", cache: "no-store" });
      setStatus("out");
      setName("");
    } catch {
      setError(t("退出失败，请稍后再试。", "Sign-out failed. Try again later."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ReadingLayout>
      <header className="pb-5">
        <h1 data-page-title="" className="text-ui-heading-lg font-semibold leading-[1.3] text-ink">
          {t("管理员登录", "Admin sign in")}
        </h1>
        <p className="mt-1.5 text-ui-label text-ink-3">{t("仅供站主本人使用，不开放注册。", "For the site owner only. No registration.")}</p>
      </header>
      <div className="card p-5">
        {status === "checking" ? (
          <p className="text-ui-label text-ink-3">{t("正在检查登录状态…", "Checking sign-in status…")}</p>
        ) : status === "in" ? (
          <div className="space-y-4">
            <p className="text-ui-body text-ink">{t(`已登录：${name}`, `Signed in as ${name}`)}</p>
            <p className="text-ui-label leading-relaxed text-ink-3">
              {t("登录后，文章页会在摘要下方显示已抓取的正文；退出后恢复为访客看到的内容。", "While signed in, article pages show the fetched full text below the summary. Signing out restores the visitor view.")}
            </p>
            <button type="button" className={buttonClass("secondary")} disabled={busy} onClick={() => void logout()}>
              {t("退出登录", "Sign out")}
            </button>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={(e) => void submit(e)}>
            <label className="block space-y-1.5">
              <span className="text-ui-label font-medium text-ink-2">{t("用户名", "Username")}</span>
              <input
                type="text"
                name="username"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-ui-body text-ink outline-none focus:border-accent"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-ui-label font-medium text-ink-2">{t("密码", "Password")}</span>
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-ui-body text-ink outline-none focus:border-accent"
              />
            </label>
            {error && <p className="text-ui-label text-hot" role="alert">{error}</p>}
            <button type="submit" className={buttonClass("primary")} disabled={busy}>
              {busy ? t("登录中…", "Signing in…") : t("登录", "Sign in")}
            </button>
          </form>
        )}
      </div>
    </ReadingLayout>
  );
}
