"use client";
import { catalog } from "@/catalog";
import { dict } from "@/i18n";
import { SINGLE_PART_FIELD, type SinglePartKind } from "@/domain/build-helpers";
import { useBuildStore } from "@/store/build-store";
import { partLabel, partSpecs, sortParts } from "./part-format";
import { Chips, NumberInput, Select } from "./ui";

/** Выбор одной детали из категории каталога. */
export function PartPicker({ kind }: { kind: SinglePartKind }) {
  const id = useBuildStore((s) => s.build[SINGLE_PART_FIELD[kind]]);
  const setPart = useBuildStore((s) => s.setPart);
  const ramKits = useBuildStore((s) => s.build.ramKits);
  const setRamKits = useBuildStore((s) => s.setRamKits);

  const items = sortParts(catalog.list(kind));
  const selected = catalog.get(kind, id);
  const label = dict.parts[kind];

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-muted">{label}</label>
      <div className="flex gap-2">
        <Select label={label} value={id ?? ""} onChange={(v) => setPart(kind, v || undefined)}>
          <option value="">{dict.picker.notSelected}</option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {partLabel(item)}
            </option>
          ))}
        </Select>
        {kind === "ram" && selected && (
          <NumberInput
            label={dict.picker.ramKits}
            value={ramKits}
            min={1}
            max={4}
            onChange={setRamKits}
            className="w-16"
          />
        )}
      </div>
      {selected && (
        <Chips
          items={[...partSpecs(kind, selected), ...(selected.meta.verified ? [] : [`⚠ ${dict.picker.unverified}`])]}
        />
      )}
    </div>
  );
}
