/**
 * Какие детали подходят к текущей сборке.
 *
 * Для каждой детали-кандидата подставляем её в сборку, прогоняем обычный analyzeBuild
 * и смотрим, какие НОВЫЕ проблемы она добавила по сравнению со сборкой без неё.
 * Правила совместимости остаются в одном месте (checks/*), здесь их нет.
 *
 * blocked — добавляет ошибку совместимости или питания (так собрать нельзя);
 * warn    — добавляет предупреждение, либо любую проблему охлаждения
 *           (охлаждение зависит от настройки вентиляторов, поэтому никогда не блокирует);
 * ok      — новых проблем нет. Советы (info) статус не меняют.
 * «Деталь не выбрана» (completeness) не считается проблемой кандидата.
 */
import type { Catalog } from "@/catalog/catalog";
import { applyPart, SINGLE_PART_FIELD, type SinglePartKind } from "@/domain/build-helpers";
import type { Build, PartOf } from "@/domain/types";
import { analyzeBuild } from "./analyze";
import type { Issue, Severity } from "./issues";

export type CandidateKind = SinglePartKind | "storage";
export type CandidateStatus = "ok" | "warn" | "blocked";

export interface CandidateResult<K extends CandidateKind> {
  part: PartOf<K>;
  status: CandidateStatus;
  /** Новые проблемы, которые добавляет деталь; ошибки первыми. */
  reasons: Issue[];
}

const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2 };
const issueKey = (i: Issue) => `${i.code}|${JSON.stringify(i.params ?? {})}`;

export function evaluateCandidates<K extends CandidateKind>(
  kind: K,
  build: Build,
  catalog: Catalog,
): CandidateResult<K>[] {
  const single = kind as SinglePartKind;
  const isStorage = kind === "storage";

  // База: сборка без детали этой категории (для накопителей — как есть, они добавляются).
  const base = isStorage ? build : applyPart(build, single, undefined, catalog);
  const baseKeys = new Set(analyzeBuild(base, catalog).issues.map(issueKey));

  return catalog.list(kind).map((part) => {
    const withPart: Build = isStorage
      ? { ...build, storage: [...build.storage, { id: part.id, qty: 1 }] }
      : // Уже выбранную деталь оцениваем в сборке как есть: иначе выбор корпуса сбросил бы вентиляторы
        // пользователя на комплектные, и «выбранный» корпус выглядел бы хуже, чем он есть на самом деле.
        part.id === build[SINGLE_PART_FIELD[single]]
        ? build
        : applyPart(build, single, part.id, catalog);

    const reasons = analyzeBuild(withPart, catalog)
      .issues.filter((i) => i.severity !== "info" && i.category !== "completeness" && !baseKeys.has(issueKey(i)))
      .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

    const blocked = reasons.some((i) => i.severity === "error" && i.category !== "thermal");
    const status: CandidateStatus = blocked ? "blocked" : reasons.length > 0 ? "warn" : "ok";
    return { part, status, reasons } as CandidateResult<K>;
  });
}

const SINGLE_KINDS = Object.keys(SINGLE_PART_FIELD) as SinglePartKind[];

/**
 * Как каждая ВЫБРАННАЯ деталь выглядит среди остальных: подходит / подойдёт, но… / не подходит.
 * Не выбранных деталей и id, которых нет в каталоге, в результате нет.
 */
export function partStatuses(build: Build, catalog: Catalog): Partial<Record<SinglePartKind, CandidateStatus>> {
  const out: Partial<Record<SinglePartKind, CandidateStatus>> = {};
  for (const kind of SINGLE_KINDS) {
    const id = build[SINGLE_PART_FIELD[kind]];
    if (!id || !catalog.get(kind, id)) continue;
    const own = evaluateCandidates(kind, build, catalog).find((r) => r.part.id === id);
    if (own) out[kind] = own.status;
  }
  return out;
}
