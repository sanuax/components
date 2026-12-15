"use client";
import { catalog } from "@/catalog";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { partLabel } from "./part-label";

const MAX_QTY = 8;

/** Накопителей может быть несколько: здесь то, что уже добавлено, с количеством. Добавляют в панели выбора. */
export function StorageStep() {
  const storage = useBuildStore((s) => s.build.storage);
  const { setStorageQty, removeStorage } = useBuildStore.getState();
  if (storage.length === 0) return null;

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-field">
      {storage.map((entry, index) => {
        const item = catalog.get("storage", entry.id);
        return (
          <li
            key={`${entry.id}-${index}`}
            className="rise-in flex flex-wrap items-center gap-3 px-4 py-2.5 transition-colors hover:bg-white/[0.02]"
          >
            <span className="min-w-0 flex-1 text-sm font-medium">{item ? partLabel(item) : dict.wizard.ghost}</span>
            <span className="flex items-center gap-1">
              <button
                type="button"
                aria-label={dict.wizard.qtyLess}
                onClick={() => setStorageQty(index, entry.qty - 1)}
                disabled={entry.qty <= 1}
                className="press h-7 w-7 rounded-full bg-white/10 text-sm hover:bg-white/15 disabled:opacity-40"
              >
                −
              </button>
              <span className="w-6 text-center text-sm tabular-nums">{entry.qty}</span>
              <button
                type="button"
                aria-label={dict.wizard.qtyMore}
                onClick={() => setStorageQty(index, entry.qty + 1)}
                disabled={entry.qty >= MAX_QTY}
                className="press h-7 w-7 rounded-full bg-white/10 text-sm hover:bg-white/15 disabled:opacity-40"
              >
                +
              </button>
            </span>
            <button
              type="button"
              onClick={() => removeStorage(index)}
              className="rounded-lg px-2 py-1 text-xs text-bad hover:bg-bad/10"
            >
              {dict.wizard.remove}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
