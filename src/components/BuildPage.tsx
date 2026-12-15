"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { catalog } from "@/catalog";
import { isEmptyBuild } from "@/domain/build-helpers";
import { buildCost } from "@/domain/build-price";
import { decodeBuild } from "@/domain/share";
import { buildProgress, hasUnverifiedParts, type StepId } from "@/domain/steps";
import { analyzeBuild, partStatuses, problemSteps, suggestFixes } from "@/engine";
import { buildScene } from "@/viewer/scene";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { BrandMark } from "./BrandMark";
import { ExpertDetails } from "./report/ExpertDetails";
import { IssueList } from "./report/IssueList";
import { MobileBar } from "./report/MobileBar";
import { TotalPrice } from "./report/TotalPrice";
import { VerdictBanner } from "./report/VerdictBanner";
import { ShareButton } from "./ShareButton";
import { PcViewer } from "./viewer/PcViewer";
import { Wizard, type SheetState } from "./wizard/Wizard";

/** Главный экран: слева мастер по шагам, справа — итог светофором; пересчитывается на каждое изменение. */
export function BuildPage() {
  const build = useBuildStore((s) => s.build);
  const { ready: hydrated, dropped: sharedDropped } = useHydrateBuild();

  const report = useMemo(() => analyzeBuild(build, catalog), [build]);
  const progress = useMemo(() => buildProgress(build, catalog), [build]);
  // Как выбранные детали выглядят среди остальных — для подсветки в 3D-обзоре.
  const statuses = useMemo(() => partStatuses(build, catalog), [build]);
  const scene = useMemo(() => buildScene(build, catalog, statuses), [build, statuses]);
  const testData = useMemo(() => hasUnverifiedParts(build, catalog), [build]);
  const cost = useMemo(() => buildCost(build, catalog), [build]);
  // «Что заменить»: подходящие детали для каждой проблемы (перебор каталога, поэтому только при изменении сборки).
  const fixes = useMemo(() => suggestFixes(build, catalog), [build]);
  // Значки у шагов: только там, где деталь имеет смысл заменить. Одна проблема — один-два шага, а не все.
  const marks = useMemo(() => problemSteps(report.issues), [report]);
  // Какой шаг раскрыт и какая панель выбора открыта. «Изменить» в 3D-обзоре сразу открывает панель нужной детали.
  const [openStep, setOpenStep] = useState<StepId | null | undefined>();
  const [sheet, setSheet] = useState<SheetState>(null);
  const editStep = (id: StepId) => {
    setOpenStep(id);
    setSheet({ step: id, open: true });
  };
  // Из списка проблем: раскрыть нужный шаг и прокрутить к нему (он в другой колонке или выше).
  const goToStep = (id: StepId) => {
    setOpenStep(id);
    requestAnimationFrame(() => {
      document.getElementById(`step-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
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
        <div className="flex shrink-0 items-center gap-2">
          <ShareButton />
          <ResetButton />
        </div>
      </header>

      {/* id="main" — цель ссылки «Перейти к содержимому» в layout. tabIndex нужен, чтобы фокус реально переехал. */}
      <main id="main" tabIndex={-1} className="focus:outline-none">
        <div
          className={`grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_400px] ${
            hydrated ? "transition-opacity duration-300" : "opacity-0"
          }`}
        >
          <div className="space-y-6">
            <Wizard
              marks={marks}
              openStep={openStep}
              onOpenStep={setOpenStep}
              sheet={sheet}
              onSheet={setSheet}
              ready={hydrated}
            />
            <ExpertDetails build={build} report={report} />
          </div>

          <aside
            id="summary"
            className="space-y-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto"
          >
            <VerdictBanner report={report} progress={progress} />
            {/* Проблемы — сразу под светофором: иначе человек видит «так собрать нельзя» и не понимает, что не так. */}
            <IssueList issues={report.issues} fixes={fixes} onStep={goToStep} />
            <TotalPrice cost={cost} />
            <PcViewer model={scene} onEdit={editStep} />
            {sharedDropped > 0 && (
              <p className="px-1 text-[11px] leading-relaxed text-warn">{dict.app.shareDropped(sharedDropped)}</p>
            )}
            {testData && <p className="px-1 text-[11px] leading-relaxed text-muted">{dict.summary.catalogNote}</p>}
            <p className="px-1 text-[11px] leading-relaxed text-muted">{dict.disclaimer}</p>
          </aside>
        </div>
      </main>
      {/* Подвал: единственная служебная ссылка — политика конфиденциальности. */}
      <footer className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line px-1 pt-4 text-[11px] text-muted">
        <Link
          href="/privacy"
          className="underline-offset-2 hover:text-fg hover:underline focus-visible:outline-2 focus-visible:outline-accent"
        >
          {dict.footer.privacy}
        </Link>
        <span aria-hidden className="text-line-strong">
          ·
        </span>
        <span>{dict.footer.localOnly}</span>
      </footer>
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
  const empty = isEmptyBuild(build);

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
          className="rise-in absolute top-full right-0 z-20 mt-2 w-60 rounded-xl border border-line bg-panel p-3 text-left shadow-2xl shadow-black/50"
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

/** Сборка из ссылки (?build=...) важнее сохранённой; иначе подгружаем localStorage после первого рендера. */
function useHydrateBuild(): { ready: boolean; dropped: number } {
  const [ready, setReady] = useState(false);
  const [dropped, setDropped] = useState(0);
  useEffect(() => {
    const shared = decodeBuild(new URLSearchParams(window.location.search).get("build"), catalog);
    if (shared) useBuildStore.setState({ build: shared.build });
    const load = shared ? Promise.resolve() : Promise.resolve(useBuildStore.persist.rehydrate());
    // Состояние ставим в колбэке, а не прямо в теле эффекта: так React не перерисовывает страницу дважды.
    load.finally(() => {
      if (shared) {
        // Длинную ссылку убираем из адреса: дальше страница работает с сохранённой сборкой,
        // а обновление страницы не возвращает старую версию поверх правок.
        window.history.replaceState(null, "", window.location.pathname + window.location.hash);
        // В режиме разработки эффект запускается дважды; берём большее значение, чтобы второй
        // проход не стёр сообщение о выкинутых деталях.
        setDropped((prev) => Math.max(prev, shared.dropped));
      }
      setReady(true);
    });
  }, []);
  return { ready, dropped };
}
