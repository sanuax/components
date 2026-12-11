"use client";
import { useEffect, useRef, useState } from "react";
import { dict } from "@/i18n";
import type { Clearance, SceneModel } from "@/viewer/scene";
import { Card } from "../ui";
import type { Viewer3D } from "./viewer3d";

type Status = "loading" | "ready" | "error";

const LEVEL_TONE: Record<Clearance["level"], string> = { ok: "text-muted", tight: "text-warn", over: "text-bad" };

/**
 * 3D-обзор сборки. Three.js подгружается отдельным куском только когда схема попала в поле зрения,
 * поэтому на первый показ страницы (и на телефоне) он не тормозит.
 */
export function PcViewer({ model }: { model: SceneModel }) {
  const box = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer3D | null>(null);
  const latest = useRef(model);
  const [status, setStatus] = useState<Status>("loading");

  // Запоминаем актуальную раскладку для вьюера, который может дозагрузиться позже.
  useEffect(() => {
    latest.current = model;
  });

  // Создаём вьюер, когда блок впервые виден; ставим на паузу, когда блок не виден или вкладка скрыта.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let cancelled = false;
    let inView = false;
    let pageVisible = document.visibilityState === "visible";
    let started = false;

    const sync = () => viewer.current?.setActive(inView && pageVisible);

    async function start() {
      if (started) return;
      started = true;
      try {
        const { createViewer } = await import("./viewer3d");
        if (cancelled || !el) return;
        const v = createViewer(el, { onContextLost: () => setStatus("error") });
        const canvas = el.querySelector("canvas");
        canvas?.setAttribute("tabindex", "0");
        canvas?.setAttribute("role", "img");
        viewer.current = v;
        v.update(latest.current);
        setLabel(el, latest.current);
        setStatus("ready");
        sync();
      } catch {
        if (!cancelled) setStatus("error");
      }
    }

    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) void start();
      sync();
    });
    io.observe(el);
    const onVisibility = () => {
      pageVisible = document.visibilityState === "visible";
      sync();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, []);

  useEffect(() => {
    viewer.current?.update(model);
    if (box.current) setLabel(box.current, model);
  }, [model]);

  const run = (fn: (v: Viewer3D) => void) => {
    if (viewer.current) fn(viewer.current);
  };

  return (
    <Card title={dict.viewer.title}>
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-line bg-field">
        <div ref={box} className="absolute inset-0" />
        {status === "loading" && <Overlay text={dict.viewer.loading} />}
        {status === "error" && <Overlay text={dict.viewer.noWebgl} />}
        {status === "ready" && model.empty && <Overlay text={dict.viewer.empty} subtle />}
      </div>

      {status === "ready" && (
        <div role="group" aria-label={dict.viewer.toolbar} className="mt-3 flex flex-wrap gap-1.5">
          <ToolButton onClick={() => run((v) => v.setView("side"))}>{dict.viewer.views.side}</ToolButton>
          <ToolButton onClick={() => run((v) => v.setView("front"))}>{dict.viewer.views.front}</ToolButton>
          <ToolButton onClick={() => run((v) => v.setView("top"))}>{dict.viewer.views.top}</ToolButton>
          <ToolButton onClick={() => run((v) => v.rotate(-0.3, 0))} label={dict.viewer.rotateLeft}>
            ⟲
          </ToolButton>
          <ToolButton onClick={() => run((v) => v.rotate(0.3, 0))} label={dict.viewer.rotateRight}>
            ⟳
          </ToolButton>
          <ToolButton onClick={() => run((v) => v.zoom(0.8))} label={dict.viewer.zoomIn}>
            +
          </ToolButton>
          <ToolButton onClick={() => run((v) => v.zoom(1.25))} label={dict.viewer.zoomOut}>
            −
          </ToolButton>
          <ToolButton onClick={() => run((v) => v.setView("default"))}>{dict.viewer.views.reset}</ToolButton>
        </div>
      )}

      {model.clearances.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {model.clearances.map((c) => (
            <li key={c.kind} className={LEVEL_TONE[c.level]}>
              {dict.viewer.clearance[c.kind](c.usedMm, c.maxMm, c.spareMm, c.level)}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 text-[11px] leading-relaxed text-muted">{dict.viewer.hint}</p>
      <details className="mt-2 text-[11px] text-muted">
        <summary className="cursor-pointer">{dict.viewer.legendTitle}</summary>
        <ul className="mt-1.5 space-y-1">
          {(["warn", "blocked", "intake", "exhaust", "limit"] as const).map((k) => (
            <li key={k}>{dict.viewer.legend[k]}</li>
          ))}
        </ul>
        <p className="mt-2">{dict.viewer.approx}</p>
      </details>
    </Card>
  );
}

function setLabel(el: HTMLElement, model: SceneModel) {
  const parts = model.items.filter((i) => i.shape === "box" && i.partId).length;
  const fans = model.items.filter((i) => i.role === "fan" || i.role === "radiator-fan").length;
  el.querySelector("canvas")?.setAttribute("aria-label", dict.viewer.label(parts, fans));
}

function Overlay({ text, subtle = false }: { text: string; subtle?: boolean }) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-xs text-muted ${
        subtle ? "" : "bg-field/80"
      }`}
    >
      {text}
    </div>
  );
}

function ToolButton({ onClick, children, label }: { onClick: () => void; children: React.ReactNode; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
    >
      {children}
    </button>
  );
}
