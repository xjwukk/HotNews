// 站点的字标和圆环标记：页面用 Wordmark 画站名（size 是高度，单位像素），RingMark 是小标记，转起来就是加载动画。
// 字标使用 site/brand/logo.svg（同时发布在网站根目录的 /logo.svg）。它自带浅色圆角底板，四周留白多，
// 所以显示高度取 size 的 1.8 倍：字的大小才和原来不带底板的字标相当，占的宽度也不超过它。
import logoUrl from "./logo.svg";
import { SITE } from "../site.ts";

export function Wordmark({ size = 24, className = "", title = SITE.name }: { size?: number; className?: string; title?: string }) {
  return (
    <span className={`inline-flex items-center leading-none ${className}`} aria-label={title} role="img">
      <img src={logoUrl} alt="" style={{ height: size * 1.8, width: "auto" }} className="block" />
    </span>
  );
}

/** A ring with a dot; spinning, it is the loader. */
export function RingMark({ className = "", spinning = false }: { className?: string; spinning?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <g style={spinning ? { transformOrigin: "12px 12px", animation: "spin-slow 1.1s linear infinite" } : undefined}>
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="42 15" />
      </g>
      <circle cx="12" cy="12" r="2.6" fill="currentColor" />
    </svg>
  );
}
