/**
 * Каталог по умолчанию — собирается из data/catalog/*.json.
 * Новая категория = новый JSON-файл + строка здесь + схема в src/domain/schemas.ts.
 */
import type { PartKind } from "@/domain/schemas";
import caseData from "@data/catalog/case.json";
import coolerData from "@data/catalog/cooler.json";
import cpuData from "@data/catalog/cpu.json";
import fanData from "@data/catalog/fan.json";
import gpuData from "@data/catalog/gpu.json";
import motherboardData from "@data/catalog/motherboard.json";
import psuData from "@data/catalog/psu.json";
import ramData from "@data/catalog/ram.json";
import storageData from "@data/catalog/storage.json";
import { loadCatalog } from "./catalog";

export const RAW_CATALOG: Record<PartKind, unknown> = {
  cpu: cpuData,
  motherboard: motherboardData,
  ram: ramData,
  gpu: gpuData,
  psu: psuData,
  case: caseData,
  cooler: coolerData,
  fan: fanData,
  storage: storageData,
};

export const catalog = loadCatalog(RAW_CATALOG);

export * from "./catalog";
