/**
 * Здоровье каталога для `npm run catalog:check`: что не сверено, что давно не обновляли
 * и каким проверкам не хватает цифр.
 *
 * Это не ошибки (из-за них проверка не падает), а список долгов: видно в выводе
 * каждой проверки каталога, а не только в документации, которую можно забыть открыть.
 * Функция чистая: сегодняшняя дата передаётся снаружи, поэтому её легко тестировать.
 */

/** Сколько дней без правки считаем устаревшими. Полгода — чтобы не забыть про цены и характеристики. */
export const STALE_DAYS = 180;

interface HealthMeta {
  verified: boolean;
  sources: string[];
  updatedAt: string;
}

interface WithMeta {
  id: string;
  meta: HealthMeta;
}

/** Только те поля, которые нужны этой проверке, — остальные данные каталога тут не важны. */
export interface HealthInput {
  cpu: readonly WithMeta[];
  motherboard: readonly WithMeta[];
  ram: readonly (WithMeta & { heightMm?: number })[];
  gpu: readonly WithMeta[];
  psu: readonly WithMeta[];
  case: readonly (WithMeta & { maxGpuSlots?: number })[];
  cooler: readonly (WithMeta & { type: "air" | "aio"; ramClearanceMm?: number; tdpRatingW?: number })[];
  fan: readonly (WithMeta & { noiseDba?: number })[];
  storage: readonly WithMeta[];
}

export interface CoverageRow {
  label: string;
  have: number;
  total: number;
}

export interface CatalogHealth {
  warnings: string[];
  coverage: CoverageRow[];
}

const META_KINDS = ["cpu", "motherboard", "ram", "gpu", "psu", "case", "cooler", "fan", "storage"] as const;

export function catalogHealth(data: HealthInput, today: Date): CatalogHealth {
  const warnings: string[] = [];
  const todayMs = today.getTime();

  for (const kind of META_KINDS) {
    for (const item of data[kind]) {
      if (item.meta.verified && item.meta.sources.length === 0) {
        warnings.push(`${kind} "${item.id}": verified: true, но в meta.sources нет ссылки на источник`);
      }
      const updated = Date.parse(item.meta.updatedAt);
      if (!Number.isNaN(updated) && todayMs - updated > STALE_DAYS * 24 * 60 * 60 * 1000) {
        warnings.push(`${kind} "${item.id}": данные не обновлялись с ${item.meta.updatedAt}`);
      }
    }
  }

  const airCoolers = data.cooler.filter((c) => c.type === "air");
  const haveGap = <T>(items: readonly T[], value: (item: T) => unknown) =>
    items.filter((item) => value(item) !== undefined).length;

  const coverage: CoverageRow[] = [
    {
      label: "толщина видеокарты (maxGpuSlots у корпусов)",
      have: haveGap(data.case, (c) => c.maxGpuSlots),
      total: data.case.length,
    },
    {
      label: "память под кулером (ramClearanceMm у башен)",
      have: haveGap(airCoolers, (c) => c.ramClearanceMm),
      total: airCoolers.length,
    },
    {
      label: "высота памяти (heightMm у комплектов)",
      have: haveGap(data.ram, (r) => r.heightMm),
      total: data.ram.length,
    },
    {
      label: "мощность кулера (tdpRatingW у башен)",
      have: haveGap(airCoolers, (c) => c.tdpRatingW),
      total: airCoolers.length,
    },
    {
      label: "шум вентилятора (noiseDba)",
      have: haveGap(data.fan, (f) => f.noiseDba),
      total: data.fan.length,
    },
  ];

  return { warnings, coverage };
}
