"use client";
import { useEffect, useMemo, useState } from "react";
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
import { Button } from "./ui";
import { PcViewer } from "./viewer/PcViewer";
import { Wizard, type SheetState } from "./wizard/Wizard";

/** Главный экран: слева мастер по шагам, справа — итог светофором; пересчитывается на каждое изменение. */
export function BuildPage() {
  const build = useBuildStore((s) => s.build);
  const { reset } = useBuildStore.getState();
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
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <BrandMark className="size-12 shrink-0 rounded-[22.5%] shadow-lg shadow-accent/15 sm:size-14" />
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-muted">{dict.app.brand}</p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight sm:text-3xl">{dict.app.title}</h1>
            <p className="mt-1 text-sm text-muted">{dict.app.subtitle}</p>
          </div>
        </div>
        <Button variant="danger" onClick={reset}>
          {dict.app.reset}
        </Button>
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

/** Подгружает сохранённую сборку из localStorage после первого рендера (см. build-store). */
function useHydrateBuild(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    Promise.resolve(useBuildStore.persist.rehydrate()).finally(() => setHydrated(true));
  }, []);
  return hydrated;
}
