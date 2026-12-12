/**
 * Баланс процессора и видеокарты в играх (docs/BALANCE_MODEL.md).
 *
 * У процессора и видеокарты в каталоге есть примерный игровой уровень 1–6. Если видеокарта
 * намного сильнее — процессор не успевает её «кормить» и часть денег за видеокарту пропадает.
 * Если наоборот — в играх всё упрётся в видеокарту, а лишние деньги лучше вложить в неё.
 */
import { BALANCE } from "../constants";
import { issue, type Issue } from "../issues";
import type { ResolvedBuild } from "../resolve";

export function checkBalance(rb: ResolvedBuild): Issue[] {
  const { cpu, gpu } = rb;
  if (cpu?.gamingTier === undefined || gpu?.gamingTier === undefined) return [];
  const params = { cpuTier: cpu.gamingTier, gpuTier: gpu.gamingTier };
  const gap = gpu.gamingTier - cpu.gamingTier;
  if (gap >= BALANCE.bottleneckGap) return [issue("cpu-bottleneck", "warning", "balance", params)];
  if (-gap >= BALANCE.overkillGap) return [issue("cpu-overkill", "info", "balance", params)];
  return [];
}
