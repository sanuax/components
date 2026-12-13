import { describe, expect, it } from "vitest";
import * as fx from "@/engine/__tests__/fixtures";
import { casePicture } from "../case";
import type { Picture, ShapeRole } from "../types";

const byRole = (p: Picture, role: ShapeRole) => p.shapes.filter((s) => s.role === role);
const body = (p: Picture) => {
  const b = byRole(p, "body")[0];
  if (b?.kind !== "rect") throw new Error("нет корпуса");
  return b;
};

describe("рисунок корпуса", () => {
  it("корпус под ITX меньше корпуса под ATX, рамка у всех одна", () => {
    const itx = { ...fx.caseMesh, id: "case-itx", motherboardFormFactors: ["ITX" as const], maxGpuLengthMm: 250 };
    const big = casePicture(fx.caseMesh);
    const small = casePicture(itx);
    expect(body(small).h).toBeLessThan(body(big).h);
    expect(body(small).w).toBeLessThan(body(big).w);
    expect([small.width, small.height]).toEqual([big.width, big.height]);
  });

  it("комплектные вентиляторы закрашены, свободные места — пунктиром, у каждого стрелка", () => {
    const withFans = {
      ...fx.caseMesh,
      includedFans: [
        { position: "front" as const, direction: "intake" as const, fanId: "fan-120", count: 2 },
        { position: "rear" as const, direction: "exhaust" as const, fanId: "fan-120", count: 1 },
      ],
    };
    const p = casePicture(withFans);
    expect(byRole(p, "fan")).toHaveLength(3);
    // мест на стенках: спереди 3 (берём самое большое число мест на стенке), сверху 2, сзади 1
    expect(byRole(p, "fan-slot")).toHaveLength(6 - 3);
    expect(byRole(p, "intake")).toHaveLength(2);
    expect(byRole(p, "exhaust")).toHaveLength(1);
  });

  it("вентиляторы на боковой стенке в виде сбоку не рисуем", () => {
    const side = {
      ...fx.caseMesh,
      includedFans: [{ position: "side" as const, direction: "intake" as const, fanId: "fan-120", count: 2 }],
    };
    expect(byRole(casePicture(side), "fan")).toHaveLength(0);
  });

  it("сетку видно, глухую панель — нет", () => {
    expect(byRole(casePicture(fx.caseMesh), "mesh").length).toBeGreaterThan(0);
    const solid = { ...fx.caseMesh, panels: { front: "restricted" as const, top: "restricted" as const } };
    expect(byRole(casePicture(solid), "mesh")).toHaveLength(0);
  });
});
