import { describe, expect, it } from "vitest";
import * as fx from "@/engine/__tests__/fixtures";
import { catalog } from "@/catalog";
import { PART_KINDS } from "@/domain/schemas";
import { casePicture } from "../case";
import { partPicture } from "../index";
import { photoLinks } from "../photo-link";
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
    // Вид сбоку: мест на стенках — спереди 3 (берём самое большое число мест на стенке), сверху 2, сзади 1;
    // заняты 3. Вид спереди: те же 3 передних места кругами, заняты 2.
    const side = { fan: 3, slot: 6 - 3 };
    const front = { fan: 2, slot: 3 - 2 };
    expect(byRole(p, "fan")).toHaveLength(side.fan + front.fan);
    expect(byRole(p, "fan-slot")).toHaveLength(side.slot + front.slot);
    expect(byRole(p, "intake")).toHaveLength(2);
    expect(byRole(p, "exhaust")).toHaveLength(1);
  });

  it("вид спереди: передние вентиляторы — кругами", () => {
    const withFans = {
      ...fx.caseMesh,
      includedFans: [{ position: "front" as const, direction: "intake" as const, fanId: "fan-120", count: 2 }],
    };
    const circles = byRole(casePicture(withFans), "fan").filter((s) => s.kind === "circle");
    expect(circles).toHaveLength(2);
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

const bodies = (p: Picture) =>
  p.shapes.filter((s) => s.role === "body" && s.kind === "rect") as Extract<
    Picture["shapes"][number],
    { kind: "rect" }
  >[];

/** Все фигуры — внутри рамки рисунка. */
function expectInside(p: Picture, label = "") {
  for (const s of p.shapes) {
    const [x0, y0, x1, y1] =
      s.kind === "rect"
        ? [s.x, s.y, s.x + s.w, s.y + s.h]
        : s.kind === "circle"
          ? [s.cx - s.r, s.cy - s.r, s.cx + s.r, s.cy + s.r]
          : [Math.min(s.x1, s.x2), Math.min(s.y1, s.y2), Math.max(s.x1, s.x2), Math.max(s.y1, s.y2)];
    expect(x0, label).toBeGreaterThanOrEqual(0);
    expect(y0, label).toBeGreaterThanOrEqual(0);
    expect(x1, label).toBeLessThanOrEqual(p.width);
    expect(y1, label).toBeLessThanOrEqual(p.height);
  }
}

describe("рисунки остальных деталей", () => {
  it("память выше — планки выше; планок столько, сколько в комплекте", () => {
    const low = partPicture("ram", { ...fx.ramDdr5, heightMm: 32 });
    const tall = partPicture("ram", { ...fx.ramDdr5, heightMm: 44 });
    expect(bodies(tall)[0].h).toBeGreaterThan(bodies(low)[0].h);
    expect(bodies(low)).toHaveLength(fx.ramDdr5.modules);
  });

  it("видеокарта длиннее и толще — рисунок больше", () => {
    const short = bodies(partPicture("gpu", { ...fx.gpuMid, lengthMm: 240, slots: 2 }))[0];
    const long = bodies(partPicture("gpu", { ...fx.gpuMid, lengthMm: 300, slots: 3 }))[0];
    expect(long.w).toBeGreaterThan(short.w);
    expect(long.h).toBeGreaterThan(short.h);
  });

  it("очень длинная видеокарта не вылезает за рамку", () => {
    expectInside(partPicture("gpu", { ...fx.gpuMid, lengthMm: 400, slots: 4 }));
  });

  it("у каждой детали настоящего каталога рисунок не пустой, все числа конечны", () => {
    for (const kind of PART_KINDS) {
      for (const part of catalog.list(kind)) {
        const p = partPicture(kind, part);
        expect(p.shapes.length, `${kind} ${part.id}`).toBeGreaterThan(0);
        const nums = [
          p.width,
          p.height,
          ...p.shapes.flatMap((s) => Object.values(s).filter((v) => typeof v === "number")),
        ];
        expect(nums.every(Number.isFinite), `${kind} ${part.id}`).toBe(true);
        expectInside(p, `${kind} ${part.id}`);
      }
    }
  });
});

describe("ссылки на настоящие фото", () => {
  it("поиск картинок есть всегда, название закодировано", () => {
    const links = photoLinks({ brand: "be quiet!", model: "Pure Base 500DX", meta: { sources: [] } });
    expect(links.searchHref).toBe("https://yandex.ru/images/search?text=be%20quiet!%20Pure%20Base%20500DX");
    expect(links.officialHref).toBeUndefined();
  });

  it("страница производителя — отдельной ссылкой, а не вместо поиска фото", () => {
    const links = photoLinks({ brand: "T", model: "M", meta: { sources: ["https://x.example/p.pdf"] } });
    expect(links.officialHref).toBe("https://x.example/p.pdf");
    expect(links.searchHref).toContain("yandex.ru/images");
  });
});
