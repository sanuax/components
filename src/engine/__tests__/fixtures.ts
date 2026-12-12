/**
 * Тестовый мини-каталог. Тесты движка НЕ зависят от data/catalog — правки реального
 * каталога не ломают тесты, а тесты проверяют именно логику.
 */
import { createCatalog } from "@/catalog/catalog";
import type { Build, CatalogData, Cooler, Cpu, Fan, Gpu, Motherboard, PcCase, Psu, Ram, Storage } from "@/domain/types";

const meta = { verified: true, sources: [], updatedAt: "2026-01-01" };

export const cpu65: Cpu = {
  id: "cpu-am5-65",
  brand: "T",
  model: "CPU 65W",
  meta,
  socket: "AM5",
  cores: 6,
  threads: 12,
  tdpW: 65,
  maxPowerW: 88,
  memoryTypes: ["DDR5"],
  integratedGraphics: true,
  boxedCooler: true,
};
export const cpuHot: Cpu = {
  id: "cpu-1700-hot",
  brand: "T",
  model: "CPU 253W",
  meta,
  socket: "LGA1700",
  cores: 20,
  threads: 28,
  tdpW: 125,
  maxPowerW: 253,
  memoryTypes: ["DDR4", "DDR5"],
  integratedGraphics: false,
  boxedCooler: false,
};
export const mbAm5: Motherboard = {
  id: "mb-am5-atx",
  brand: "T",
  model: "MB AM5 ATX",
  meta,
  socket: "AM5",
  chipset: "B650",
  formFactor: "ATX",
  memoryType: "DDR5",
  memorySlots: 4,
  maxMemoryGb: 192,
  m2Slots: 2,
  sataPorts: 4,
};
export const mbItx: Motherboard = { ...mbAm5, id: "mb-am5-itx", formFactor: "ITX", memorySlots: 2, maxMemoryGb: 96 };
export const ramDdr5: Ram = {
  id: "ram-ddr5",
  brand: "T",
  model: "DDR5 2x16",
  meta,
  type: "DDR5",
  speedMts: 6000,
  modules: 2,
  moduleSizeGb: 16,
};
export const ramDdr4: Ram = { ...ramDdr5, id: "ram-ddr4", type: "DDR4", speedMts: 3200 };
export const gpuMid: Gpu = {
  id: "gpu-mid",
  brand: "T",
  model: "GPU 220W",
  meta,
  vendor: "nvidia",
  chip: "X",
  tbpW: 220,
  lengthMm: 300,
  slots: 2,
  powerConnectors: [{ type: "12v-2x6", count: 1 }],
  recommendedPsuW: 650,
  coolerType: "open-air",
};
export const gpu8pin: Gpu = {
  ...gpuMid,
  id: "gpu-8pin",
  tbpW: 263,
  powerConnectors: [{ type: "8pin", count: 2 }],
  recommendedPsuW: 700,
};
export const gpuHuge: Gpu = { ...gpuMid, id: "gpu-huge", tbpW: 450, lengthMm: 360, recommendedPsuW: 850 };
export const psu750: Psu = {
  id: "psu-750",
  brand: "T",
  model: "PSU 750",
  meta,
  wattage: 750,
  efficiency: "Gold",
  formFactor: "ATX",
  atxVersion: "3.0",
  lengthMm: 140,
  connectors: { pcie8pin: 3, pcie12v2x6: 1 },
};
export const psu500old: Psu = {
  ...psu750,
  id: "psu-500-old",
  wattage: 500,
  atxVersion: "2.x",
  connectors: { pcie8pin: 2, pcie12v2x6: 0 },
};
export const psuSfx: Psu = { ...psu750, id: "psu-sfx", formFactor: "SFX", lengthMm: 100 };
export const fanGeneric: Fan = {
  id: "fan-120",
  brand: "T",
  model: "Fan 120",
  meta,
  sizeMm: 120,
  airflowCfm: 50,
  staticPressureMmH2O: 1.2,
};
export const fanGeneric140: Fan = { ...fanGeneric, id: "fan-140", sizeMm: 140, airflowCfm: 60 };
export const caseMesh: PcCase = {
  id: "case-mesh",
  brand: "T",
  model: "Mesh case",
  meta,
  motherboardFormFactors: ["ATX", "mATX", "ITX"],
  psuFormFactors: ["ATX"],
  maxGpuLengthMm: 330,
  maxCpuCoolerHeightMm: 160,
  maxPsuLengthMm: 200,
  fanMounts: [
    { position: "front", size: 120, count: 3 },
    { position: "front", size: 140, count: 2 },
    { position: "top", size: 120, count: 2 },
    { position: "rear", size: 120, count: 1 },
  ],
  radiatorMounts: [
    { position: "top", sizes: [240] },
    { position: "front", sizes: [240, 280, 360] },
  ],
  panels: { front: "mesh", top: "mesh", rear: "open" },
  includedFans: [],
};
export const caseSolid: PcCase = {
  ...caseMesh,
  id: "case-solid",
  panels: { front: "restricted", top: "vented", rear: "open" },
};
export const coolerAir: Cooler = {
  id: "cooler-air",
  brand: "T",
  model: "Tower 155",
  meta,
  type: "air",
  sockets: ["AM5", "LGA1700"],
  heightMm: 155,
  tdpRatingW: 220,
};
export const coolerTall: Cooler = { ...coolerAir, id: "cooler-tall", heightMm: 165 };
export const coolerAio240: Cooler = {
  id: "aio-240",
  brand: "T",
  model: "AIO 240",
  meta,
  type: "aio",
  sockets: ["AM5", "LGA1700"],
  radiatorSizeMm: 240,
  fanSizeMm: 120,
  fanCount: 2,
  fanAirflowCfm: 60,
};
export const nvme: Storage = {
  id: "nvme",
  brand: "T",
  model: "NVMe",
  meta,
  interface: "m2-nvme",
  capacityGb: 1000,
  powerW: 6,
};

const baseData = {
  cpu: [cpu65, cpuHot],
  motherboard: [mbAm5, mbItx],
  ram: [ramDdr5, ramDdr4],
  gpu: [gpuMid, gpu8pin, gpuHuge],
  psu: [psu750, psu500old, psuSfx],
  case: [caseMesh, caseSolid],
  cooler: [coolerAir, coolerTall, coolerAio240],
  fan: [fanGeneric, fanGeneric140],
  storage: [nvme],
} satisfies CatalogData;

export const testCatalog = createCatalog(baseData);

/** Тестовый каталог + дополнительные позиции для конкретного теста. */
export function createCustom(extra: { [K in keyof CatalogData]?: CatalogData[K][number] }) {
  const data = { ...baseData } as CatalogData;
  for (const [kind, item] of Object.entries(extra)) {
    const k = kind as keyof CatalogData;
    (data as Record<string, unknown[]>)[k] = [...data[k], item];
  }
  return createCatalog(data);
}

/** Нормальная сбалансированная сборка без проблем. Тесты портят её точечно. */
export function goodBuild(overrides: Partial<Build> = {}): Build {
  return {
    cpuId: cpu65.id,
    motherboardId: mbAm5.id,
    ramId: ramDdr5.id,
    ramKits: 1,
    gpuId: gpuMid.id,
    psuId: psu750.id,
    caseId: caseMesh.id,
    coolerId: coolerAir.id,
    storage: [{ id: nvme.id, qty: 1 }],
    fans: [
      { position: "front", direction: "intake", fanId: fanGeneric.id, count: 3 },
      { position: "rear", direction: "exhaust", fanId: fanGeneric.id, count: 1 },
      { position: "top", direction: "exhaust", fanId: fanGeneric.id, count: 2 },
    ],
    ambientC: 25,
    ...overrides,
  };
}

/** Как createCustom, но можно добавить несколько позиций в одну категорию. */
export function createCustomMany(extra: { [K in keyof CatalogData]?: CatalogData[K] }) {
  const data = { ...baseData } as CatalogData;
  for (const [kind, items] of Object.entries(extra)) {
    const k = kind as keyof CatalogData;
    (data as Record<string, unknown[]>)[k] = [...data[k], ...(items as unknown[])];
  }
  return createCatalog(data);
}
