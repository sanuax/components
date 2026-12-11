"use client";
import type { BuildReport, Issue, Severity, ThermalRating, Verdict } from "@/engine";
import { dict, issueText } from "@/i18n";
import { Card, Stat } from "./ui";

const VERDICT_STYLE: Record<Verdict, string> = {
  incomplete: "border-line bg-panel text-muted",
  errors: "border-bad/40 bg-bad/10 text-bad",
  warnings: "border-warn/40 bg-warn/10 text-warn",
  ok: "border-good/40 bg-good/10 text-good",
};

const SEVERITY_DOT: Record<Severity, string> = {
  error: "bg-bad",
  warning: "bg-warn",
  info: "bg-info",
};

const RATING_TONE: Record<ThermalRating, "good" | "warn" | "bad" | undefined> = {
  excellent: "good",
  good: "good",
  ok: undefined,
  poor: "warn",
  bad: "bad",
};

export function ReportPanel({ report }: { report: BuildReport }) {
  return (
    <div className="space-y-4">
      <div className={`rounded-xl border px-5 py-4 ${VERDICT_STYLE[report.verdict]}`}>
        <div className="text-base font-semibold">{dict.verdict[report.verdict]}</div>
        <div className="mt-1 flex gap-3 text-xs text-muted">
          {(["error", "warning", "info"] as const).map((s) =>
            report.counts[s] > 0 ? (
              <span key={s} className="flex items-center gap-1.5">
                <span className={`size-2 rounded-full ${SEVERITY_DOT[s]}`} />
                {dict.severity[s]}: {report.counts[s]}
              </span>
            ) : null,
          )}
        </div>
      </div>

      <PowerCard report={report} />
      <ThermalCard report={report} />

      <Card title={dict.issuesTitle}>
        {report.issues.length === 0 ? (
          <p className="text-sm text-muted">{dict.noIssues}</p>
        ) : (
          <ul className="space-y-3">
            {report.issues.map((issue, i) => (
              <IssueRow key={`${issue.code}-${i}`} issue={issue} />
            ))}
          </ul>
        )}
      </Card>

      <p className="px-1 text-[11px] leading-relaxed text-muted">{dict.disclaimer}</p>
    </div>
  );
}

function IssueRow({ issue }: { issue: Issue }) {
  const text = issueText(issue);
  return (
    <li className="flex gap-3">
      <span
        className={`mt-1.5 size-2 shrink-0 rounded-full ${SEVERITY_DOT[issue.severity]}`}
        aria-label={dict.severity[issue.severity]}
      />
      <div>
        <div className="text-sm">{text.title}</div>
        {text.fix && <div className="mt-0.5 text-xs text-muted">{text.fix}</div>}
      </div>
    </li>
  );
}

function PowerCard({ report }: { report: BuildReport }) {
  const power = report.power;
  if (!power) {
    return (
      <Card title={dict.power.title}>
        <p className="text-sm text-muted">{dict.power.empty}</p>
      </Card>
    );
  }
  const load = power.loadRatio;
  const loadTone = load === undefined ? undefined : load > 1 ? "bad" : load > 0.85 ? "warn" : "good";
  const barColor = loadTone === "bad" ? "bg-bad" : loadTone === "warn" ? "bg-warn" : "bg-good";

  return (
    <Card title={dict.power.title}>
      <div className="grid grid-cols-3 gap-3">
        <Stat label={dict.power.peak} value={`${power.peakW} Вт`} />
        <Stat label={dict.power.recommended} value={`${power.recommendedPsuW} Вт`} />
        {load !== undefined && <Stat label={dict.power.load} value={`${Math.round(load * 100)}%`} tone={loadTone} />}
      </div>
      {load !== undefined && (
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/5">
          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, load * 100)}%` }} />
        </div>
      )}
      <dl className="mt-4 space-y-1 text-xs">
        {power.breakdown.map((b) => (
          <div key={b.key} className="flex justify-between text-muted">
            <dt>{dict.power.items[b.key]}</dt>
            <dd className="tabular-nums text-fg">{b.watts} Вт</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function ThermalCard({ report }: { report: BuildReport }) {
  const t = report.thermal;
  if (!t) {
    return (
      <Card title={dict.thermal.title}>
        <p className="text-sm text-muted">{dict.thermal.empty}</p>
      </Card>
    );
  }
  const tone = RATING_TONE[t.rating];
  return (
    <Card title={dict.thermal.title}>
      <Stat label={dict.thermal.rating[t.rating]} value={`+${t.deltaTC}°C → ${t.internalAirC}°C`} tone={tone} />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Stat label={dict.thermal.heat} value={`${t.heatInsideW} Вт`} />
        <Stat label={dict.thermal.pressureLabel} value={dict.thermal.pressure[t.pressure]} />
        <Stat label={dict.thermal.intake} value={`${t.intakeCfm} CFM`} />
        <Stat label={dict.thermal.exhaust} value={`${t.exhaustCfm} CFM`} />
        <Stat label={dict.thermal.throughput} value={`${t.throughputCfm} CFM`} />
        <Stat
          label={dict.thermal.required}
          value={`${t.requiredCfm} CFM`}
          tone={t.throughputCfm >= t.requiredCfm ? "good" : "warn"}
        />
      </div>
      <p className="mt-3 text-[11px] text-muted">{dict.thermal.scenario}</p>
    </Card>
  );
}
