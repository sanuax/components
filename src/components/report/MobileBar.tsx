"use client";
import { useEffect, useState } from "react";
import type { BuildReport } from "@/engine";
import { dict } from "@/i18n";
import { VERDICT_BAR, VERDICT_STYLE, verdictText } from "./VerdictBanner";

/**
 * На узких экранах итог не виден рядом с мастером — держим его прилипшей полоской внизу.
 * Показываем только когда большой баннер с итогом ушёл с экрана, иначе одна и та же фраза
 * видна дважды подряд.
 */
export function MobileBar({ report, progress }: { report: BuildReport; progress: { done: number; total: number } }) {
  const [shown, setShown] = useState(false);
  const percent = progress.total > 0 ? (progress.done / progress.total) * 100 : 0;

  useEffect(() => {
    const banner = document.getElementById("verdict");
    if (!banner) return;
    const observer = new IntersectionObserver(([entry]) => setShown(!entry.isIntersecting), { threshold: 0 });
    observer.observe(banner);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      inert={!shown}
      aria-hidden={!shown}
      className={`fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 border-t px-4 py-3 shadow-xl shadow-black/40 backdrop-blur transition-transform duration-300 ease-out lg:hidden ${
        VERDICT_STYLE[report.verdict]
      } bg-bg/95 ${shown ? "translate-y-0" : "translate-y-full"}`}
    >
      {/* Тонкая полоса сверху: сколько деталей уже выбрано, пока большой итог не виден. */}
      <span aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-white/10">
        <span className={`bar-fill block h-full ${VERDICT_BAR[report.verdict]}`} style={{ width: `${percent}%` }} />
      </span>
      <span className="text-sm font-semibold">{verdictText(report, progress)}</span>
      <a href="#summary" className="shrink-0 text-xs underline">
        {dict.report.more}
      </a>
    </div>
  );
}
