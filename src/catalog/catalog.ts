/**
 * Каталог комплектующих: проверка данных и быстрый поиск по ID.
 *
 * Сейчас данные лежат в JSON (data/catalog/*.json). Когда переедем в базу данных,
 * поменяется только то, ОТКУДА берутся сырые данные — интерфейс Catalog останется тем же,
 * и движку проверок ничего переделывать не придётся.
 */
import { z } from "zod";
import { CATALOG_SCHEMAS, PART_KINDS, type PartKind } from "@/domain/schemas";
import type { CatalogData, PartOf } from "@/domain/types";

export interface Catalog {
  readonly data: CatalogData;
  get<K extends PartKind>(kind: K, id: string | undefined): PartOf<K> | undefined;
  list<K extends PartKind>(kind: K): PartOf<K>[];
}

export class CatalogValidationError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Каталог содержит ошибки:\n- ${problems.join("\n- ")}`);
    this.name = "CatalogValidationError";
  }
}

/**
 * Проверяет сырые данные по схемам и перекрёстным ссылкам.
 * Возвращает список проблем (пустой — всё хорошо) и разобранные данные.
 */
export function validateCatalog(raw: Partial<Record<PartKind, unknown>>): {
  data: CatalogData;
  problems: string[];
} {
  const problems: string[] = [];
  const data = {} as CatalogData;

  for (const kind of PART_KINDS) {
    const result = z.array(CATALOG_SCHEMAS[kind]).safeParse(raw[kind] ?? []);
    if (!result.success) {
      for (const issue of result.error.issues) {
        problems.push(`${kind}[${issue.path.join(".")}]: ${issue.message}`);
      }
      (data as Record<PartKind, unknown[]>)[kind] = [];
      continue;
    }
    (data as Record<PartKind, unknown[]>)[kind] = result.data;

    const seen = new Set<string>();
    for (const item of result.data) {
      if (seen.has(item.id)) problems.push(`${kind}: повторяющийся id "${item.id}"`);
      seen.add(item.id);
    }
  }

  // Перекрёстные ссылки: комплектные вентиляторы корпусов должны быть в каталоге вентиляторов.
  const fanIds = new Set(data.fan.map((f) => f.id));
  for (const pcCase of data.case) {
    for (const group of pcCase.includedFans) {
      if (!fanIds.has(group.fanId)) {
        problems.push(`case "${pcCase.id}": неизвестный вентилятор "${group.fanId}" в includedFans`);
      }
      const fan = data.fan.find((f) => f.id === group.fanId);
      const fits = pcCase.fanMounts.some(
        (m) => m.position === group.position && m.size === fan?.sizeMm && m.count >= group.count,
      );
      if (fan && !fits) {
        problems.push(
          `case "${pcCase.id}": комплектные вентиляторы ${group.count}×${fan.sizeMm} мм не помещаются на позицию ${group.position}`,
        );
      }
    }
  }

  return { data, problems };
}

export function createCatalog(data: CatalogData): Catalog {
  const index = new Map<PartKind, Map<string, unknown>>();
  for (const kind of PART_KINDS) {
    index.set(kind, new Map(data[kind].map((item) => [item.id, item])));
  }
  return {
    data,
    get(kind, id) {
      if (!id) return undefined;
      return index.get(kind)?.get(id) as PartOf<typeof kind> | undefined;
    },
    list(kind) {
      return data[kind];
    },
  };
}

/** Проверить и собрать каталог; при ошибках — исключение со списком проблем. */
export function loadCatalog(raw: Partial<Record<PartKind, unknown>>): Catalog {
  const { data, problems } = validateCatalog(raw);
  if (problems.length > 0) throw new CatalogValidationError(problems);
  return createCatalog(data);
}
