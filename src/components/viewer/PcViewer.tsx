"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { catalog } from "@/catalog";
import type { StepId } from "@/domain/steps";
import type { CandidateStatus } from "@/engine";
import { dict } from "@/i18n";
import type { Clearance, SceneGroup, SceneModel } from "@/viewer/scene";
import { Card } from "../ui";
import { partLabel } from "../wizard/part-label";
import type { HoverInfo, Viewer3D, ViewState } from "./viewer3d";

type Status = "loading" | "ready" | "error";

const LEVEL_TONE: Record<Clearance["level"], string> = { ok: "text-muted", tight: "text-warn", over: "text-bad" };
const STATUS_TONE: Record<CandidateStatus, string> = { ok: "", warn: "text-warn", blocked: "text-bad" };
const ORDER: SceneGroup[] = ["case", "motherboard", "cpu", "cooler", "ram", "gpu", "psu", "storage", "fan"];
const INITIAL: ViewState = { caseVisible: true, doorOpen: true, airflow: true, exploded: false };

interface GroupInfo {
  group: SceneGroup;
  title: string;
  names: string;
  status: CandidateStatus;
}

const groupTitle = (group: SceneGroup) => (group === "fan" ? dict.viewer.fanGroup : dict.steps[group as StepId].title);

/** Какие категории деталей есть на схеме, как они называются и как выглядят среди остальных. */
function describeGroups(model: SceneModel): GroupInfo[] {
  const out: GroupInfo[] = [];
  for (const group of ORDER) {
    const items = model.items.filter((i) => i.group === group && i.partId && !i.ghost);
    if (items.length === 0) continue;
    const ids = [...new Set(items.map((i) => i.partId as string))];
    const names = ids
      .map((id) => catalog.get(group, id))
      .filter((part): part is NonNullable<typeof part> => Boolean(part))
      .map((part) => partLabel(part as { brand: string; model: string }));
    const status = items.some((i) => i.status === "blocked")
      ? "blocked"
      : items.some((i) => i.status === "warn")
        ? "warn"
        : "ok";
    out.push({ group, title: groupTitle(group), names: names.join(", "), status });
  }
  return out;
}

/**
 * 3D-обзор сборки. Three.js подгружается отдельным куском только когда схема попала в поле зрения,
 * поэтому на первый показ страницы (и на телефоне) он не тормозит.
 */
export function PcViewer({ model, onEdit }: { model: SceneModel; onEdit: (step: StepId) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const fsRoot = useRef<HTMLDivElement>(null);
  const viewer = useRef<Viewer3D | null>(null);
  const latest = useRef({ model, view: INITIAL });
  const [status, setStatus] = useState<Status>("loading");
  const [view, setView] = useState<ViewState>(INITIAL);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [selected, setSelected] = useState<SceneGroup | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);

  const groups = useMemo(() => describeGroups(model), [model]);
  const hovered = hover ? groups.find((g) => g.group === hover.group) : undefined;
  const chosen = selected ? groups.find((g) => g.group === selected) : undefined;

  // Запоминаем актуальные данные для вьюера, который может дозагрузиться позже.
  useEffect(() => {
    latest.current = { model, view };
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
        const v = createViewer(el, {
          onContextLost: () => setStatus("error"),
          onHover: setHover,
          onSelect: (group) => setSelected((current) => (group === current ? null : group)),
        });
        const canvas = el.querySelector("canvas");
        canvas?.setAttribute("tabindex", "0");
        canvas?.setAttribute("role", "img");
        viewer.current = v;
        v.setState(latest.current.view);
        v.update(latest.current.model);
        setCanFullscreen(Boolean(document.fullscreenEnabled));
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
    const onFullscreen = () => setFullscreen(document.fullscreenElement === fsRoot.current);
    document.addEventListener("fullscreenchange", onFullscreen);

    return () => {
      cancelled = true;
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      viewer.current?.dispose();
      viewer.current = null;
    };
  }, []);

  useEffect(() => {
    viewer.current?.update(model);
    const canvas = box.current?.querySelector("canvas");
    const fans = model.items.filter((i) => i.role === "fan" || i.role === "radiator-fan").length;
    const parts = model.items.filter((i) => i.shape === "box" && i.partId && !i.ghost).length;
    canvas?.setAttribute("aria-label", dict.viewer.label(parts, fans));
  }, [model]);

  useEffect(() => {
    viewer.current?.setState(view);
  }, [view]);

  useEffect(() => {
    viewer.current?.setSelected(selected);
  }, [selected, model]);

  const run = (fn: (v: Viewer3D) => void) => {
    if (viewer.current) fn(viewer.current);
  };
  const toggle = (key: keyof ViewState) => setView((v) => ({ ...v, [key]: !v[key] }));

  const takeSnapshot = async () => {
    const blob = await viewer.current?.snapshot();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sborka-pk.png";
    link.click();
    URL.revokeObjectURL(url);
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void fsRoot.current?.requestFullscreen?.();
  };

  const t = dict.viewer;
  const ready = status === "ready";
  const editable = chosen && chosen.group !== "fan";

  return (
    <Card title={t.title}>
      <div ref={fsRoot} className={`flex flex-col gap-4 ${fullscreen ? "h-full overflow-y-auto bg-panel p-4" : ""}`}>
        <div
          className={`relative w-full overflow-hidden rounded-lg border border-line bg-field ${
            fullscreen ? "min-h-0 flex-1" : "aspect-[4/3]"
          }`}
        >
          <div ref={box} className="absolute inset-0" />
          {status === "loading" && <Overlay text={t.loading} />}
          {status === "error" && <Overlay text={t.noWebgl} />}
          {ready && model.empty && <Overlay text={t.empty} subtle />}

          {ready && (
            <>
              <div className="absolute right-2 top-2 flex gap-1.5">
                <IconButton label={t.snapshot} onClick={takeSnapshot}>
                  <path d="M4 8h3l1.5-2h7L17 8h3v11H4zM12 17a4 4 0 100-8 4 4 0 000 8z" />
                </IconButton>
                {canFullscreen && (
                  <IconButton label={fullscreen ? t.exitFullscreen : t.fullscreen} onClick={toggleFullscreen}>
                    {fullscreen ? (
                      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
                    ) : (
                      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                    )}
                  </IconButton>
                )}
              </div>
              <div role="group" aria-label={t.toolbar} className="absolute bottom-2 right-2 flex gap-1.5">
                <IconButton label={t.rotateLeft} onClick={() => run((v) => v.rotate(-0.3, 0))}>
                  <path d="M5 12a7 7 0 107-7H8M8 2L5 5l3 3" />
                </IconButton>
                <IconButton label={t.rotateRight} onClick={() => run((v) => v.rotate(0.3, 0))}>
                  <path d="M19 12A7 7 0 1112 5h4M16 2l3 3-3 3" />
                </IconButton>
                <IconButton label={t.zoomOut} onClick={() => run((v) => v.zoom(1.25))}>
                  <path d="M6 12h12" />
                </IconButton>
                <IconButton label={t.zoomIn} onClick={() => run((v) => v.zoom(0.8))}>
                  <path d="M6 12h12M12 6v12" />
                </IconButton>
              </div>
              {hover && hovered && (
                <div
                  className="pointer-events-none absolute z-10 max-w-[70%] rounded-md border border-line-strong bg-bg/95 px-2.5 py-1.5 text-xs shadow-lg"
                  style={
                    hover.x > hover.width * 0.55
                      ? { right: hover.width - hover.x + 14, top: hover.y + 14 }
                      : { left: hover.x + 14, top: hover.y + 14 }
                  }
                >
                  <div className="font-semibold">{hovered.title}</div>
                  <div className="text-muted">{hovered.names}</div>
                  {hovered.status !== "ok" && (
                    <div className={STATUS_TONE[hovered.status]}>{t.status[hovered.status]}</div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {ready && (
          <>
            <div
              role="group"
              aria-label={t.togglesLabel}
              className={`grid gap-2 ${fullscreen ? "grid-cols-4" : "grid-cols-2"}`}
            >
              <ToolButton
                pressed={view.doorOpen}
                title={view.doorOpen ? t.toggleTitles.panelOn : t.toggleTitles.panelOff}
                onClick={() => toggle("doorOpen")}
              >
                {t.toggles.panel}
              </ToolButton>
              <ToolButton
                pressed={view.caseVisible}
                title={view.caseVisible ? t.toggleTitles.caseOn : t.toggleTitles.caseOff}
                onClick={() => toggle("caseVisible")}
              >
                {t.toggles.caseBody}
              </ToolButton>
              <ToolButton
                pressed={view.airflow}
                title={view.airflow ? t.toggleTitles.airflowOn : t.toggleTitles.airflowOff}
                onClick={() => toggle("airflow")}
              >
                {t.toggles.airflow}
              </ToolButton>
              <ToolButton
                pressed={view.exploded}
                title={view.exploded ? t.toggleTitles.explodeOn : t.toggleTitles.explodeOff}
                onClick={() => toggle("exploded")}
              >
                {t.toggles.explode}
              </ToolButton>
            </div>
            <div role="group" aria-label={t.toolbar} className="grid grid-cols-4 gap-2">
              <ToolButton onClick={() => run((v) => v.setView("side"))}>{t.views.side}</ToolButton>
              <ToolButton onClick={() => run((v) => v.setView("front"))}>{t.views.front}</ToolButton>
              <ToolButton onClick={() => run((v) => v.setView("top"))}>{t.views.top}</ToolButton>
              <ToolButton onClick={() => run((v) => v.setView("default"))}>{t.views.reset}</ToolButton>
            </div>
          </>
        )}

        {groups.length > 0 && (
          <div>
            <h3 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">{t.partsTitle}</h3>
            <ul className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <li key={g.group}>
                  <button
                    type="button"
                    aria-pressed={selected === g.group}
                    onClick={() => setSelected((current) => (current === g.group ? null : g.group))}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs focus-visible:outline-2 focus-visible:outline-accent ${
                      selected === g.group
                        ? "border-accent/60 bg-accent/15 text-fg"
                        : "border-line bg-field text-muted hover:text-fg"
                    }`}
                  >
                    {g.status !== "ok" && (
                      <span aria-hidden className={g.status === "blocked" ? "text-bad" : "text-warn"}>
                        ●
                      </span>
                    )}
                    {g.title}
                  </button>
                </li>
              ))}
            </ul>
            <div aria-live="polite" className="mt-2 min-h-10 rounded-lg border border-line bg-field px-3 py-2 text-xs">
              {chosen ? (
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-semibold">{chosen.title}</div>
                    <div className="break-words text-muted">{chosen.names}</div>
                    {chosen.status !== "ok" && (
                      <div className={STATUS_TONE[chosen.status]}>{t.status[chosen.status]}</div>
                    )}
                  </div>
                  {editable && (
                    <button
                      type="button"
                      onClick={() => onEdit(chosen.group as StepId)}
                      className="shrink-0 rounded-md bg-white/10 px-2.5 py-1.5 font-medium hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      {t.edit}
                    </button>
                  )}
                </div>
              ) : (
                <span className="text-muted">{t.selectHint}</span>
              )}
            </div>
          </div>
        )}

        {model.clearances.length > 0 && (
          <ul className="space-y-1 text-xs">
            {model.clearances.map((c) => (
              <li key={c.kind} className={LEVEL_TONE[c.level]}>
                {t.clearance[c.kind](c.usedMm, c.maxMm, c.spareMm, c.level)}
              </li>
            ))}
          </ul>
        )}

        <p className="text-[11px] leading-relaxed text-muted">{t.hint}</p>
        <details className="text-[11px] text-muted">
          <summary className="cursor-pointer">{t.legendTitle}</summary>
          <ul className="mt-1.5 space-y-1">
            {(["warn", "blocked", "intake", "exhaust", "limit", "selected"] as const).map((k) => (
              <li key={k}>{t.legend[k]}</li>
            ))}
          </ul>
          <p className="mt-2">{t.approx}</p>
        </details>
      </div>
    </Card>
  );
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

function IconButton({ onClick, label, children }: { onClick: () => void; label: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-panel/85 text-fg backdrop-blur hover:bg-panel focus-visible:outline-2 focus-visible:outline-accent"
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        {children}
      </svg>
    </button>
  );
}

function ToolButton({
  onClick,
  children,
  title,
  pressed,
}: {
  onClick: () => void;
  children: ReactNode;
  title?: string;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={pressed}
      className={`press rounded-lg px-2 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-accent ${
        pressed ? "bg-accent/20 text-accent ring-1 ring-accent/50" : "bg-white/10 hover:bg-white/15"
      }`}
    >
      {children}
    </button>
  );
}
