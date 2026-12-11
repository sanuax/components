"use client";
import { useMemo, useState } from "react";
import { catalog } from "@/catalog";
import { SINGLE_PART_FIELD } from "@/domain/build-helpers";
import { STEP_ORDER, stepState, type StepId } from "@/domain/steps";
import { evaluateCandidates } from "@/engine";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { partLabel } from "./part-label";
import { StepPanel } from "./StepPanel";

/** Пошаговый мастер: открыт один шаг, остальные свёрнуты и показывают выбор и состояние. */
export function Wizard() {
  const build = useBuildStore((s) => s.build);
  const [picked, setPicked] = useState<StepId | undefined>();

  const states = useMemo(
    () => Object.fromEntries(STEP_ORDER.map((id) => [id, stepState(id, build, catalog)])),
    [build],
  );
  // Есть ли замечание именно к выбранной детали: смотрим, как она выглядит среди кандидатов.
  const warned = useMemo(() => {
    const out: Partial<Record<StepId, boolean>> = {};
    for (const id of STEP_ORDER) {
      if (id === "storage") continue;
      const partId = build[SINGLE_PART_FIELD[id]];
      if (!partId) continue;
      const own = evaluateCandidates(id, build, catalog).find((r) => r.part.id === partId);
      out[id] = own !== undefined && own.status !== "ok";
    }
    return out;
  }, [build]);

  const open: StepId = picked ?? STEP_ORDER.find((id) => states[id] === "todo") ?? "storage";

  return (
    <ol className="space-y-3">
      {STEP_ORDER.map((id, index) => {
        const isOpen = id === open;
        const state = states[id];
        const kind = id === "storage" ? undefined : id;
        const part = kind ? catalog.get(kind, build[SINGLE_PART_FIELD[kind]]) : undefined;
        const warn = warned[id] === true;
        const next = STEP_ORDER[index + 1];
        const icon = warn ? "⚠" : state === "done" ? "✓" : "—";
        const iconTone = warn ? "text-warn" : state === "done" ? "text-good" : "text-muted";
        return (
          <li key={id} className="rounded-xl border border-line bg-panel">
            <h2>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setPicked(id)}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-accent"
              >
                <span
                  aria-label={
                    warn ? dict.wizard.stepWarn : state === "done" ? dict.wizard.stepDone : dict.wizard.stepTodo
                  }
                  className={`w-5 text-center text-sm font-semibold ${iconTone}`}
                >
                  {icon}
                </span>
                <span className="text-sm font-semibold">
                  {index + 1}. {dict.steps[id].title}
                </span>
                <span className="ml-auto min-w-0 truncate text-xs text-muted">
                  {part ? partLabel(part) : state === "skippable" ? dict.wizard.stepSkip : ""}
                </span>
              </button>
            </h2>
            {isOpen && (
              <div className="px-4 pb-4">
                <StepPanel step={id} onNext={next ? () => setPicked(next) : undefined} onChoose={() => setPicked(id)} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
