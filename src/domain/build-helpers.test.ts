import { describe, expect, it } from "vitest";
import * as fx from "@/engine/__tests__/fixtures";
import { EMPTY_BUILD } from "./types";
import { applyPart, defaultRadiatorPlacement, isEmptyBuild, stockFans } from "./build-helpers";

describe("defaultRadiatorPlacement", () => {
  it("воздушный кулер — радиатора нет", () => {
    expect(defaultRadiatorPlacement(fx.caseMesh, fx.coolerAir)).toBeUndefined();
  });

  it("сначала сверху на выдув", () => {
    expect(defaultRadiatorPlacement(fx.caseMesh, fx.coolerAio240)).toEqual({ position: "top", direction: "exhaust" });
  });

  it("если сверху нельзя — спереди на вдув", () => {
    const noTop = { ...fx.caseMesh, radiatorMounts: [{ position: "front" as const, sizes: [240 as const] }] };
    expect(defaultRadiatorPlacement(noTop, fx.coolerAio240)).toEqual({ position: "front", direction: "intake" });
  });
});

describe("stockFans", () => {
  it("копирует комплектные вентиляторы, не ссылаясь на каталог", () => {
    const pcCase = {
      ...fx.caseMesh,
      includedFans: [{ position: "rear" as const, direction: "exhaust" as const, fanId: "fan-120", count: 1 }],
    };
    const fans = stockFans(pcCase);
    expect(fans).toEqual(pcCase.includedFans);
    expect(fans[0]).not.toBe(pcCase.includedFans[0]);
  });
});

describe("applyPart", () => {
  const stockCase = {
    ...fx.caseMesh,
    id: "case-stock",
    includedFans: [{ position: "rear" as const, direction: "exhaust" as const, fanId: "fan-120", count: 1 }],
  };
  const catalog = fx.createCustom({ case: stockCase });

  it("новый корпус приносит свои комплектные вентиляторы", () => {
    const next = applyPart(fx.goodBuild(), "case", stockCase.id, catalog);
    expect(next.caseId).toBe(stockCase.id);
    expect(next.fans).toEqual(stockCase.includedFans);
  });

  it("водяной кулер при корпусе с радиатором сверху — радиатор сверху на выдув", () => {
    const next = applyPart(fx.goodBuild(), "cooler", fx.coolerAio240.id, catalog);
    expect(next.radiator).toEqual({ position: "top", direction: "exhaust" });
  });

  it("процессор не трогает вентиляторы и радиатор", () => {
    const before = fx.goodBuild({ radiator: { position: "front", direction: "intake" } });
    const next = applyPart(before, "cpu", fx.cpuHot.id, catalog);
    expect(next.cpuId).toBe(fx.cpuHot.id);
    expect(next.fans).toBe(before.fans);
    expect(next.radiator).toBe(before.radiator);
  });

  it("undefined очищает деталь", () => {
    expect(applyPart(fx.goodBuild(), "gpu", undefined, catalog).gpuId).toBeUndefined();
  });

  it("исходная сборка не меняется", () => {
    const before = fx.goodBuild();
    const snapshot = JSON.stringify(before);
    applyPart(before, "case", stockCase.id, catalog);
    expect(JSON.stringify(before)).toBe(snapshot);
  });
});

describe("isEmptyBuild", () => {
  it("пустая сборка — нечего очищать и нечем делиться", () => {
    expect(isEmptyBuild(EMPTY_BUILD)).toBe(true);
  });

  it("одна деталь или один накопитель — уже сборка", () => {
    expect(isEmptyBuild({ ...EMPTY_BUILD, cpuId: fx.cpu65.id })).toBe(false);
    expect(isEmptyBuild({ ...EMPTY_BUILD, storage: [{ id: fx.nvme.id, qty: 1 }] })).toBe(false);
  });
});
