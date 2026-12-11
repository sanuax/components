import { describe, expect, it } from "vitest";
import { GLOSSARY } from "./glossary";
import { jargonIn } from "./jargon";
import { parseRich, richTermIds, stripRich } from "./rich";

describe("разметка [[id|слово]]", () => {
  it("текст без разметки — один сегмент", () => {
    expect(parseRich("просто текст")).toEqual([{ type: "text", text: "просто текст" }]);
  });

  it("термин в середине даёт три сегмента", () => {
    expect(parseRich("разъём [[socket|сокет]] AM5")).toEqual([
      { type: "text", text: "разъём " },
      { type: "term", id: "socket", label: "сокет" },
      { type: "text", text: " AM5" },
    ]);
  });

  it("несколько терминов подряд", () => {
    const segments = parseRich("[[ddr|DDR5]] и [[m2|M.2]]");
    expect(segments.filter((s) => s.type === "term")).toHaveLength(2);
  });

  it("stripRich оставляет только слова, richTermIds находит id", () => {
    expect(stripRich("плата [[socket|сокет]] и [[ddr|DDR5]]")).toBe("плата сокет и DDR5");
    expect(richTermIds("плата [[socket|сокет]] и [[ddr|DDR5]]")).toEqual(["socket", "ddr"]);
  });
});

describe("жаргон вне подсказок", () => {
  it("находит сокращения в обычном тексте", () => {
    expect(jargonIn("Пик TBP выше нормы")).toEqual(["TBP"]);
  });

  it("не считает жаргоном то, что уже в подсказке", () => {
    expect(jargonIn("Пик [[max-power|TBP]] выше нормы")).toEqual([]);
  });
});

describe("словарь терминов", () => {
  const REQUIRED = [
    "socket",
    "chipset",
    "form-factor",
    "ddr",
    "memory-kit",
    "integrated-graphics",
    "psu-power",
    "psu-efficiency",
    "atx3",
    "gpu-power-connector",
    "adapter",
    "air-cooler",
    "liquid-cooler",
    "radiator",
    "case-fan",
    "intake",
    "exhaust",
    "airflow",
    "pressure",
    "m2",
    "sata",
    "max-power",
    "gpu-length",
    "cooler-height",
    "box-cooler",
  ];

  it("есть все нужные термины", () => {
    for (const id of REQUIRED) expect(Object.keys(GLOSSARY), id).toContain(id);
  });

  it.each(Object.entries(GLOSSARY))("%s: название и короткое понятное объяснение", (_id, entry) => {
    expect(entry.name.length).toBeGreaterThan(0);
    expect(entry.explain.length).toBeGreaterThan(20);
    expect(entry.explain.length).toBeLessThanOrEqual(320);
    expect(jargonIn(entry.explain)).toEqual([]);
  });
});
