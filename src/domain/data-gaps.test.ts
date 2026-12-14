import { describe, expect, it } from "vitest";
import type { Cooler } from "@/domain/types";
import { caseMesh, coolerAir, createCustom, goodBuild } from "@/engine/__tests__/fixtures";
import { dataGaps } from "./data-gaps";

// Башня из тестового каталога, собранная явно: так в объект можно добавлять
// и убирать необязательные поля, не споря с объединённым типом Cooler.
const tower = {
  brand: "T",
  model: "Tower 155",
  meta: coolerAir.meta,
  type: "air" as const,
  sockets: coolerAir.sockets,
  heightMm: 155,
};

describe("dataGaps", () => {
  it("в тестовой сборке не хватает слотов корпуса и зазора над памятью", () => {
    // caseMesh не указывает maxGpuSlots, coolerAir — ramClearanceMm, зато tdpRatingW есть.
    expect(dataGaps(goodBuild(), createCustom({}))).toEqual(["gpu-thickness", "ram-clearance"]);
  });

  it("если у корпуса есть число слотов — толщина проверена", () => {
    const catalog = createCustom({ case: { ...caseMesh, id: "case-slots", maxGpuSlots: 3 } });
    expect(dataGaps(goodBuild({ caseId: "case-slots" }), catalog)).not.toContain("gpu-thickness");
  });

  it("если у кулера указан зазор — память проверена", () => {
    const clear: Cooler = { ...tower, id: "cooler-clear", ramClearanceMm: 40 };
    const catalog = createCustom({ cooler: clear });
    expect(dataGaps(goodBuild({ coolerId: "cooler-clear" }), catalog)).not.toContain("ram-clearance");
  });

  it("если производитель не указал мощность кулера — проверка не сработала", () => {
    // Кулер без поля tdpRatingW — как будто производитель его не публикует.
    const noRating: Cooler = { ...tower, id: "cooler-norating" };
    const catalog = createCustom({ cooler: noRating });
    expect(dataGaps(goodBuild({ coolerId: "cooler-norating" }), catalog)).toContain("cooler-power");
  });

  it("без видеокарты и корпуса про толщину не сообщаем", () => {
    const gaps = dataGaps(goodBuild({ gpuId: undefined, caseId: undefined }), createCustom({}));
    expect(gaps).not.toContain("gpu-thickness");
  });
});
