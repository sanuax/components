"use client";
import type { Build } from "@/domain/types";
import type { BuildReport, ThermalRating } from "@/engine";
import { catalog } from "@/catalog";
import { dataGaps } from "@/domain/data-gaps";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { Card, NumberInput, Stat } from "../ui";
import { FanConfigurator } from "./FanConfigurator";

const RATING_TONE: Record<ThermalRating, "good" | "warn" | "bad" | undefined> = {
  excellent: "good",
  good: "good",
  ok: undefined,
  poor: "warn",
  bad: "bad",
};

/** Всё, что нужно опытным и не нужно новичку: цифры расчётов и тонкие настройки. Закрыто по умолчанию. */
export function ExpertDetails({ build, report }: { build: Build; report: BuildReport }) {
  const { setAmbient, setRamKits } = useBuildStore.getState();
  return (
    <details className="rounded-xl border border-line bg-panel p-5">
      <summary className="cursor-pointer text-sm font-semibold">{dict.report.expert}</summary>
      <p className="mt-2 text-xs text-muted">{dict.report.expertHint}</p>
      <div className="mt-4 space-y-4">
        <Card title={dict.settingsTitle}>
          <div className="flex flex-wrap gap-5">
            <label className="block text-xs font-medium text-muted">
              {dict.ambient}
              <NumberInput
                label={dict.ambient}
                value={build.ambientC}
                min={10}
                max={45}
                onChange={setAmbient}
                className="mt-1.5 block w-24"
              />
            </label>
            {build.ramId && (
              <label className="block text-xs font-medium text-muted">
                {dict.picker.ramKits}
                <NumberInput
                  label={dict.picker.ramKits}
                  value={build.ramKits}
                  min={1}
                  max={4}
                  onChange={setRamKits}
                  className="mt-1.5 block w-24"
                />
              </label>
            )}
          </div>
        </Card>
        <PowerCard report={report} />
        <ThermalCard report={report} />
        <DataGapsCard build={build} />
        <FanConfigurator />
      </div>
    </details>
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
          <div className={`bar-fill h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, load * 100)}%` }} />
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
  return (
    <Card title={dict.thermal.title}>
      <Stat
        label={dict.thermal.rating[t.rating]}
        value={`+${t.deltaTC}°C → ${t.internalAirC}°C`}
        tone={RATING_TONE[t.rating]}
      />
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

/**
 * Чего мы не проверили: проверкам не хватило цифры в каталоге.
 * Показываем только опытным и только когда действительно есть пропуск —
 * чтобы «замечаний нет» не читалось как «всё проверено».
 */
function DataGapsCard({ build }: { build: Build }) {
  const gaps = dataGaps(build, catalog);
  if (gaps.length === 0) return null;
  return (
    <Card title={dict.report.dataGaps.title}>
      <p className="text-xs text-muted">{dict.report.dataGaps.hint}</p>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
        {gaps.map((code) => (
          <li key={code}>{dict.report.dataGaps.items[code]}</li>
        ))}
      </ul>
    </Card>
  );
}
