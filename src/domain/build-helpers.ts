/** Чистые функции для изменения сборки. Используются в store и легко тестируются. */
import type { Build, Cooler, FanGroup, PcCase } from "./types";

/** Куда по умолчанию ставить радиатор СЖО: сверху на выдув, иначе спереди на вдув. */
export function defaultRadiatorPlacement(pcCase: PcCase | undefined, cooler: Cooler | undefined): Build["radiator"] {
  if (!pcCase || cooler?.type !== "aio") return undefined;
  const fits = (position: PcCase["radiatorMounts"][number]["position"]) =>
    pcCase.radiatorMounts.some((m) => m.position === position && m.sizes.includes(cooler.radiatorSizeMm));
  if (fits("top")) return { position: "top", direction: "exhaust" };
  if (fits("front")) return { position: "front", direction: "intake" };
  const any = pcCase.radiatorMounts.find((m) => m.sizes.includes(cooler.radiatorSizeMm));
  return any ? { position: any.position, direction: "exhaust" } : undefined;
}

/** Комплектные вентиляторы корпуса (копия, чтобы правки пользователя не трогали каталог). */
export function stockFans(pcCase: PcCase | undefined): FanGroup[] {
  return pcCase ? pcCase.includedFans.map((g) => ({ ...g })) : [];
}
