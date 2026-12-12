import { describe, expect, it } from "vitest";
import { groupCandidates } from "./group-candidates";

const item = (brand: string, vendor?: string) => ({ part: { brand, vendor } });

describe("groupCandidates", () => {
  it("видеокарты делит по кампании чипа, а не по бренду платы", () => {
    const groups = groupCandidates("gpu", [
      item("MSI", "nvidia"),
      item("Sapphire", "amd"),
      item("Intel", "intel"),
      item("ASUS", "nvidia"),
    ]);
    expect(groups.map((g) => g.label)).toEqual(["AMD", "Intel", "NVIDIA"]);
    expect(groups.map((g) => g.items.length)).toEqual([1, 1, 2]);
  });

  it("процессоры делит AMD → Intel", () => {
    const groups = groupCandidates("cpu", [item("Intel"), item("AMD"), item("AMD")]);
    expect(groups.map((g) => [g.label, g.items.length])).toEqual([
      ["AMD", 2],
      ["Intel", 1],
    ]);
  });

  it("остальные детали делит по бренду по алфавиту", () => {
    const groups = groupCandidates("motherboard", [item("MSI"), item("ASUS"), item("Gigabyte")]);
    expect(groups.map((g) => g.label)).toEqual(["ASUS", "Gigabyte", "MSI"]);
  });

  it("сохраняет порядок карточек внутри группы", () => {
    const groups = groupCandidates("cpu", [item("AMD"), item("Intel"), item("AMD")]);
    expect(groups[0].items.map((i) => i.part.brand)).toEqual(["AMD", "AMD"]);
  });
});
