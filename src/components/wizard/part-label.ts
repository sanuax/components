/** Название детали для людей: «бренд модель» (если бренда нет — только модель). */
export function partLabel(item: { brand: string; model: string }): string {
  return item.brand === "—" ? item.model : `${item.brand} ${item.model}`;
}
