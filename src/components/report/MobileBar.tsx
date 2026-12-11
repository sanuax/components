import type { BuildReport } from "@/engine";
import { dict } from "@/i18n";
import { VERDICT_STYLE, verdictText } from "./VerdictBanner";

/** На узких экранах итог не виден рядом с мастером — держим его прилипшей полоской внизу. */
export function MobileBar({ report, progress }: { report: BuildReport; progress: { done: number; total: number } }) {
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 border-t px-4 py-3 backdrop-blur lg:hidden ${VERDICT_STYLE[report.verdict]} bg-bg/95`}
    >
      <span className="text-sm font-semibold">{verdictText(report, progress)}</span>
      <a href="#summary" className="shrink-0 text-xs underline">
        {dict.report.more}
      </a>
    </div>
  );
}
