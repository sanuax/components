import { describe, expect, it } from "vitest";
import * as fx from "@/engine/__tests__/fixtures";
import { defaultRadiatorPlacement, stockFans } from "./build-helpers";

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
