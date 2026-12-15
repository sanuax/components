"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { catalog } from "@/catalog";
import { SINGLE_PART_FIELD } from "@/domain/build-helpers";
import { STEP_ORDER, stepState, type StepId } from "@/domain/steps";
import type { StepMarks } from "@/engine";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { Chevron, PickerList, PickerToolbar, usePicker } from "./PartPicker";
import { partLabel } from "./part-label";
import { formatPriceRub } from "./price";
import { PriceHint } from "./PriceHint";
import { Sheet } from "./Sheet";
import { StepPanel } from "./StepPanel";

/** Какая панель выбора открыта. Шаг помним и после закрытия — пока панель уезжает, в ней то же содержимое. */
export type SheetState = { step: StepId; open: boolean } | null;

/**
 * Пошаговый мастер. Каждый шаг — строка: нажал — раскрылся, нажал ещё раз — свернулся.
 * Сами детали выбираются в выезжающей панели, поэтому длинных списков на странице нет.
 */
export function Wizard({
  marks,
  openStep,
  onOpenStep,
  sheet,
  onSheet,
  ready,
}: {
  /** Важность замечания у каждого шага: значок «!» ставится только там, где деталь можно заменить. */
  marks: StepMarks;
  /** Раскрытый шаг; null — все свёрнуты; undefined — первый невыбранный. */
  openStep: StepId | null | undefined;
  onOpenStep: (id: StepId | null) => void;
  sheet: SheetState;
  onSheet: (sheet: SheetState) => void;
  /** Сборка загружена: можно показать шаги с мягким появлением по очереди. */
  ready: boolean;
}) {
  const build = useBuildStore((s) => s.build);
  const states = useMemo(
    () => Object.fromEntries(STEP_ORDER.map((id) => [id, stepState(id, build, catalog)])),
    [build],
  );
  const open = openStep === undefined ? (STEP_ORDER.find((id) => states[id] === "todo") ?? null) : openStep;

  // --- Плавное сворачивание ----------------------------------------------------------------
  // Свёрнутый шаг оставляем в дереве, пока его высота плавно уменьшается (см. .step-slot).
  // Анимируем только закрытие в «ничего»: при переходе на другой шаг старую панель убираем сразу,
  // иначе замер прокрутки выше (holdInPlace) видит ещё развёрнутый старый шаг и страница прыгает.
  const [leaving, setLeaving] = useState<StepId | null>(null);
  // Снимаем панель после анимации. В таймере, а не сразу: React не любит setState прямо в эффекте,
  // да и панель должна успеть доиграть закрытие.
  useEffect(() => {
    if (leaving === null) return;
    // Чуть больше самой анимации (220 мс): панель не должна пропасть на середине.
    const timer = setTimeout(() => setLeaving(null), 280);
    return () => clearTimeout(timer);
  }, [leaving]);

  // --- Страница не «прыгает» ----------------------------------------------------------------
  // Когда выше сворачивается раскрытый шаг, всё ниже съезжает вверх. Запоминаем, где был заголовок,
  // по которому нажали, и после перерисовки возвращаем его на то же место экрана.
  const headers = useRef(new Map<StepId, HTMLElement>());
  const anchor = useRef<{ id: StepId; top: number } | null>(null);
  const holdInPlace = (id: StepId) => {
    const el = headers.current.get(id);
    if (el) anchor.current = { id, top: el.getBoundingClientRect().top };
  };
  useLayoutEffect(() => {
    const a = anchor.current;
    if (!a) return;
    anchor.current = null;
    const el = headers.current.get(a.id);
    if (!el) return;
    const shift = el.getBoundingClientRect().top - a.top;
    if (Math.abs(shift) > 1) window.scrollBy(0, shift);
  });

  const toggle = (id: StepId) => {
    holdInPlace(id);
    if (open === id) {
      // Закрываем: панель остаётся в дереве, пока её высота плавно уменьшается.
      setLeaving(id);
      onOpenStep(null);
      return;
    }
    setLeaving(null);
    onOpenStep(id);
  };
  const goNext = (from: StepId) => {
    const next = STEP_ORDER[STEP_ORDER.indexOf(from) + 1];
    if (!next) return;
    holdInPlace(from);
    setLeaving(null);
    onOpenStep(next);
  };

  return (
    <>
      <ol className="space-y-2">
        {STEP_ORDER.map((id, index) => {
          const isOpen = id === open;
          const visible = isOpen || leaving === id;
          const state = states[id];
          const kind = id === "storage" ? undefined : id;
          const part = kind ? catalog.get(kind, build[SINGLE_PART_FIELD[kind]]) : undefined;
          const storageCount = id === "storage" ? build.storage.reduce((n, s) => n + s.qty, 0) : 0;
          const mark = marks[id];
          const done = state === "done";
          const tone = mark === "error" ? "error" : mark === "warning" ? "warn" : done ? "done" : "todo";
          return (
            <li
              key={id}
              id={`step-${id}`}
              style={ready ? { animationDelay: `${index * 25}ms` } : undefined}
              className={`scroll-mt-4 rounded-2xl border bg-panel transition-colors duration-200 ${
                isOpen ? "border-line-strong" : "border-line hover:border-line-strong"
              } ${ready ? "rise-in" : ""}`}
            >
              <h2>
                <button
                  ref={(el) => {
                    if (el) headers.current.set(id, el);
                    else headers.current.delete(id);
                  }}
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggle(id)}
                  className="group flex w-full items-center gap-3 rounded-2xl px-4 py-3.5 text-left hover:bg-white/[0.02] focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <StepMark
                    tone={tone}
                    number={index + 1}
                    label={
                      mark === "error"
                        ? dict.wizard.stepError
                        : mark === "warning"
                          ? dict.wizard.stepWarn
                          : done
                            ? dict.wizard.stepDone
                            : dict.wizard.stepTodo
                    }
                  />
                  {/* На телефоне название детали уходит на вторую строку целиком — обрезать его некуда. */}
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-3">
                    <span className="shrink-0 text-sm font-semibold">{dict.steps[id].title}</span>
                    <span className="min-w-0 text-xs text-muted sm:ml-auto sm:truncate sm:text-right">
                      {part
                        ? partLabel(part)
                        : storageCount > 0
                          ? dict.wizard.storageCount(storageCount)
                          : state === "skippable"
                            ? dict.wizard.stepSkip
                            : ""}
                    </span>
                  </span>
                  {part?.priceRub !== undefined && (
                    <span className="hidden shrink-0 items-center gap-1 text-xs text-muted tabular-nums sm:inline-flex">
                      <PriceHint shop={part.meta?.priceShop} />
                      {formatPriceRub(part.priceRub)}
                    </span>
                  )}
                  <Chevron open={isOpen} className="text-muted group-hover:text-fg" />
                </button>
              </h2>
              {visible && (
                <div className="step-slot" data-open={isOpen || undefined} inert={!isOpen} aria-hidden={!isOpen}>
                  <div className="step-slot-inner">
                    <StepPanel
                      step={id}
                      onOpenSheet={() => onSheet({ step: id, open: true })}
                      onNext={STEP_ORDER[index + 1] ? () => goNext(id) : undefined}
                    />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {sheet && (
        <PickerSheet
          key={sheet.step}
          step={sheet.step}
          open={sheet.open}
          onClose={() => onSheet({ step: sheet.step, open: false })}
          onPicked={() => {
            onSheet({ step: sheet.step, open: false });
            goNext(sheet.step);
          }}
        />
      )}
    </>
  );
}

/** Кружок слева от шага: номер, галочка или «!» (жёлтый — замечание, красный — ошибка). */
function StepMark({
  tone,
  number,
  label,
}: {
  tone: "todo" | "done" | "warn" | "error";
  number: number;
  label: string;
}) {
  const style =
    tone === "done"
      ? "bg-good/15 text-good"
      : tone === "error"
        ? "bg-bad/15 text-bad"
        : tone === "warn"
          ? "bg-warn/15 text-warn"
          : "bg-white/[0.06] text-muted";
  return (
    <span
      aria-label={label}
      title={label}
      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors duration-200 ${style}`}
    >
      {tone === "done" ? (
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden>
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : tone === "warn" || tone === "error" ? (
        "!"
      ) : (
        number
      )}
    </span>
  );
}

/** Выезжающая панель со списком деталей одного шага. */
function PickerSheet({
  step,
  open,
  onClose,
  onPicked,
}: {
  step: StepId;
  open: boolean;
  onClose: () => void;
  onPicked: () => void;
}) {
  const picker = usePicker(step);
  // Каждое открытие — с чистого листа: без старого поиска.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) picker.reset();
  }
  const storage = step === "storage";
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={dict.steps[step].title}
      subtitle={dict.wizard.sheet.count(picker.counts.total, picker.counts.fitting)}
      toolbar={
        <PickerToolbar
          query={picker.query}
          onQuery={picker.setQuery}
          fitOnly={picker.fitOnly}
          onFitOnly={picker.setFitOnly}
          counts={picker.counts}
        />
      }
      footer={
        storage ? (
          <button
            type="button"
            onClick={onClose}
            className="press w-full rounded-xl accent-grad py-2.5 text-sm font-semibold text-bg hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {dict.wizard.sheet.done}
          </button>
        ) : undefined
      }
    >
      <PickerList kind={step} picker={picker} onPicked={onPicked} />
    </Sheet>
  );
}
