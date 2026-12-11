/**
 * Слияние результатов парсера с каталогом.
 * Правило: проверенные руками позиции (meta.verified = true) парсер НЕ перезаписывает.
 */
import { CATALOG_SCHEMAS, type PartKind } from "@/domain/schemas";
import type { ParsedItem } from "./types";

export interface MergeResult {
  items: { id: string }[];
  added: string[];
  updated: string[];
  skippedVerified: string[];
  invalid: { index: number; id?: string; problems: string[] }[];
}

export function mergeParsed(
  kind: PartKind,
  existing: { id: string; meta?: { verified?: boolean } }[],
  parsed: ParsedItem[],
  today: string,
): MergeResult {
  const schema = CATALOG_SCHEMAS[kind];
  const byId = new Map(existing.map((item) => [item.id, item]));
  const result: MergeResult = { items: [], added: [], updated: [], skippedVerified: [], invalid: [] };

  parsed.forEach((p, index) => {
    const candidate = {
      ...p.data,
      meta: { verified: false, sources: p.sourceUrl ? [p.sourceUrl] : [], updatedAt: today },
    };
    const check = schema.safeParse(candidate);
    if (!check.success) {
      result.invalid.push({
        index,
        id: typeof p.data.id === "string" ? p.data.id : undefined,
        problems: check.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
      });
      return;
    }
    const item = check.data;
    const old = byId.get(item.id);
    if (old?.meta?.verified) {
      result.skippedVerified.push(item.id);
      return;
    }
    (old ? result.updated : result.added).push(item.id);
    byId.set(item.id, item);
  });

  result.items = [...byId.values()];
  return result;
}
