"use client";
import { useEffect, useMemo, useState } from "react";
import { catalog } from "@/catalog";
import { analyzeBuild } from "@/engine";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { FanConfigurator } from "./FanConfigurator";
import { PartPicker } from "./PartPicker";
import { ReportPanel } from "./ReportPanel";
import { StoragePicker } from "./StoragePicker";
import { Button, Card, NumberInput } from "./ui";

/** Главный экран: слева выбор деталей, справа — отчёт, пересчитывается на каждое изменение. */
export function BuildPage() {
  const build = useBuildStore((s) => s.build);
  const { setAmbient, reset } = useBuildStore.getState();
  const hydrated = useHydrateBuild();

  const report = useMemo(() => analyzeBuild(build, catalog), [build]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{dict.app.title}</h1>
          <p className="mt-1 text-sm text-muted">{dict.app.subtitle}</p>
        </div>
        <Button variant="danger" onClick={reset}>
          {dict.app.reset}
        </Button>
      </header>

      <div className={`grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] ${hydrated ? "" : "opacity-0"}`}>
        <div className="space-y-6">
          <Card>
            <div className="grid gap-5 sm:grid-cols-2">
              <PartPicker kind="cpu" />
              <PartPicker kind="motherboard" />
              <PartPicker kind="ram" />
              <PartPicker kind="gpu" />
              <PartPicker kind="cooler" />
              <PartPicker kind="psu" />
              <PartPicker kind="case" />
              <div>
                <label className="mb-1.5 block text-xs font-medium text-muted">{dict.ambient}</label>
                <NumberInput
                  label={dict.ambient}
                  value={build.ambientC}
                  min={10}
                  max={45}
                  onChange={setAmbient}
                  className="w-24"
                />
              </div>
            </div>
            <div className="mt-5 border-t border-line pt-5">
              <StoragePicker />
            </div>
          </Card>
          <FanConfigurator />
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <ReportPanel report={report} />
        </aside>
      </div>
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
