import { describe, expect, it } from "vitest";
import { EMPTY_BUILD } from "@/domain/types";
import { evaluateCandidates, partStatuses, type CandidateKind } from "../candidates";
import * as fx from "./fixtures";

const byId = <K extends CandidateKind>(results: ReturnType<typeof evaluateCandidates<K>>, id: string) => {
  const found = results.find((r) => r.part.id === id);
  if (!found) throw new Error(`нет кандидата ${id}`);
  return found;
};
const codes = (r: { reasons: { code: string }[] }) => r.reasons.map((x) => x.code);

describe("evaluateCandidates", () => {
  it("процессор с другим сокетом не подходит, с тем же — подходит", () => {
    const results = evaluateCandidates("cpu", { ...EMPTY_BUILD, motherboardId: fx.mbAm5.id }, fx.testCatalog);
    expect(byId(results, fx.cpu65.id).status).toBe("ok");
    const hot = byId(results, fx.cpuHot.id);
    expect(hot.status).toBe("blocked");
    expect(codes(hot)).toContain("cpu-socket-mismatch");
  });

  it("слабый блок питания блокируется, а уже существующий конфликт сокетов не блокирует всех", () => {
    const build = fx.goodBuild({ cpuId: fx.cpuHot.id, psuId: undefined });
    const results = evaluateCandidates("psu", build, fx.testCatalog);
    const weak = byId(results, fx.psu500old.id);
    expect(weak.status).toBe("blocked");
    expect(codes(weak)).toContain("psu-overloaded");
    expect(weak.reasons[0].severity).toBe("error");
    expect(byId(results, fx.psu750.id).status).toBe("ok");
  });

  it("видеокарта: не влезает — блок, впритык — предупреждение", () => {
    const catalog = fx.createCustom({ gpu: { ...fx.gpuMid, id: "gpu-325", lengthMm: 325 } });
    const results = evaluateCandidates("gpu", fx.goodBuild({ gpuId: undefined }), catalog);
    expect(byId(results, fx.gpuHuge.id).status).toBe("blocked");
    expect(codes(byId(results, fx.gpuHuge.id))).toContain("gpu-too-long");
    const tight = byId(results, "gpu-325");
    expect(tight.status).toBe("warn");
    expect(codes(tight)).toContain("gpu-length-tight");
  });

  it("корпус со слабым продувом только предупреждает, но не блокируется", () => {
    const results = evaluateCandidates("case", fx.goodBuild({ caseId: undefined, fans: [] }), fx.testCatalog);
    const solid = byId(results, fx.caseSolid.id);
    expect(solid.status).toBe("warn");
    expect(codes(solid)).toContain("no-case-fans");
  });

  it("советы (info) не меняют статус: SFX-блок в ATX-корпусе — всё равно подходит", () => {
    const results = evaluateCandidates("psu", fx.goodBuild({ psuId: undefined }), fx.testCatalog);
    const sfx = byId(results, fx.psuSfx.id);
    expect(sfx.status).toBe("ok");
    expect(sfx.reasons).toEqual([]);
  });

  it("накопитель M.2 при заполненных слотах не подходит", () => {
    const build = fx.goodBuild({ storage: [{ id: fx.nvme.id, qty: 2 }] });
    const results = evaluateCandidates("storage", build, fx.testCatalog);
    const next = byId(results, fx.nvme.id);
    expect(next.status).toBe("blocked");
    expect(codes(next)).toContain("m2-slots-exceeded");
  });

  it("пустая сборка: «не выбрано» не считается проблемой — все процессоры подходят", () => {
    const results = evaluateCandidates("cpu", EMPTY_BUILD, fx.testCatalog);
    expect(results.every((r) => r.status === "ok" && r.reasons.length === 0)).toBe(true);
  });

  it("нет ни одной подходящей платы — все в списке и все с причиной", () => {
    const results = evaluateCandidates("motherboard", { ...EMPTY_BUILD, cpuId: fx.cpuHot.id }, fx.testCatalog);
    expect(results).toHaveLength(fx.testCatalog.list("motherboard").length);
    for (const r of results) {
      expect(r.status).toBe("blocked");
      expect(codes(r)).toContain("cpu-socket-mismatch");
    }
  });

  it("порядок результата — порядок каталога", () => {
    const results = evaluateCandidates("ram", EMPTY_BUILD, fx.testCatalog);
    expect(results.map((r) => r.part.id)).toEqual(fx.testCatalog.list("ram").map((r) => r.id));
  });

  it("устаревшие id в сборке не роняют оценку ни для одной категории", () => {
    const stale = {
      ...EMPTY_BUILD,
      cpuId: "ghost",
      motherboardId: "ghost",
      ramId: "ghost",
      gpuId: "ghost",
      psuId: "ghost",
      caseId: "ghost",
      coolerId: "ghost",
      storage: [{ id: "ghost", qty: 1 }],
      fans: [{ position: "front" as const, direction: "intake" as const, fanId: "ghost", count: 1 }],
    };
    for (const kind of ["cpu", "motherboard", "ram", "gpu", "psu", "case", "cooler", "storage"] as const) {
      expect(() => evaluateCandidates(kind, stale, fx.testCatalog)).not.toThrow();
    }
  });
});

describe("partStatuses — как выбранные детали выглядят среди остальных", () => {
  it("хорошая сборка — у всех выбранных деталей «подходит»", () => {
    const s = partStatuses(fx.goodBuild(), fx.testCatalog);
    expect(Object.values(s).every((v) => v === "ok")).toBe(true);
    expect(Object.keys(s).sort()).toEqual(["case", "cooler", "cpu", "gpu", "motherboard", "psu", "ram"]);
  });

  it("не выбранных деталей в результате нет", () => {
    expect(partStatuses({ ...fx.goodBuild(), gpuId: undefined }, fx.testCatalog)).not.toHaveProperty("gpu");
    expect(partStatuses(EMPTY_BUILD, fx.testCatalog)).toEqual({});
  });

  it("деталь, не влезающая в корпус, помечена «не подходит», остальные — нет", () => {
    const s = partStatuses(fx.goodBuild({ gpuId: fx.gpuHuge.id }), fx.testCatalog);
    expect(s.gpu).toBe("blocked");
    expect(s.cpu).toBe("ok");
  });

  it("устаревший id не падает и не попадает в результат", () => {
    const s = partStatuses(fx.goodBuild({ gpuId: "ghost" }), fx.testCatalog);
    expect(s).not.toHaveProperty("gpu");
  });
});

describe("уже выбранная деталь оценивается в сборке как есть", () => {
  it("выбранный корпус не теряет вентиляторы пользователя при оценке", () => {
    // У корпуса из фикстуры нет комплектных вентиляторов; вентиляторы пользователя закрывают продув.
    const result = byId(evaluateCandidates("case", fx.goodBuild(), fx.testCatalog), fx.caseMesh.id);
    expect(result.status).toBe("ok");
  });
  it("другой корпус при подстановке приносит свои (здесь — нулевые) комплектные вентиляторы", () => {
    const result = byId(evaluateCandidates("case", fx.goodBuild(), fx.testCatalog), fx.caseSolid.id);
    expect(codes(result)).toContain("no-case-fans");
  });
});
