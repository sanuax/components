/**
 * Превращает сборку (только ID) в сборку с реальными данными из каталога.
 * Все проверки работают уже с ResolvedBuild и ничего не знают про каталог.
 */
import type { Catalog } from "@/catalog/catalog";
import type { PartKind } from "@/domain/schemas";
import type { Build, Cooler, Cpu, Fan, FanGroup, Gpu, Motherboard, PcCase, Psu, Ram, Storage } from "@/domain/types";
import { issue, type Issue } from "./issues";

export interface ResolvedBuild {
  build: Build;
  cpu?: Cpu;
  motherboard?: Motherboard;
  ram?: Ram;
  gpu?: Gpu;
  psu?: Psu;
  pcCase?: PcCase;
  cooler?: Cooler;
  storage: { item: Storage; qty: number }[];
  fans: { group: FanGroup; fan: Fan }[];
}

export function resolveBuild(build: Build, catalog: Catalog): { resolved: ResolvedBuild; issues: Issue[] } {
  const issues: Issue[] = [];

  function find<K extends PartKind>(kind: K, id: string | undefined) {
    if (!id) return undefined;
    const item = catalog.get(kind, id);
    if (!item) issues.push(issue("unknown-part", "error", "completeness", { kind, id }));
    return item;
  }

  const storage: ResolvedBuild["storage"] = [];
  for (const { id, qty } of build.storage) {
    const item = find("storage", id);
    if (item && qty > 0) storage.push({ item, qty });
  }

  const fans: ResolvedBuild["fans"] = [];
  for (const group of build.fans) {
    const fan = find("fan", group.fanId);
    if (fan && group.count > 0) fans.push({ group, fan });
  }

  return {
    resolved: {
      build,
      cpu: find("cpu", build.cpuId),
      motherboard: find("motherboard", build.motherboardId),
      ram: find("ram", build.ramId),
      gpu: find("gpu", build.gpuId),
      psu: find("psu", build.psuId),
      pcCase: find("case", build.caseId),
      cooler: find("cooler", build.coolerId),
      storage,
      fans,
    },
    issues,
  };
}
