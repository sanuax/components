/**
 * Шаги мастера сборки: порядок, состояние каждого шага и общий прогресс.
 * Чистые функции — без React; интерфейс только показывает то, что они посчитали.
 */
import type { Catalog } from "@/catalog/catalog";
import type { IssueCode } from "@/engine";
import { SINGLE_PART_FIELD, type SinglePartKind } from "./build-helpers";
import type { Build } from "./types";

/** Порядок, привычный сборщикам. Переходить можно на любой шаг — порядок только рекомендуем. */
export const STEP_ORDER = ["cpu", "motherboard", "ram", "gpu", "cooler", "psu", "case", "storage"] as const;
export type StepId = (typeof STEP_ORDER)[number];

/** done — выбрано; todo — ещё нужно; skippable — не выбрано, но и не обязательно. */
export type StepState = "done" | "todo" | "skippable";

/** Коды движка «деталь не выбрана». В итоге это прогресс, а не ошибки. */
export const MISSING_PART_CODES: readonly IssueCode[] = [
  "missing-cpu",
  "missing-motherboard",
  "missing-ram",
  "missing-gpu",
  "missing-cooler",
  "missing-psu",
  "missing-case",
  "missing-storage",
];

export function stepState(id: StepId, build: Build, catalog: Catalog): StepState {
  if (id === "storage") {
    return build.storage.some((s) => catalog.get("storage", s.id)) ? "done" : "todo";
  }
  const kind: SinglePartKind = id;
  // Устаревший id (детали уже нет в каталоге) считаем невыбранным.
  if (catalog.get(kind, build[SINGLE_PART_FIELD[kind]])) return "done";

  const cpu = catalog.get("cpu", build.cpuId);
  if (id === "gpu" && cpu?.integratedGraphics) return "skippable";
  if (id === "cooler" && cpu?.boxedCooler) return "skippable";
  return "todo";
}

export function buildProgress(build: Build, catalog: Catalog): { done: number; total: number; remaining: StepId[] } {
  const remaining = STEP_ORDER.filter((id) => stepState(id, build, catalog) === "todo");
  return { done: STEP_ORDER.length - remaining.length, total: STEP_ORDER.length, remaining };
}

/** Проблемы для показа человеку: «деталь не выбрана» — это прогресс (см. buildProgress), а не замечание. */
export function visibleIssues<T extends { code: IssueCode }>(issues: T[]): T[] {
  return issues.filter((i) => !MISSING_PART_CODES.includes(i.code));
}

/** Есть ли среди выбранных деталей такие, данные по которым ещё не сверены с официальными источниками. */
export function hasUnverifiedParts(build: Build, catalog: Catalog): boolean {
  const single = STEP_ORDER.filter((id): id is SinglePartKind => id !== "storage").map((kind) =>
    catalog.get(kind, build[SINGLE_PART_FIELD[kind]]),
  );
  const storage = build.storage.map((s) => catalog.get("storage", s.id));
  return [...single, ...storage].some((part) => part !== undefined && !part.meta.verified);
}
