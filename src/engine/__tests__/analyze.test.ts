import { describe, expect, it } from "vitest";
import { EMPTY_BUILD } from "@/domain/types";
import { analyzeBuild } from "../analyze";
import type { IssueCode } from "../issues";
import * as fx from "./fixtures";

const analyze = (overrides: Parameters<typeof fx.goodBuild>[0] = {}) =>
  analyzeBuild(fx.goodBuild(overrides), fx.testCatalog);
const codes = (report: ReturnType<typeof analyze>): IssueCode[] => report.issues.map((i) => i.code);

describe("общий вердикт", () => {
  it("хорошая сборка — ok без ошибок и предупреждений", () => {
    const report = analyze();
    expect(report.issues).toEqual([]);
    expect(report.verdict).toBe("ok");
  });

  it("пустая сборка — incomplete со списком недостающего", () => {
    const report = analyzeBuild(EMPTY_BUILD, fx.testCatalog);
    expect(report.verdict).toBe("incomplete");
    expect(codes(report)).toEqual(
      expect.arrayContaining([
        "missing-cpu",
        "missing-motherboard",
        "missing-ram",
        "missing-psu",
        "missing-case",
        "missing-storage",
      ]),
    );
    expect(report.power).toBeNull();
    expect(report.thermal).toBeNull();
  });

  it("ошибки важнее незаполненных деталей", () => {
    const report = analyze({ motherboardId: undefined, ramId: fx.ramDdr4.id });
    expect(report.verdict).toBe("errors");
  });

  it("неизвестный id — ошибка, а не падение", () => {
    const report = analyze({ gpuId: "no-such-gpu" });
    expect(codes(report)).toContain("unknown-part");
  });

  it("проблемы отсортированы: ошибки, потом предупреждения, потом советы", () => {
    const report = analyze({ ramId: fx.ramDdr4.id, caseId: fx.caseSolid.id });
    const order = report.issues.map((i) => i.severity);
    expect(order).toEqual(
      [...order].sort((a, b) => ["error", "warning", "info"].indexOf(a) - ["error", "warning", "info"].indexOf(b)),
    );
  });
});

describe("комплектность", () => {
  it("без видеокарты и без встроенной графики — нужна видеокарта", () => {
    const report = analyze({ cpuId: fx.cpuHot.id, gpuId: undefined });
    expect(codes(report)).toContain("missing-gpu");
  });

  it("без видеокарты, но со встроенной графикой — нормально", () => {
    expect(codes(analyze({ gpuId: undefined }))).not.toContain("missing-gpu");
  });

  it("без кулера: боксовый процессор — совет, не боксовый — нужен кулер", () => {
    expect(codes(analyze({ coolerId: undefined }))).toContain("boxed-cooler-used");
    const hot = analyze({ cpuId: fx.cpuHot.id, motherboardId: undefined, coolerId: undefined });
    expect(codes(hot)).toContain("missing-cooler");
  });
});

describe("совместимость", () => {
  it("сокет процессора и платы", () => {
    expect(codes(analyze({ cpuId: fx.cpuHot.id }))).toContain("cpu-socket-mismatch");
  });

  it("тип памяти", () => {
    const c = codes(analyze({ ramId: fx.ramDdr4.id }));
    expect(c).toContain("ram-type-mismatch");
    expect(c).toContain("cpu-memory-type-unsupported");
  });

  it("слишком много планок памяти", () => {
    expect(codes(analyze({ motherboardId: fx.mbItx.id, ramKits: 2 }))).toContain("ram-slots-exceeded");
  });

  it("слишком много M.2", () => {
    expect(codes(analyze({ storage: [{ id: fx.nvme.id, qty: 3 }] }))).toContain("m2-slots-exceeded");
  });

  it("длина видеокарты: не влезает и впритык", () => {
    expect(codes(analyze({ gpuId: fx.gpuHuge.id }))).toContain("gpu-too-long");
    const catalog = fx.createCustom({ gpu: { ...fx.gpuMid, id: "gpu-325", lengthMm: 325 } });
    const tight = analyzeBuild(fx.goodBuild({ gpuId: "gpu-325" }), catalog);
    expect(tight.issues.map((i) => i.code)).toContain("gpu-length-tight");
    expect(tight.counts.error).toBe(0);
  });

  it("высота кулера", () => {
    expect(codes(analyze({ coolerId: fx.coolerTall.id }))).toContain("cooler-too-tall");
  });

  it("SFX-блок в ATX-корпусе — совет про рамку, не ошибка", () => {
    const report = analyze({ psuId: fx.psuSfx.id });
    expect(codes(report)).toContain("psu-sfx-in-atx-case");
    expect(report.counts.error).toBe(0);
  });

  it("вентилятор на позицию без такого крепления", () => {
    const report = analyze({
      fans: [{ position: "rear", direction: "exhaust", fanId: fx.fanGeneric140.id, count: 1 }],
    });
    expect(codes(report)).toContain("fan-mount-unavailable");
  });

  it("вентиляторов больше, чем мест", () => {
    const report = analyze({ fans: [{ position: "front", direction: "intake", fanId: fx.fanGeneric.id, count: 4 }] });
    expect(codes(report)).toContain("fan-mount-overfilled");
  });

  it("радиатор занимает места вентиляторов", () => {
    const report = analyze({
      coolerId: fx.coolerAio240.id,
      radiator: { position: "top", direction: "exhaust" },
      // сверху всего 2 места под 120 — радиатор 240 занимает оба
    });
    expect(codes(report)).toContain("fan-mount-overfilled");
  });

  it("радиатор туда, куда нельзя", () => {
    const report = analyze({ coolerId: fx.coolerAio240.id, radiator: { position: "rear", direction: "exhaust" } });
    expect(codes(report)).toContain("radiator-not-supported");
  });

  it("СЖО без выбранного места для радиатора", () => {
    expect(codes(analyze({ coolerId: fx.coolerAio240.id }))).toContain("missing-radiator-position");
  });
});

describe("питание", () => {
  it("считает пиковое потребление и рекомендацию", () => {
    const { power } = analyze();
    // 88 CPU + 220 GPU + 40 плата + 2×5 память + 6 SSD + 6×2 вентиляторы + 15 периферия
    expect(power?.peakW).toBe(391);
    // 391 / 0.75 = 521 → 550, но производитель карты просит 650 — берём большее
    expect(power?.recommendedPsuW).toBe(650);
    expect(power?.loadRatio).toBeCloseTo(391 / 750);
  });

  it("перегруз БП — ошибка", () => {
    const report = analyze({
      cpuId: fx.cpuHot.id,
      motherboardId: undefined,
      gpuId: fx.gpu8pin.id,
      psuId: fx.psu500old.id,
    });
    expect(codes(report)).toContain("psu-overloaded");
  });

  it("старый БП и мощная карта — риск всплесков", () => {
    const report = analyze({ gpuId: fx.gpu8pin.id, psuId: fx.psu500old.id });
    expect(codes(report)).toContain("psu-transient-risk");
    expect(codes(report)).toContain("psu-below-gpu-recommendation");
  });

  it("нет 12V-2x6 и мало 8-pin — ошибка разъёмов", () => {
    // карта на 220 Вт: переходник 2×8-pin, у БП их 2 — хватает, но через переходник
    expect(codes(analyze({ psuId: fx.psu500old.id }))).toContain("gpu-needs-adapter");
    const noPins = fx.createCustom({
      psu: { ...fx.psu500old, id: "psu-nopins", connectors: { pcie8pin: 1, pcie12v2x6: 0 } },
    });
    const report = analyzeBuild(fx.goodBuild({ psuId: "psu-nopins" }), noPins);
    expect(report.issues.map((i) => i.code)).toContain("gpu-connectors-missing");
  });
});

describe("продув", () => {
  it("хорошо продуваемый корпус — оценка excellent, давление сбалансировано", () => {
    const { thermal } = analyze();
    expect(thermal?.rating).toBe("excellent");
    expect(thermal?.pressure).toBe("balanced");
    // 88 + 220 + 40 + 10 + 6
    expect(thermal?.heatInsideW).toBe(364);
  });

  it("без вентиляторов — предупреждение и плохая оценка", () => {
    const report = analyze({ fans: [] });
    expect(codes(report)).toContain("no-case-fans");
    expect(["poor", "bad"]).toContain(report.thermal?.rating);
  });

  it("глухая передняя панель режет поток", () => {
    const mesh = analyze().thermal!;
    const solid = analyze({ caseId: fx.caseSolid.id }).thermal!;
    expect(solid.intakeCfm).toBeLessThan(mesh.intakeCfm * 0.5);
    expect(codes(analyze({ caseId: fx.caseSolid.id }))).toContain("fans-behind-restricted-panel");
  });

  it("только приток — нет вытяжки", () => {
    const report = analyze({ fans: [{ position: "front", direction: "intake", fanId: fx.fanGeneric.id, count: 3 }] });
    expect(codes(report)).toContain("no-exhaust-fans");
    expect(report.thermal?.pressure).toBe("positive");
  });

  it("отрицательное давление — совет про пыль", () => {
    const report = analyze({
      fans: [
        { position: "front", direction: "intake", fanId: fx.fanGeneric.id, count: 1 },
        { position: "top", direction: "exhaust", fanId: fx.fanGeneric.id, count: 2 },
        { position: "rear", direction: "exhaust", fanId: fx.fanGeneric.id, count: 1 },
      ],
    });
    expect(report.thermal?.pressure).toBe("negative");
    expect(codes(report)).toContain("negative-pressure");
  });

  it("верх на вдув — совет", () => {
    const report = analyze({
      fans: [
        { position: "front", direction: "intake", fanId: fx.fanGeneric.id, count: 3 },
        { position: "top", direction: "intake", fanId: fx.fanGeneric.id, count: 2 },
        { position: "rear", direction: "exhaust", fanId: fx.fanGeneric.id, count: 1 },
      ],
    });
    expect(codes(report)).toContain("top-intake");
  });

  it("СЖО на выдув уносит тепло процессора из корпуса", () => {
    const fans = [{ position: "front" as const, direction: "intake" as const, fanId: fx.fanGeneric.id, count: 3 }];
    const exhaust = analyze({
      coolerId: fx.coolerAio240.id,
      radiator: { position: "front", direction: "exhaust" },
      fans: [],
    });
    const intake = analyze({ coolerId: fx.coolerAio240.id, radiator: { position: "top", direction: "intake" }, fans });
    expect(exhaust.thermal!.heatInsideW).toBe(intake.thermal!.heatInsideW - fx.cpu65.maxPowerW);
  });

  it("слабый кулер для горячего процессора", () => {
    const report = analyze({ cpuId: fx.cpuHot.id, motherboardId: undefined });
    expect(codes(report)).toContain("cooler-underpowered");
  });

  it("температура воздуха внутри = комната + ΔT", () => {
    const { thermal } = analyze({ ambientC: 30 });
    expect(thermal!.internalAirC).toBeCloseTo(30 + thermal!.deltaTC, 1);
  });
});
