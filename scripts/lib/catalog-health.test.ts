import { describe, expect, it } from "vitest";
import { catalogHealth, type HealthInput } from "./catalog-health";

const meta = (verified = false, updatedAt = "2026-12-13", sources: string[] = []) => ({
  verified,
  sources,
  updatedAt,
});

const empty = (): HealthInput => ({
  cpu: [],
  motherboard: [],
  ram: [],
  gpu: [],
  psu: [],
  case: [],
  cooler: [],
  fan: [],
  storage: [],
});

const TODAY = new Date("2026-12-14");

describe("catalogHealth", () => {
  it("ругается, если verified: true, а ссылки на источник нет", () => {
    const data = { ...empty(), cpu: [{ id: "cpu-x", meta: meta(true) }] };
    const { warnings } = catalogHealth(data, TODAY);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('cpu "cpu-x"');
    expect(warnings[0]).toContain("sources");
  });

  it("ругается на данные, которые не обновляли больше полугода", () => {
    const data = { ...empty(), psu: [{ id: "psu-old", meta: meta(false, "2025-01-01") }] };
    const { warnings } = catalogHealth(data, TODAY);
    expect(warnings).toEqual([expect.stringContaining("2025-01-01")]);
  });

  it("свежие данные со ссылкой не вызывают предупреждений", () => {
    const data = { ...empty(), gpu: [{ id: "gpu-ok", meta: meta(true, "2026-12-10", ["https://example.com"]) }] };
    expect(catalogHealth(data, TODAY).warnings).toEqual([]);
  });

  it("считает, каким проверкам не хватает цифр", () => {
    const data: HealthInput = {
      ...empty(),
      case: [
        { id: "case-a", meta: meta(), maxGpuSlots: 3 },
        { id: "case-b", meta: meta() },
      ],
      cooler: [
        { id: "air-a", meta: meta(), type: "air", ramClearanceMm: 40, tdpRatingW: 200 },
        { id: "air-b", meta: meta(), type: "air" },
        { id: "aio-a", meta: meta(), type: "aio", tdpRatingW: 250 },
      ],
      ram: [
        { id: "ram-a", meta: meta(), heightMm: 35 },
        { id: "ram-b", meta: meta() },
      ],
      fan: [
        { id: "fan-a", meta: meta(), noiseDba: 25 },
        { id: "fan-b", meta: meta() },
      ],
    };
    const coverage = new Map(catalogHealth(data, TODAY).coverage.map((row) => [row.label, row]));

    expect(coverage.get("толщина видеокарты (maxGpuSlots у корпусов)")).toMatchObject({ have: 1, total: 2 });
    // У башен считается только тип air; водянка в знаменатель не попадает.
    expect(coverage.get("память под кулером (ramClearanceMm у башен)")).toMatchObject({ have: 1, total: 2 });
    expect(coverage.get("высота памяти (heightMm у комплектов)")).toMatchObject({ have: 1, total: 2 });
    expect(coverage.get("мощность кулера (tdpRatingW у башен)")).toMatchObject({ have: 1, total: 2 });
    expect(coverage.get("шум вентилятора (noiseDba)")).toMatchObject({ have: 1, total: 2 });
  });
});
