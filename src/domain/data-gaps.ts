/**
 * Какие проверки не смогли сработать: в каталоге не хватает нужной цифры.
 *
 * Движок такие проверки просто пропускает — это честнее, чем выдумывать данные.
 * Но человек не должен думать, что «раз замечаний нет, значит всё проверено».
 * Поэтому в закрытом блоке «Подробности для опытных» показываем, что осталось
 * непроверенным (см. ExpertDetails.tsx).
 *
 * Новая проверка, которой нужна цифра из каталога → добавь код сюда,
 * текст в dict.report.dataGaps (src/i18n/ru.ts) и строку в тесте.
 */
import type { Catalog } from "@/catalog/catalog";
import type { Build } from "./types";

export const DATA_GAP_CODES = ["gpu-thickness", "ram-clearance", "cooler-power"] as const;
export type DataGapCode = (typeof DATA_GAP_CODES)[number];

export function dataGaps(build: Build, catalog: Catalog): DataGapCode[] {
  const gaps: DataGapCode[] = [];

  const gpu = catalog.get("gpu", build.gpuId);
  const pcCase = catalog.get("case", build.caseId);
  // Проверка «видеокарта толще, чем влезает» работает только если корпус указал число слотов.
  if (gpu && pcCase && pcCase.maxGpuSlots === undefined) gaps.push("gpu-thickness");

  const cooler = catalog.get("cooler", build.coolerId);
  const ram = catalog.get("ram", build.ramId);
  // Зазор над памятью бывает только у башенных кулеров; у водянки такой проверки нет.
  if (cooler && ram && cooler.type === "air" && cooler.ramClearanceMm === undefined) {
    gaps.push("ram-clearance");
  }
  if (cooler && cooler.tdpRatingW === undefined) gaps.push("cooler-power");

  return gaps;
}
