/**
 * Характеристики детали простыми словами — для карточек в мастере.
 * Только факты из каталога, без оценок вроде «подойдёт для игр» (таких данных у нас нет).
 * Строки могут содержать разметку подсказок [[id|слово]] (см. rich.ts).
 */
import type { PartKind } from "@/domain/schemas";
import type { PartOf } from "@/domain/types";

/** 1 слот, 2 слота, 5 слотов. */
function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const withUnit = (n: number, one: string, few: string, many: string) => `${n} ${plural(n, one, few, many)}`;
const capacity = (gb: number) => (gb >= 1000 ? `${gb / 1000} ТБ` : `${gb} ГБ`);

type FactFn<K extends PartKind> = (part: PartOf<K>) => (string | false | 0 | undefined)[];

const FACTS: { [K in PartKind]: FactFn<K> } = {
  cpu: (c) => [
    `${withUnit(c.cores, "ядро", "ядра", "ядер")}`,
    `[[max-power|Потребляет]] до ${c.maxPowerW} Вт`,
    `[[socket|Сокет]] ${c.socket}`,
    c.integratedGraphics && "Есть [[integrated-graphics|встроенная графика]]",
    c.boxedCooler && "[[box-cooler|Кулер]] в комплекте",
  ],
  motherboard: (m) => [
    `[[socket|Сокет]] ${m.socket}`,
    `Память [[ddr|${m.memoryType}]]`,
    `[[form-factor|Размер]] ${m.formFactor}`,
    `[[chipset|Чипсет]] ${m.chipset}`,
    `${withUnit(m.memorySlots, "слот", "слота", "слотов")} для памяти`,
    m.m2Slots > 0 && `${m.m2Slots} × [[m2|M.2]]`,
  ],
  ram: (r) => [
    `[[ddr|${r.type}]]`,
    `${r.modules * r.moduleSizeGb} ГБ: ${r.modules} ${plural(r.modules, "планка", "планки", "планок")} по ${r.moduleSizeGb} ГБ`,
    `Скорость ${r.speedMts} МТ/с`,
    r.heightMm && `[[ram-height|Высота]] ${r.heightMm} мм`,
  ],
  gpu: (g) => [
    `[[max-power|Потребляет]] до ${g.tbpW} Вт`,
    `[[gpu-length|Длина]] ${g.lengthMm} мм`,
    `[[gpu-thickness|Толщина]] ${String(g.slots).replace(".", ",")} ${Number.isInteger(g.slots) ? plural(g.slots, "слот", "слота", "слотов") : "слота"}`,
    g.powerConnectors.length === 0
      ? `[[gpu-power-connector|Питание]]: без дополнительного кабеля`
      : `[[gpu-power-connector|Питание]]: ${g.powerConnectors
          .map((c) =>
            c.type === "12v-2x6"
              ? `${c.count} × новый 12-контактный`
              : `${c.count} × ${c.type === "6pin" ? "6" : "8"} контактов`,
          )
          .join(" + ")}`,
  ],
  psu: (p) => [
    `[[psu-power|Мощность]] ${p.wattage} Вт`,
    `[[psu-efficiency|80+ ${p.efficiency === "80+" ? "базовый" : p.efficiency}]]`,
    p.atxVersion !== "2.x" && `[[atx3|ATX ${p.atxVersion}]]`,
    p.formFactor !== "ATX" && `[[form-factor|Компактный (${p.formFactor})]]`,
  ],
  case: (c) => [
    `Платы [[form-factor|${c.motherboardFormFactors.join(" / ")}]]`,
    `[[gpu-length|Видеокарта]] до ${c.maxGpuLengthMm} мм`,
    `[[cooler-height|Кулер]] до ${c.maxCpuCoolerHeightMm} мм`,
    c.maxGpuSlots && `[[gpu-thickness|Видеокарта]] толщиной до ${String(c.maxGpuSlots).replace(".", ",")} слота`,
    c.includedFans.length > 0 &&
      `[[case-fan|Вентиляторов]] в комплекте: ${c.includedFans.reduce((n, g) => n + g.count, 0)}`,
  ],
  cooler: (c) =>
    c.type === "air"
      ? [
          "[[air-cooler|Воздушный кулер]]",
          `[[cooler-height|Высота]] ${c.heightMm} мм`,
          c.ramClearanceMm && `[[ram-height|Память]] под ним до ${c.ramClearanceMm} мм`,
          c.tdpRatingW && `Рассчитан на процессоры до ${c.tdpRatingW} Вт`,
        ]
      : [
          "[[liquid-cooler|Водяное охлаждение]]",
          `[[radiator|Радиатор]] ${c.radiatorSizeMm} мм`,
          c.tdpRatingW && `Рассчитан на процессоры до ${c.tdpRatingW} Вт`,
        ],
  fan: (f) => [`Размер ${f.sizeMm} мм`],
  storage: (s) => [
    s.interface.startsWith("m2") ? "[[m2|M.2]]" : "[[sata|SATA]]",
    s.interface === "sata-3.5" ? "Жёсткий диск" : "SSD",
    capacity(s.capacityGb),
  ],
};

export function partFacts<K extends PartKind>(kind: K, part: PartOf<K>): string[] {
  return (FACTS[kind] as FactFn<K>)(part).filter((f): f is string => typeof f === "string" && f.length > 0);
}
