"use client";
import { useId, type ReactNode } from "react";
import { GLOSSARY, type TermId } from "@/i18n/glossary";

/**
 * Слово с подсказкой: по нажатию (мышью, пальцем, Enter/Space) открывается объяснение,
 * закрывается Esc, кнопкой «Понятно» или нажатием вне окошка.
 * Используется нативный HTML popover: доступность и закрытие обеспечивает браузер.
 * Внутри только <span>: Term стоит внутри абзацев, а <div>/<p> в <p> — невалидный HTML
 * (React ломает гидрацию). Блочный вид даём классом block.
 */
export function Term({ id, children }: { id: TermId; children: ReactNode }) {
  const popoverId = useId();
  const entry = GLOSSARY[id];
  return (
    <>
      <button
        type="button"
        popoverTarget={popoverId}
        className="cursor-help rounded-sm underline decoration-dotted decoration-muted underline-offset-4 hover:decoration-accent focus-visible:outline-2 focus-visible:outline-accent"
      >
        {children}
      </button>
      <span
        id={popoverId}
        popover="auto"
        role="dialog"
        aria-label={entry.name}
        className="m-auto w-[min(24rem,calc(100vw-2rem))] text-left rounded-xl border border-line-strong bg-panel p-5 text-fg shadow-2xl backdrop:bg-black/50"
      >
        <span className="block text-sm font-semibold">{entry.name}</span>
        <span className="mt-2 block text-sm leading-relaxed text-muted">{entry.explain}</span>
        <button
          type="button"
          popoverTarget={popoverId}
          popoverTargetAction="hide"
          className="mt-4 rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium hover:bg-white/15"
        >
          Понятно
        </button>
      </span>
    </>
  );
}
