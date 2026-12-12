import type { BuildCost } from "@/domain/build-price";
import { dict } from "@/i18n";
import { Card } from "../ui";
import { formatPriceRub } from "../wizard/price";

/** Итоговая цена сборки по примерным ценам каталога. Не расчёт магазина — только ориентир. */
export function TotalPrice({ cost }: { cost: BuildCost }) {
  // Пока ничего не выбрано, показывать «0 ₽» незачем.
  if (cost.partsCount === 0) return null;
  return (
    <Card title={dict.summary.total}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-2xl font-semibold tabular-nums">{formatPriceRub(cost.totalRub)}</span>
        <span className="text-xs text-muted">
          {dict.summary.totalParts}: {cost.partsCount}
        </span>
      </div>
      {cost.withoutPrice > 0 && (
        <p className="mt-1 text-xs text-warn">{dict.summary.totalUnknown(cost.withoutPrice)}</p>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-muted">{dict.summary.totalNote}</p>
    </Card>
  );
}
