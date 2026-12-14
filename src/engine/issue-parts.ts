/**
 * Какие шаги мастера показывать «с замечанием».
 *
 * Раньше значок получала каждая деталь, без которой проблема исчезала: один общий перегрев
 * помечал сразу пять шагов, и было непонятно, что же менять. Теперь помечаем только те детали,
 * которые входят в совет «Можно заменить» (fix-kinds.ts), — там человек и видит варианты.
 *
 * «Деталь не выбрана» значков не даёт: это прогресс сборки, а не проблема.
 */
import type { PartKind } from "@/domain/schemas";
import { SINGLE_PART_FIELD } from "@/domain/build-helpers";
import { FIX_KINDS } from "./fix-kinds";
import type { Issue, Severity } from "./issues";

/**
 * Какие детали имеет смысл заменить, чтобы проблема ушла. Их может быть несколько —
 * тогда подойдёт любая (не подходит сокет: меняем плату или процессор).
 */
export function issueParts(issue: Issue): PartKind[] {
  // Детали нет в каталоге (устаревший id) — менять надо именно её, шаг берём из параметров.
  if (issue.code === "unknown-part") {
    const kind = issue.params?.kind;
    return typeof kind === "string" && kind in SINGLE_PART_FIELD ? [kind as PartKind] : [];
  }
  return FIX_KINDS[issue.code] ?? [];
}

const RANK: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

/** Проблема сборки: ошибка или предупреждение. «Не выбрано» и советы не в счёт. */
const isProblem = (issue: Issue) =>
  issue.severity !== "info" && (issue.category !== "completeness" || issue.code === "unknown-part");

/** Значки шагов: для каждого шага — худшая важность или ничего. */
export type StepMarks = Partial<Record<PartKind, Severity>>;

/** Для каждого шага — худшая важность: ошибка важнее предупреждения. */
export function problemSteps(issues: Issue[]): StepMarks {
  const out: StepMarks = {};
  for (const issue of issues) {
    if (!isProblem(issue)) continue;
    for (const kind of issueParts(issue)) {
      const prev = out[kind];
      if (!prev || RANK[issue.severity] < RANK[prev]) out[kind] = issue.severity;
    }
  }
  return out;
}
