/**
 * Главная точка входа движка: сборка → отчёт.
 * Чистая функция: никаких запросов к сети, React или localStorage. Её легко тестировать
 * и можно вызывать где угодно — в браузере, на сервере, в скрипте.
 */
import type { Catalog } from "@/catalog/catalog";
import type { Build } from "@/domain/types";
import { checkBalance } from "./checks/balance";
import { checkCompatibility } from "./checks/compatibility";
import { checkCompleteness } from "./checks/completeness";
import { checkPower, type PowerReport } from "./checks/power";
import { checkThermal, type ThermalReport } from "./checks/thermal";
import type { Issue, Severity } from "./issues";
import { resolveBuild } from "./resolve";

/**
 * incomplete — не хватает обязательных деталей (ошибок пока нет);
 * errors — так собрать нельзя; warnings — соберётся, но есть что улучшить; ok — всё хорошо.
 */
export type Verdict = "incomplete" | "errors" | "warnings" | "ok";

export interface BuildReport {
  verdict: Verdict;
  issues: Issue[];
  power: PowerReport | null;
  thermal: ThermalReport | null;
  counts: Record<Severity, number>;
}

const SEVERITY_ORDER: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

export function analyzeBuild(build: Build, catalog: Catalog): BuildReport {
  const { resolved, issues: resolveIssues } = resolveBuild(build, catalog);
  const power = checkPower(resolved);
  const thermal = checkThermal(resolved);

  const issues = [
    ...resolveIssues,
    ...checkCompleteness(resolved),
    ...checkCompatibility(resolved),
    ...checkBalance(resolved),
    ...power.issues,
    ...thermal.issues,
  ].sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);

  const counts: Record<Severity, number> = { error: 0, warning: 0, info: 0 };
  for (const i of issues) counts[i.severity]++;

  const incomplete = issues.some((i) => i.category === "completeness" && i.code.startsWith("missing-"));
  const verdict: Verdict =
    counts.error > 0 ? "errors" : incomplete ? "incomplete" : counts.warning > 0 ? "warnings" : "ok";

  return { verdict, issues, power: power.report, thermal: thermal.report, counts };
}
