"use client";
import { STEP_ORDER, visibleIssues, type StepId } from "@/domain/steps";
import { issueKey, issueParts, type FixOption, type FixSuggestion, type Issue, type Severity } from "@/engine";
import { dict, issueText } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { RichText } from "../wizard/RichText";
import { partLabel } from "../wizard/part-label";
import { Card } from "../ui";

const LABEL: Record<Severity, string> = {
  error: "bg-bad/15 text-bad",
  warning: "bg-warn/15 text-warn",
  info: "bg-info/15 text-info",
};

/** Первый шаг, замена детали которого убирает проблему (карта замен — та же, что у «Можно заменить»). */
function fixStep(issue: Issue): StepId | undefined {
  return issueParts(issue).find((kind): kind is StepId => (STEP_ORDER as readonly string[]).includes(kind));
}

/** Что не так, чем это грозит, что делать — и какие детали из каталога это исправят. */
export function IssueList({
  issues,
  fixes,
  onStep,
}: {
  issues: Issue[];
  fixes: FixSuggestion[];
  /** Переход к шагу мастера: раскрыть его и прокрутить к нему. */
  onStep?: (step: StepId) => void;
}) {
  const shown = visibleIssues(issues);
  const byKey = new Map(fixes.map((f) => [issueKey(f.issue), f.options]));
  return (
    <Card title={dict.issuesTitle}>
      {shown.length === 0 ? (
        <p className="text-sm text-muted">{dict.noIssues}</p>
      ) : (
        <ul className="space-y-5">
          {shown.map((issue, i) => {
            const text = issueText(issue);
            const options = byKey.get(issueKey(issue)) ?? [];
            const step = fixStep(issue);
            return (
              <li key={`${issue.code}-${i}`} className="space-y-1">
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${LABEL[issue.severity]}`}
                >
                  {dict.severity[issue.severity]}
                </span>
                <div className="text-sm font-medium">
                  <RichText text={text.title} />
                </div>
                {text.why && (
                  <p className="text-xs leading-relaxed text-muted">
                    <RichText text={text.why} />
                  </p>
                )}
                {text.fix && (
                  <p className="text-xs leading-relaxed">
                    <span className="font-medium">Что делать: </span>
                    <RichText text={text.fix} />
                  </p>
                )}
                {onStep && step && (
                  <button
                    type="button"
                    onClick={() => onStep(step)}
                    className="press text-xs font-medium text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    {dict.report.fixAt(dict.steps[step].title)}
                  </button>
                )}
                {options.length > 0 && <FixOptions options={options} />}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Конкретные детали на замену — в одно нажатие. */
function FixOptions({ options }: { options: FixOption[] }) {
  const setPart = useBuildStore((s) => s.setPart);
  return (
    <div className="pt-1.5">
      <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-muted uppercase">{dict.fixes.title}</p>
      <ul className="divide-y divide-line overflow-hidden rounded-xl bg-field">
        {options.map((o) => (
          <li key={`${o.kind}-${o.part.id}`} className="flex items-center gap-3 px-3 py-2">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-medium">{partLabel(o.part)}</div>
              <div className="text-[11px] text-muted">
                {dict.steps[o.kind].title}
                {o.priceDiffRub !== undefined && ` · ${dict.fixes.price(o.priceDiffRub)}`}
                {o.hasNewWarnings && ` · ${dict.fixes.withWarning}`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPart(o.kind, o.part.id)}
              className="press shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-medium hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
            >
              {dict.fixes.apply}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
