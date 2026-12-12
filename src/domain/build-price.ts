/**
 * Примерная стоимость сборки по ценам каталога (`priceRub`).
 * Это только ориентир для человека: движок проверок цены не использует,
 * поэтому функция живёт в domain отдельно от engine.
 */
import type { Catalog } from "@/catalog/catalog";
import { SINGLE_PART_FIELD, type SinglePartKind } from "./build-helpers";
import type { Build } from "./types";

export interface BuildCost {
  /** Сумма всех выбранных деталей, ₽. */
  totalRub: number;
  /** Сколько деталей учтено (комплект памяти и каждый накопитель — по количеству). */
  partsCount: number;
  /** У скольких деталей цена неизвестна — тогда сумма неполная. */
  withoutPrice: number;
}

const SINGLE_KINDS: readonly SinglePartKind[] = ["cpu", "motherboard", "ram", "gpu", "psu", "case", "cooler"];

/** Складывает цены выбранных деталей. Вентиляторы не считаем: обычно они уже в цене корпуса. */
export function buildCost(build: Build, catalog: Catalog): BuildCost {
  let totalRub = 0;
  let partsCount = 0;
  let withoutPrice = 0;

  const add = (priceRub: number | undefined, qty: number) => {
    partsCount += qty;
    if (priceRub === undefined) withoutPrice += qty;
    else totalRub += priceRub * qty;
  };

  for (const kind of SINGLE_KINDS) {
    const part = catalog.get(kind, build[SINGLE_PART_FIELD[kind]]);
    if (!part) continue;
    // Комплектов памяти может быть несколько — цена умножается на их число.
    add(part.priceRub, kind === "ram" ? build.ramKits : 1);
  }

  for (const { id, qty } of build.storage) {
    const part = catalog.get("storage", id);
    if (part) add(part.priceRub, qty);
  }

  return { totalRub, partsCount, withoutPrice };
}
