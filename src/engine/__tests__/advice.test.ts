import { describe, expect, it } from "vitest";
import { analyzeBuild } from "../analyze";
import { suggestFixes } from "../fixes";
import * as fx from "./fixtures";

const codes = (report: ReturnType<typeof analyzeBuild>) => report.issues.map((i) => i.code);

describe("память под кулером", () => {
  const tallRam = { ...fx.ramDdr5, id: "ram-tall", heightMm: 44 };
  const lowRam = { ...fx.ramDdr5, id: "ram-low", heightMm: 32 };
  const overhang = { ...fx.coolerAir, id: "cooler-overhang", ramClearanceMm: 40 };

  it("высокая память под нависающим кулером — предупреждение", () => {
    const catalog = fx.createCustom({ ram: tallRam, cooler: overhang });
    const report = analyzeBuild(fx.goodBuild({ ramId: tallRam.id, coolerId: overhang.id }), catalog);
    const found = report.issues.find((i) => i.code === "ram-under-cooler");
    expect(found?.severity).toBe("warning");
    expect(found?.params).toEqual({ ramMm: 44, clearanceMm: 40 });
  });

  it("низкая память помещается", () => {
    const catalog = fx.createCustom({ ram: lowRam, cooler: overhang });
    expect(codes(analyzeBuild(fx.goodBuild({ ramId: lowRam.id, coolerId: overhang.id }), catalog))).not.toContain(
      "ram-under-cooler",
    );
  });

  it("если высота памяти или зазор кулера неизвестны — молчим", () => {
    const catalog = fx.createCustom({ ram: tallRam });
    expect(codes(analyzeBuild(fx.goodBuild({ ramId: tallRam.id }), catalog))).not.toContain("ram-under-cooler");
  });
});

describe("толщина видеокарты", () => {
  const smallCase = { ...fx.caseMesh, id: "case-itx", maxGpuSlots: 2.5 };
  const thick = { ...fx.gpuMid, id: "gpu-thick", slots: 3.5 };

  it("толстая видеокарта не влезает в корпус по слотам", () => {
    const catalog = fx.createCustom({ case: smallCase, gpu: thick });
    const report = analyzeBuild(fx.goodBuild({ caseId: smallCase.id, gpuId: thick.id }), catalog);
    const found = report.issues.find((i) => i.code === "gpu-too-thick");
    expect(found?.severity).toBe("error");
    expect(found?.params).toEqual({ gpuSlots: 3.5, maxSlots: 2.5 });
  });

  it("обычная карта проходит; без ограничения у корпуса — тоже", () => {
    const catalog = fx.createCustom({ case: smallCase, gpu: thick });
    expect(codes(analyzeBuild(fx.goodBuild({ caseId: smallCase.id }), catalog))).not.toContain("gpu-too-thick");
    expect(codes(analyzeBuild(fx.goodBuild({ gpuId: thick.id }), catalog))).not.toContain("gpu-too-thick");
  });
});

describe("баланс процессора и видеокарты", () => {
  const weakCpu = { ...fx.cpu65, id: "cpu-weak", gamingTier: 2 };
  const topCpu = { ...fx.cpu65, id: "cpu-top", gamingTier: 6 };
  const topGpu = { ...fx.gpuMid, id: "gpu-top", gamingTier: 6 };
  const midGpu = { ...fx.gpuMid, id: "gpu-tier3", gamingTier: 3 };
  const lowGpu = { ...fx.gpuMid, id: "gpu-low", gamingTier: 2 };
  const catalog = fx.createCustom({ cpu: weakCpu, gpu: topGpu });
  const catalog2 = fx.createCustom({ cpu: topCpu, gpu: lowGpu });
  const catalog3 = fx.createCustom({ cpu: weakCpu, gpu: midGpu });

  it("слабый процессор с мощной видеокартой — предупреждение", () => {
    const report = analyzeBuild(fx.goodBuild({ cpuId: weakCpu.id, gpuId: topGpu.id }), catalog);
    const found = report.issues.find((i) => i.code === "cpu-bottleneck");
    expect(found?.severity).toBe("warning");
    expect(found?.category).toBe("balance");
  });

  it("мощный процессор со слабой видеокартой — только совет", () => {
    const report = analyzeBuild(fx.goodBuild({ cpuId: topCpu.id, gpuId: lowGpu.id }), catalog2);
    expect(report.issues.find((i) => i.code === "cpu-overkill")?.severity).toBe("info");
    expect(codes(report)).not.toContain("cpu-bottleneck");
  });

  it("разница в один уровень — нормально; без оценки — молчим", () => {
    expect(codes(analyzeBuild(fx.goodBuild({ cpuId: weakCpu.id, gpuId: midGpu.id }), catalog3))).not.toContain(
      "cpu-bottleneck",
    );
    const report = analyzeBuild(fx.goodBuild(), fx.testCatalog);
    expect(codes(report)).not.toContain("cpu-bottleneck");
    expect(codes(report)).not.toContain("cpu-overkill");
  });
});

describe("что заменить", () => {
  it("слабый блок питания: предлагает подходящий блок, а не другую видеокарту", () => {
    const build = fx.goodBuild({ psuId: fx.psu500old.id, gpuId: fx.gpuHuge.id, caseId: undefined });
    const fixes = suggestFixes(build, fx.testCatalog);
    const overloaded = fixes.find((f) => f.issue.code === "psu-overloaded");
    expect(overloaded).toBeDefined();
    expect(overloaded!.options.every((o) => o.kind === "psu")).toBe(true);
    expect(overloaded!.options.map((o) => o.part.id)).toContain(fx.psu750.id);
    expect(overloaded!.options.map((o) => o.part.id)).not.toContain(fx.psu500old.id);
  });

  it("кулер не влезает: предлагает кулер пониже и не предлагает вариантов с новыми проблемами", () => {
    const build = fx.goodBuild({ coolerId: fx.coolerTall.id });
    const fixes = suggestFixes(build, fx.testCatalog);
    const tall = fixes.find((f) => f.issue.code === "cooler-too-tall");
    expect(tall).toBeDefined();
    const ids = tall!.options.map((o) => o.part.id);
    expect(ids).toContain(fx.coolerAir.id);
    // Сама выбранная деталь заменой не бывает.
    expect(ids).not.toContain(fx.coolerTall.id);
    for (const option of tall!.options) {
      const after = analyzeBuild(option.build, fx.testCatalog).issues;
      expect(after.some((i) => i.severity === "error" && i.category !== "completeness")).toBe(false);
    }
  });

  it("сначала варианты, близкие по цене к текущей детали; разница в цене посчитана", () => {
    const cheap = { ...fx.coolerAir, id: "cooler-cheap", priceRub: 1000 };
    const close = { ...fx.coolerAir, id: "cooler-close", priceRub: 4800 };
    const tall = { ...fx.coolerTall, id: "cooler-tall-priced", priceRub: 5000 };
    const catalog = fx.createCustomMany({ cooler: [cheap, close, tall] });
    const fixes = suggestFixes(fx.goodBuild({ coolerId: tall.id }), catalog);
    const options = fixes.find((f) => f.issue.code === "cooler-too-tall")!.options;
    expect(options[0].part.id).toBe("cooler-close");
    expect(options[0].priceDiffRub).toBe(-200);
  });

  it("предупреждение не меняем на новую заботу в другом месте", () => {
    // Кулер впритык (предупреждение): вариант, который не справится с нагревом, не годится,
    // а такой же мощный, но пониже — годится.
    const snug = { ...fx.coolerAir, id: "cooler-snug", heightMm: 158, tdpRatingW: 300 };
    const weak = { ...fx.coolerAir, id: "cooler-weak", heightMm: 120, tdpRatingW: 50 };
    const good = { ...fx.coolerAir, id: "cooler-good", heightMm: 140, tdpRatingW: 300 };
    const catalog = fx.createCustomMany({ cooler: [snug, weak, good] });
    const fixes = suggestFixes(
      fx.goodBuild({ coolerId: snug.id, cpuId: fx.cpuHot.id, motherboardId: undefined }),
      catalog,
    );
    const tight = fixes.find((f) => f.issue.code === "cooler-height-tight");
    expect(tight).toBeDefined();
    expect(tight!.options.map((o) => o.part.id)).toContain("cooler-good");
    expect(tight!.options.map((o) => o.part.id)).not.toContain("cooler-weak");
    expect(tight!.options.every((o) => !o.hasNewWarnings)).toBe(true);
  });

  it("новое замечание там, где проблема уже есть, не мешает предложить замену", () => {
    // Блок питания уже помечен (видеокарта просит 850 Вт, а он 750 Вт). Процессор помощнее
    // нагрузит его ещё сильнее — это то же место, человеку и так предложат блок мощнее.
    const weakCpu = { ...fx.cpu65, id: "cpu-weak", gamingTier: 2 };
    const strongCpu = { ...fx.cpu65, id: "cpu-strong", gamingTier: 5, tdpW: 105, maxPowerW: 142 };
    const topGpu = { ...fx.gpuHuge, id: "gpu-top", gamingTier: 6 };
    const catalog = fx.createCustomMany({ cpu: [weakCpu, strongCpu], gpu: [topGpu] });
    const build = fx.goodBuild({ cpuId: weakCpu.id, gpuId: topGpu.id, caseId: undefined });
    const before = analyzeBuild(build, catalog).issues;
    expect(before.some((i) => i.category === "power" && i.severity === "warning")).toBe(true);

    const bottleneck = suggestFixes(build, catalog).find((f) => f.issue.code === "cpu-bottleneck");
    const option = bottleneck?.options.find((o) => o.part.id === strongCpu.id);
    expect(option).toBeDefined();
    expect(option!.hasNewWarnings).toBe(true);
  });

  it("если проблем нет — и замен нет", () => {
    expect(suggestFixes(fx.goodBuild(), fx.testCatalog)).toEqual([]);
  });
});
