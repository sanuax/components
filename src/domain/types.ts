/**
 * TypeScript-типы, выведенные из zod-схем. Руками типы комплектующих НЕ пишем —
 * только меняем схемы в schemas.ts, а типы обновятся сами.
 */
import type { z } from "zod";
import type {
  AirflowDirection,
  CasePosition,
  CaseSchema,
  CATALOG_SCHEMAS,
  CoolerSchema,
  CpuSchema,
  FanGroupSchema,
  FanSchema,
  GpuSchema,
  MotherboardSchema,
  PanelType,
  PartKind,
  PsuSchema,
  RamSchema,
  StorageSchema,
} from "./schemas";

export type Cpu = z.infer<typeof CpuSchema>;
export type Motherboard = z.infer<typeof MotherboardSchema>;
export type Ram = z.infer<typeof RamSchema>;
export type Gpu = z.infer<typeof GpuSchema>;
export type Psu = z.infer<typeof PsuSchema>;
export type PcCase = z.infer<typeof CaseSchema>;
export type Cooler = z.infer<typeof CoolerSchema>;
export type AirCooler = Extract<Cooler, { type: "air" }>;
export type AioCooler = Extract<Cooler, { type: "aio" }>;
export type Fan = z.infer<typeof FanSchema>;
export type Storage = z.infer<typeof StorageSchema>;

export type CasePositionT = z.infer<typeof CasePosition>;
export type PanelTypeT = z.infer<typeof PanelType>;
export type AirflowDirectionT = z.infer<typeof AirflowDirection>;
export type FanGroup = z.infer<typeof FanGroupSchema>;

/** Позиция каталога конкретной категории. */
export type PartOf<K extends PartKind> = z.infer<(typeof CATALOG_SCHEMAS)[K]>;

/** Весь каталог: категория → список позиций. */
export type CatalogData = { [K in PartKind]: PartOf<K>[] };

/**
 * Сборка пользователя — только ID и настройки, без самих данных.
 * Именно это сохраняется в localStorage и (в будущем) в ссылку «поделиться».
 */
export interface Build {
  cpuId?: string;
  motherboardId?: string;
  ramId?: string;
  /** Сколько комплектов памяти (обычно 1). */
  ramKits: number;
  gpuId?: string;
  psuId?: string;
  caseId?: string;
  coolerId?: string;
  storage: { id: string; qty: number }[];
  /** Корпусные вентиляторы (без вентиляторов радиатора СЖО). */
  fans: FanGroup[];
  /** Куда поставлен радиатор СЖО (если выбрана СЖО). */
  radiator?: { position: CasePositionT; direction: AirflowDirectionT };
  /** Температура в комнате, °C. */
  ambientC: number;
}

export const EMPTY_BUILD: Build = {
  ramKits: 1,
  storage: [],
  fans: [],
  ambientC: 25,
};
