import { describe, expect, it } from "vitest";
import { catalog } from "@/catalog";
import { PART_KINDS } from "@/domain/schemas";
import { partFacts } from "./facts";
import { isTermId } from "./glossary";
import { jargonIn } from "./jargon";
import { richTermIds } from "./rich";

describe("характеристики детали простыми словами", () => {
  it.each(PART_KINDS)(
    "%s — для каждой позиции каталога есть факты без жаргона и с существующими подсказками",
    (kind) => {
      for (const part of catalog.list(kind)) {
        const facts = partFacts(kind, part as never);
        expect(facts.length, `${kind}/${part.id}`).toBeGreaterThan(0);
        for (const fact of facts) {
          expect(fact.trim().length).toBeGreaterThan(0);
          expect(fact).not.toMatch(/undefined|NaN|\[object/);
          expect(jargonIn(fact), `${kind}/${part.id}: ${fact}`).toEqual([]);
          for (const id of richTermIds(fact)) expect(isTermId(id), `${kind}/${part.id}: ${id}`).toBe(true);
        }
      }
    },
  );

  it("процессор: ядра, потребление и сокет", () => {
    const cpu = catalog.get("cpu", "amd-ryzen-7-7800x3d")!;
    const facts = partFacts("cpu", cpu).join(" | ");
    expect(facts).toContain("8 ядер");
    expect(facts).toContain("162 Вт");
    expect(facts).toContain("AM5");
  });
});
