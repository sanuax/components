import { describe, expect, it } from "vitest";
import * as fx from "@/engine/__tests__/fixtures";
import { buildCost } from "./build-price";

/** Каталог, где у всех деталей нормальной сборки есть примерная цена. */
const pricedCatalog = fx.createCustom({
  cpu: { ...fx.cpu65, priceRub: 10_000 },
  motherboard: { ...fx.mbAm5, priceRub: 12_000 },
  ram: { ...fx.ramDdr5, priceRub: 5_000 },
  gpu: { ...fx.gpuMid, priceRub: 30_000 },
  psu: { ...fx.psu750, priceRub: 8_000 },
  case: { ...fx.caseMesh, priceRub: 6_000 },
  cooler: { ...fx.coolerAir, priceRub: 3_000 },
  storage: { ...fx.nvme, priceRub: 7_000 },
});

describe("buildCost", () => {
  it("складывает цены всех выбранных деталей", () => {
    expect(buildCost(fx.goodBuild(), pricedCatalog)).toEqual({
      totalRub: 81_000,
      partsCount: 8,
      withoutPrice: 0,
    });
  });

  it("комплекты памяти умножаются на их число", () => {
    const cost = buildCost(fx.goodBuild({ ramKits: 3 }), pricedCatalog);
    expect(cost.totalRub).toBe(81_000 + 5_000 * 2);
    expect(cost.partsCount).toBe(10);
  });

  it("количество накопителей умножается на цену", () => {
    const cost = buildCost(fx.goodBuild({ storage: [{ id: fx.nvme.id, qty: 2 }] }), pricedCatalog);
    expect(cost.totalRub).toBe(81_000 + 7_000);
    expect(cost.partsCount).toBe(9);
  });

  it("пустая сборка стоит ноль", () => {
    expect(buildCost({ ramKits: 1, storage: [], fans: [], ambientC: 25 }, pricedCatalog)).toEqual({
      totalRub: 0,
      partsCount: 0,
      withoutPrice: 0,
    });
  });

  it("деталь без цены не ломает сумму, но помечается", () => {
    // В базовом тестовом каталоге цен нет вообще — берём только процессор.
    const cost = buildCost({ ramKits: 1, storage: [], fans: [], ambientC: 25, cpuId: fx.cpu65.id }, fx.testCatalog);
    expect(cost).toEqual({ totalRub: 0, partsCount: 1, withoutPrice: 1 });
  });
});
