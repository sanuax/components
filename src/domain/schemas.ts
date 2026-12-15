/**
 * Схемы данных комплектующих — ЕДИНЫЙ ИСТОЧНИК ПРАВДЫ.
 *
 * Всё, что попадает в каталог (руками или через парсер), проходит через эти схемы.
 * Если меняешь поле здесь — TypeScript сам подсветит все места, которые надо поправить.
 *
 * Единицы измерения зашиты в названия полей: ...W — ватты, ...Mm — миллиметры,
 * ...Cfm — кубические футы в минуту, ...Gb — гигабайты, ...Mts — мегатрансферы/с.
 */
import { z } from "zod";

// ---------------------------------------------------------------------------
// Общие перечисления
// ---------------------------------------------------------------------------

export const SOCKETS = ["AM4", "AM5", "LGA1700", "LGA1851"] as const;
export const Socket = z.enum(SOCKETS);

export const MEMORY_TYPES = ["DDR4", "DDR5"] as const;
export const MemoryType = z.enum(MEMORY_TYPES);

/** Форм-факторы материнских плат, от большего к меньшему. */
export const MB_FORM_FACTORS = ["E-ATX", "ATX", "mATX", "ITX"] as const;
export const MbFormFactor = z.enum(MB_FORM_FACTORS);

export const PSU_FORM_FACTORS = ["ATX", "SFX", "SFX-L"] as const;
export const PsuFormFactor = z.enum(PSU_FORM_FACTORS);

/** Места в корпусе, куда ставятся вентиляторы и радиаторы. */
export const CASE_POSITIONS = ["front", "top", "rear", "bottom", "side"] as const;
export const CasePosition = z.enum(CASE_POSITIONS);

/**
 * Насколько панель корпуса мешает воздуху (см. docs/THERMAL_MODEL.md):
 * open — ничего не мешает; mesh — сетка; filtered-mesh — сетка + плотный пылевой фильтр;
 * vented — глухая панель с боковыми прорезями; restricted — почти глухая панель.
 */
export const PANEL_TYPES = ["open", "mesh", "filtered-mesh", "vented", "restricted"] as const;
export const PanelType = z.enum(PANEL_TYPES);

export const FAN_SIZES = [80, 92, 120, 140, 160, 180, 200] as const;
export const FanSize = z.literal(FAN_SIZES);

export const RADIATOR_SIZES = [120, 140, 240, 280, 360, 420] as const;
export const RadiatorSize = z.literal(RADIATOR_SIZES);

export const AIRFLOW_DIRECTIONS = ["intake", "exhaust"] as const;
export const AirflowDirection = z.enum(AIRFLOW_DIRECTIONS);

// ---------------------------------------------------------------------------
// Базовые поля любой позиции каталога
// ---------------------------------------------------------------------------

/**
 * Откуда взяты данные. verified=false значит «вбито по памяти / не сверено с сайтом
 * производителя» — такие позиции надо перепроверить перед релизом.
 */
export const ItemMeta = z.object({
  verified: z.boolean(),
  sources: z.array(z.url()).default([]),
  notes: z.string().optional(),
  /** Дата последней правки, ГГГГ-ММ-ДД. */
  updatedAt: z.iso.date(),
  /**
   * Откуда цена, если её взяли не в DNS/Ситилинке/Регарде (например, «Amazon (США)»).
   * Заполняется только у зарубежных цен: интерфейс показывает рядом с ценой точку
   * с подсказкой «Данная цена была взята с …».
   */
  priceShop: z.string().optional(),
});

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "id: только латиница в нижнем регистре, цифры и дефисы");

const baseItem = {
  id,
  brand: z.string().min(1),
  model: z.string().min(1),
  /**
   * Примерная цена в рублях — розница в России, декабрь 2026.
   * Это только ориентир для человека, движок её не использует.
   */
  priceRub: z.int().positive().optional(),
  meta: ItemMeta,
};

// ---------------------------------------------------------------------------
// Категории
// ---------------------------------------------------------------------------

export const CpuSchema = z.object({
  ...baseItem,
  socket: Socket,
  cores: z.int().positive(),
  threads: z.int().positive(),
  /** Номинальный TDP из спецификации (то, что пишут на коробке). */
  tdpW: z.number().positive(),
  /** Реальный пиковый лимит мощности: PPT у AMD, PL2 / Maximum Turbo Power у Intel. */
  maxPowerW: z.number().positive(),
  memoryTypes: z.array(MemoryType).min(1),
  integratedGraphics: z.boolean(),
  /** Идёт ли в коробке штатный кулер (BOX-версия). */
  boxedCooler: z.boolean().default(false),
  /**
   * Примерный игровой уровень 1–6 (см. docs/BALANCE_MODEL.md). Это наша оценка по обзорам,
   * а не цифра производителя: нужна только чтобы заметить сильный перекос процессор ↔ видеокарта.
   */
  gamingTier: z.int().min(1).max(6).optional(),
});

export const MotherboardSchema = z.object({
  ...baseItem,
  socket: Socket,
  chipset: z.string(),
  formFactor: MbFormFactor,
  memoryType: MemoryType,
  memorySlots: z.int().positive(),
  maxMemoryGb: z.int().positive(),
  m2Slots: z.int().nonnegative(),
  sataPorts: z.int().nonnegative(),
});

export const RamSchema = z.object({
  ...baseItem,
  type: MemoryType,
  speedMts: z.int().positive(),
  /** Сколько планок в комплекте. */
  modules: z.int().positive(),
  moduleSizeGb: z.int().positive(),
  /** Высота планки вместе с радиатором. Высокая память может упереться в башенный кулер. */
  heightMm: z.number().positive().optional(),
});

export const GPU_POWER_CONNECTORS = ["6pin", "8pin", "12v-2x6"] as const;
export const GpuPowerConnector = z.enum(GPU_POWER_CONNECTORS);

export const GpuSchema = z.object({
  ...baseItem,
  vendor: z.enum(["nvidia", "amd", "intel"]),
  /** Графический чип, например "GeForce RTX 4070 Super". */
  chip: z.string(),
  /** Total Board Power — сколько карта потребляет под нагрузкой. */
  tbpW: z.number().positive(),
  lengthMm: z.number().positive(),
  /** Толщина в слотах расширения. */
  slots: z.number().positive(),
  powerConnectors: z.array(z.object({ type: GpuPowerConnector, count: z.int().positive() })),
  /** Рекомендация производителя по мощности БП. */
  recommendedPsuW: z.number().positive().optional(),
  /** open-air — греет воздух внутри корпуса; blower — выдувает большую часть тепла наружу. */
  coolerType: z.enum(["open-air", "blower"]).default("open-air"),
  /**
   * Примерный игровой уровень 1–6 (см. docs/BALANCE_MODEL.md). Это наша оценка по обзорам,
   * а не цифра производителя: нужна только чтобы заметить сильный перекос процессор ↔ видеокарта.
   */
  gamingTier: z.int().min(1).max(6).optional(),
});

export const PsuSchema = z.object({
  ...baseItem,
  wattage: z.int().positive(),
  efficiency: z.enum(["80+", "Bronze", "Silver", "Gold", "Platinum", "Titanium"]),
  formFactor: PsuFormFactor,
  /** ATX 3.x держит кратковременные пики видеокарт до 200%. */
  atxVersion: z.enum(["2.x", "3.0", "3.1"]),
  lengthMm: z.number().positive().optional(),
  connectors: z.object({
    /** Разъёмы PCIe 6+2 pin. */
    pcie8pin: z.int().nonnegative(),
    /** Нативные 12VHPWR / 12V-2x6. */
    pcie12v2x6: z.int().nonnegative(),
  }),
});

export const FanMountSchema = z.object({
  position: CasePosition,
  size: FanSize,
  /** Максимум вентиляторов ЭТОГО размера на этой позиции. */
  count: z.int().positive(),
});

export const RadiatorMountSchema = z.object({
  position: CasePosition,
  sizes: z.array(RadiatorSize).min(1),
});

export const FanGroupSchema = z.object({
  position: CasePosition,
  direction: AirflowDirection,
  fanId: id,
  count: z.int().positive(),
});

export const CaseSchema = z.object({
  ...baseItem,
  motherboardFormFactors: z.array(MbFormFactor).min(1),
  psuFormFactors: z.array(PsuFormFactor).min(1),
  maxGpuLengthMm: z.number().positive(),
  maxCpuCoolerHeightMm: z.number().positive(),
  /**
   * Самая толстая видеокарта, которая влезет, в слотах. Нет поля — ограничения на практике нет
   * (обычный корпус с 7 слотами расширения). Важно для маленьких корпусов.
   */
  maxGpuSlots: z.number().positive().optional(),
  maxPsuLengthMm: z.number().positive().optional(),
  fanMounts: z.array(FanMountSchema).min(1),
  radiatorMounts: z.array(RadiatorMountSchema).default([]),
  /** Тип панели на каждой позиции с креплениями. Нет позиции — считаем restricted. */
  panels: z.partialRecord(CasePosition, PanelType),
  /** Вентиляторы, которые идут в комплекте с корпусом. */
  includedFans: z.array(FanGroupSchema).default([]),
});

export const CoolerSchema = z.discriminatedUnion("type", [
  z.object({
    ...baseItem,
    type: z.literal("air"),
    sockets: z.array(Socket).min(1),
    heightMm: z.number().positive(),
    /**
     * Какой высоты память помещается под радиатором (вентиляторы в обычном положении).
     * Нет поля — кулер не нависает над памятью или производитель не публикует цифру.
     */
    ramClearanceMm: z.number().positive().optional(),
    /** Заявленный производителем теплоотвод. Маркетинговая цифра — используем с запасом. */
    tdpRatingW: z.number().positive().optional(),
  }),
  z.object({
    ...baseItem,
    type: z.literal("aio"),
    sockets: z.array(Socket).min(1),
    radiatorSizeMm: RadiatorSize,
    tdpRatingW: z.number().positive().optional(),
    /** Вентиляторы на радиаторе: участвуют в продуве корпуса. */
    fanSizeMm: FanSize,
    fanCount: z.int().positive(),
    fanAirflowCfm: z.number().positive(),
  }),
]);

export const FanSchema = z.object({
  ...baseItem,
  sizeMm: FanSize,
  airflowCfm: z.number().positive(),
  staticPressureMmH2O: z.number().positive(),
  maxRpm: z.int().positive().optional(),
  noiseDba: z.number().positive().optional(),
});

export const StorageSchema = z.object({
  ...baseItem,
  interface: z.enum(["m2-nvme", "m2-sata", "sata-2.5", "sata-3.5"]),
  capacityGb: z.int().positive(),
  /** Пиковое потребление. */
  powerW: z.number().positive(),
});

/** Все категории каталога — ключ совпадает с именем JSON-файла в data/catalog/. */
export const CATALOG_SCHEMAS = {
  cpu: CpuSchema,
  motherboard: MotherboardSchema,
  ram: RamSchema,
  gpu: GpuSchema,
  psu: PsuSchema,
  case: CaseSchema,
  cooler: CoolerSchema,
  fan: FanSchema,
  storage: StorageSchema,
} as const;

export type PartKind = keyof typeof CATALOG_SCHEMAS;
export const PART_KINDS = Object.keys(CATALOG_SCHEMAS) as PartKind[];
