/**
 * Какие детали имеет смысл менять при каждой проблеме — в порядке предпочтения.
 * Одна карта на двоих: по ней ищет замены «Можно заменить» (fixes.ts) и по ней же
 * ставятся значки у шагов мастера (issue-parts.ts), чтобы советы и значки не расходились.
 */
import type { SinglePartKind } from "@/domain/build-helpers";
import type { IssueCode } from "./issues";

export const FIX_KINDS: Partial<Record<IssueCode, SinglePartKind[]>> = {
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
