/** Энергопотребление и блок питания. Модель описана в docs/POWER_MODEL.md. */
import { adapter8pinFor, POWER } from "../constants";
import { issue, type Issue } from "../issues";
import type { ResolvedBuild } from "../resolve";

export type PowerItemKey = "cpu" | "gpu" | "motherboard" | "ram" | "storage" | "fans" | "pump" | "peripherals";

export interface PowerReport {
  /** Из чего складывается пиковое потребление. */
  breakdown: { key: PowerItemKey; watts: number }[];
  /** Пиковое потребление всей системы, Вт. */
  peakW: number;
  /** Рекомендуемая мощность БП, Вт. */
  recommendedPsuW: number;
  /** Мощность выбранного БП (если выбран). */
  psuW?: number;
  /** Загрузка БП на пике, 0..1+. */
  loadRatio?: number;
}

export function totalFanCount(rb: ResolvedBuild): number {
  const caseFans = rb.fans.reduce((n, f) => n + f.group.count, 0);
  const aioFans = rb.cooler?.type === "aio" ? rb.cooler.fanCount : 0;
  return caseFans + aioFans;
}

export function roundUp(value: number, step: number): number {
  return Math.ceil(value / step) * step;
}

export function checkPower(rb: ResolvedBuild): { report: PowerReport | null; issues: Issue[] } {
  const { cpu, gpu, motherboard, ram, psu } = rb;
  // Без процессора и видеокарты считать нечего.
  if (!cpu && !gpu) return { report: null, issues: [] };

  const breakdown: PowerReport["breakdown"] = [];
  const add = (key: PowerItemKey, watts: number) => watts > 0 && breakdown.push({ key, watts });

  add("cpu", cpu?.maxPowerW ?? 0);
  add("gpu", gpu?.tbpW ?? 0);
  add("motherboard", motherboard ? POWER.motherboardW : 0);
  add("ram", ram ? ram.modules * rb.build.ramKits * POWER.ramModuleW[ram.type] : 0);
  add(
    "storage",
    rb.storage.reduce((w, s) => w + s.item.powerW * s.qty, 0),
  );
  add("fans", totalFanCount(rb) * POWER.fanW);
  add("pump", rb.cooler?.type === "aio" ? POWER.aioPumpW : 0);
  add("peripherals", POWER.peripheralsW);

  const peakW = breakdown.reduce((w, b) => w + b.watts, 0);
  const recommendedPsuW = Math.max(roundUp(peakW / POWER.targetPsuLoad, POWER.roundToW), gpu?.recommendedPsuW ?? 0);

  const report: PowerReport = { breakdown, peakW, recommendedPsuW };
  const issues: Issue[] = [];
  if (!psu) return { report, issues };

  const loadRatio = peakW / psu.wattage;
  report.psuW = psu.wattage;
  report.loadRatio = loadRatio;
  const loadPct = Math.round(loadRatio * 100);

  if (loadRatio > 1) {
    issues.push(issue("psu-overloaded", "error", "power", { peakW, psuW: psu.wattage, recommendedW: recommendedPsuW }));
  } else if (loadRatio > POWER.highPsuLoad) {
    issues.push(issue("psu-load-high", "warning", "power", { loadPct, recommendedW: recommendedPsuW }));
  } else if (loadRatio < POWER.lowPsuLoad && psu.wattage - recommendedPsuW >= POWER.oversizedMarginW) {
    issues.push(issue("psu-oversized", "info", "power", { loadPct, recommendedW: recommendedPsuW }));
  }

  if (gpu?.recommendedPsuW && psu.wattage < gpu.recommendedPsuW && loadRatio <= 1) {
    issues.push(
      issue("psu-below-gpu-recommendation", "warning", "power", { psuW: psu.wattage, gpuRecW: gpu.recommendedPsuW }),
    );
  }

  // Всплески видеокарты: старые БП (ATX 2.x) могут уходить в защиту.
  if (gpu && psu.atxVersion === "2.x" && gpu.tbpW >= POWER.gpuTransientMinTbpW) {
    const transientW = Math.round(peakW + gpu.tbpW * (POWER.gpuTransientFactorAtx2 - 1));
    if (transientW > psu.wattage) {
      issues.push(issue("psu-transient-risk", "warning", "power", { transientW, psuW: psu.wattage }));
    }
  }

  if (gpu) issues.push(...checkGpuConnectors(gpu, psu));

  return { report, issues };
}

function checkGpuConnectors(gpu: NonNullable<ResolvedBuild["gpu"]>, psu: NonNullable<ResolvedBuild["psu"]>): Issue[] {
  const need12 = gpu.powerConnectors.filter((c) => c.type === "12v-2x6").reduce((n, c) => n + c.count, 0);
  // 6-pin подключается разъёмом 6+2, поэтому считаем его как 8-pin.
  const need8 = gpu.powerConnectors.filter((c) => c.type !== "12v-2x6").reduce((n, c) => n + c.count, 0);

  let free8 = psu.connectors.pcie8pin;
  const missing12 = Math.max(0, need12 - psu.connectors.pcie12v2x6);
  const issues: Issue[] = [];

  if (missing12 > 0) {
    const perAdapter = adapter8pinFor(gpu.tbpW);
    const needForAdapters = missing12 * perAdapter;
    if (free8 >= needForAdapters) {
      free8 -= needForAdapters;
      issues.push(issue("gpu-needs-adapter", "info", "power", { pins: perAdapter }));
    } else {
      issues.push(
        issue("gpu-connectors-missing", "error", "power", { connector: "12V-2x6", need: needForAdapters, have: free8 }),
      );
      return issues;
    }
  }

  if (need8 > free8) {
    issues.push(
      issue("gpu-connectors-missing", "error", "power", { connector: "PCIe 8-pin", need: need8, have: free8 }),
    );
  }
  return issues;
}
