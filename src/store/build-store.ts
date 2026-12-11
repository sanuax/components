"use client";
/**
 * Состояние сборки в браузере (zustand). Сохраняется в localStorage,
 * чтобы сборка не терялась при перезагрузке страницы.
 */
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { catalog } from "@/catalog";
import { applyPart, stockFans, type SinglePartKind } from "@/domain/build-helpers";
import { EMPTY_BUILD, type Build, type FanGroup } from "@/domain/types";

interface BuildActions {
  setPart(kind: SinglePartKind, id: string | undefined): void;
  setRamKits(kits: number): void;
  addStorage(id: string): void;
  setStorageQty(index: number, qty: number): void;
  removeStorage(index: number): void;
  addFanGroup(group: FanGroup): void;
  updateFanGroup(index: number, patch: Partial<FanGroup>): void;
  removeFanGroup(index: number): void;
  resetFansToStock(): void;
  setRadiator(radiator: Build["radiator"]): void;
  setAmbient(c: number): void;
  reset(): void;
}

export type BuildStore = { build: Build } & BuildActions;

export const useBuildStore = create<BuildStore>()(
  persist(
    (set, get) => {
      const update = (fn: (b: Build) => Build) => set({ build: fn(get().build) });

      return {
        build: EMPTY_BUILD,

        setPart: (kind, id) => update((b) => applyPart(b, kind, id, catalog)),
        setRamKits: (kits) => update((b) => ({ ...b, ramKits: Math.max(1, Math.round(kits)) })),
        addStorage: (id) => update((b) => ({ ...b, storage: [...b.storage, { id, qty: 1 }] })),
        setStorageQty: (index, qty) =>
          update((b) => ({
            ...b,
            storage: b.storage.map((s, i) => (i === index ? { ...s, qty: Math.max(1, qty) } : s)),
          })),
        removeStorage: (index) => update((b) => ({ ...b, storage: b.storage.filter((_, i) => i !== index) })),
        addFanGroup: (group) => update((b) => ({ ...b, fans: [...b.fans, group] })),
        updateFanGroup: (index, patch) =>
          update((b) => ({ ...b, fans: b.fans.map((g, i) => (i === index ? { ...g, ...patch } : g)) })),
        removeFanGroup: (index) => update((b) => ({ ...b, fans: b.fans.filter((_, i) => i !== index) })),
        resetFansToStock: () => update((b) => ({ ...b, fans: stockFans(catalog.get("case", b.caseId)) })),
        setRadiator: (radiator) => update((b) => ({ ...b, radiator })),
        setAmbient: (c) => update((b) => ({ ...b, ambientC: c })),
        reset: () => set({ build: EMPTY_BUILD }),
      };
    },
    {
      name: "pc-build",
      version: 1,
      // Next.js рендерит страницу на сервере, где нет localStorage, —
      // подгружаем сохранённую сборку вручную после монтирования (см. useHydrateBuild).
      skipHydration: true,
      partialize: (s) => ({ build: s.build }),
    },
  ),
);
