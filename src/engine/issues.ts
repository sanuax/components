/**
 * Коды проблем, которые находит движок.
 *
 * Движок возвращает только КОД и параметры, а не готовый текст: тексты живут в src/i18n/.
 * Так один движок работает на любом языке, а TypeScript не даст забыть перевод для нового кода.
 *
 * Добавляешь проверку → добавь код сюда → добавь текст в src/i18n/ru.ts (компилятор напомнит).
 */
export const ISSUE_CODES = [
  // Комплектность
  "unknown-part",
  "missing-cpu",
  "missing-motherboard",
  "missing-ram",
  "missing-gpu",
  "missing-psu",
  "missing-case",
  "missing-storage",
  "missing-cooler",
  "boxed-cooler-used",
  "missing-radiator-position",

  // Совместимость
  "cpu-socket-mismatch",
  "cpu-memory-type-unsupported",
  "ram-type-mismatch",
  "ram-slots-exceeded",
  "ram-capacity-exceeded",
  "case-mb-form-factor",
  "gpu-too-long",
  "gpu-length-tight",
  "cooler-socket-unsupported",
  "cooler-too-tall",
  "cooler-height-tight",
  "psu-form-factor-unsupported",
  "psu-sfx-in-atx-case",
  "psu-too-long",
  "m2-slots-exceeded",
  "sata-ports-exceeded",
  "fan-mount-unavailable",
  "fan-mount-overfilled",
  "radiator-not-supported",
  "ram-under-cooler",
  "gpu-too-thick",

  // Питание
  "psu-overloaded",
  "psu-load-high",
  "psu-oversized",
  "psu-below-gpu-recommendation",
  "psu-transient-risk",
  "gpu-connectors-missing",
  "gpu-needs-adapter",

  // Охлаждение и продув
  "no-case-fans",
  "no-intake-fans",
  "no-exhaust-fans",
  "airflow-insufficient",
  "airflow-critical",
  "negative-pressure",
  "top-intake",
  "bottom-exhaust",
  "rear-intake",
  "fans-behind-restricted-panel",
  "cooler-underpowered",
  "aio-small-radiator",
  "aio-front-intake",

  // Баланс процессора и видеокарты
  "cpu-bottleneck",
  "cpu-overkill",
] as const;

export type IssueCode = (typeof ISSUE_CODES)[number];

/** error — так собрать нельзя / сломается; warning — будет работать, но плохо; info — совет. */
export type Severity = "error" | "warning" | "info";

export type IssueCategory = "completeness" | "compatibility" | "power" | "thermal" | "balance";

export type IssueParams = Record<string, string | number>;

export interface Issue {
  code: IssueCode;
  severity: Severity;
  category: IssueCategory;
  params?: IssueParams;
}

export function issue(code: IssueCode, severity: Severity, category: IssueCategory, params?: IssueParams): Issue {
  return params ? { code, severity, category, params } : { code, severity, category };
}
