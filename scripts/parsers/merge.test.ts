import { describe, expect, it } from "vitest";
import { slugify } from "./example-local";
import { mergeParsed } from "./merge";

const fan = (id: string, extra: Record<string, unknown> = {}) => ({
  data: { id, brand: "B", model: id, sizeMm: 120, airflowCfm: 50, staticPressureMmH2O: 1.5, ...extra },
  sourceUrl: "https://example.com/" + id,
});

describe("mergeParsed", () => {
  it("добавляет новые позиции с meta.verified = false и источником", () => {
    const r = mergeParsed("fan", [], [fan("new-fan")], "2026-12-11");
    expect(r.added).toEqual(["new-fan"]);
    expect(r.items[0]).toMatchObject({
      meta: { verified: false, sources: ["https://example.com/new-fan"], updatedAt: "2026-12-11" },
    });
  });

  it("не трогает проверенные руками позиции", () => {
    const existing = [{ id: "fan-a", meta: { verified: true } }];
    const r = mergeParsed("fan", existing, [fan("fan-a")], "2026-12-11");
    expect(r.skippedVerified).toEqual(["fan-a"]);
    expect(r.items).toEqual(existing);
  });

  it("обновляет непроверенные", () => {
    const r = mergeParsed(
      "fan",
      [{ id: "fan-a", meta: { verified: false } }],
      [fan("fan-a", { airflowCfm: 70 })],
      "2026-12-11",
    );
    expect(r.updated).toEqual(["fan-a"]);
    expect(r.items[0]).toMatchObject({ airflowCfm: 70 });
  });

  it("отбрасывает невалидные данные и объясняет почему", () => {
    const r = mergeParsed("fan", [], [fan("bad", { sizeMm: 125 })], "2026-12-11");
    expect(r.items).toEqual([]);
    expect(r.invalid[0].problems[0]).toMatch(/^sizeMm/);
  });
});

describe("slugify", () => {
  it("делает id из названия", () => {
    expect(slugify("Noctua", "NF-P12 redux-1700 PWM")).toBe("noctua-nf-p12-redux-1700-pwm");
  });
});
