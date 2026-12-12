/** Физическая и электрическая совместимость деталей между собой. */
import type { CasePositionT } from "@/domain/types";
import { CLEARANCE } from "../constants";
import { issue, type Issue } from "../issues";
import type { ResolvedBuild } from "../resolve";

const err = (code: Issue["code"], params?: Issue["params"]) => issue(code, "error", "compatibility", params);
const warn = (code: Issue["code"], params?: Issue["params"]) => issue(code, "warning", "compatibility", params);
const info = (code: Issue["code"], params?: Issue["params"]) => issue(code, "info", "compatibility", params);

/** Какие крепления вентиляторов занимает радиатор: 240 → 2×120, 280 → 2×140 и т.д. */
export function radiatorFootprint(radiatorSizeMm: number): { size: number; count: number } {
  const size = radiatorSizeMm % 140 === 0 ? 140 : 120;
  return { size, count: radiatorSizeMm / size };
}

export function checkCompatibility(rb: ResolvedBuild): Issue[] {
  const out: Issue[] = [];
  const { cpu, motherboard: mb, ram, gpu, psu, pcCase, cooler, build } = rb;

  // --- Процессор ↔ материнская плата ↔ память -----------------------------
  if (cpu && mb && cpu.socket !== mb.socket) {
    out.push(err("cpu-socket-mismatch", { cpuSocket: cpu.socket, mbSocket: mb.socket }));
  }
  if (ram && mb && ram.type !== mb.memoryType) {
    out.push(err("ram-type-mismatch", { ramType: ram.type, mbType: mb.memoryType }));
  }
  if (ram && cpu && !cpu.memoryTypes.includes(ram.type)) {
    out.push(err("cpu-memory-type-unsupported", { ramType: ram.type, cpu: cpu.model }));
  }
  if (ram && mb) {
    const modules = ram.modules * build.ramKits;
    const totalGb = modules * ram.moduleSizeGb;
    if (modules > mb.memorySlots) out.push(err("ram-slots-exceeded", { modules, slots: mb.memorySlots }));
    if (totalGb > mb.maxMemoryGb) out.push(err("ram-capacity-exceeded", { totalGb, maxGb: mb.maxMemoryGb }));
  }

  // --- Накопители -----------------------------------------------------------
  if (mb) {
    const count = (pred: (i: string) => boolean) =>
      rb.storage.filter((s) => pred(s.item.interface)).reduce((n, s) => n + s.qty, 0);
    const m2 = count((i) => i.startsWith("m2"));
    const sata = count((i) => i.startsWith("sata"));
    if (m2 > mb.m2Slots) out.push(err("m2-slots-exceeded", { count: m2, slots: mb.m2Slots }));
    if (sata > mb.sataPorts) out.push(err("sata-ports-exceeded", { count: sata, ports: mb.sataPorts }));
  }

  // --- Корпус: плата, видеокарта, БП ---------------------------------------
  if (pcCase && mb && !pcCase.motherboardFormFactors.includes(mb.formFactor)) {
    out.push(
      err("case-mb-form-factor", { formFactor: mb.formFactor, supported: pcCase.motherboardFormFactors.join(", ") }),
    );
  }
  if (pcCase && gpu) {
    const spare = pcCase.maxGpuLengthMm - gpu.lengthMm;
    if (spare < 0) out.push(err("gpu-too-long", { gpuMm: gpu.lengthMm, maxMm: pcCase.maxGpuLengthMm }));
    else if (spare < CLEARANCE.gpuTightMm) out.push(warn("gpu-length-tight", { spareMm: spare }));
    if (pcCase.maxGpuSlots !== undefined && gpu.slots > pcCase.maxGpuSlots) {
      out.push(err("gpu-too-thick", { gpuSlots: gpu.slots, maxSlots: pcCase.maxGpuSlots }));
    }
  }
  if (pcCase && psu) {
    if (!pcCase.psuFormFactors.includes(psu.formFactor)) {
      // SFX в ATX-корпус ставится через переходную рамку — это не ошибка.
      if (psu.formFactor !== "ATX" && pcCase.psuFormFactors.includes("ATX")) out.push(info("psu-sfx-in-atx-case"));
      else
        out.push(
          err("psu-form-factor-unsupported", {
            psuFormFactor: psu.formFactor,
            supported: pcCase.psuFormFactors.join(", "),
          }),
        );
    }
    if (psu.lengthMm && pcCase.maxPsuLengthMm && psu.lengthMm > pcCase.maxPsuLengthMm) {
      out.push(err("psu-too-long", { psuMm: psu.lengthMm, maxMm: pcCase.maxPsuLengthMm }));
    }
  }

  // --- Кулер ----------------------------------------------------------------
  if (cooler && cpu && !cooler.sockets.includes(cpu.socket)) {
    out.push(err("cooler-socket-unsupported", { socket: cpu.socket, cooler: cooler.model }));
  }
  if (cooler?.type === "air" && pcCase) {
    const spare = pcCase.maxCpuCoolerHeightMm - cooler.heightMm;
    if (spare < 0) out.push(err("cooler-too-tall", { coolerMm: cooler.heightMm, maxMm: pcCase.maxCpuCoolerHeightMm }));
    else if (spare < CLEARANCE.coolerTightMm) out.push(warn("cooler-height-tight", { spareMm: spare }));
  }
  // Башенный кулер нависает над памятью: высокие радиаторы на планках могут упереться в него.
  // Это предупреждение, а не ошибка: обычно вентилятор кулера можно сдвинуть чуть выше.
  if (cooler?.type === "air" && cooler.ramClearanceMm !== undefined && ram?.heightMm !== undefined) {
    if (ram.heightMm > cooler.ramClearanceMm) {
      out.push(warn("ram-under-cooler", { ramMm: ram.heightMm, clearanceMm: cooler.ramClearanceMm }));
    }
  }

  // --- Крепления вентиляторов и радиатора ----------------------------------
  if (pcCase) out.push(...checkMounts(rb));

  return out;
}

function checkMounts(rb: ResolvedBuild): Issue[] {
  const out: Issue[] = [];
  const pcCase = rb.pcCase!;
  // Сколько креплений каждого размера занято на каждой позиции.
  const usage = new Map<CasePositionT, Map<number, number>>();
  const occupy = (position: CasePositionT, size: number, count: number) => {
    const bySize = usage.get(position) ?? new Map<number, number>();
    bySize.set(size, (bySize.get(size) ?? 0) + count);
    usage.set(position, bySize);
  };

  for (const { group, fan } of rb.fans) {
    const mount = pcCase.fanMounts.find((m) => m.position === group.position && m.size === fan.sizeMm);
    if (!mount) {
      out.push(err("fan-mount-unavailable", { position: group.position, size: fan.sizeMm }));
      continue;
    }
    occupy(group.position, fan.sizeMm, group.count);
  }

  if (rb.cooler?.type === "aio" && rb.build.radiator) {
    const { position } = rb.build.radiator;
    const size = rb.cooler.radiatorSizeMm;
    const supported = pcCase.radiatorMounts.some((m) => m.position === position && m.sizes.includes(size));
    if (!supported) out.push(err("radiator-not-supported", { position, size }));
    else {
      const fp = radiatorFootprint(size);
      occupy(position, fp.size, fp.count);
    }
  }

  // Доля занятого места: 2×160 из 2 возможных = 100%. Разные размеры на одной позиции складываются.
  for (const [position, bySize] of usage) {
    let occupancy = 0;
    for (const [size, count] of bySize) {
      const mount = pcCase.fanMounts.find((m) => m.position === position && m.size === size);
      if (mount) occupancy += count / mount.count;
    }
    if (occupancy > 1 + 1e-9) out.push(err("fan-mount-overfilled", { position }));
  }

  return out;
}
