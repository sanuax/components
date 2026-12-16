"use client";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { dict } from "@/i18n";

/**
 * Значок «i» возле цены: виден только у деталей, чья цена взята в зарубежном
 * магазине (в каталоге у них заполнено meta.priceShop). Подсказка появляется
 * сразу при наведении, по тапу — на телефоне. Рисуем её через портал в конец
 * документа: у карточек есть анимация с transform, и без портала «фиксированное»
 * позиционирование считалось бы от карточки, а не от экрана — подсказка
 * обрезалась бы краями на телефоне.
 */
export function PriceHint({ shop }: { shop?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const show = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const vw = document.documentElement.clientWidth;
      const top = r.top - 8;
      if (r.left + r.width / 2 > vw / 2) {
        setPos({ top, right: Math.max(8, vw - r.right) });
      } else {
        setPos({ top, left: Math.max(8, r.left) });
      }
    }
    setOpen(true);
  };

  if (!shop) return null;
  const text = dict.wizard.priceSourceHint(shop);
  const tooltip =
    open && pos
      ? createPortal(
          <span
            role="tooltip"
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              right: pos.right,
              transform: "translateY(-100%)",
              // На телефоне не шире экрана, на компьютере — обычная ширина.
              width: "min(288px, calc(100vw - 16px))",
            }}
            className="z-40 rounded-lg border border-line bg-panel px-3 py-2 text-left text-[11px] font-medium leading-snug text-fg shadow-xl"
          >
            {text}
          </span>,
          document.body,
        )
      : null;
  return (
    <span className="relative inline-flex">
      <button
        ref={btnRef}
        type="button"
        aria-label={text}
        onMouseEnter={show}
        onFocus={show}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
        // Не переключаем: на телефоне тап сначала проходит как mouseenter,
        // и переключатель тут же закрыл бы подсказку. Закрытие — тап в другое место.
        onClick={show}
        className="flex size-3.5 cursor-help items-center justify-center rounded-full border border-accent/40 bg-accent/15 text-[9px] font-semibold leading-none text-accent"
      >
        i
      </button>
      {tooltip}
    </span>
  );
}
