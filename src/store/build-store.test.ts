import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_BUILD } from "@/domain/types";
import { useBuildStore } from "./build-store";

describe("накопители в сборке", () => {
  beforeEach(() => useBuildStore.setState({ build: EMPTY_BUILD }));

  it("количество накопителя не опускается ниже 1", () => {
    const { addStorage, setStorageQty } = useBuildStore.getState();
    addStorage("wd-black-sn770-1tb");
    setStorageQty(0, 0);
    expect(useBuildStore.getState().build.storage[0].qty).toBe(1);
    setStorageQty(0, -3);
    expect(useBuildStore.getState().build.storage[0].qty).toBe(1);
    setStorageQty(0, 3);
    expect(useBuildStore.getState().build.storage[0].qty).toBe(3);
  });

  it("«Убрать» удаляет именно выбранный накопитель", () => {
    const { addStorage, removeStorage } = useBuildStore.getState();
    addStorage("a");
    addStorage("b");
    removeStorage(0);
    expect(useBuildStore.getState().build.storage.map((s) => s.id)).toEqual(["b"]);
  });
});
