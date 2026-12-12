import { describe, expect, it } from "vitest";
import { STEP_ORDER } from "@/domain/steps";
import { ISSUE_CODES } from "@/engine";
import { isTermId } from "./glossary";
import { dict, issueText } from "./index";
import { jargonIn } from "./jargon";
import { richTermIds } from "./rich";

/** Реалистичные значения для всех параметров, которые движок кладёт в проблемы. */
const PARAMS = {
  position: "front",
  size: 240,
  kind: "cpu",
  id: "ghost",
  cpuSocket: "AM5",
  mbSocket: "LGA1700",
  cpu: "Ryzen 5",
  ramType: "DDR5",
  mbType: "DDR4",
  modules: 4,
  slots: 2,
  totalGb: 128,
  maxGb: 96,
  formFactor: "ITX",
  supported: "ATX, mATX",
  gpuMm: 304,
  ramMm: 44,
  clearanceMm: 40,
  gpuSlots: 3.5,
  maxSlots: 2.5,
  cpuTier: 2,
  gpuTier: 5,
  maxMm: 300,
  spareMm: 5,
  cooler: "Tower",
  socket: "AM5",
  coolerMm: 165,
  psuFormFactor: "SFX",
  psuMm: 200,
  count: 3,
  ports: 2,
  peakW: 600,
  psuW: 500,
  recommendedW: 750,
  loadPct: 90,
  gpuRecW: 750,
  transientW: 700,
  need: 3,
  have: 2,
  pins: 3,
  deltaTC: 12,
  throughputCfm: 90,
  requiredCfm: 120,
  coolerW: 150,
  cpuW: 250,
};
const CONNECTORS = ["12V-2x6", "PCIe 8-pin"];

function allTexts(code: (typeof ISSUE_CODES)[number], connector: string) {
  const t = issueText({ code, severity: "info", category: "completeness", params: { ...PARAMS, connector } });
  return { t, strings: [t.title, t.why, t.fix].filter((s): s is string => Boolean(s)) };
}

describe("тексты проблем", () => {
  it.each(ISSUE_CODES)("%s — понятный текст без жаргона и с существующими подсказками", (code) => {
    for (const connector of CONNECTORS) {
      const { t, strings } = allTexts(code, connector);
      expect(t.title.length).toBeGreaterThan(0);
      for (const s of strings) {
        expect(jargonIn(s), `${code}: ${s}`).toEqual([]);
        for (const id of richTermIds(s)) expect(isTermId(id), `${code}: термин ${id}`).toBe(true);
        expect(s).not.toMatch(/undefined|NaN|\[object/);
      }
    }
  });

  it("настоящие проблемы (не «не выбрано») объясняют, чем это грозит и что делать", () => {
    const real = ISSUE_CODES.filter((c) => !c.startsWith("missing-") && c !== "unknown-part");
    for (const code of real) {
      const { t } = allTexts(code, "12V-2x6");
      expect(t.why, `${code}: нет «чем грозит»`).toBeTruthy();
      expect(t.fix, `${code}: нет «что делать»`).toBeTruthy();
    }
  });
});

describe("тексты шагов", () => {
  it.each(STEP_ORDER)("%s — заголовок, объяснение, подсказки существуют, жаргона нет", (id) => {
    const step = dict.steps[id];
    expect(step.title.length).toBeGreaterThan(0);
    expect(step.what.length).toBeGreaterThan(20);
    for (const s of [step.what, step.lookFor, step.skippable].filter((x): x is string => Boolean(x))) {
      expect(jargonIn(s), `${id}: ${s}`).toEqual([]);
      for (const term of richTermIds(s)) expect(isTermId(term), `${id}: термин ${term}`).toBe(true);
    }
  });

  it("пропускать можно только видеокарту и кулер", () => {
    const skippable = STEP_ORDER.filter((id) => dict.steps[id].skippable);
    expect(skippable).toEqual(["gpu", "cooler"]);
  });
});

describe("итог светофором и метки", () => {
  it("метки важности простыми словами", () => {
    expect(dict.severity).toEqual({ error: "Не заработает", warning: "Лучше исправить", info: "Совет" });
  });

  it("тексты вердиктов", () => {
    expect(dict.summary.ok).toBe("Всё подходит друг другу");
    expect(dict.summary.warnings).toBe("Будет работать, но есть что улучшить");
    expect(dict.summary.errors).toBe("Так собрать нельзя — детали не подходят друг к другу");
    expect(dict.summary.incomplete(3, 8)).toBe("Выбрано 3 из 8 деталей");
  });
});

describe("тексты 3D-обзора", () => {
  const levels = ["ok", "tight", "over"] as const;
  it("без жаргона и без «undefined», запас и предел названы числами", () => {
    const v = dict.viewer;
    const texts: string[] = [
      v.title,
      v.hint,
      v.empty,
      v.approx,
      v.loading,
      v.noWebgl,
      ...Object.values(v.views),
      ...Object.values(v.legend),
      ...Object.values(v.toggles),
      ...Object.values(v.toggleTitles),
      ...Object.values(v.status),
      v.toolbar,
      v.togglesLabel,
      v.zoomIn,
      v.zoomOut,
      v.rotateLeft,
      v.rotateRight,
      v.snapshot,
      v.fullscreen,
      v.exitFullscreen,
      v.partsTitle,
      v.fanGroup,
      v.edit,
      v.selectHint,
      v.legendTitle,
      v.label(10, 3),
    ];
    for (const kind of ["gpu", "cooler", "psu"] as const)
      for (const level of levels) texts.push(v.clearance[kind](300, 330, 30, level));
    for (const t of texts) {
      expect(jargonIn(t), t).toEqual([]);
      expect(t).not.toMatch(/undefined|NaN|\[object/);
    }
  });
  it("у каждой кнопки-переключателя есть пояснение для включённого и выключенного вида", () => {
    const t = dict.viewer.toggleTitles;
    for (const key of ["panel", "case", "airflow", "explode"])
      expect(t[`${key}On` as keyof typeof t] && t[`${key}Off` as keyof typeof t], key).toBeTruthy();
  });
  it("«не влезает» и «впритык» говорят именно об этом", () => {
    expect(dict.viewer.clearance.gpu(360, 330, -30, "over")).toContain("не влезает");
    expect(dict.viewer.clearance.gpu(325, 330, 5, "tight")).toContain("впритык");
  });
});
