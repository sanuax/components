"use client";
import { useMemo, useState } from "react";
import { catalog } from "@/catalog";
import { evaluateCandidates } from "@/engine";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { CandidateCard } from "./CandidateCard";
import { groupCandidates } from "./group-candidates";
import { partLabel } from "./part-label";

const RANK = { ok: 0, warn: 1, blocked: 2 } as const;
const MAX_QTY = 8;

/** Накопителей может быть несколько: сверху то, что уже добавлено, ниже — что ещё можно добавить. */
export function StorageStep() {
  const build = useBuildStore((s) => s.build);
  const { addStorage, setStorageQty, removeStorage } = useBuildStore.getState();
  const [showBlocked, setShowBlocked] = useState(false);

  const results = useMemo(
    () =>
      [...evaluateCandidates("storage", build, catalog)].sort(
        (a, b) => RANK[a.status] - RANK[b.status] || partLabel(a.part).localeCompare(partLabel(b.part), "ru"),
      ),
    [build],
  );
  const fitting = results.filter((r) => r.status !== "blocked");
  const nothingFits = fitting.length === 0;
  const visible = results.filter((r) => showBlocked || nothingFits || r.status !== "blocked");
  const hiddenCount = results.length - visible.length;
  // Группы по бренду: Kingston, Samsung, WD и т.д.
  const groups = groupCandidates("storage", visible);

  return (
    <div className="space-y-4">
      {build.storage.length > 0 && (
        <ul className="space-y-2">
          {build.storage.map((entry, index) => {
            const item = catalog.get("storage", entry.id);
            return (
              <li
                key={`${entry.id}-${index}`}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-accent bg-accent/5 px-3 py-2"
              >
                <span className="flex-1 text-sm font-medium">{item ? partLabel(item) : dict.wizard.ghost}</span>
                <span className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={dict.wizard.qtyLess}
                    onClick={() => setStorageQty(index, entry.qty - 1)}
                    disabled={entry.qty <= 1}
                    className="h-8 w-8 rounded-md bg-white/10 text-sm hover:bg-white/15 disabled:opacity-40"
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-sm tabular-nums">{entry.qty}</span>
                  <button
                    type="button"
                    aria-label={dict.wizard.qtyMore}
                    onClick={() => setStorageQty(index, entry.qty + 1)}
                    disabled={entry.qty >= MAX_QTY}
                    className="h-8 w-8 rounded-md bg-white/10 text-sm hover:bg-white/15 disabled:opacity-40"
                  >
                    +
                  </button>
                </span>
                <button type="button" onClick={() => removeStorage(index)} className="text-xs text-bad underline">
                  {dict.wizard.remove}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {nothingFits && <p className="rounded-lg bg-warn/10 px-3 py-2 text-xs text-warn">{dict.wizard.noneFit}</p>}
      <div className="space-y-4">
        {groups.map((group) => (
          <section key={group.key} className="space-y-2">
            {groups.length > 1 && (
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{group.label}</h3>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {group.items.map((r) => (
                <CandidateCard
                  key={r.part.id}
                  kind="storage"
                  result={r}
                  selected={false}
                  actionLabel={dict.wizard.add}
                  onSelect={() => addStorage(r.part.id)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
      {!nothingFits && (hiddenCount > 0 || showBlocked) && (
        <button type="button" onClick={() => setShowBlocked((v) => !v)} className="text-xs text-muted underline">
          {showBlocked ? dict.wizard.hideBlocked : `${dict.wizard.showBlocked} (${hiddenCount})`}
        </button>
      )}
      <p className="text-[11px] text-muted">{dict.wizard.priceNote}</p>
    </div>
  );
}
