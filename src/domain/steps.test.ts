import { describe, expect, it } from "vitest";
import { analyzeBuild } from "@/engine";
import * as fx from "@/engine/__tests__/fixtures";
import { EMPTY_BUILD } from "./types";
import { buildProgress, MISSING_PART_CODES, STEP_ORDER, stepState } from "./steps";

const state = (id: (typeof STEP_ORDER)[number], overrides: Parameters<typeof fx.goodBuild>[0] = {}) =>
  stepState(id, { ...EMPTY_BUILD, ...overrides }, fx.testCatalog);

describe("порядок шагов", () => {
  it("восемь шагов в привычном для сборщиков порядке", () => {
    expect(STEP_ORDER).toEqual(["cpu", "motherboard", "ram", "gpu", "cooler", "psu", "case", "storage"]);
  });
});

describe("состояние шага", () => {
  it("пустая сборка — все шаги не пройдены, осталось 8", () => {
    for (const id of STEP_ORDER) expect(state(id)).toBe("todo");
    expect(buildProgress(EMPTY_BUILD, fx.testCatalog)).toEqual({ done: 0, total: 8, remaining: [...STEP_ORDER] });
  });

  it("выбранная деталь — шаг пройден", () => {
    expect(state("cpu", { cpuId: fx.cpu65.id })).toBe("done");
  });

  it("видеокарту можно пропустить, если у процессора есть встроенная графика", () => {
    expect(state("gpu", { cpuId: fx.cpu65.id })).toBe("skippable");
    expect(state("gpu", { cpuId: fx.cpuHot.id })).toBe("todo");
    expect(buildProgress({ ...EMPTY_BUILD, cpuId: fx.cpu65.id }, fx.testCatalog).remaining).not.toContain("gpu");
  });

  it("кулер можно пропустить, если у процессора есть свой в коробке", () => {
    expect(state("cooler", { cpuId: fx.cpu65.id })).toBe("skippable");
    expect(state("cooler", { cpuId: fx.cpuHot.id })).toBe("todo");
  });

  it("устаревший id (детали уже нет в каталоге) — шаг не пройден", () => {
    expect(state("cpu", { cpuId: "ghost" })).toBe("todo");
  });

  it("накопители пройдены, когда добавлен хотя бы один", () => {
    expect(state("storage", { storage: [{ id: fx.nvme.id, qty: 1 }] })).toBe("done");
  });

  it("законченная сборка — осталось ноль", () => {
    expect(buildProgress(fx.goodBuild(), fx.testCatalog)).toEqual({ done: 8, total: 8, remaining: [] });
  });

  it("done + remaining всегда равно total", () => {
    const p = buildProgress({ ...EMPTY_BUILD, cpuId: fx.cpu65.id, psuId: "ghost" }, fx.testCatalog);
    expect(p.done + p.remaining.length).toBe(p.total);
  });
});

describe("коды «деталь не выбрана»", () => {
  it("совпадают с тем, что движок сообщает для пустой сборки (без радиатора)", () => {
    const reported = analyzeBuild(EMPTY_BUILD, fx.testCatalog)
      .issues.map((i) => i.code)
      .filter((c) => c.startsWith("missing-"));
    for (const code of reported) expect(MISSING_PART_CODES).toContain(code);
    expect(MISSING_PART_CODES).not.toContain("missing-radiator-position");
  });
});
