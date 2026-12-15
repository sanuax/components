import { visibleIssues, type StepId } from "@/domain/steps";
import type { BuildReport, Severity, Verdict } from "@/engine";
import { dict } from "@/i18n";

export const VERDICT_STYLE: Record<Verdict, string> = {
  incomplete: "border-line bg-panel text-fg",
  errors: "border-bad/40 bg-bad/10 text-bad",
  warnings: "border-warn/40 bg-warn/10 text-warn",
  ok: "border-good/40 bg-good/10 text-good",
};

/** Цвет полосы прогресса: она тоже подсказывает, всё ли в порядке. */
export const VERDICT_BAR: Record<Verdict, string> = {
  incomplete: "accent-grad",
  errors: "bg-bad",
  warnings: "bg-warn",
  ok: "bg-good",
};

const DOT: Record<Severity, string> = { error: "bg-bad", warning: "bg-warn", info: "bg-info" };

/** Короткая фраза итога: одна и та же в большом баннере и в нижней полоске на телефоне. */
export function verdictText(report: BuildReport, progress: { done: number; total: number }): string {
  return report.verdict === "incomplete"
    ? dict.summary.incomplete(progress.done, progress.total)
    : dict.summary[report.verdict];
}

/** Светофор: главный ответ сайта — «всё ли в порядке» — одной строкой и цветом. */
export function VerdictBanner({
  report,
  progress,
}: {
  report: BuildReport;
  progress: { done: number; total: number; remaining: StepId[] };
}) {
  const incomplete = report.verdict === "incomplete";
  // «Не выбрано» — это прогресс, в счётчик проблем не входит.
  const counts: Record<Severity, number> = { error: 0, warning: 0, info: 0 };
  for (const issue of visibleIssues(report.issues)) counts[issue.severity]++;
  const percent = progress.total > 0 ? (progress.done / progress.total) * 100 : 0;
  return (
    <div
      id="verdict"
      className={`rounded-xl border px-5 py-4 transition-colors duration-300 ${VERDICT_STYLE[report.verdict]}`}
      role="status"
    >
      {/* Ключ по вердикту: когда итог меняется, новая фраза мягко проявляется. */}
      <div key={report.verdict} className="rise-in">
        <div className="text-base font-semibold">{verdictText(report, progress)}</div>
        {incomplete && (
          <p className="mt-2 text-sm text-muted">
            {progress.done === 0
              ? dict.summary.start
              : `${dict.summary.remaining} ${progress.remaining.map((id) => dict.steps[id].title.toLowerCase()).join(", ")}.`}
          </p>
        )}
      </div>
      {/* Сколько деталей уже выбрано: полоса заполняется плавно, а не скачком. */}
      <div
        role="progressbar"
        aria-label={dict.summary.progress(progress.done, progress.total)}
        aria-valuemin={0}
        aria-valuemax={progress.total}
        aria-valuenow={progress.done}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10"
      >
        <div
          className={`bar-fill h-full rounded-full ${VERDICT_BAR[report.verdict]}`}
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {(["error", "warning", "info"] as const).map((s) =>
          counts[s] > 0 ? (
            <span key={s} className="flex items-center gap-1.5">
              <span className={`size-2 rounded-full ${DOT[s]}`} />
              {dict.report.counts[s]}: {counts[s]}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}
