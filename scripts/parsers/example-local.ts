/**
 * ПРИМЕР парсера — читает локальный файл, а не настоящий сайт.
 * Показывает главное: источник отдаёт данные в СВОЁМ формате, а парсер
 * переводит их в формат наших схем (поля, единицы измерения, id).
 *
 * Новый парсер магазина/производителя: скопируй этот файл, замени чтение файла
 * на ctx.fetchText(url) + разбор HTML/JSON, и добавь парсер в registry.ts.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Parser } from "./types";

/** Так «источник» отдаёт вентиляторы: другие имена полей, давление в Па, а не мм вод. ст. */
interface SourceFan {
  vendor: string;
  name: string;
  diameter_mm: number;
  airflow_m3h: number;
  pressure_pa: number;
  url: string;
}

/** «Noctua NF-P12 redux-1700» → «noctua-nf-p12-redux-1700» */
export function slugify(...parts: string[]): string {
  return parts
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const M3H_TO_CFM = 0.588578;
const PA_TO_MMH2O = 0.101972;
const round2 = (x: number) => Math.round(x * 100) / 100;

export const exampleLocalParser: Parser = {
  id: "example-local",
  kind: "fan",
  description: "Пример: вентиляторы из локального файла scripts/parsers/fixtures/example-fans.json",
  async run(ctx) {
    const raw = await readFile(join(__dirname, "fixtures", "example-fans.json"), "utf8");
    const fans = JSON.parse(raw) as SourceFan[];
    ctx.log(`в источнике ${fans.length} позиций`);
    return fans.map((f) => ({
      sourceUrl: f.url,
      data: {
        id: slugify(f.vendor, f.name),
        brand: f.vendor,
        model: f.name,
        sizeMm: f.diameter_mm,
        airflowCfm: round2(f.airflow_m3h * M3H_TO_CFM),
        staticPressureMmH2O: round2(f.pressure_pa * PA_TO_MMH2O),
      },
    }));
  },
};
