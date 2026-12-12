"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { dict } from "@/i18n";

/** Сколько длится закрытие (совпадает с transition в globals.css). */
const CLOSE_MS = 240;
/** Смахнуть вниз: достаточно протянуть на столько пикселей… */
const DISMISS_DISTANCE = 120;
/** …или быстро махнуть (пикселей в миллисекунду), даже коротко. */
const DISMISS_VELOCITY = 0.11;

/**
 * Выезжающая панель в духе iOS. Нативный <dialog>: браузер сам держит фокус внутри,
 * закрывает по Esc и делает страницу под панелью неактивной.
 * Наша часть — анимация появления/ухода и смахивание пальцем на телефоне.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  toolbar,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Поиск и переключатели под заголовком — не прокручиваются. */
  toolbar?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // present — содержимое в DOM (держим его, пока панель уезжает); shown — панель на экране.
  const [present, setPresent] = useState(false);
  const [shown, setShown] = useState(false);
  // Куда вернуть фокус после закрытия — на кнопку, которой открыли (если она ещё на странице).
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open) {
      if (!el.open) {
        returnTo.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        el.showModal();
      }
      let inner = 0;
      // Сначала рисуем содержимое в «спрятанном» положении, потом на следующем кадре запускаем выезд.
      const outer = requestAnimationFrame(() => {
        setPresent(true);
        inner = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
      });
      return () => {
        cancelAnimationFrame(outer);
        cancelAnimationFrame(inner);
      };
    }
    if (!el.open) return;
    const hide = requestAnimationFrame(() => setShown(false));
    const done = setTimeout(() => {
      el.close();
      setPresent(false);
      if (panel.current) panel.current.style.transform = "";
      if (returnTo.current?.isConnected) returnTo.current.focus({ preventScroll: true });
      returnTo.current = null;
    }, CLOSE_MS);
    return () => {
      cancelAnimationFrame(hide);
      clearTimeout(done);
    };
  }, [open]);

  // --- Смахивание вниз за «ручку» (только на телефоне, где панель выезжает снизу) ---------
  const drag = useRef<{ y: number; time: number; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (drag.current || !window.matchMedia("(max-width: 639px)").matches) return; // второй палец не перехватывает
    if ((e.target as HTMLElement).closest("button")) return;
    drag.current = { y: e.clientY, time: performance.now(), id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    panel.current?.setAttribute("data-dragging", "");
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id || !panel.current) return;
    const dy = e.clientY - d.y;
    // Вверх панель не «упирается в стену», а тянется туго — как в iOS.
    const offset = dy > 0 ? dy : -Math.sqrt(-dy) * 2;
    panel.current.style.transform = `translateY(${offset}px)`;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id || !panel.current) return;
    drag.current = null;
    const dy = e.clientY - d.y;
    const velocity = dy / Math.max(1, performance.now() - d.time);
    panel.current.removeAttribute("data-dragging");
    if (dy > DISMISS_DISTANCE || (dy > 10 && velocity > DISMISS_VELOCITY)) {
      // уезжаем из текущего положения, а не прыгаем обратно
      panel.current.style.transform = "translateY(100%)";
      onClose();
    } else {
      panel.current.style.transform = "";
    }
  };

  return (
    <dialog
      ref={dialog}
      className="sheet"
      data-state={shown ? "open" : "closed"}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // Esc: закрываем сами, с анимацией
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // нажатие на затемнённый фон вокруг панели
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={panel} className="sheet-panel">
        {present && (
          <>
            <header
              className="shrink-0 touch-none px-5 pt-2 pb-3 select-none sm:touch-auto sm:pt-5"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line-strong sm:hidden" />
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 id={titleId} className="text-lg font-semibold tracking-tight">
                    {title}
                  </h2>
                  {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={dict.wizard.sheet.close}
                  className="press flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-muted hover:bg-white/15 hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
                    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            </header>
            {toolbar && <div className="shrink-0 space-y-3 px-5 pb-3">{toolbar}</div>}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line px-5 pt-4 pb-6">
              {children}
            </div>
            {footer && (
              <footer className="shrink-0 border-t border-line px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {footer}
              </footer>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
