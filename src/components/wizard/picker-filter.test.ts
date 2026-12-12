import { describe, expect, it } from "vitest";
import { filterCandidates, type FilterablePart } from "./picker-filter";

type R = { part: FilterablePart; status: "ok" | "warn" | "blocked" };
const r = (id: string, brand: string, model: string, status: R["status"], chip?: string): R => ({
  part: { id, brand, model, chip },
  status,
});

const list: R[] = [
  r("b", "AMD", "Ryzen 7 7800X3D", "blocked"),
  r("a", "Intel", "Core i5-13400F", "ok"),
  r("c", "AMD", "Ryzen 5 7600", "warn"),
  r("d", "ASUS", "Dual RTX 4060", "ok", "GeForce RTX 4060"),
];

describe("filterCandidates — список в выезжающей панели", () => {
  it("подходящие сверху, внутри — по названию", () => {
    const { visible } = filterCandidates(list, { query: "", fitOnly: false, keepIds: [] });
    expect(visible.map((x) => x.part.id)).toEqual(["d", "a", "c", "b"]);
  });

  it("«Подходящие» прячет неподходящие и считает, сколько спрятано", () => {
    const res = filterCandidates(list, { query: "", fitOnly: true, keepIds: [] });
    expect(res.visible.map((x) => x.part.id)).not.toContain("b");
    expect(res.hidden).toBe(1);
    expect(res.fitting).toBe(3);
  });

  it("выбранная деталь видна, даже если не подходит", () => {
    const res = filterCandidates(list, { query: "", fitOnly: true, keepIds: ["b"] });
    expect(res.visible.map((x) => x.part.id)).toContain("b");
  });

  it("если ничего не подходит, показываем всё — с причинами", () => {
    const blocked = list.map((x) => ({ ...x, status: "blocked" as const }));
    const res = filterCandidates(blocked, { query: "", fitOnly: true, keepIds: [] });
    expect(res.visible).toHaveLength(4);
    expect(res.hidden).toBe(0);
  });

  it("поиск по словам в любом порядке, без учёта регистра, по бренду, модели и чипу", () => {
    const ids = (query: string) =>
      filterCandidates(list, { query, fitOnly: false, keepIds: [] }).visible.map((x) => x.part.id);
    expect(ids("ryzen 7600")).toEqual(["c"]);
    expect(ids("7600 RYZEN")).toEqual(["c"]);
    expect(ids("amd")).toEqual(["c", "b"]);
    expect(ids("geforce")).toEqual(["d"]);
    expect(ids("  ")).toHaveLength(4);
    expect(ids("радеон")).toEqual([]);
  });

  it("поиск ищет и среди спрятанных неподходящих — и честно говорит, сколько их", () => {
    const res = filterCandidates(list, { query: "7800", fitOnly: true, keepIds: [] });
    expect(res.visible).toEqual([]);
    expect(res.hidden).toBe(1);
  });
});
