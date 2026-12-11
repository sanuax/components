import { describe, expect, it } from "vitest";
import * as fx from "@/engine/__tests__/fixtures";
import { EMPTY_BUILD } from "@/domain/types";
import { buildScene, type SceneItem } from "./scene";

const scene = (overrides: Parameters<typeof fx.goodBuild>[0] = {}, statuses = {}) =>
  buildScene(fx.goodBuild(overrides), fx.testCatalog, statuses);
const one = (s: ReturnType<typeof scene>, role: SceneItem["role"]) => {
  const found = s.items.filter((i) => i.role === role);
  if (found.length !== 1) throw new Error(`ожидался один ${role}, а их ${found.length}`);
  return found[0];
};
const all = (s: ReturnType<typeof scene>, role: SceneItem["role"]) => s.items.filter((i) => i.role === role);
const min = (i: SceneItem, axis: 0 | 1 | 2) => i.center[axis] - i.size[axis] / 2;
const max = (i: SceneItem, axis: 0 | 1 | 2) => i.center[axis] + i.size[axis] / 2;

describe("пустая сборка", () => {
  const s = buildScene(EMPTY_BUILD, fx.testCatalog);
  it("помечена пустой, показывает только оболочку корпуса по умолчанию", () => {
    expect(s.empty).toBe(true);
    expect(s.items.map((i) => i.role).sort()).toEqual(["shell", "shroud"]);
    expect(s.clearances).toEqual([]);
  });
  it("размеры конечные и положительные", () => {
    for (const v of Object.values(s.size)) expect(v).toBeGreaterThan(100);
  });
});

describe("оболочка корпуса", () => {
  it("вмещает самую длинную видеокарту и самый высокий кулер, которые заявлены у корпуса", () => {
    const s = scene();
    expect(s.size.length).toBeGreaterThanOrEqual(fx.caseMesh.maxGpuLengthMm + 50);
    expect(s.size.width).toBeGreaterThanOrEqual(fx.caseMesh.maxCpuCoolerHeightMm + 40);
    const shell = one(s, "shell");
    expect(shell.size).toEqual([s.size.length, s.size.height, s.size.width]);
  });
  it("корпус не выбран — берём типовые размеры, а не падаем", () => {
    const s = scene({ caseId: undefined });
    expect(s.size.length).toBeGreaterThan(300);
    expect(s.empty).toBe(false);
  });
});

describe("видеокарта", () => {
  it("упирается задней планкой в заднюю стенку и тянется к передней", () => {
    const s = scene();
    const gpu = one(s, "gpu");
    expect(gpu.partId).toBe(fx.gpuMid.id);
    expect(gpu.size[0]).toBe(fx.gpuMid.lengthMm);
    expect(max(gpu, 0)).toBeLessThanOrEqual(s.size.length);
    expect(max(gpu, 0)).toBeGreaterThan(s.size.length - 30);
    expect(min(gpu, 0)).toBeGreaterThanOrEqual(0);
  });
  it("толщина зависит от числа слотов", () => {
    const thin = one(scene({ gpuId: fx.gpu8pin.id }), "gpu");
    const thick = one(scene({ gpuId: fx.gpuHuge.id }), "gpu");
    expect(thick.size[2]).toBeGreaterThanOrEqual(thin.size[2]);
  });
  it("запас по длине: хватает, впритык, не влезает", () => {
    const ok = scene().clearances.find((c) => c.kind === "gpu")!;
    expect(ok).toMatchObject({ usedMm: 300, maxMm: 330, spareMm: 30, level: "ok" });
    const over = scene({ gpuId: fx.gpuHuge.id }).clearances.find((c) => c.kind === "gpu")!;
    expect(over).toMatchObject({ usedMm: 360, maxMm: 330, spareMm: -30, level: "over" });
  });
  it("линия предела корпуса: хватает — карта за линией, не влезает — карта заходит за линию", () => {
    const okScene = scene();
    expect(min(one(okScene, "gpu"), 0)).toBeGreaterThanOrEqual(one(okScene, "limit-gpu").center[0]);
    const bad = scene({ gpuId: fx.gpuHuge.id });
    expect(min(one(bad, "gpu"), 0)).toBeLessThan(one(bad, "limit-gpu").center[0]);
  });
  it("линии предела нет, если корпус или видеокарта не выбраны", () => {
    expect(all(scene({ caseId: undefined }), "limit-gpu")).toHaveLength(0);
    expect(all(scene({ gpuId: undefined }), "limit-gpu")).toHaveLength(0);
  });
});

describe("кулер", () => {
  it("башня: высота по оси от платы равна заявленной, запас считается относительно корпуса", () => {
    const s = scene();
    const cooler = one(s, "cooler");
    expect(max(cooler, 2)).toBe(155);
    const c = s.clearances.find((x) => x.kind === "cooler")!;
    expect(c).toMatchObject({ usedMm: 155, maxMm: 160, spareMm: 5, level: "ok" });
  });
  it("линия предела высоты кулера: выше корпуса — кулер выходит за линию", () => {
    const bad = scene({ coolerId: fx.coolerTall.id });
    expect(max(one(bad, "cooler"), 2)).toBeGreaterThan(one(bad, "limit-cooler").center[2]);
    const ok = scene();
    expect(max(one(ok, "cooler"), 2)).toBeLessThanOrEqual(one(ok, "limit-cooler").center[2]);
  });
  it("кулер выше корпуса — «не влезает»; ровно впритык — «впритык»", () => {
    expect(scene({ coolerId: fx.coolerTall.id }).clearances.find((x) => x.kind === "cooler")!.level).toBe("over");
    const snug = fx.createCustom({ cooler: { ...fx.coolerAir, type: "air" as const, id: "snug", heightMm: 158 } });
    const s = buildScene(fx.goodBuild({ coolerId: "snug" }), snug);
    expect(s.clearances.find((x) => x.kind === "cooler")!.level).toBe("tight");
  });
  it("СЖО: помпа на процессоре, радиатор на выбранном месте, вентиляторы радиатора дуют по выбранному направлению", () => {
    const s = scene({ coolerId: fx.coolerAio240.id, radiator: { position: "top", direction: "exhaust" } });
    expect(one(s, "pump").partId).toBe(fx.coolerAio240.id);
    const rad = one(s, "radiator");
    expect(max(rad, 1)).toBeCloseTo(s.size.height, 0);
    const radFans = all(s, "radiator-fan");
    expect(radFans).toHaveLength(2);
    for (const f of radFans) expect(f.flow).toEqual([0, 1, 0]);
    expect(s.clearances.some((c) => c.kind === "cooler")).toBe(false);
  });
});

describe("вентиляторы корпуса", () => {
  const flowOf = (position: "front" | "rear" | "top" | "bottom", direction: "intake" | "exhaust") => {
    const s = scene({ fans: [{ position, direction, fanId: fx.fanGeneric.id, count: 1 }] });
    return one(s, "fan").flow;
  };
  it("направление воздуха по каждой стенке", () => {
    expect(flowOf("front", "intake")).toEqual([1, 0, 0]);
    expect(flowOf("front", "exhaust")).toEqual([-1, 0, 0]);
    expect(flowOf("rear", "intake")).toEqual([-1, 0, 0]);
    expect(flowOf("rear", "exhaust")).toEqual([1, 0, 0]);
    expect(flowOf("top", "intake")).toEqual([0, -1, 0]);
    expect(flowOf("top", "exhaust")).toEqual([0, 1, 0]);
    expect(flowOf("bottom", "intake")).toEqual([0, 1, 0]);
    expect(flowOf("bottom", "exhaust")).toEqual([0, -1, 0]);
  });
  it("у вентилятора есть и вектор потока, и подпись «вдув/выдув»", () => {
    const s = scene({ fans: [{ position: "rear", direction: "exhaust", fanId: fx.fanGeneric.id, count: 1 }] });
    expect(one(s, "fan").direction).toBe("exhaust");
  });
  it("количество вентиляторов соответствует группам", () => {
    expect(all(scene(), "fan")).toHaveLength(3 + 1 + 2);
  });
  it("вентиляторы одной стенки не накладываются друг на друга и остаются внутри корпуса", () => {
    const s = scene({ fans: [{ position: "front", direction: "intake", fanId: fx.fanGeneric.id, count: 9 }] });
    const fans = all(s, "fan");
    expect(fans.length).toBeGreaterThan(0);
    expect(fans.length).toBeLessThan(9); // лишние не влезают по высоте — не рисуем за пределами корпуса
    for (const f of fans) expect(min(f, 1)).toBeGreaterThanOrEqual(0);
    const sorted = [...fans].sort((a, b) => a.center[1] - b.center[1]);
    for (let i = 1; i < sorted.length; i++)
      expect(min(sorted[i], 1)).toBeGreaterThanOrEqual(max(sorted[i - 1], 1) - 0.001);
  });
  it("вентиляторы радиатора и группы на одной стенке не накладываются", () => {
    const s = scene({
      coolerId: fx.coolerAio240.id,
      radiator: { position: "top", direction: "exhaust" },
      fans: [{ position: "top", direction: "exhaust", fanId: fx.fanGeneric.id, count: 2 }],
    });
    const rad = one(s, "radiator");
    for (const f of all(s, "fan")) {
      const overlapX = min(f, 0) < max(rad, 0) - 0.001 && max(f, 0) > min(rad, 0) + 0.001;
      expect(overlapX).toBe(false);
    }
  });
});

describe("память, блок питания, накопители, материнская плата", () => {
  it("планок памяти столько, сколько в комплектах, но не больше слотов платы", () => {
    expect(all(scene(), "ram")).toHaveLength(2);
    expect(all(scene({ ramKits: 2 }), "ram")).toHaveLength(4);
    expect(all(scene({ ramKits: 5 }), "ram")).toHaveLength(4);
    expect(all(scene({ motherboardId: fx.mbItx.id, ramKits: 3 }), "ram")).toHaveLength(2);
  });
  it("блок питания внизу у задней стенки, длина из каталога", () => {
    const s = scene();
    const psu = one(s, "psu");
    expect(psu.size[0]).toBe(fx.psu750.lengthMm);
    expect(min(psu, 1)).toBe(0);
    expect(max(psu, 0)).toBeCloseTo(s.size.length, 0);
  });
  it("компактный блок питания короче обычного", () => {
    expect(one(scene({ psuId: fx.psuSfx.id }), "psu").size[0]).toBeLessThan(one(scene(), "psu").size[0]);
  });
  it("плата меньшего формата занимает меньше места", () => {
    const atx = one(scene(), "motherboard");
    const itx = one(scene({ motherboardId: fx.mbItx.id }), "motherboard");
    expect(itx.size[0] * itx.size[1]).toBeLessThan(atx.size[0] * atx.size[1]);
  });
  it("M.2-накопитель стоит на плате; количество = qty", () => {
    const s = scene({ storage: [{ id: fx.nvme.id, qty: 2 }] });
    expect(all(s, "storage")).toHaveLength(2);
    const m2 = all(s, "storage")[0];
    const mb = one(s, "motherboard");
    expect(min(m2, 0)).toBeGreaterThanOrEqual(min(mb, 0));
    expect(max(m2, 0)).toBeLessThanOrEqual(max(mb, 0));
  });
});

describe("статусы деталей и устойчивость", () => {
  it("статус детали попадает в её фигуру; у остальных «ok»", () => {
    const s = scene({}, { gpu: "blocked", cooler: "warn" });
    expect(one(s, "gpu").status).toBe("blocked");
    expect(one(s, "cooler").status).toBe("warn");
    expect(one(s, "psu").status).toBe("ok");
  });
  it("статус корпуса получает оболочка", () => {
    expect(one(scene({}, { case: "warn" }), "shell").status).toBe("warn");
  });
  it("устаревшие id не роняют сцену", () => {
    const s = buildScene(
      { ...fx.goodBuild(), cpuId: "ghost", gpuId: "ghost", caseId: "ghost", storage: [{ id: "ghost", qty: 1 }] },
      fx.testCatalog,
    );
    expect(one(s, "shell")).toBeTruthy();
    expect(all(s, "gpu")).toHaveLength(0);
  });
  it("везде конечные числа, ключи уникальны, результат детерминирован", () => {
    const build = fx.goodBuild({ coolerId: fx.coolerAio240.id, radiator: { position: "top", direction: "exhaust" } });
    const a = buildScene(build, fx.testCatalog);
    expect(a).toEqual(buildScene(build, fx.testCatalog));
    const keys = a.items.map((i) => i.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const i of a.items) for (const v of [...i.center, ...i.size]) expect(Number.isFinite(v)).toBe(true);
  });
  it("у деталей есть partId (за ним позже подставим настоящую 3D-модель), у служебных форм — нет", () => {
    const s = scene();
    expect(one(s, "cpu").partId).toBe(fx.cpu65.id);
    expect(one(s, "shell").partId).toBe(fx.caseMesh.id);
    expect(all(s, "fan")[0].partId).toBe(fx.fanGeneric.id);
    expect(one(s, "shroud").partId).toBeUndefined();
  });
});
