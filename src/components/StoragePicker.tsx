"use client";
import { catalog } from "@/catalog";
import { dict } from "@/i18n";
import { useBuildStore } from "@/store/build-store";
import { partLabel, partSpecs, sortParts } from "./part-format";
import { Button, Chips, NumberInput, Select } from "./ui";

/** Накопителей может быть несколько — список с количеством. */
export function StoragePicker() {
  const storage = useBuildStore((s) => s.build.storage);
  const { addStorage, setStorageQty, removeStorage } = useBuildStore.getState();
  const items = sortParts(catalog.list("storage"));

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-muted">{dict.parts.storage}</label>
      <ul className="space-y-2">
        {storage.map((entry, index) => {
          const item = catalog.get("storage", entry.id);
          return (
            <li key={`${entry.id}-${index}`} className="rounded-lg border border-line bg-field/50 px-3 py-2">
              <div className="flex items-center gap-2">
                <span className="flex-1 text-sm">{item ? partLabel(item) : entry.id}</span>
                <NumberInput
                  label={dict.fans.count}
                  value={entry.qty}
                  min={1}
                  max={8}
                  onChange={(q) => setStorageQty(index, q)}
                  className="w-16"
                />
                <Button variant="danger" onClick={() => removeStorage(index)}>
                  {dict.picker.remove}
                </Button>
              </div>
              {item && <Chips items={partSpecs("storage", item)} />}
            </li>
          );
        })}
      </ul>
      <Select label={dict.picker.addStorage} value="" onChange={(v) => v && addStorage(v)} className="mt-2">
        <option value="">+ {dict.picker.addStorage}</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {partLabel(item)}
          </option>
        ))}
      </Select>
    </div>
  );
}
