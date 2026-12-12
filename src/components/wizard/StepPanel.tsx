"use client";
import { useMemo, useState } from "react";
import { catalog } from "@/catalog";
import { SINGLE_PART_FIELD, type SinglePartKind } from "@/domain/build-helpers";
import type { StepId } from "@/domain/steps";
import { evaluateCandidates } from "@/engine";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { CandidateCard } from "./CandidateCard";
import { groupCandidates } from "./group-candidates";
import { partLabel } from "./part-label";
import { RichText } from "./RichText";
import { StorageStep } from "./StorageStep";

const RANK = { ok: 0, warn: 1, blocked: 2 } as const;

/** Содержимое открытого шага: пояснение, карточки деталей, кнопка «Дальше». */
export function StepPanel({
  step,
  onNext,
  onChoose,
}: {
  step: StepId;
  onNext: (() => void) | undefined;
  /** Вызывается при выборе детали: мастер фиксирует открытый шаг, чтобы он не «убегал» сам. */
  onChoose: () => void;
}) {
  const text = dict.steps[step];
  return (
    <div className="space-y-4 pt-1">
      <p className="text-sm leading-relaxed">
        <RichText text={text.what} />
      </p>
      {text.lookFor && (
        <p className="text-sm leading-relaxed text-muted">
          <RichText text={text.lookFor} />
        </p>
      )}
      {step === "storage" ? <StorageStep /> : <PartList kind={step} skippable={text.skippable} onChoose={onChoose} />}
      {onNext && (
        <button
          type="button"
          onClick={onNext}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-black hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {dict.wizard.next}
        </button>
      )}
    </div>
  );
}

function PartList({
  kind,
  skippable,
  onChoose,
}: {
  kind: SinglePartKind;
  skippable: string | undefined;
  onChoose: () => void;
}) {
  const build = useBuildStore((s) => s.build);
  const setPart = useBuildStore((s) => s.setPart);
  const [showBlocked, setShowBlocked] = useState(false);

  const selectedId = build[SINGLE_PART_FIELD[kind]];
  const results = useMemo(() => evaluateCandidates(kind, build, catalog), [kind, build]);
  const ghost = selectedId !== undefined && !catalog.get(kind, selectedId);

  const sorted = useMemo(
    () =>
      [...results].sort(
        (a, b) => RANK[a.status] - RANK[b.status] || partLabel(a.part).localeCompare(partLabel(b.part), "ru"),
      ),
    [results],
  );
  const fitting = sorted.filter((r) => r.status !== "blocked");
  const nothingFits = fitting.length === 0;
  // Выбранную деталь показываем всегда, даже если она «не подходит» к остальному.
  const visible = sorted.filter(
    (r) => showBlocked || nothingFits || r.status !== "blocked" || r.part.id === selectedId,
  );
  const hiddenCount = sorted.length - visible.length;
  // Группы по производителям: у видеокарт — NVIDIA/AMD/Intel, у остальных — бренд.
  const groups = groupCandidates(kind, visible);

  return (
    <div className="space-y-3">
      {skippable && (
        <p className="rounded-lg bg-info/10 px-3 py-2 text-xs text-info">
          <RichText text={skippable} />
        </p>
      )}
      {ghost && <p className="rounded-lg bg-warn/10 px-3 py-2 text-xs text-warn">{dict.wizard.ghost}</p>}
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
                  kind={kind}
                  result={r}
                  selected={r.part.id === selectedId}
                  onSelect={() => {
                    onChoose();
                    setPart(kind, r.part.id);
                  }}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 text-xs">
        {!nothingFits && (hiddenCount > 0 || showBlocked) && (
          <button type="button" onClick={() => setShowBlocked((v) => !v)} className="text-muted underline">
            {showBlocked ? dict.wizard.hideBlocked : `${dict.wizard.showBlocked} (${hiddenCount})`}
          </button>
        )}
        {selectedId !== undefined && (
          <button
            type="button"
            onClick={() => {
              onChoose();
              setPart(kind, undefined);
            }}
            className="text-muted underline"
          >
            {dict.wizard.clear}
          </button>
        )}
      </div>
      <p className="text-[11px] text-muted">{dict.wizard.priceNote}</p>
    </div>
  );
}
