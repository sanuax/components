"use client";
import { useMemo } from "react";
import { catalog } from "@/catalog";
import { SINGLE_PART_FIELD, type SinglePartKind } from "@/domain/build-helpers";
import type { StepId } from "@/domain/steps";
import { evaluateCandidates } from "@/engine";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { CandidateCard } from "./CandidateCard";
import { RichText } from "./RichText";
import { StorageStep } from "./StorageStep";

/** Раскрытый шаг: что это за деталь, что сейчас выбрано, кнопка «Выбрать из списка» и «Дальше». */
export function StepPanel({
  step,
  onOpenSheet,
  onNext,
}: {
  step: StepId;
  onOpenSheet: () => void;
  onNext: (() => void) | undefined;
}) {
  const text = dict.steps[step];
  return (
    <div className="step-body space-y-4 px-4 pt-1 pb-4">
      <p className="text-sm leading-relaxed">
        <RichText text={text.what} />
      </p>
      {text.lookFor && (
        <p className="text-sm leading-relaxed text-muted">
          <RichText text={text.lookFor} />
        </p>
      )}
      {text.skippable && (
        <p className="rounded-xl bg-info/10 px-3 py-2 text-xs text-info">
          <RichText text={text.skippable} />
        </p>
      )}
      {step === "storage" ? <StorageStep /> : <Chosen kind={step} />}
      <div className="flex flex-wrap items-center gap-2">
        <OpenSheetButton step={step} onClick={onOpenSheet} />
        {step !== "storage" && <ClearButton kind={step} />}
        {onNext && (
          <button
            type="button"
            onClick={onNext}
            className="press ml-auto flex items-center gap-1.5 rounded-xl border border-accent/35 bg-accent/10 px-4 py-2 text-sm font-semibold text-accent transition-colors hover:border-accent/60 hover:bg-accent/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {dict.wizard.next}
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
              <path
                d="M9 6l6 6-6 6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

/** Выбранная деталь с её характеристиками и замечаниями. */
function Chosen({ kind }: { kind: SinglePartKind }) {
  const build = useBuildStore((s) => s.build);
  const selectedId = build[SINGLE_PART_FIELD[kind]];
  const result = useMemo(
    () => (selectedId ? evaluateCandidates(kind, build, catalog).find((r) => r.part.id === selectedId) : undefined),
    [kind, build, selectedId],
  );
  if (selectedId && !result) {
    return <p className="rounded-xl bg-warn/10 px-3 py-2 text-xs text-warn">{dict.wizard.ghost}</p>;
  }
  if (!result) return null;
  return <CandidateCard kind={kind} result={result} selected onSelect={() => {}} />;
}

function OpenSheetButton({ step, onClick }: { step: StepId; onClick: () => void }) {
  const build = useBuildStore((s) => s.build);
  const chosen = step === "storage" ? false : build[SINGLE_PART_FIELD[step]] !== undefined;
  const label =
    step === "storage" ? dict.wizard.sheet.addStorage : chosen ? dict.wizard.sheet.change : dict.wizard.sheet.open;
  // Пока ничего не выбрано, главная кнопка — яркая; когда выбрано — спокойная «Заменить».
  const style = chosen ? "bg-white/10 text-fg hover:bg-white/15" : "accent-grad text-bg hover:opacity-90";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      className={`press flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${style}`}
    >
      {label}
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
        <path
          d="M9 6l6 6-6 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function ClearButton({ kind }: { kind: SinglePartKind }) {
  const selected = useBuildStore((s) => s.build[SINGLE_PART_FIELD[kind]]);
  const setPart = useBuildStore((s) => s.setPart);
  if (selected === undefined) return null;
  return (
    <button
      type="button"
      onClick={() => setPart(kind, undefined)}
      className="rounded-xl px-3 py-2 text-xs text-muted hover:bg-white/5 hover:text-fg"
    >
      {dict.wizard.clear}
    </button>
  );
}
