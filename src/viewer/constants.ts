/**
 * Размеры и пропорции для 3D-вида (миллиметры).
 *
 * Это НЕ расчётная модель, а «типовая» геометрия для картинки: у деталей в каталоге есть не все размеры
 * (например, нет высоты видеокарты и габаритов корпуса), поэтому недостающее берём из стандартов:
 * размеры плат — по спецификациям форм-факторов, размеры блока питания — по ATX/SFX.
 * Когда у деталей появятся настоящие 3D-модели, эти цифры станут запасными (для деталей без модели).
 */
import type { MB_FORM_FACTORS, PSU_FORM_FACTORS } from "@/domain/schemas";

type MbFormFactorT = (typeof MB_FORM_FACTORS)[number];
type PsuFormFactorT = (typeof PSU_FORM_FACTORS)[number];

/** Плата в корпусе-башне стоит вертикально: depth — вдоль корпуса (спереди назад), height — вверх. */
export const BOARD: Record<MbFormFactorT, { depthMm: number; heightMm: number }> = {
  "E-ATX": { depthMm: 305, heightMm: 330 },
  ATX: { depthMm: 244, heightMm: 305 },
  mATX: { depthMm: 244, heightMm: 244 },
  ITX: { depthMm: 170, heightMm: 170 },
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
  /** Зазор у задней стенки (планки видеокарты, ввод-вывод платы). */
  rearGapMm: 10,
  /** Минимальная длина: плата + место под передние вентиляторы. */
  boardFrontZoneMm: 150,
  /** Отсек блока питания внизу: верх «кожуха». */
  shroudTopMm: 100,
  shroudThicknessMm: 3,
  /** Зазор между верхом платы и крышкой (место под верхние вентиляторы и радиатор). */
  topGapMm: 15,
  topExtraMm: 30,
  /** Запас по ширине сверх самого высокого кулера: боковая панель и задняя стенка. */
  widthMarginMm: 50,
  minWidthMm: 200,
} as const;

export const PARTS = {
  boardThicknessMm: 3,
  /** Доли платы, где обычно стоят сокет и слот видеокарты (считая от верхнего заднего угла). */
  socketFromRearFrac: 0.42,
  socketFromTopFrac: 0.3,
  gpuSlotFromTopFrac: 0.62,
  cpuSizeMm: 40,
  cpuThicknessMm: 6,
  towerWidthMm: 125,
  towerDepthMm: 150,
  towerBaseZMm: 10,
  pumpSizeMm: 60,
  pumpHeightMm: 45,
  /** Оперативная память: толщина планки, длина, высота над платой; расстояние от сокета и шаг слотов. */
  ramThicknessMm: 7,
  ramLengthMm: 133,
  ramHeightMm: 32,
  ramFromSocketMm: 70,
  ramPitchMm: 8.5,
  gpuHeightMm: 135,
  gpuSlotThicknessMm: 20.3,
  gpuBaseZMm: 10,
  m2: { lengthMm: 80, widthMm: 22, thicknessMm: 3, fromSocketMm: 55, pitchMm: 26 },
  sata25: { lengthMm: 100, heightMm: 7, depthMm: 70 },
  sata35: { lengthMm: 147, heightMm: 26, depthMm: 101 },
  maxDrawnDrives: 6,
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
