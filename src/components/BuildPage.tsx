"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { catalog } from "@/catalog";
import { buildCost } from "@/domain/build-price";
import { buildProgress, hasUnverifiedParts, type StepId } from "@/domain/steps";
import { analyzeBuild, partStatuses, suggestFixes } from "@/engine";
import { buildScene } from "@/viewer/scene";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { BrandMark } from "./BrandMark";
import { ExpertDetails } from "./report/ExpertDetails";
import { IssueList } from "./report/IssueList";
import { MobileBar } from "./report/MobileBar";
import { TotalPrice } from "./report/TotalPrice";
import { VerdictBanner } from "./report/VerdictBanner";
import { PcViewer } from "./viewer/PcViewer";
import { Wizard, type SheetState } from "./wizard/Wizard";

/** Главный экран: слева мастер по шагам, справа — итог светофором; пересчитывается на каждое изменение. */
export function BuildPage() {
  const build = useBuildStore((s) => s.build);
  const hydrated = useHydrateBuild();

  const report = useMemo(() => analyzeBuild(build, catalog), [build]);
  const progress = useMemo(() => buildProgress(build, catalog), [build]);
  // Как выбранные детали выглядят среди остальных: нужно и мастеру (⚠ у шага), и 3D-обзору (подсветка).
  const statuses = useMemo(() => partStatuses(build, catalog), [build]);
  const scene = useMemo(() => buildScene(build, catalog, statuses), [build, statuses]);
  const testData = useMemo(() => hasUnverifiedParts(build, catalog), [build]);
  const cost = useMemo(() => buildCost(build, catalog), [build]);
  // «Что заменить»: подходящие детали для каждой проблемы (перебор каталога, поэтому только при изменении сборки).
  const fixes = useMemo(() => suggestFixes(build, catalog), [build]);
  // Какой шаг раскрыт и какая панель выбора открыта. «Изменить» в 3D-обзоре сразу открывает панель нужной детали.
  const [openStep, setOpenStep] = useState<StepId | null | undefined>();
  const [sheet, setSheet] = useState<SheetState>(null);
  const editStep = (id: StepId) => {
    setOpenStep(id);
    setSheet({ step: id, open: true });
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:py-12 lg:pb-12">
      <header className="mb-8 flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <BrandMark className="size-12 shrink-0 rounded-[22.5%] shadow-lg shadow-accent/15 sm:size-14" />
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted">{dict.app.brand}</p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">{dict.app.title}</h1>
            <p className="mt-1 text-sm text-muted">{dict.app.subtitle}</p>
          </div>
        </div>
        <ResetButton />
      </header>

      {/* id="main" — цель ссылки «Перейти к содержимому» в layout. tabIndex нужен, чтобы фокус реально переехал. */}
      <main id="main" tabIndex={-1} className="focus:outline-none">
        <div
          className={`grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_400px] ${hydrated ? "" : "opacity-0"}`}
        >
          <div className="space-y-6">
            <Wizard statuses={statuses} openStep={openStep} onOpenStep={setOpenStep} sheet={sheet} onSheet={setSheet} />
            <ExpertDetails build={build} report={report} />
          </div>

          <aside
            id="summary"
            className="space-y-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto"
          >
            <VerdictBanner report={report} progress={progress} />
            <TotalPrice cost={cost} />
            <PcViewer model={scene} onEdit={editStep} />
            <IssueList issues={report.issues} fixes={fixes} />
            {testData && <p className="px-1 text-[11px] leading-relaxed text-muted">{dict.summary.catalogNote}</p>}
            <p className="px-1 text-[11px] leading-relaxed text-muted">{dict.disclaimer}</p>
          </aside>
        </div>
      </main>
      <MobileBar report={report} progress={progress} />
    </div>
  );
}

/** Кнопка очистки: иконка, а не красная ссылка, и подтверждение — действие стирает всю сборку. */
function ResetButton() {
  const build = useBuildStore((s) => s.build);
  const reset = useBuildStore((s) => s.reset);
  const [asking, setAsking] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const empty =
    !build.cpuId &&
    !build.motherboardId &&
    !build.ramId &&
    !build.gpuId &&
    !build.psuId &&
    !build.caseId &&
    !build.coolerId &&
    build.storage.length === 0;

  // Клик мимо или Escape закрывают вопрос — как у обычного маленького окна.
  useEffect(() => {
    if (!asking) return;
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setAsking(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAsking(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [asking]);

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        aria-label={dict.app.reset}
        title={dict.app.reset}
        disabled={empty}
        aria-haspopup="dialog"
        aria-expanded={asking}
        onClick={() => setAsking(true)}
        className="press flex size-10 items-center justify-center rounded-xl border border-line text-muted transition-colors hover:border-bad/40 hover:text-bad focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-40"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <path
            d="M4 7h16M9.5 7V5h5v2M6.5 7l.8 12.1a2 2 0 0 0 2 1.9h5.4a2 2 0 0 0 2-1.9L17.5 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M10 11v6M14 11v6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      </button>
      {asking && (
        <div
          role="dialog"
          aria-label={dict.app.reset}
          className="absolute top-full right-0 z-20 mt-2 w-60 rounded-xl border border-line bg-panel p-3 text-left shadow-2xl shadow-black/50"
        >
          <p className="text-sm leading-snug text-fg">{dict.app.resetAsk}</p>
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => setAsking(false)}
              className="rounded-lg px-3 py-1.5 text-xs text-muted hover:bg-white/5 hover:text-fg focus-visible:outline-2 focus-visible:outline-accent"
            >
              {dict.app.resetNo}
            </button>
            <button
              type="button"
              onClick={() => {
                reset();
                setAsking(false);
              }}
              className="rounded-lg bg-bad/15 px-3 py-1.5 text-xs font-medium text-bad hover:bg-bad/25 focus-visible:outline-2 focus-visible:outline-accent"
            >
              {dict.app.resetYes}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Подгружает сохранённую сборку из localStorage после первого рендера (см. build-store). */
function useHydrateBuild(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    Promise.resolve(useBuildStore.persist.rehydrate()).finally(() => setHydrated(true));
  }, []);
  return hydrated;
}
