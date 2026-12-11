/**
 * Продув корпуса и охлаждение процессора. Модель и формулы — docs/THERMAL_MODEL.md.
 *
 * Идея в двух словах:
 *  1. Считаем, сколько тепла (Вт) остаётся ВНУТРИ корпуса под полной нагрузкой.
 *  2. Считаем реальный поток воздуха: паспортные CFM × потери на панелях и радиаторах.
 *  3. Из баланса приток/вытяжка получаем давление и сколько воздуха реально проходит.
 *  4. Физика: ΔT = 1.757 × Вт / CFM — на сколько воздух в корпусе теплее комнаты.
 */
import type { AirflowDirectionT, CasePositionT, PanelTypeT } from "@/domain/types";
import { AIRFLOW, COOLING, PANEL_FACTOR, POWER } from "../constants";
import { issue, type Issue } from "../issues";
import type { ResolvedBuild } from "../resolve";

export type Pressure = "positive" | "balanced" | "negative";
export type ThermalRating = "excellent" | "good" | "ok" | "poor" | "bad";

export interface AirflowSource {
  position: CasePositionT;
  direction: AirflowDirectionT;
  count: number;
  ratedCfmEach: number;
  /** Реальный поток с учётом потерь (на все вентиляторы группы). */
  effectiveCfm: number;
  panel: PanelTypeT;
  onRadiator: boolean;
}

export interface ThermalReport {
  /** Тепло, которое остаётся внутри корпуса под полной нагрузкой, Вт. */
  heatInsideW: number;
  sources: AirflowSource[];
  intakeCfm: number;
  exhaustCfm: number;
  /** Сколько воздуха реально проходит через корпус. */
  throughputCfm: number;
  pressure: Pressure;
  /** Сколько CFM нужно, чтобы уложиться в целевой ΔT. */
  requiredCfm: number;
  /** На сколько градусов воздух в корпусе теплее комнаты. */
  deltaTC: number;
  /** Оценка температуры воздуха внутри корпуса. */
  internalAirC: number;
  rating: ThermalRating;
}

export function airflowSources(rb: ResolvedBuild): AirflowSource[] {
  const pcCase = rb.pcCase;
  if (!pcCase) return [];
  const panelAt = (p: CasePositionT): PanelTypeT => pcCase.panels[p] ?? "restricted";

  const make = (
    position: CasePositionT,
    direction: AirflowDirectionT,
    count: number,
    ratedCfmEach: number,
    staticPressure: number | undefined,
    onRadiator: boolean,
  ): AirflowSource => {
    const panel = panelAt(position);
    let factor = PANEL_FACTOR[panel];
    if (onRadiator) factor *= AIRFLOW.radiatorFactor;
    const resisted = onRadiator || PANEL_FACTOR[panel] < PANEL_FACTOR.mesh;
    if (resisted && staticPressure !== undefined && staticPressure < AIRFLOW.lowStaticPressureMmH2O) {
      factor *= AIRFLOW.lowStaticPressurePenalty;
    }
    return { position, direction, count, ratedCfmEach, effectiveCfm: count * ratedCfmEach * factor, panel, onRadiator };
  };

  const sources = rb.fans.map(({ group, fan }) =>
    make(group.position, group.direction, group.count, fan.airflowCfm, fan.staticPressureMmH2O, false),
  );
  if (rb.cooler?.type === "aio" && rb.build.radiator) {
    const { position, direction } = rb.build.radiator;
    // Статическое давление вентиляторов СЖО обычно высокое — штраф не применяем.
    sources.push(make(position, direction, rb.cooler.fanCount, rb.cooler.fanAirflowCfm, undefined, true));
  }
  return sources;
}

/** Сколько тепла остаётся внутри корпуса. */
export function heatInsideCase(rb: ResolvedBuild): number {
  let heat = 0;
  if (rb.cpu) {
    // Радиатор СЖО на выдув выносит тепло процессора сразу наружу.
    const cpuHeatLeaves = rb.cooler?.type === "aio" && rb.build.radiator?.direction === "exhaust";
    if (!cpuHeatLeaves) heat += rb.cpu.maxPowerW;
  }
  if (rb.gpu) heat += rb.gpu.tbpW * (rb.gpu.coolerType === "blower" ? AIRFLOW.blowerGpuHeatInside : 1);
  if (rb.motherboard) heat += POWER.motherboardW;
  if (rb.ram) heat += rb.ram.modules * rb.build.ramKits * POWER.ramModuleW[rb.ram.type];
  heat += rb.storage.reduce((w, s) => w + s.item.powerW * s.qty, 0);
  return heat;
}

export function rateDeltaT(deltaTC: number): ThermalRating {
  const r = AIRFLOW.ratingDeltaTC;
  if (deltaTC <= r.excellent) return "excellent";
  if (deltaTC <= r.good) return "good";
  if (deltaTC <= r.ok) return "ok";
  if (deltaTC <= r.poor) return "poor";
  return "bad";
}

const round1 = (x: number) => Math.round(x * 10) / 10;

export function checkThermal(rb: ResolvedBuild): { report: ThermalReport | null; issues: Issue[] } {
  const issues: Issue[] = [...checkCpuCooler(rb)];
  if (!rb.pcCase || (!rb.cpu && !rb.gpu)) return { report: null, issues };

  const sources = airflowSources(rb);
  const sum = (dir: AirflowDirectionT) =>
    sources.filter((s) => s.direction === dir).reduce((c, s) => c + s.effectiveCfm, 0);
  const intakeCfm = sum("intake");
  const exhaustCfm = sum("exhaust");

  const throughputCfm =
    Math.min(intakeCfm, exhaustCfm) +
    AIRFLOW.passiveLeakFactor * Math.abs(intakeCfm - exhaustCfm) +
    AIRFLOW.passiveBaseCfm;

  const ratio = exhaustCfm === 0 ? Infinity : intakeCfm / exhaustCfm;
  const pressure: Pressure =
    ratio > AIRFLOW.pressureBalanceRatio
      ? "positive"
      : ratio < 1 / AIRFLOW.pressureBalanceRatio
        ? "negative"
        : "balanced";

  const heatInsideW = heatInsideCase(rb);
  const k = AIRFLOW.cfmPerWattPerDegree;
  const deltaTC = (k * heatInsideW) / throughputCfm;
  const requiredCfm = (k * heatInsideW) / AIRFLOW.targetDeltaTC;
  const rating = rateDeltaT(deltaTC);

  const report: ThermalReport = {
    heatInsideW: Math.round(heatInsideW),
    sources,
    intakeCfm: Math.round(intakeCfm),
    exhaustCfm: Math.round(exhaustCfm),
    throughputCfm: Math.round(throughputCfm),
    pressure,
    requiredCfm: Math.round(requiredCfm),
    deltaTC: round1(deltaTC),
    internalAirC: round1(rb.build.ambientC + deltaTC),
    rating,
  };

  // --- Наличие вентиляторов ---------------------------------------------------
  const hasIntake = sources.some((s) => s.direction === "intake");
  const hasExhaust = sources.some((s) => s.direction === "exhaust");
  if (!hasIntake && !hasExhaust) issues.push(issue("no-case-fans", "warning", "thermal"));
  else {
    if (!hasIntake) issues.push(issue("no-intake-fans", "warning", "thermal"));
    if (!hasExhaust) issues.push(issue("no-exhaust-fans", "warning", "thermal"));
  }

  // --- Итоговый продув --------------------------------------------------------
  const flowParams = { deltaTC: report.deltaTC, throughputCfm: report.throughputCfm, requiredCfm: report.requiredCfm };
  if (rating === "bad") issues.push(issue("airflow-critical", "error", "thermal", flowParams));
  else if (rating === "poor") issues.push(issue("airflow-insufficient", "warning", "thermal", flowParams));

  if (pressure === "negative" && hasIntake) issues.push(issue("negative-pressure", "info", "thermal"));

  // --- Направления: тёплый воздух поднимается вверх ---------------------------
  const positions = (dir: AirflowDirectionT) =>
    new Set(sources.filter((s) => s.direction === dir && !s.onRadiator).map((s) => s.position));
  const intakes = positions("intake");
  const exhausts = positions("exhaust");
  if (intakes.has("top")) issues.push(issue("top-intake", "info", "thermal"));
  if (exhausts.has("bottom")) issues.push(issue("bottom-exhaust", "info", "thermal"));
  if (intakes.has("rear") && intakes.has("front")) issues.push(issue("rear-intake", "info", "thermal"));

  const restricted = [...new Set(sources.filter((s) => s.panel === "restricted").map((s) => s.position))];
  for (const position of restricted)
    issues.push(issue("fans-behind-restricted-panel", "info", "thermal", { position }));

  if (
    rb.cooler?.type === "aio" &&
    rb.build.radiator?.position === "front" &&
    rb.build.radiator.direction === "intake" &&
    rb.gpu
  ) {
    issues.push(issue("aio-front-intake", "info", "thermal"));
  }

  return { report, issues };
}

/** Справится ли кулер с процессором. */
function checkCpuCooler(rb: ResolvedBuild): Issue[] {
  const { cpu, cooler } = rb;
  if (!cpu || !cooler) return [];
  const out: Issue[] = [];
  if (cooler.tdpRatingW && cooler.tdpRatingW < cpu.maxPowerW) {
    out.push(issue("cooler-underpowered", "warning", "thermal", { coolerW: cooler.tdpRatingW, cpuW: cpu.maxPowerW }));
  }
  if (cooler.type === "aio" && cooler.radiatorSizeMm <= 140 && cpu.maxPowerW > COOLING.smallRadiatorMaxCpuW) {
    out.push(issue("aio-small-radiator", "warning", "thermal", { cpuW: cpu.maxPowerW }));
  }
  return out;
}
