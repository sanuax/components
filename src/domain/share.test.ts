import { describe, expect, it } from "vitest";
import * as fx from "@/engine/__tests__/fixtures";
import { decodeBuild, encodeBuild } from "./share";

const read = (raw: string, catalog = fx.testCatalog) => decodeBuild(raw, catalog);

describe("ссылка на сборку", () => {
  it("сборка переживает ссылку без потерь", () => {
    const build = fx.goodBuild();
    const shared = read(encodeBuild(build));
    expect(shared?.dropped).toBe(0);
    expect(shared?.build).toEqual(build);
  });

  it("в ссылке только выбранные детали — короткая строка", () => {
    const link = encodeBuild(fx.goodBuild());
    expect(link).not.toMatch(/[+/= ]/);
    expect(link.length).toBeLessThan(400);
  });

  it("детали, которой больше нет в каталоге, в сборку не попадает — и мы это считаем", () => {
    const shared = read(encodeBuild(fx.goodBuild({ gpuId: "ghost" })));
    expect(shared?.build.gpuId).toBeUndefined();
    expect(shared?.dropped).toBe(1);
  });

  it("испорченная ссылка — не повод падать и не повод стирать сборку", () => {
    expect(read("не-ссылка")).toBeUndefined();
    expect(read("")).toBeUndefined();
    expect(read(encodeBuild({ ramKits: 1, storage: [], fans: [], ambientC: 25 }))).toBeUndefined();
  });

  it("настройки из ссылки приводятся к разумным пределам", () => {
    const raw = encodeBuild({ ...fx.goodBuild(), ramKits: 100, ambientC: 999 });
    const shared = read(raw);
    expect(shared?.build.ramKits).toBe(4);
    expect(shared?.build.ambientC).toBe(45);
  });

  it("вентиляторы и накопители из ссылки сохраняются", () => {
    const shared = read(encodeBuild(fx.goodBuild()));
    expect(shared?.build.fans).toEqual(fx.goodBuild().fans);
    expect(shared?.build.storage).toEqual(fx.goodBuild().storage);
  });
});
