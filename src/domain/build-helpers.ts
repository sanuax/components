/** Чистые функции для изменения сборки. Используются в store и легко тестируются. */
import type { Catalog } from "@/catalog/catalog";
import type { Build, Cooler, FanGroup, PcCase } from "./types";

/** Категории, где выбирается одна деталь. */
export type SinglePartKind = "cpu" | "motherboard" | "ram" | "gpu" | "psu" | "case" | "cooler";

export const SINGLE_PART_FIELD = {
  cpu: "cpuId",
  motherboard: "motherboardId",
  ram: "ramId",
  gpu: "gpuId",
  psu: "psuId",
  case: "caseId",
  cooler: "coolerId",
} as const satisfies Record<SinglePartKind, keyof Build>;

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

/** Ни одной детали не выбрано — кнопки «очистить» и «поделиться» в этом случае не нужны. */
export function isEmptyBuild(build: Build): boolean {
  return (
    !build.cpuId &&
    !build.motherboardId &&
    !build.ramId &&
    !build.gpuId &&
    !build.psuId &&
    !build.caseId &&
    !build.coolerId &&
    build.storage.length === 0
  );
}

/**
 * Подставляет деталь в сборку (или убирает её, если id не задан) и возвращает НОВУЮ сборку.
 * Побочные эффекты, как у выбора детали пользователем: новый корпус приносит свои
 * комплектные вентиляторы; смена корпуса или кулера заново выбирает место радиатора СЖО.
 */
export function applyPart(build: Build, kind: SinglePartKind, id: string | undefined, catalog: Catalog): Build {
  const next: Build = { ...build, [SINGLE_PART_FIELD[kind]]: id };
  const pcCase = catalog.get("case", next.caseId);
  const cooler = catalog.get("cooler", next.coolerId);
  if (kind === "case") next.fans = stockFans(pcCase);
  if (kind === "case" || kind === "cooler") next.radiator = defaultRadiatorPlacement(pcCase, cooler);
  return next;
}
