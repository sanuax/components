/**
 * «Что заменить»: для каждой настоящей проблемы ищем в каталоге детали, которые её убирают.
 *
 * Перебираем детали тех категорий, замена которых по смыслу лечит проблему (слабый блок питания
 * лечится другим блоком питания, а не видеокартой попроще). Подставляем каждую в сборку, прогоняем
 * обычный analyzeBuild и оставляем только варианты, после которых проблема ушла и НЕ появилось
 * новых ошибок. Новое предупреждение допустимо, если вариант убирает ошибку (ошибку на предупреждение —
 * это всё равно лучше) или если оно там, где проблема уже есть (процессор помощнее сильнее нагрузит
 * блок питания, который и так помечен). Такие варианты идут после чистых.
 * Правила проверок здесь не повторяются — они живут в checks/*.
 */
import type { Catalog } from "@/catalog/catalog";
import { applyPart, SINGLE_PART_FIELD, type SinglePartKind } from "@/domain/build-helpers";
import type { Build, PartOf } from "@/domain/types";
import { analyzeBuild } from "./analyze";
import type { Issue, IssueCode } from "./issues";

export interface FixOption {
  kind: SinglePartKind;
  part: PartOf<SinglePartKind>;
  /** Сборка после замены — её можно сразу применить. */
  build: Build;
  /** Вариант убирает проблему, но приносит своё предупреждение (показываем ниже чистых). */
  hasNewWarnings: boolean;
  /** На сколько дороже (+) или дешевле (−) текущей детали; нет — если у одной из них нет цены. */
  priceDiffRub?: number;
}

export interface FixSuggestion {
  issue: Issue;
  options: FixOption[];
}

/** Какие категории деталей по смыслу менять для каждой проблемы, в порядке предпочтения. */
const FIX_KINDS: Partial<Record<IssueCode, SinglePartKind[]>> = {
  "cpu-socket-mismatch": ["motherboard", "cpu"],
  "cpu-memory-type-unsupported": ["ram", "cpu"],
  "ram-type-mismatch": ["ram", "motherboard"],
  "ram-slots-exceeded": ["ram", "motherboard"],
  "ram-capacity-exceeded": ["ram", "motherboard"],
  "case-mb-form-factor": ["case", "motherboard"],
  "gpu-too-long": ["case", "gpu"],
  "gpu-length-tight": ["case", "gpu"],
  "gpu-too-thick": ["case", "gpu"],
  "cooler-socket-unsupported": ["cooler"],
  "cooler-too-tall": ["cooler", "case"],
  "cooler-height-tight": ["cooler", "case"],
  "ram-under-cooler": ["ram", "cooler"],
  "psu-form-factor-unsupported": ["psu", "case"],
  "psu-too-long": ["psu", "case"],
  "radiator-not-supported": ["cooler", "case"],
  "psu-overloaded": ["psu"],
  "psu-load-high": ["psu"],
  "psu-below-gpu-recommendation": ["psu"],
  "psu-transient-risk": ["psu"],
  "gpu-connectors-missing": ["psu"],
  "gpu-needs-adapter": ["psu"],
  "cooler-underpowered": ["cooler"],
  "aio-small-radiator": ["cooler"],
  "airflow-insufficient": ["case"],
  "airflow-critical": ["case"],
  "cpu-bottleneck": ["cpu"],
};

/** Не больше стольких вариантов на одну проблему и на одну категорию. */
const MAX_OPTIONS = 3;
const MAX_PER_KIND = 2;

export const issueKey = (i: Issue) => `${i.code}|${JSON.stringify(i.params ?? {})}`;

/** Проблемы, которые человек должен решить: ошибки и предупреждения, кроме «деталь не выбрана». */
const isProblem = (i: Issue) => i.severity !== "info" && i.category !== "completeness";

interface Tried {
  kind: SinglePartKind;
  part: PartOf<SinglePartKind>;
  build: Build;
  problems: Set<string>;
  /** Новые предупреждения, которых не было до замены. */
  newWarnings: number;
  /** Из них — там, где до замены проблем не было (новая забота для человека). */
  newWarningsElsewhere: number;
}

export function suggestFixes(build: Build, catalog: Catalog): FixSuggestion[] {
  const problems = analyzeBuild(build, catalog).issues.filter(isProblem);
  if (problems.length === 0) return [];
  const current = new Set(problems.map(issueKey));
  const troubledCategories = new Set(problems.map((p) => p.category));

  // Какие категории вообще стоит перебирать: только уже выбранные детали (замена, а не выбор).
  const kinds = new Set<SinglePartKind>();
  for (const p of problems) {
    for (const kind of FIX_KINDS[p.code] ?? []) if (build[SINGLE_PART_FIELD[kind]]) kinds.add(kind);
  }

  // Каждую деталь подставляем один раз и запоминаем её проблемы — так дешевле, чем на каждую проблему заново.
  const tried = new Map<SinglePartKind, Tried[]>();
  for (const kind of kinds) {
    const selected = build[SINGLE_PART_FIELD[kind]];
    const list: Tried[] = [];
    for (const part of catalog.list(kind)) {
      if (part.id === selected) continue;
      const next = applyPart(build, kind, part.id, catalog);
      const after = analyzeBuild(next, catalog).issues.filter(isProblem);
      const added = after.filter((i) => !current.has(issueKey(i)));
      // Вариант с новой ошибкой — не замена, а обмен одной беды на другую.
      if (added.some((i) => i.severity === "error")) continue;
      list.push({
        kind,
        part: part as PartOf<SinglePartKind>,
        build: next,
        problems: new Set(after.map(issueKey)),
        newWarnings: added.length,
        newWarningsElsewhere: added.filter((i) => !troubledCategories.has(i.category)).length,
      });
    }
    tried.set(kind, list);
  }

  const out: FixSuggestion[] = [];
  for (const issue of problems) {
    const key = issueKey(issue);
    const options: FixOption[] = [];
    for (const kind of FIX_KINDS[issue.code] ?? []) {
      const selectedPart = catalog.get(kind, build[SINGLE_PART_FIELD[kind]]);
      const priceDiff = (part: PartOf<SinglePartKind>) =>
        part.priceRub !== undefined && selectedPart?.priceRub !== undefined
          ? part.priceRub - selectedPart.priceRub
          : undefined;
      const fitting = (tried.get(kind) ?? [])
        // Предупреждение не меняем на новую заботу в другом месте; ошибку — можно и на предупреждение.
        .filter((t) => !t.problems.has(key) && (t.newWarningsElsewhere === 0 || issue.severity === "error"))
        .map((t) => ({
          kind,
          part: t.part,
          build: t.build,
          hasNewWarnings: t.newWarnings > 0,
          priceDiffRub: priceDiff(t.part),
        }))
        // Сначала чистые варианты, потом — ближе по цене: человек выбирал деталь под свой бюджет.
        .sort(
          (a, b) =>
            Number(a.hasNewWarnings) - Number(b.hasNewWarnings) ||
            Math.abs(a.priceDiffRub ?? Infinity) - Math.abs(b.priceDiffRub ?? Infinity),
        );
      options.push(...fitting.slice(0, MAX_PER_KIND));
    }
    if (options.length > 0) out.push({ issue, options: options.slice(0, MAX_OPTIONS) });
  }
  return out;
}
