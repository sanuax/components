/** Всё ли выбрано, чтобы компьютер вообще включился. */
import { issue, type Issue } from "../issues";
import type { ResolvedBuild } from "../resolve";

export function checkCompleteness(rb: ResolvedBuild): Issue[] {
  const out: Issue[] = [];
  const missing = (code: Issue["code"], params?: Issue["params"]) =>
    out.push(issue(code, "info", "completeness", params));

  if (!rb.cpu) missing("missing-cpu");
  if (!rb.motherboard) missing("missing-motherboard");
  if (!rb.ram) missing("missing-ram");
  if (!rb.psu) missing("missing-psu");
  if (!rb.pcCase) missing("missing-case");
  if (rb.storage.length === 0) missing("missing-storage");

  // Видеокарта обязательна, только если у процессора нет встроенной графики.
  if (!rb.gpu && rb.cpu && !rb.cpu.integratedGraphics) missing("missing-gpu");

  if (!rb.cooler && rb.cpu) {
    if (rb.cpu.boxedCooler) out.push(issue("boxed-cooler-used", "info", "thermal"));
    else missing("missing-cooler");
  }

  if (rb.cooler?.type === "aio" && !rb.build.radiator) missing("missing-radiator-position");

  return out;
}
