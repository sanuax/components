/** Цена для карточки: «≈ 32 000 ₽». Округляем, чтобы не выглядело как точная цифра. */
export function formatPriceRub(priceRub: number): string {
  // До 10 000 ₽ округляем до сотен, дороже — до тысяч: примерной цене лишние цифры не нужны.
  const rounded = priceRub >= 10_000 ? Math.round(priceRub / 1_000) * 1_000 : Math.round(priceRub / 100) * 100;
  // Разряды разделяем неразрывным пробелом, чтобы цена не переносилась посреди числа.
  const grouped = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  return `≈ ${grouped}\u00A0₽`;
}
