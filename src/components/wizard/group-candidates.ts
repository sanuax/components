/**
 * Деление деталей-кандидатов по производителям для мастера.
 *
 * Видеокарты делим по «кампании» чипа (NVIDIA / AMD / Intel), а не по бренду платы
 * (ASUS, MSI, Sapphire…), потому что человеку важно сначала выбрать чип.
 * Остальные детали — по бренду. Чистая функция: без React и без текстов интерфейса.
 */
import type { CandidateKind } from "@/engine";

/** Минимум, что нужно для группировки: бренд есть у всех, vendor — только у видеокарт. */
export interface BrandedPart {
  brand: string;
  vendor?: string;
}

export interface CandidateGroup<T> {
  key: string;
  label: string;
  items: T[];
}

const GPU_VENDOR_LABELS: Record<string, string> = {
  nvidia: "NVIDIA",
  amd: "AMD",
  intel: "Intel",
};

/** У CPU и GPU группы идут в привычном порядке, у остальных — по алфавиту. */
const GROUP_ORDER: Partial<Record<CandidateKind, string[]>> = {
  cpu: ["AMD", "Intel"],
  gpu: ["AMD", "Intel", "NVIDIA"],
};

/** К какой группе относится деталь и как подписать группу. */
export function brandGroup(kind: CandidateKind, part: BrandedPart): { key: string; label: string } {
  if (kind === "gpu" && part.vendor) {
    return { key: `vendor:${part.vendor}`, label: GPU_VENDOR_LABELS[part.vendor] ?? part.vendor };
  }
  return { key: `brand:${part.brand}`, label: part.brand };
}

/** Группирует уже отфильтрованные карточки, сохраняя порядок внутри каждой группы. */
export function groupCandidates<T extends { part: BrandedPart }>(
  kind: CandidateKind,
  results: T[],
): CandidateGroup<T>[] {
  const groups = new Map<string, CandidateGroup<T>>();
  for (const result of results) {
    const { key, label } = brandGroup(kind, result.part);
    const group = groups.get(key) ?? { key, label, items: [] };
    group.items.push(result);
    groups.set(key, group);
  }

  const order = GROUP_ORDER[kind];
  return [...groups.values()].sort((a, b) => {
    if (order) {
      const ai = order.indexOf(a.label);
      const bi = order.indexOf(b.label);
      if (ai !== bi) return (ai === -1 ? order.length : ai) - (bi === -1 ? order.length : bi);
    }
    return a.label.localeCompare(b.label, "ru");
  });
}
