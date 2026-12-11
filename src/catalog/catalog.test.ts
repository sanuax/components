import { describe, expect, it } from "vitest";
import { RAW_CATALOG } from "./index";
import { validateCatalog } from "./catalog";

describe("каталог data/catalog", () => {
  it("все JSON-файлы проходят проверку схем и ссылок", () => {
    const { problems } = validateCatalog(RAW_CATALOG);
    expect(problems).toEqual([]);
  });

  it("в каждой категории есть позиции", () => {
    const { data } = validateCatalog(RAW_CATALOG);
    for (const [kind, items] of Object.entries(data)) {
      expect(items.length, kind).toBeGreaterThan(0);
    }
  });
});

describe("validateCatalog", () => {
  it("находит повторяющиеся id", () => {
    const fan = {
      id: "dup",
      brand: "T",
      model: "F",
      sizeMm: 120,
      airflowCfm: 50,
      staticPressureMmH2O: 1,
      meta: { verified: false, updatedAt: "2026-01-01" },
    };
    const { problems } = validateCatalog({ fan: [fan, fan] });
    expect(problems.some((p) => p.includes("повторяющийся"))).toBe(true);
  });

  it("находит неверные поля с путём до ошибки", () => {
    const { problems } = validateCatalog({ fan: [{ id: "Bad ID" }] });
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0]).toMatch(/^fan\[0\./);
  });
});
