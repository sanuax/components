/**
 * Что показать в выезжающей панели выбора детали: сортировка, «только подходящие» и поиск.
 * Чистая функция без React — легко тестировать.
 */
import { partLabel } from "./part-label";

/** Минимум полей детали, по которым ищем. `chip` есть у видеокарт («GeForce RTX 4060»). */
export interface FilterablePart {
  id: string;
  brand: string;
  model: string;
  chip?: string;
}

type Status = "ok" | "warn" | "blocked";
const RANK: Record<Status, number> = { ok: 0, warn: 1, blocked: 2 };

export interface FilterOptions {
  /** Текст из поиска; слова ищутся в любом порядке. */
  query: string;
  /** Прятать то, что не подходит к остальной сборке. */
  fitOnly: boolean;
  /** Эти детали видны всегда (уже выбранные), даже если не подходят. */
  keepIds: readonly string[];
}

export interface FilterResult<T> {
  visible: T[];
  /** Сколько неподходящих спрятано переключателем «Подходящие» (с учётом поиска). */
  hidden: number;
  /** Сколько всего подходящих (без учёта поиска) — для подписи «27 вариантов, 22 подходят». */
  fitting: number;
}

const normalize = (text: string) => text.toLowerCase().replaceAll("ё", "е");

export function filterCandidates<T extends { part: FilterablePart; status: Status }>(
  results: readonly T[],
  { query, fitOnly, keepIds }: FilterOptions,
): FilterResult<T> {
  const sorted = [...results].sort(
    (a, b) => RANK[a.status] - RANK[b.status] || partLabel(a.part).localeCompare(partLabel(b.part), "ru"),
  );
  const fitting = sorted.filter((r) => r.status !== "blocked").length;

  const words = normalize(query).split(/\s+/).filter(Boolean);
  const found = sorted.filter((r) => {
    if (words.length === 0) return true;
    const haystack = normalize(`${r.part.brand} ${r.part.model} ${r.part.chip ?? ""}`);
    return words.every((word) => haystack.includes(word));
  });

  // Если ничего не подходит — прятать нечего: человек должен увидеть варианты и причины.
  const hideBlocked = fitOnly && fitting > 0;
  const visible = found.filter((r) => !hideBlocked || r.status !== "blocked" || keepIds.includes(r.part.id));
  return { visible, hidden: found.length - visible.length, fitting };
}
