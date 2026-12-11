/**
 * Размеры и пропорции для 3D-вида (миллиметры).
 *
 * Это НЕ расчётная модель, а «типовая» геометрия для картинки: у деталей в каталоге есть не все размеры
 * (например, нет высоты видеокарты и габаритов корпуса), поэтому недостающее берём из стандартов:
 * размеры плат — по спецификациям форм-факторов, блок питания — по ATX/SFX.
 * Когда у деталей появятся настоящие 3D-модели, эти цифры станут запасными (для деталей без модели).
 *
 * Система координат сцены: x — от задней стенки (0) к передней (length), y — вверх от пола,
 * z — от задней панели (подложки) платы (0) к боковой стеклянной стенке (width).
 * Смотрим со стороны стекла: перед корпуса справа, задняя стенка слева — как на фото сборок.
 *
 * Плата описывается в «её» координатах: u — от задней кромки с разъёмами вперёд (вдоль x),
 * v — от верхней кромки вниз.
 */
import type { MB_FORM_FACTORS, PSU_FORM_FACTORS } from "@/domain/schemas";

type MbFormFactorT = (typeof MB_FORM_FACTORS)[number];
type PsuFormFactorT = (typeof PSU_FORM_FACTORS)[number];

export interface BoardSpec {
  /** Размер платы: глубина — вдоль корпуса (спереди назад), высота — вверх. */
  depthMm: number;
  heightMm: number;
  /** Центр сокета процессора. */
  socketU: number;
  socketV: number;
  /** Центр первого слота видеокарты. */
  pcieV: number;
  /** Расстояние от центра сокета до первого слота памяти. */
  ramFromSocketMm: number;
  /** Центры слотов M.2 (до трёх): u, v. */
  m2: readonly (readonly [number, number])[];
  /** Сколько дополнительных слотов расширения рисуем под слотом видеокарты (через один — как на платах). */
  extraPcie: number;
}

/**
 * Позиции взяты по типичным платам: сокет в верхней трети, слоты памяти справа от него,
 * слот видеокарты — в нижней половине, чтобы карта висела под кулером и над блоком питания.
 */
export const BOARD: Record<MbFormFactorT, BoardSpec> = {
  "E-ATX": {
    depthMm: 305,
    heightMm: 330,
    socketU: 118,
    socketV: 108,
    pcieV: 190,
    ramFromSocketMm: 66,
    m2: [
      [118, 162],
      [110, 210],
      [110, 251],
    ],
    extraPcie: 3,
  },
  ATX: {
    depthMm: 244,
    heightMm: 305,
    socketU: 104,
    socketV: 98,
    pcieV: 176,
    ramFromSocketMm: 62,
    m2: [
      [104, 150],
      [100, 196],
      [100, 237],
    ],
    extraPcie: 3,
  },
  mATX: {
    depthMm: 244,
    heightMm: 244,
    socketU: 104,
    socketV: 80,
    pcieV: 152,
    ramFromSocketMm: 62,
    m2: [
      [104, 130],
      [100, 172],
      [100, 213],
    ],
    extraPcie: 2,
  },
  ITX: {
    depthMm: 170,
    heightMm: 170,
    socketU: 85,
    socketV: 76,
    pcieV: 152,
    ramFromSocketMm: 52,
    m2: [[85, 124]],
    extraPcie: 0,
  },
};
/** От большего формата к меньшему — чтобы выбрать самый большой, который поддерживает корпус. */
export const BOARD_ORDER: MbFormFactorT[] = ["E-ATX", "ATX", "mATX", "ITX"];

/** Блок питания: длина по умолчанию (если в каталоге не указана), высота и ширина. */
export const PSU: Record<PsuFormFactorT, { defaultLengthMm: number; heightMm: number; widthMm: number }> = {
  ATX: { defaultLengthMm: 160, heightMm: 86, widthMm: 150 },
  SFX: { defaultLengthMm: 100, heightMm: 63, widthMm: 125 },
  "SFX-L": { defaultLengthMm: 125, heightMm: 63, widthMm: 125 },
};

export const CASE = {
  /** Типовой корпус, пока корпус не выбран. */
  defaultMaxGpuLengthMm: 340,
  defaultMaxCoolerHeightMm: 165,
  /** Запас спереди за видеокартой: вентиляторы и радиатор. */
  frontZoneMm: 50,
  /** Зазор от задней стенки до кромки платы с разъёмами. */
  rearGapMm: 6,
  /** Минимальный запас спереди от платы: место под передние вентиляторы. */
  boardFrontZoneMm: 150,
  /** Отсек блока питания внизу: высота «кожуха» над полом. */
  shroudTopMm: 100,
  shroudThicknessMm: 3,
  /** Толщина дна. */
  floorMm: 3,
  /** Зазор между верхом платы и крышкой: там помещаются радиатор (27 мм) и вентиляторы (25 мм). */
  topGapMm: 55,
  /** Зазор между самым высоким кулером и стеклом. */
  glassGapMm: 6,
  /** Толщина стенки корпуса (панели). */
  wallMm: 2,
  /** Минимальная ширина: влезает блок питания. */
  minWidthMm: 190,
} as const;

export const PARTS = {
  /** Плата стоит на стойках: верхняя поверхность платы на этой высоте от подложки. */
  boardTopZMm: 8.4,
  boardThicknessMm: 2.4,
  cpuSizeMm: 40,
  cpuThicknessMm: 6,
  /** Воздушный кулер: основание и ребра. Ребра начинаются выше памяти и радиаторов платы. */
  cooler: {
    finStartZMm: 40,
    towerStackMm: 46,
    fanThicknessMm: 25,
    /** От этой высоты кулера и выше — две башни. */
    dualTowerFromMm: 150,
    bigFanFromMm: 160,
  },
  pumpSizeMm: 62,
  pumpHeightMm: 46,
  /** Оперативная память: толщина планки, длина, высота над платой; шаг слотов. */
  ramThicknessMm: 7,
  ramLengthMm: 133,
  ramHeightMm: 32,
  ramPitchMm: 8.5,
  /** Видеокарта: высота над платой, толщина одного слота, подъём над платой (высота слота PCIe). */
  gpuHeightMm: 125,
  gpuSlotThicknessMm: 20.3,
  gpuBaseZMm: 19.5,
  /** Планка видеокарты у задней стенки. */
  gpuBracketMm: 2,
  m2: { lengthMm: 80, widthMm: 22, thicknessMm: 3 },
  sata25: { lengthMm: 100, heightMm: 7, depthMm: 70 },
  sata35: { lengthMm: 147, heightMm: 26, depthMm: 101 },
  maxDrawnDrives: 6,
  /** Накопители стоят в отсеке внизу, не доходя до передней стенки с вентиляторами. */
  driveFrontGapMm: 55,
  fanThicknessMm: 25,
  radiatorThicknessMm: 27,
  wallInsetMm: 15,
  /** Зазор между стопкой вентиляторов и краем стенки. */
  fanEdgeMm: 20,
} as const;

/** Как порядок заполнения слотов памяти: сначала 2-й и 4-й (если слотов 4) — так советуют производители плат. */
export function ramSlotOrder(slots: number): number[] {
  if (slots === 4) return [1, 3, 0, 2];
  return Array.from({ length: slots }, (_, i) => i);
}
