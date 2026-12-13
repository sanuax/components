/**
 * Раскладка 3D-сцены: из сборки (Build + каталог) получаем список простых фигур с координатами.
 * Чистая функция — без three.js, React и браузера; рисованием занимается components/viewer.
 *
 * Система координат (миллиметры): x — от задней стенки (0) к передней (length), y — вверх от пола,
 * z — от подложки платы (0) к боковой стеклянной стенке (width). Смотрим со стороны стекла,
 * поэтому перед корпуса справа, а задняя стенка слева — как на фото готовых сборок.
 *
 * Логика расстановки повторяет настоящий компьютер:
 *  - плата стоит на подложке у задней стенки, разъёмами назад;
 *  - процессор — в сокете в верхней трети платы, кулер стоит на нём (ребра выше памяти);
 *  - память — в слотах справа от сокета (к передней стенке);
 *  - видеокарта втыкается в слот под кулером перпендикулярно плате: длинная сторона — вдоль корпуса,
 *    толщина — вниз, вентиляторы смотрят на пол;
 *  - блок питания — внизу сзади, над ним «кожух», накопители — в отсеке перед блоком питания;
 *  - вентиляторы стоят на стенках, воздух идёт по вектору потока.
 *
 * Каждая фигура помнит partId — id детали в каталоге. Позже по нему подставим настоящую 3D-модель
 * конкретного изделия вместо обобщённой формы (см. components/viewer).
 */
import type { Catalog } from "@/catalog/catalog";
import type { SinglePartKind } from "@/domain/build-helpers";
import type { PartKind } from "@/domain/schemas";
import type { Build, Cooler, Motherboard, PanelTypeT, PcCase, Storage } from "@/domain/types";
import type { CandidateStatus } from "@/engine";
import { CLEARANCE } from "@/engine/constants";
import { BOARD, BOARD_ORDER, CASE, PARTS, PSU, ramSlotOrder } from "./constants";

export type Vec3 = readonly [number, number, number];

export type SceneRole =
  | "shell"
  | "motherboard"
  | "cpu"
  | "cooler"
  | "pump"
  | "radiator"
  | "radiator-fan"
  | "hose"
  | "ram"
  | "gpu"
  | "psu"
  | "storage"
  | "fan"
  | "limit-gpu"
  | "limit-cooler";

/** Какой категории каталога принадлежит фигура (для подсказок и выбора детали). Служебные формы — без группы. */
export type SceneGroup = PartKind;

export interface SceneItem {
  /** Уникален в пределах сцены — по нему рисовалка находит фигуру при обновлении. */
  key: string;
  role: SceneRole;
  group?: SceneGroup;
  /** id детали в каталоге; у служебных форм (линии предела) нет. */
  partId?: string;
  shape: "box" | "fan" | "tube";
  center: Vec3;
  size: Vec3;
  /** Как деталь выглядит среди остальных: подходит / подойдёт, но… / не подходит. */
  status: CandidateStatus;
  /** Только у вентиляторов: куда дует воздух (единичный вектор) и вдув это или выдув. */
  flow?: Vec3;
  direction?: "intake" | "exhaust";
  /** Деталь ещё не выбрана — показываем только место, где она встанет (пунктиром). */
  ghost?: boolean;
  /** Точка привязки: у кулера — центр сокета на поверхности платы. */
  anchor?: Vec3;
  /** Вариант внешнего вида: форм-фактор платы или блока питания, тип накопителя. */
  variant?: string;
  /** Номер слота (память) или накопителя. */
  slot?: number;
  /** Подробности для рисования: сколько вентиляторов, башен и какого размера вентиляторы. */
  spec?: { fans?: number; towers?: number; fanSizeMm?: number; ramSlots?: number };
  /** Название детали для надписи на модели (марка и модель из каталога). */
  label?: string;
  /** Только у шлангов: точки пути. */
  path?: Vec3[];
}

export interface Clearance {
  kind: "gpu" | "cooler" | "psu";
  usedMm: number;
  maxMm: number;
  spareMm: number;
  level: "ok" | "tight" | "over";
}

export interface SceneModel {
  /** Внутренние размеры корпуса. */
  size: { length: number; height: number; width: number };
  /** Корпус выбран? Если нет — рисуем типовой. */
  hasCase: boolean;
  /** Высота «кожуха» над блоком питания и тип панелей (сетка, глухая…) по сторонам. */
  caseInfo: { shroudTopMm: number; panels: Partial<Record<"front" | "top" | "rear" | "bottom" | "side", PanelTypeT>> };
  /** Центр сокета процессора на поверхности платы — от него считаются вырез в подложке и кулер. */
  socket: Vec3;
  items: SceneItem[];
  clearances: Clearance[];
  /** Ни одной детали не выбрано — рисуем только пустой корпус. */
  empty: boolean;
}

export type PartStatuses = Partial<Record<SinglePartKind, CandidateStatus>>;

type FanWall = "front" | "rear" | "top" | "bottom";
const FLOW: Record<FanWall, Record<"intake" | "exhaust", Vec3>> = {
  front: { intake: [-1, 0, 0], exhaust: [1, 0, 0] },
  rear: { intake: [1, 0, 0], exhaust: [-1, 0, 0] },
  top: { intake: [0, -1, 0], exhaust: [0, 1, 0] },
  bottom: { intake: [0, 1, 0], exhaust: [0, -1, 0] },
};

function level(spareMm: number, tightMm: number): Clearance["level"] {
  return spareMm < 0 ? "over" : spareMm < tightMm ? "tight" : "ok";
}

function largestBoard(pcCase: PcCase | undefined) {
  const supported = pcCase?.motherboardFormFactors ?? ["ATX"];
  return BOARD_ORDER.find((f) => supported.includes(f)) ?? "ATX";
}

/**
 * Габариты корпуса (мм): у корпусов в каталоге нет внешних размеров, поэтому выводим их из того,
 * что в корпус помещается: самая большая плата, самая длинная видеокарта, самый высокий кулер.
 * Этой же функцией пользуются рисунки деталей (src/pictures), чтобы корпус выглядел так же, как в 3D.
 */
export function caseBox(
  pcCase: PcCase | undefined,
  opts: { gpuThicknessMm?: number; board?: (typeof BOARD)[keyof typeof BOARD]; psuWidthMm?: number } = {},
) {
  const { gpuThicknessMm = 0, psuWidthMm = PSU.ATX.widthMm } = opts;
  const maxGpu = pcCase?.maxGpuLengthMm ?? CASE.defaultMaxGpuLengthMm;
  const maxCooler = pcCase?.maxCpuCoolerHeightMm ?? CASE.defaultMaxCoolerHeightMm;
  const biggest = BOARD[largestBoard(pcCase)];
  const board = opts.board ?? biggest;
  const length = Math.max(CASE.rearGapMm + maxGpu + CASE.frontZoneMm, biggest.depthMm + CASE.boardFrontZoneMm);
  // Высота: плата + отсек блока питания; видеокарта в самом нижнем положении не должна упираться в «кожух».
  const heightForBoard = biggest.heightMm + CASE.shroudTopMm + CASE.topGapMm;
  const heightForGpu = CASE.shroudTopMm + 8 + gpuThicknessMm + board.pcieV + CASE.topGapMm;
  const height = Math.max(heightForBoard, heightForGpu);
  const z0 = PARTS.boardTopZMm;
  const width = Math.max(
    z0 + maxCooler + CASE.glassGapMm,
    z0 + PARTS.gpuBaseZMm + PARTS.gpuHeightMm + CASE.glassGapMm,
    psuWidthMm + 20,
    CASE.minWidthMm,
  );
  return { length, height, width, biggestBoard: largestBoard(pcCase) };
}

/** Как воздушный кулер выглядит: башен 1 или 2, вентиляторов по числу башен, размер вентилятора. */
export function airCoolerShape(heightMm: number) {
  const towers = heightMm >= PARTS.cooler.dualTowerFromMm ? 2 : 1;
  const fanSizeMm = heightMm >= PARTS.cooler.bigFanFromMm ? 140 : 120;
  const { towerStackMm: stack, fanThicknessMm: fan } = PARTS.cooler;
  // спереди назад: вентилятор, башня, (вентилятор, башня)
  const depthMm = towers * (stack + fan);
  return { towers, fanSizeMm, fans: towers, depthMm };
}

/** Название для надписи на модели: «бренд модель» (если бренда нет — только модель). */
function nameOf(part: { brand: string; model: string }): string {
  return part.brand === "—" ? part.model : `${part.brand} ${part.model}`;
}

export function buildScene(build: Build, catalog: Catalog, statuses: PartStatuses = {}): SceneModel {
  const cpu = catalog.get("cpu", build.cpuId);
  const mb = catalog.get("motherboard", build.motherboardId);
  const ram = catalog.get("ram", build.ramId);
  const gpu = catalog.get("gpu", build.gpuId);
  const psu = catalog.get("psu", build.psuId);
  const pcCase = catalog.get("case", build.caseId);
  const cooler = catalog.get("cooler", build.coolerId);
  const drives = build.storage.flatMap((entry) => {
    const part = catalog.get("storage", entry.id);
    return part ? Array.from({ length: entry.qty }, () => part) : [];
  });

  const statusOf = (kind: SinglePartKind): CandidateStatus => statuses[kind] ?? "ok";
  const items: SceneItem[] = [];
  const clearances: Clearance[] = [];

  const formFactor = mb?.formFactor ?? largestBoard(pcCase);
  const board = BOARD[formFactor];
  const gpuThickness = gpu ? Math.max(1, gpu.slots) * PARTS.gpuSlotThicknessMm : 0;
  const z0 = PARTS.boardTopZMm;

  // --- Корпус -------------------------------------------------------------
  const maxGpu = pcCase?.maxGpuLengthMm ?? CASE.defaultMaxGpuLengthMm;
  const maxCooler = pcCase?.maxCpuCoolerHeightMm ?? CASE.defaultMaxCoolerHeightMm;
  const x0 = CASE.rearGapMm;
  const psuSpec = psu ? PSU[psu.formFactor] : PSU.ATX;
  const psuLength = psu ? (psu.lengthMm ?? psuSpec.defaultLengthMm) : psuSpec.defaultLengthMm;
  const { length, height, width } = caseBox(pcCase, {
    gpuThicknessMm: gpuThickness,
    board,
    psuWidthMm: psuSpec.widthMm,
  });

  items.push({
    key: "shell",
    role: "shell",
    group: "case",
    partId: pcCase?.id,
    label: pcCase ? nameOf(pcCase) : undefined,
    shape: "box",
    center: [length / 2, height / 2, width / 2],
    size: [length, height, width],
    status: statusOf("case"),
  });

  // --- Материнская плата и точки привязки ----------------------------------
  const y1 = height - CASE.topGapMm;
  const at = (u: number, v: number, z: number): Vec3 => [x0 + u, y1 - v, z];
  const socket = at(board.socketU, board.socketV, z0);
  const anyOnBoard = Boolean(cpu || ram || gpu || cooler);
  if (mb || anyOnBoard) {
    // Плата не выбрана, а детали на неё уже есть — показываем пунктиром, где она встанет.
    items.push({
      key: "motherboard",
      role: "motherboard",
      group: "motherboard",
      partId: mb?.id,
      label: mb ? nameOf(mb) : undefined,
      shape: "box",
      center: [x0 + board.depthMm / 2, y1 - board.heightMm / 2, z0 - PARTS.boardThicknessMm / 2],
      size: [board.depthMm, board.heightMm, PARTS.boardThicknessMm],
      status: statusOf("motherboard"),
      ghost: !mb,
      variant: formFactor,
      spec: { ramSlots: mb?.memorySlots ?? 4 },
    });
  }

  // --- Процессор и охлаждение ----------------------------------------------
  if (cpu) {
    items.push({
      key: "cpu",
      role: "cpu",
      group: "cpu",
      partId: cpu.id,
      label: cpu.model,
      shape: "box",
      center: [socket[0], socket[1], z0 + PARTS.cpuThicknessMm / 2],
      size: [PARTS.cpuSizeMm, PARTS.cpuSizeMm, PARTS.cpuThicknessMm],
      status: statusOf("cpu"),
    });
  }
  if (cooler?.type === "air") {
    const shape = airCoolerShape(cooler.heightMm);
    const finStart = Math.min(PARTS.cooler.finStartZMm, cooler.heightMm * 0.4);
    // Ребра кулера не должны упираться в задний вентилятор: если плата маленькая, сдвигаем их вперёд.
    const finX = Math.max(socket[0], PARTS.cooler.fanThicknessMm + 5 + shape.depthMm / 2);
    const finHeight = Math.max(1, cooler.heightMm - finStart);
    items.push({
      key: "cooler",
      role: "cooler",
      group: "cooler",
      partId: cooler.id,
      label: nameOf(cooler),
      shape: "box",
      center: [finX, socket[1], z0 + finStart + finHeight / 2],
      size: [shape.depthMm, shape.fanSizeMm, finHeight],
      status: statusOf("cooler"),
      anchor: socket,
      spec: { towers: shape.towers, fans: shape.fans, fanSizeMm: shape.fanSizeMm },
    });
    if (pcCase) {
      const spare = maxCooler - cooler.heightMm;
      clearances.push({
        kind: "cooler",
        usedMm: cooler.heightMm,
        maxMm: maxCooler,
        spareMm: spare,
        level: level(spare, CLEARANCE.coolerTightMm),
      });
      items.push({
        key: "limit-cooler",
        role: "limit-cooler",
        shape: "box",
        center: [finX, socket[1], z0 + maxCooler],
        size: [shape.depthMm + 20, shape.fanSizeMm + 20, 1.5],
        status: "ok",
      });
    }
  }
  if (cooler?.type === "aio") {
    items.push({
      key: "pump",
      role: "pump",
      group: "cooler",
      partId: cooler.id,
      label: nameOf(cooler),
      shape: "box",
      center: [socket[0], socket[1], z0 + PARTS.cpuThicknessMm + PARTS.pumpHeightMm / 2],
      size: [PARTS.pumpSizeMm, PARTS.pumpSizeMm, PARTS.pumpHeightMm],
      status: statusOf("cooler"),
      anchor: socket,
    });
  }

  // --- Память --------------------------------------------------------------
  if (ram) {
    const slots = mb?.memorySlots ?? 4;
    const count = Math.min(ram.modules * Math.max(1, build.ramKits), slots);
    ramSlotOrder(slots)
      .slice(0, count)
      .forEach((slot, i) => {
        const [x, y] = at(board.socketU + board.ramFromSocketMm + slot * PARTS.ramPitchMm, board.socketV, z0);
        items.push({
          key: `ram-${i}`,
          role: "ram",
          group: "ram",
          partId: ram.id,
          label: nameOf(ram),
          shape: "box",
          center: [x, y, z0 + PARTS.ramHeightMm / 2],
          size: [PARTS.ramThicknessMm, PARTS.ramLengthMm, PARTS.ramHeightMm],
          status: statusOf("ram"),
          slot,
        });
      });
  }

  // --- Видеокарта ----------------------------------------------------------
  // Карта втыкается в слот перпендикулярно плате: длина — вдоль корпуса от задней стенки,
  // толщина — вниз от слота, высота — от платы в сторону стекла.
  if (gpu) {
    const slotY = y1 - board.pcieV;
    const gpuX0 = x0 + PARTS.gpuBracketMm;
    const gpuX1 = x0 + gpu.lengthMm;
    const top = slotY + 2.5; // верх платы видеокарты с пластиной
    const fans = Math.max(2, Math.min(3, Math.round(gpu.lengthMm / 100)));
    items.push({
      key: "gpu",
      role: "gpu",
      group: "gpu",
      partId: gpu.id,
      label: gpu.chip,
      shape: "box",
      center: [(gpuX0 + gpuX1) / 2, top - (gpuThickness + 2.5) / 2, PARTS.gpuBaseZMm + PARTS.gpuHeightMm / 2],
      size: [gpuX1 - gpuX0, gpuThickness + 2.5, PARTS.gpuHeightMm],
      status: statusOf("gpu"),
      spec: { fans },
    });
    if (pcCase) {
      const spare = maxGpu - gpu.lengthMm;
      clearances.push({
        kind: "gpu",
        usedMm: gpu.lengthMm,
        maxMm: maxGpu,
        spareMm: spare,
        level: level(spare, CLEARANCE.gpuTightMm),
      });
      items.push({
        key: "limit-gpu",
        role: "limit-gpu",
        shape: "box",
        center: [x0 + maxGpu, top - (gpuThickness + 2.5) / 2, PARTS.gpuBaseZMm + PARTS.gpuHeightMm / 2],
        size: [1.5, gpuThickness + 22.5, PARTS.gpuHeightMm + 20],
        status: "ok",
      });
    }
  }

  // --- Блок питания --------------------------------------------------------
  if (psu) {
    items.push({
      key: "psu",
      role: "psu",
      group: "psu",
      partId: psu.id,
      label: nameOf(psu),
      shape: "box",
      center: [psuLength / 2, CASE.floorMm + psuSpec.heightMm / 2, width / 2],
      size: [psuLength, psuSpec.heightMm, psuSpec.widthMm],
      status: statusOf("psu"),
      variant: psu.formFactor,
    });
    if (pcCase?.maxPsuLengthMm && psu.lengthMm) {
      const spare = pcCase.maxPsuLengthMm - psu.lengthMm;
      clearances.push({
        kind: "psu",
        usedMm: psu.lengthMm,
        maxMm: pcCase.maxPsuLengthMm,
        spareMm: spare,
        level: level(spare, CLEARANCE.gpuTightMm),
      });
    }
  }

  // --- Вентиляторы и радиатор ---------------------------------------------
  const wallUsed = addFans(items, build, catalog, cooler, {
    length,
    height,
    width,
    socket,
    psuLength,
    shroudTop: CASE.shroudTopMm,
  });

  // --- Накопители ----------------------------------------------------------
  addDrives(items, drives, mb, board.m2, { x0, y1, z0, length, width, psuLength, bottomFans: wallUsed.bottom > 0 });

  const empty = !cpu && !mb && !ram && !gpu && !psu && !pcCase && !cooler && drives.length === 0;
  return {
    size: { length, height, width },
    hasCase: Boolean(pcCase),
    caseInfo: { shroudTopMm: CASE.shroudTopMm, panels: pcCase?.panels ?? { front: "mesh", top: "mesh" } },
    socket,
    items,
    clearances,
    empty,
  };
}

function addDrives(
  items: SceneItem[],
  list: readonly Storage[],
  mb: Motherboard | undefined,
  m2Spots: readonly (readonly [number, number])[],
  dims: { x0: number; y1: number; z0: number; length: number; width: number; psuLength: number; bottomFans: boolean },
) {
  const m2Limit = Math.min(mb?.m2Slots ?? 3, m2Spots.length);
  let m2 = 0;
  let sata = 0;
  let sataY = CASE.floorMm + (dims.bottomFans ? PARTS.fanThicknessMm + 2 : 2);
  const ceiling = CASE.shroudTopMm - CASE.shroudThicknessMm - 2;
  list.forEach((d) => {
    if (d.interface.startsWith("m2")) {
      if (m2 >= m2Limit) return;
      const [u, v] = m2Spots[m2];
      items.push({
        key: `storage-m2-${m2}`,
        role: "storage",
        group: "storage",
        partId: d.id,
        label: nameOf(d),
        shape: "box",
        center: [dims.x0 + u, dims.y1 - v, dims.z0 + PARTS.m2.thicknessMm / 2],
        size: [PARTS.m2.lengthMm, PARTS.m2.widthMm, PARTS.m2.thicknessMm],
        status: "ok",
        variant: "m2",
        slot: m2,
      });
      m2++;
      return;
    }
    if (sata >= PARTS.maxDrawnDrives) return;
    const is35 = d.interface === "sata-3.5";
    const spec = is35 ? PARTS.sata35 : PARTS.sata25;
    if (sataY + spec.heightMm > ceiling) return;
    // Отсек накопителей — перед блоком питания и позади передних вентиляторов.
    const xEnd = dims.length - PARTS.driveFrontGapMm;
    const xStart = Math.max(dims.psuLength + 8, xEnd - spec.lengthMm);
    items.push({
      key: `storage-sata-${sata}`,
      role: "storage",
      group: "storage",
      partId: d.id,
      label: nameOf(d),
      shape: "box",
      center: [xStart + spec.lengthMm / 2, sataY + spec.heightMm / 2, dims.width / 2],
      size: [spec.lengthMm, spec.heightMm, spec.depthMm],
      status: "ok",
      variant: is35 ? "sata35" : "sata25",
      slot: sata,
    });
    sataY += spec.heightMm + 4;
    sata++;
  });
}

function addFans(
  items: SceneItem[],
  build: Build,
  catalog: Catalog,
  cooler: Cooler | undefined,
  dims: {
    length: number;
    height: number;
    width: number;
    socket: Vec3;
    psuLength: number;
    shroudTop: number;
  },
): Record<FanWall, number> {
  const { length, height, width, socket, psuLength, shroudTop } = dims;
  const t = PARTS.fanThicknessMm;
  const edge = PARTS.fanEdgeMm;

  // Курсор по стенке: сколько миллиметров вдоль неё уже занято (радиатором и вентиляторами).
  const used: Record<FanWall, number> = { front: 0, rear: 0, top: 0, bottom: 0 };
  const vertical = (w: FanWall) => w === "front" || w === "rear";
  /** Где на стенке заканчивается свободное место: для вертикальных — нижняя граница по y, для горизонтальных — по x. */
  const start: Record<FanWall, number> = {
    front: height - PARTS.wallInsetMm,
    rear: Math.min(height - PARTS.wallInsetMm, socket[1] + 70),
    top: t + 4, // правее заднего вентилятора
    bottom: length - edge,
  };
  /** Центр отрезка длиной extent на стенке; undefined — не помещается. */
  const slot = (wall: FanWall, extent: number): number | undefined => {
    const offset = used[wall];
    if (wall === "front" || wall === "rear") {
      const topEdge = start[wall] - offset;
      const floor = wall === "rear" ? shroudTop : 5;
      return topEdge - extent >= floor ? topEdge - extent / 2 : undefined;
    }
    if (wall === "top") {
      const left = start.top + offset;
      return left + extent <= length - edge ? left + extent / 2 : undefined;
    }
    // низ: идём от передней стенки назад, но не заходим на блок питания
    const right = start.bottom - offset;
    return right - extent >= psuLength + edge ? right - extent / 2 : undefined;
  };
  /** Центр фигуры на стенке: along — вдоль стенки, depth — расстояние от стенки внутрь. */
  const place = (wall: FanWall, along: number, depth: number): Vec3 => {
    const across = width / 2;
    if (wall === "front") return [length - depth, along, across];
    if (wall === "rear") return [depth, along, across];
    if (wall === "top") return [along, height - depth, across];
    return [along, CASE.floorMm + depth, across];
  };
  const fanBox = (wall: FanWall, size: number): Vec3 => (vertical(wall) ? [t, size, size] : [size, t, size]);

  // Радиатор СЖО занимает место на стенке и несёт свои вентиляторы.
  if (cooler?.type === "aio" && build.radiator && build.radiator.position !== "side") {
    const wall = build.radiator.position as FanWall;
    const len = cooler.radiatorSizeMm;
    const along = slot(wall, len);
    if (along !== undefined) {
      const rt = PARTS.radiatorThicknessMm;
      const size = vertical(wall) ? ([rt, len, cooler.fanSizeMm] as const) : ([len, rt, cooler.fanSizeMm] as const);
      const radCenter = place(wall, along, rt / 2);
      items.push({
        key: "radiator",
        role: "radiator",
        group: "cooler",
        partId: cooler.id,
        shape: "box",
        center: radCenter,
        size,
        status: "ok",
      });
      const fanLen = len / cooler.fanCount;
      for (let i = 0; i < cooler.fanCount; i++) {
        // вентиляторы радиатора стоят с внутренней стороны, подряд вдоль его длинной стороны
        const pos = along - len / 2 + (i + 0.5) * fanLen;
        items.push({
          key: `radiator-fan-${i}`,
          role: "radiator-fan",
          group: "cooler",
          partId: cooler.id,
          shape: "fan",
          center: place(wall, pos, rt + t / 2),
          size: fanBox(wall, cooler.fanSizeMm),
          status: "ok",
          flow: FLOW[wall][build.radiator.direction],
          direction: build.radiator.direction,
        });
      }
      used[wall] += len;
      addHoses(items, { wall, radCenter, len, size, socket, rt, width });
    }
  }

  build.fans.forEach((group, g) => {
    if (group.position === "side") return; // боковые вентиляторы закрыли бы обзор — не рисуем
    const wall = group.position as FanWall;
    const fan = catalog.get("fan", group.fanId);
    if (!fan) return;
    for (let i = 0; i < group.count; i++) {
      const along = slot(wall, fan.sizeMm);
      if (along === undefined) break;
      items.push({
        key: `fan-${g}-${i}`,
        role: "fan",
        group: "fan",
        partId: fan.id,
        shape: "fan",
        center: place(wall, along, t / 2),
        size: fanBox(wall, fan.sizeMm),
        status: "ok",
        flow: FLOW[wall][group.direction],
        direction: group.direction,
      });
      used[wall] += fan.sizeMm;
    }
  });
  return used;
}

/** Два шланга от помпы к концу радиатора, ближнему к процессору. */
function addHoses(
  items: SceneItem[],
  d: {
    wall: FanWall;
    radCenter: Vec3;
    len: number;
    size: Vec3;
    socket: Vec3;
    rt: number;
    width: number;
  },
) {
  const { wall, radCenter, len, size, socket, width } = d;
  const pumpTop = PARTS.boardTopZMm + PARTS.cpuThicknessMm + PARTS.pumpHeightMm;
  // Длинная ось радиатора и конец, который ближе к сокету.
  const axis = wall === "front" || wall === "rear" ? 1 : 0;
  const sign = Math.sign(socket[axis] - radCenter[axis]) || 1;
  // Шланг выходит из торца радиатора вдоль его длинной стороны, плавно поворачивает к плате,
  // идёт над памятью и входит в помпу сбоку. Два шланга идут рядом, не пересекаясь.
  const pumpXY = [socket[0], socket[1]] as const;
  const lift = pumpTop + 26; // высота «перегона» над платой, выше памяти и кулера не заходим
  // Штуцеры — на боковой грани радиатора у его конца, на 22 мм друг от друга. Выбираем грань, у которой больше места
  // до стекла или до платы: шланг выходит наружу от радиатора, а не уходит за его вентиляторы.
  const glassFace = radCenter[2] + size[2] / 2;
  const boardFace = radCenter[2] - size[2] / 2;
  const useGlass = width - 6 - glassFace >= 34 || width - 6 - glassFace >= boardFace - 6;
  const zSign = useGlass ? 1 : -1;
  const face = useGlass ? glassFace : boardFace;
  const stubZ = Math.min(width - 10, Math.max(12, face + zSign * 20));
  const side = (s: number): Vec3[] => {
    const port: [number, number, number] = [radCenter[0], radCenter[1], face - zSign * 4];
    port[axis] += sign * (len / 2 - 20 - (s > 0 ? 22 : 0));
    const stub: [number, number, number] = [port[0], port[1], stubZ];
    // направление «от радиатора к помпе» на плоскости платы и поперечный сдвиг, чтобы шланги шли рядом
    const dx = pumpXY[0] - stub[0];
    const dy = pumpXY[1] - stub[1];
    const dl = Math.hypot(dx, dy) || 1;
    const dir: [number, number] = [dx / dl, dy / dl];
    const perp: [number, number] = [-dir[1], dir[0]];
    const gap = s * 11;
    const at = (t: number, z: number): Vec3 => [stub[0] + dx * t + perp[0] * gap, stub[1] + dy * t + perp[1] * gap, z];
    const entry: Vec3 = [pumpXY[0] + perp[0] * gap * 1.4, pumpXY[1] + perp[1] * gap * 1.4, pumpTop - 4];
    const above: Vec3 = [entry[0] - dir[0] * 16, entry[1] - dir[1] * 16, pumpTop + 12];
    // первые 70 мм идём на высоте штуцера — над вентиляторами, потом опускаемся к высоте «перегона»
    const t1 = Math.min(0.4, 70 / dl);
    const tEnd = Math.min(0.95, Math.max(t1 + 0.4, 1 - 52 / dl));
    const lerp = (k: number) => t1 + (tEnd - t1) * k;
    return [
      port,
      stub,
      at(t1, stubZ),
      at(lerp(0.4), (stubZ + lift) / 2),
      at(lerp(0.75), lift + (s > 0 ? 4 : 0)),
      at(tEnd, lift - 6),
      above,
      entry,
    ];
  };
  items.push(
    {
      key: "hose-0",
      role: "hose",
      group: "cooler",
      shape: "tube",
      center: radCenter,
      size: [1, 1, 1],
      status: "ok",
      path: side(-1),
    },
    {
      key: "hose-1",
      role: "hose",
      group: "cooler",
      shape: "tube",
      center: radCenter,
      size: [1, 1, 1],
      status: "ok",
      path: side(1),
    },
  );
}
