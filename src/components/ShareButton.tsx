"use client";
import { useEffect, useRef, useState } from "react";
import { isEmptyBuild } from "@/domain/build-helpers";
import { encodeBuild } from "@/domain/share";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";

/**
 * «Поделиться сборкой»: собирает ссылку с текущей сборкой и копирует её.
 * Сборка хранится в браузере, поэтому без ссылки её никак не передать другому человеку.
 */
export function ShareButton() {
  const build = useBuildStore((s) => s.build);
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [link, setLink] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Клик мимо или Escape закрывают подсказку — как у обычного маленького окна.
  useEffect(() => {
    if (state === "idle") return;
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setState("idle");
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setState("idle");
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [state]);

  // Сообщение «скопировано» убираем само, но не раньше, чем человек его прочитает.
  useEffect(() => {
    if (state !== "copied") return;
    timer.current = setTimeout(() => setState("idle"), 3500);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [state]);

  const share = async () => {
    const url = new URL(window.location.href);
    // Оставляем адрес сайта и заменяем только параметры: работает и на GitHub Pages с подпапкой.
    url.search = `?build=${encodeBuild(build)}`;
    url.hash = "";
    setLink(url.toString());
    try {
      await navigator.clipboard.writeText(url.toString());
      setState("copied");
    } catch {
      // Браузер может запретить доступ к буферу — тогда показываем ссылку, чтобы скопировали вручную.
      setState("failed");
      setTimeout(() => input.current?.select(), 0);
    }
  };

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-label={dict.app.share}
        title={isEmptyBuild(build) ? dict.app.shareEmpty : dict.app.share}
        disabled={isEmptyBuild(build)}
        onClick={share}
        className="press flex h-10 items-center gap-2 rounded-xl border border-line px-2.5 text-muted transition-colors hover:border-accent/40 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-40 sm:px-3"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <path d="M9 17H7A5 5 0 0 1 7 7h2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path
            d="M15 7h2a5 5 0 1 1 0 10h-2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path d="M8 12h8" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
        <span className="hidden text-xs font-medium sm:inline">{dict.app.share}</span>
      </button>
      {state !== "idle" && (
        <div
          role={state === "copied" ? "status" : "dialog"}
          aria-label={state === "failed" ? dict.app.shareFailed : undefined}
          className="rise-in absolute top-full right-0 z-20 mt-2 w-64 rounded-xl border border-line bg-panel p-3 text-left text-xs leading-relaxed text-fg shadow-2xl shadow-black/50"
        >
          {state === "copied" ? (
            dict.app.shareCopied
          ) : (
            <>
              <p>{dict.app.shareFailed}</p>
              <input
                ref={input}
                readOnly
                value={link}
                autoFocus
                aria-label={dict.app.shareLinkLabel}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-2 w-full rounded-lg border border-line bg-field px-2 py-1.5 text-[11px] text-fg"
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
