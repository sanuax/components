/** Как показывать детали в выпадающих списках: название + ключевые характеристики. */
import type { PartKind } from "@/domain/schemas";
import type { PartOf } from "@/domain/types";

export function partLabel(item: { brand: string; model: string }): string {
  return item.brand === "—" ? item.model : `${item.brand} ${item.model}`;
}

type SpecFn<K extends PartKind> = (item: PartOf<K>) => (string | false | undefined)[];

const SPECS: { [K in PartKind]: SpecFn<K> } = {
  cpu: (c) => [
    c.socket,
    `${c.cores}/${c.threads} ядер`,
    `до ${c.maxPowerW} Вт`,
    c.integratedGraphics && "встр. графика",
    c.boxedCooler && "BOX",
  ],
  motherboard: (m) => [m.socket, m.chipset, m.formFactor, m.memoryType, `${m.memorySlots} слота`, `M.2 ×${m.m2Slots}`],
  ram: (r) => [r.type, `${r.speedMts} МТ/с`, `${r.modules}×${r.moduleSizeGb} ГБ`],
  gpu: (g) => [
    `${g.tbpW} Вт`,
    `${g.lengthMm} мм`,
    `${g.slots} слота`,
    g.powerConnectors.map((c) => `${c.count}×${c.type}`).join(" + "),
  ],
  psu: (p) => [`${p.wattage} Вт`, p.efficiency, p.formFactor, `ATX ${p.atxVersion}`],
  case: (c) => [
    c.motherboardFormFactors.join("/"),
    `GPU до ${c.maxGpuLengthMm} мм`,
    `кулер до ${c.maxCpuCoolerHeightMm} мм`,
  ],
  cooler: (c) =>
    c.type === "air"
      ? ["башня", `${c.heightMm} мм`, c.tdpRatingW ? `${c.tdpRatingW} Вт` : undefined]
      : ["СЖО", `${c.radiatorSizeMm} мм`, c.tdpRatingW ? `${c.tdpRatingW} Вт` : undefined],
  fan: (f) => [`${f.sizeMm} мм`, `${f.airflowCfm} CFM`, `${f.staticPressureMmH2O} мм H₂O`],
  storage: (s) => [s.interface, s.capacityGb >= 1000 ? `${s.capacityGb / 1000} ТБ` : `${s.capacityGb} ГБ`],
};

export function partSpecs<K extends PartKind>(kind: K, item: PartOf<K>): string[] {
  return (SPECS[kind] as SpecFn<K>)(item).filter((s): s is string => Boolean(s));
}

export function sortParts<T extends { brand: string; model: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => partLabel(a).localeCompare(partLabel(b), "ru"));
}
