"use client";
import { catalog } from "@/catalog";
import { AIRFLOW_DIRECTIONS, CASE_POSITIONS } from "@/domain/schemas";
import type { AirflowDirectionT, CasePositionT } from "@/domain/types";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { Button, Card, NumberInput, Select } from "../ui";
import { partLabel, sortParts } from "../wizard/part-label";

/** Настройка вентиляторов корпуса и радиатора СЖО. */
export function FanConfigurator() {
  const build = useBuildStore((s) => s.build);
  const { addFanGroup, updateFanGroup, removeFanGroup, resetFansToStock, setRadiator } = useBuildStore.getState();

  const pcCase = catalog.get("case", build.caseId);
  const cooler = catalog.get("cooler", build.coolerId);
  const allFans = sortParts(catalog.list("fan"));

  if (!pcCase) {
    return (
      <Card title={dict.fans.title}>
        <p className="text-sm text-muted">{dict.fans.selectCaseFirst}</p>
      </Card>
    );
  }

  const positions = CASE_POSITIONS.filter((p) => pcCase.fanMounts.some((m) => m.position === p));
  const sizesAt = (p: CasePositionT) => pcCase.fanMounts.filter((m) => m.position === p).map((m) => m.size as number);
  const fansFor = (p: CasePositionT) => allFans.filter((f) => sizesAt(p).includes(f.sizeMm));
  const positionLabel = (p: CasePositionT) => `${dict.positions[p]} (${dict.panels[pcCase.panels[p] ?? "restricted"]})`;

  const addGroup = () => {
    const position = positions.find((p) => !build.fans.some((g) => g.position === p)) ?? positions[0];
    const fan = fansFor(position)[0];
    if (fan)
      addFanGroup({
        position,
        direction: position === "front" || position === "bottom" ? "intake" : "exhaust",
        fanId: fan.id,
        count: 1,
      });
  };

  const radiatorPositions =
    cooler?.type === "aio"
      ? pcCase.radiatorMounts.filter((m) => m.sizes.includes(cooler.radiatorSizeMm)).map((m) => m.position)
      : [];

  return (
    <Card
      title={dict.fans.title}
      actions={
        <div className="flex gap-1">
          <Button onClick={resetFansToStock}>{dict.fans.resetToStock}</Button>
          <Button onClick={addGroup}>+ {dict.fans.add}</Button>
        </div>
      }
    >
      <p className="mb-3 text-xs text-muted">{dict.fans.hint}</p>
      <div className="space-y-2">
        {build.fans.map((group, index) => (
          <div
            key={index}
            className="grid grid-cols-2 items-center gap-2 rounded-lg border border-line p-2 2xl:grid-cols-[1.2fr_0.8fr_1.6fr_4rem_auto] 2xl:border-0 2xl:p-0"
          >
            <Select
              label={dict.fans.position}
              value={group.position}
              onChange={(v) => {
                const position = v as CasePositionT;
                const keepFan = fansFor(position).some((f) => f.id === group.fanId);
                updateFanGroup(index, {
                  position,
                  fanId: keepFan ? group.fanId : (fansFor(position)[0]?.id ?? group.fanId),
                });
              }}
            >
              {positions.map((p) => (
                <option key={p} value={p}>
                  {positionLabel(p)}
                </option>
              ))}
            </Select>
            <Select
              label={dict.fans.direction}
              value={group.direction}
              onChange={(v) => updateFanGroup(index, { direction: v as AirflowDirectionT })}
            >
              {AIRFLOW_DIRECTIONS.map((d) => (
                <option key={d} value={d}>
                  {dict.directions[d]}
                </option>
              ))}
            </Select>
            {/* На узком экране — вторая строка; на широком (2xl:contents) — те же ячейки общей сетки. */}
            <div className="col-span-2 flex items-center gap-2 2xl:contents">
              <Select label={dict.fans.model} value={group.fanId} onChange={(v) => updateFanGroup(index, { fanId: v })}>
                {fansFor(group.position).map((f) => (
                  <option key={f.id} value={f.id}>
                    {partLabel(f)} · {f.sizeMm} мм · {f.airflowCfm} CFM
                  </option>
                ))}
              </Select>
              <NumberInput
                label={dict.fans.count}
                value={group.count}
                min={1}
                max={4}
                onChange={(c) => updateFanGroup(index, { count: Math.max(1, c) })}
                className="w-16 shrink-0"
              />
              <Button variant="danger" onClick={() => removeFanGroup(index)}>
                ✕
              </Button>
            </div>
          </div>
        ))}
      </div>

      {cooler?.type === "aio" && (
        <div className="mt-4 border-t border-line pt-4">
          <div className="mb-2 text-xs font-medium text-muted">
            {dict.fans.radiator} {cooler.radiatorSizeMm} мм · {cooler.fanCount}×{cooler.fanSizeMm} мм
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Select
              label={dict.fans.position}
              value={build.radiator?.position ?? ""}
              onChange={(v) =>
                setRadiator(
                  v ? { position: v as CasePositionT, direction: build.radiator?.direction ?? "exhaust" } : undefined,
                )
              }
            >
              <option value="">{dict.picker.notSelected}</option>
              {radiatorPositions.map((p) => (
                <option key={p} value={p}>
                  {positionLabel(p)}
                </option>
              ))}
            </Select>
            <Select
              label={dict.fans.direction}
              value={build.radiator?.direction ?? "exhaust"}
              onChange={(v) => build.radiator && setRadiator({ ...build.radiator, direction: v as AirflowDirectionT })}
            >
              {AIRFLOW_DIRECTIONS.map((d) => (
                <option key={d} value={d}>
                  {dict.directions[d]}
                </option>
              ))}
            </Select>
          </div>
        </div>
      )}
    </Card>
  );
}
