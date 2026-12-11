import { visibleIssues } from "@/domain/steps";
import type { Issue, Severity } from "@/engine";
import { dict, issueText } from "@/i18n";
import { RichText } from "../wizard/RichText";
import { Card } from "../ui";

const LABEL: Record<Severity, string> = {
  error: "bg-bad/15 text-bad",
  warning: "bg-warn/15 text-warn",
  info: "bg-info/15 text-info",
};

/** Что не так, чем это грозит и что делать — для каждой настоящей проблемы. */
export function IssueList({ issues }: { issues: Issue[] }) {
  const shown = visibleIssues(issues);
  return (
    <Card title={dict.issuesTitle}>
      {shown.length === 0 ? (
        <p className="text-sm text-muted">{dict.noIssues}</p>
      ) : (
        <ul className="space-y-4">
          {shown.map((issue, i) => {
            const text = issueText(issue);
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
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
