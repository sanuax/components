import { describe, expect, it } from "vitest";
import * as fx from "@/engine/__tests__/fixtures";
import { EMPTY_BUILD } from "@/domain/types";
import { BOARD, CASE, PARTS } from "./constants";
import { buildScene, type SceneItem, type SceneModel } from "./scene";

const scene = (overrides: Parameters<typeof fx.goodBuild>[0] = {}, statuses = {}) =>
  buildScene(fx.goodBuild(overrides), fx.testCatalog, statuses);
const one = (s: SceneModel, role: SceneItem["role"]) => {
  const found = s.items.filter((i) => i.role === role);
  if (found.length !== 1) throw new Error(`ожидался один ${role}, а их ${found.length}`);
  return found[0];
};
const all = (s: SceneModel, role: SceneItem["role"]) => s.items.filter((i) => i.role === role);
const min = (i: SceneItem, axis: 0 | 1 | 2) => i.center[axis] - i.size[axis] / 2;
const max = (i: SceneItem, axis: 0 | 1 | 2) => i.center[axis] + i.size[axis] / 2;

/** Объём пересечения двух коробок, мм³ (0 — не пересекаются; касание не считается). */
function overlap(a: SceneItem, b: SceneItem): number {
  let volume = 1;
  for (const axis of [0, 1, 2] as const) {
    const d = Math.min(max(a, axis), max(b, axis)) - Math.max(min(a, axis), min(b, axis));
    if (d <= 0.5) return 0;
    volume *= d;
  }
  return volume;
}

/** Фигуры, которые занимают место в корпусе (без оболочки, линий предела, шлангов и «призраков»). */
const solid = (s: SceneModel) =>
  s.items.filter((i) => i.role !== "shell" && !i.role.startsWith("limit") && i.role !== "hose" && !i.ghost);

describe("пустая сборка", () => {
  const s = buildScene(EMPTY_BUILD, fx.testCatalog);
  it("помечена пустой, показывает только оболочку корпуса по умолчанию", () => {
    expect(s.empty).toBe(true);
    expect(s.items.map((i) => i.role)).toEqual(["shell"]);
    expect(s.hasCase).toBe(false);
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
    expect(s.size.width).toBeGreaterThanOrEqual(fx.caseMesh.maxCpuCoolerHeightMm + PARTS.boardTopZMm);
    const shell = one(s, "shell");
    expect(shell.size).toEqual([s.size.length, s.size.height, s.size.width]);
    expect(s.hasCase).toBe(true);
  });
  it("панели корпуса приходят из каталога; корпус не выбран — типовые размеры, а не падение", () => {
    expect(scene().caseInfo.panels).toEqual(fx.caseMesh.panels);
    const s = scene({ caseId: undefined });
    expect(s.size.length).toBeGreaterThan(300);
    expect(s.empty).toBe(false);
    expect(s.hasCase).toBe(false);
  });
});

describe("логика расстановки: как в настоящем компьютере", () => {
  const s = scene();
  const board = one(s, "motherboard");
  const cpu = one(s, "cpu");
  const gpu = one(s, "gpu");
  const cooler = one(s, "cooler");
  const psu = one(s, "psu");
  const ff = fx.mbAm5.formFactor;

  it("плата стоит на подложке задней кромкой к задней стенке, детали — на плате", () => {
    expect(max(board, 2)).toBeCloseTo(PARTS.boardTopZMm, 3);
    expect(min(board, 0)).toBeCloseTo(CASE.rearGapMm, 3);
    expect(board.variant).toBe(ff);
    expect(min(cpu, 2)).toBeCloseTo(PARTS.boardTopZMm, 3);
    for (const ram of all(s, "ram")) expect(min(ram, 2)).toBeCloseTo(PARTS.boardTopZMm, 3);
  });
  it("процессор стоит в сокете платы, кулер — прямо над ним", () => {
    expect(cpu.center[0]).toBeCloseTo(min(board, 0) + BOARD[ff].socketU, 3);
    expect(cpu.center[1]).toBeCloseTo(max(board, 1) - BOARD[ff].socketV, 3);
    expect(cooler.anchor).toEqual([cpu.center[0], cpu.center[1], PARTS.boardTopZMm]);
    expect(Math.abs(cooler.center[0] - cpu.center[0])).toBeLessThan(15);
    expect(cooler.center[1]).toBeCloseTo(cpu.center[1], 3);
  });
  it("память — в слотах справа от сокета, к передней стенке, на той же высоте", () => {
    for (const ram of all(s, "ram")) {
      expect(ram.center[0]).toBeGreaterThan(cpu.center[0] + 40);
      expect(ram.center[1]).toBeCloseTo(cpu.center[1], 3);
    }
  });
  it("видеокарта втыкается перпендикулярно плате: длинная сторона вдоль корпуса, толщина — вниз", () => {
    expect(gpu.size[0]).toBeGreaterThan(gpu.size[1]);
    expect(gpu.size[0]).toBeGreaterThan(gpu.size[2]);
    expect(gpu.size[1]).toBeLessThan(80); // толщина в слотах
    expect(min(gpu, 2)).toBeGreaterThan(PARTS.boardTopZMm); // над платой, а не внутри неё
    expect(max(gpu, 1)).toBeCloseTo(max(board, 1) - BOARD[ff].pcieV + 2.5, 3); // верх карты — на уровне слота
  });
  it("видеокарта стоит под кулером и над блоком питания, не задевая ни то, ни другое", () => {
    expect(max(gpu, 1)).toBeLessThan(cpu.center[1]);
    expect(overlap(gpu, cooler)).toBe(0);
    expect(min(gpu, 1)).toBeGreaterThan(s.caseInfo.shroudTopMm);
    expect(overlap(gpu, psu)).toBe(0);
  });
  it("блок питания внизу у задней стенки, на полу, длина из каталога", () => {
    expect(psu.size[0]).toBe(fx.psu750.lengthMm);
    expect(min(psu, 0)).toBeCloseTo(0, 3);
    expect(min(psu, 1)).toBeCloseTo(CASE.floorMm, 3);
    expect(max(psu, 1)).toBeLessThanOrEqual(s.caseInfo.shroudTopMm);
  });
  it("перед корпуса справа: передние вентиляторы у x = длина и дуют внутрь, задний — у x = 0 и дует наружу", () => {
    const fans = all(s, "fan");
    const front = fans.filter((f) => max(f, 0) === s.size.length);
    const rear = fans.filter((f) => min(f, 0) === 0);
    expect(front.length).toBeGreaterThan(0);
    for (const f of front) expect(f.flow).toEqual([-1, 0, 0]);
    expect(rear).toHaveLength(1);
    expect(rear[0].flow).toEqual([-1, 0, 0]);
    expect(rear[0].direction).toBe("exhaust");
  });
  it.each([
    ["обычная сборка", {}],
    ["плата ITX", { motherboardId: fx.mbItx.id }],
    ["4 планки памяти", { ramKits: 2 }],
    [
      "СЖО сверху",
      { coolerId: fx.coolerAio240.id, radiator: { position: "top" as const, direction: "exhaust" as const } },
    ],
    [
      "СЖО спереди",
      { coolerId: fx.coolerAio240.id, radiator: { position: "front" as const, direction: "intake" as const } },
    ],
    ["высокий кулер", { coolerId: fx.coolerTall.id }],
    ["компактный блок питания", { psuId: fx.psuSfx.id }],
    ["два накопителя M.2", { storage: [{ id: fx.nvme.id, qty: 2 }] }],
  ])("%s: детали не врезаются друг в друга", (_name, overrides) => {
    const model = scene(overrides);
    const items = solid(model);
    const clashes: string[] = [];
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++)
        if (overlap(items[i], items[j]) > 0) clashes.push(`${items[i].key}×${items[j].key}`);
    expect(clashes).toEqual([]);
  });
  it("накопители SATA стоят в отсеке внизу, перед блоком питания, и не задевают его", () => {
    const withSata = fx.createCustom({
      storage: { ...fx.nvme, id: "hdd", interface: "sata-3.5" as const },
    });
    const model = buildScene(fx.goodBuild({ storage: [{ id: "hdd", qty: 2 }] }), withSata);
    const drives = all(model, "storage");
    expect(drives).toHaveLength(2);
    const psu = one(model, "psu");
    for (const d of drives) {
      expect(max(d, 1)).toBeLessThanOrEqual(model.caseInfo.shroudTopMm);
      expect(min(d, 0)).toBeGreaterThanOrEqual(max(psu, 0));
      expect(max(d, 0)).toBeLessThan(model.size.length);
    }
    expect(overlap(drives[0], drives[1])).toBe(0);
  });
  it("плата не выбрана, но на неё уже что-то поставили — рисуем «призрак» платы на её месте", () => {
    const model = scene({ motherboardId: undefined });
    const ghost = one(model, "motherboard");
    expect(ghost.ghost).toBe(true);
    expect(ghost.partId).toBeUndefined();
    expect(
      scene({
        motherboardId: undefined,
        cpuId: undefined,
        ramId: undefined,
        gpuId: undefined,
        coolerId: undefined,
      }).items.some((i) => i.role === "motherboard"),
    ).toBe(false);
  });
});

describe("видеокарта", () => {
  it("толщина зависит от числа слотов", () => {
    const thin = one(scene({ gpuId: fx.gpu8pin.id }), "gpu");
    const thick = one(scene({ gpuId: fx.gpuHuge.id }), "gpu");
    expect(thick.size[1]).toBeGreaterThanOrEqual(thin.size[1]);
  });
  it("запас по длине: хватает, впритык, не влезает", () => {
    const ok = scene().clearances.find((c) => c.kind === "gpu")!;
    expect(ok).toMatchObject({ usedMm: 300, maxMm: 330, spareMm: 30, level: "ok" });
    const over = scene({ gpuId: fx.gpuHuge.id }).clearances.find((c) => c.kind === "gpu")!;
    expect(over).toMatchObject({ usedMm: 360, maxMm: 330, spareMm: -30, level: "over" });
  });
  it("линия предела корпуса: хватает — карта не доходит до линии, не влезает — заходит за неё", () => {
    const okScene = scene();
    expect(max(one(okScene, "gpu"), 0)).toBeLessThanOrEqual(one(okScene, "limit-gpu").center[0]);
    const bad = scene({ gpuId: fx.gpuHuge.id });
    expect(max(one(bad, "gpu"), 0)).toBeGreaterThan(one(bad, "limit-gpu").center[0]);
  });
  it("линии предела нет, если корпус или видеокарта не выбраны", () => {
    expect(all(scene({ caseId: undefined }), "limit-gpu")).toHaveLength(0);
    expect(all(scene({ gpuId: undefined }), "limit-gpu")).toHaveLength(0);
  });
  it("число вентиляторов карты — 2 или 3, в зависимости от длины", () => {
    expect(one(scene(), "gpu").spec?.fans).toBe(3);
    expect(one(scene({ gpuId: fx.gpu8pin.id }), "gpu").spec?.fans).toBeGreaterThanOrEqual(2);
  });
  it("корпус для платы поменьше: карта в самом нижнем положении не упирается в кожух блока питания", () => {
    const model = scene({ motherboardId: fx.mbItx.id });
    expect(min(one(model, "gpu"), 1)).toBeGreaterThan(model.caseInfo.shroudTopMm);
  });
});

describe("кулер", () => {
  it("башня: высота над платой равна заявленной, запас считается относительно корпуса", () => {
    const s = scene();
    const cooler = one(s, "cooler");
    expect(max(cooler, 2)).toBeCloseTo(PARTS.boardTopZMm + 155, 3);
    const c = s.clearances.find((x) => x.kind === "cooler")!;
    expect(c).toMatchObject({ usedMm: 155, maxMm: 160, spareMm: 5, level: "ok" });
  });
  it("ребра начинаются выше памяти, так что память и кулер не пересекаются", () => {
    const s = scene({ ramKits: 2 });
    expect(min(one(s, "cooler"), 2)).toBeGreaterThanOrEqual(PARTS.boardTopZMm + PARTS.ramHeightMm);
  });
  it("высокий кулер — две башни и два вентилятора, низкий — одна", () => {
    expect(one(scene(), "cooler").spec).toMatchObject({ towers: 2, fans: 2 });
    const low = fx.createCustom({ cooler: { ...fx.coolerAir, type: "air" as const, id: "low", heightMm: 120 } });
    const s = buildScene(fx.goodBuild({ coolerId: "low" }), low);
    expect(one(s, "cooler").spec).toMatchObject({ towers: 1, fans: 1 });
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
    expect(one(s, "pump").center[0]).toBeCloseTo(one(s, "cpu").center[0], 3);
    const rad = one(s, "radiator");
    expect(max(rad, 1)).toBeCloseTo(s.size.height, 0);
    const radFans = all(s, "radiator-fan");
    expect(radFans).toHaveLength(2);
    for (const f of radFans) expect(f.flow).toEqual([0, 1, 0]);
    expect(s.clearances.some((c) => c.kind === "cooler")).toBe(false);
  });
  it("СЖО: шланги целиком внутри корпуса при любой стенке радиатора", () => {
    for (const position of ["top", "front", "rear"] as const) {
      const s = scene({ coolerId: fx.coolerAio240.id, radiator: { position, direction: "exhaust" } });
      for (const h of all(s, "hose"))
        for (const [x, y, z] of h.path!) {
          expect(x, position).toBeGreaterThan(0);
          expect(x, position).toBeLessThan(s.size.length);
          expect(y, position).toBeGreaterThan(0);
          expect(y, position).toBeLessThan(s.size.height);
          expect(z, position).toBeGreaterThan(0);
          expect(z, position).toBeLessThan(s.size.width);
        }
    }
  });
  it("СЖО: два шланга идут от радиатора к помпе", () => {
    const s = scene({ coolerId: fx.coolerAio240.id, radiator: { position: "top", direction: "exhaust" } });
    const hoses = all(s, "hose");
    expect(hoses).toHaveLength(2);
    const pump = one(s, "pump");
    const rad = one(s, "radiator");
    for (const h of hoses) {
      const path = h.path!;
      expect(path.length).toBeGreaterThanOrEqual(3);
      // конец у радиатора — внутри его размеров по высоте, конец у помпы — рядом с помпой
      expect(Math.abs(path[0][1] - rad.center[1])).toBeLessThan(40);
      const last = path[path.length - 1];
      expect(Math.hypot(last[0] - pump.center[0], last[1] - pump.center[1])).toBeLessThan(40);
    }
    expect(all(scene(), "hose")).toHaveLength(0);
  });
});

describe("вентиляторы корпуса", () => {
  const flowOf = (position: "front" | "rear" | "top" | "bottom", direction: "intake" | "exhaust") => {
    const s = scene({ fans: [{ position, direction, fanId: fx.fanGeneric.id, count: 1 }] });
    return one(s, "fan").flow;
  };
  it("направление воздуха по каждой стенке", () => {
    expect(flowOf("front", "intake")).toEqual([-1, 0, 0]);
    expect(flowOf("front", "exhaust")).toEqual([1, 0, 0]);
    expect(flowOf("rear", "intake")).toEqual([1, 0, 0]);
    expect(flowOf("rear", "exhaust")).toEqual([-1, 0, 0]);
    expect(flowOf("top", "intake")).toEqual([0, -1, 0]);
    expect(flowOf("top", "exhaust")).toEqual([0, 1, 0]);
    expect(flowOf("bottom", "intake")).toEqual([0, 1, 0]);
    expect(flowOf("bottom", "exhaust")).toEqual([0, -1, 0]);
  });
  it("вдув идёт снаружи внутрь: поток направлен от стенки к центру корпуса", () => {
    const s = scene({ fans: [{ position: "front", direction: "intake", fanId: fx.fanGeneric.id, count: 1 }] });
    const fan = one(s, "fan");
    expect(Math.sign(fan.flow![0])).toBe(Math.sign(s.size.length / 2 - fan.center[0]));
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
  it("нижние вентиляторы не заходят на блок питания, задние — на отсек блока питания", () => {
    const s = scene({
      fans: [
        { position: "bottom", direction: "intake", fanId: fx.fanGeneric.id, count: 6 },
        { position: "rear", direction: "exhaust", fanId: fx.fanGeneric.id, count: 4 },
      ],
    });
    const psu = one(s, "psu");
    for (const f of all(s, "fan")) {
      if (f.flow![1] !== 0) expect(min(f, 0)).toBeGreaterThanOrEqual(max(psu, 0));
      else if (f.center[0] < 40) expect(min(f, 1)).toBeGreaterThanOrEqual(s.caseInfo.shroudTopMm);
    }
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

describe("память, накопители, материнская плата", () => {
  it("планок памяти столько, сколько в комплектах, но не больше слотов платы", () => {
    expect(all(scene(), "ram")).toHaveLength(2);
    expect(all(scene({ ramKits: 2 }), "ram")).toHaveLength(4);
    expect(all(scene({ ramKits: 5 }), "ram")).toHaveLength(4);
    expect(all(scene({ motherboardId: fx.mbItx.id, ramKits: 3 }), "ram")).toHaveLength(2);
  });
  it("планки в слотах 2 и 4 (если слотов четыре) — так советуют производители плат", () => {
    expect(all(scene(), "ram").map((r) => r.slot)).toEqual([1, 3]);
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
    const mb = one(s, "motherboard");
    for (const m2 of all(s, "storage")) {
      expect(min(m2, 0)).toBeGreaterThanOrEqual(min(mb, 0));
      expect(max(m2, 0)).toBeLessThanOrEqual(max(mb, 0));
      expect(min(m2, 1)).toBeGreaterThanOrEqual(min(mb, 1));
      expect(max(m2, 1)).toBeLessThanOrEqual(max(mb, 1));
      expect(min(m2, 2)).toBeCloseTo(PARTS.boardTopZMm, 3);
    }
  });
});

describe("группы деталей для подсказок", () => {
  it("каждая фигура-деталь знает категорию каталога; служебные формы — нет", () => {
    const s = scene({ coolerId: fx.coolerAio240.id, radiator: { position: "top", direction: "exhaust" } });
    expect(one(s, "cpu").group).toBe("cpu");
    expect(one(s, "shell").group).toBe("case");
    expect(one(s, "pump").group).toBe("cooler");
    expect(all(s, "radiator-fan")[0].group).toBe("cooler");
    expect(all(s, "fan")[0].group).toBe("fan");
    expect(one(s, "limit-gpu").group).toBeUndefined();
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
    for (const i of a.items) {
      for (const v of [...i.center, ...i.size]) expect(Number.isFinite(v)).toBe(true);
      for (const p of i.path ?? []) for (const v of p) expect(Number.isFinite(v)).toBe(true);
    }
  });
  it("у деталей есть partId (за ним позже подставим настоящую 3D-модель)", () => {
    const s = scene();
    expect(one(s, "cpu").partId).toBe(fx.cpu65.id);
    expect(one(s, "shell").partId).toBe(fx.caseMesh.id);
    expect(all(s, "fan")[0].partId).toBe(fx.fanGeneric.id);
  });
});
