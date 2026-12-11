/**
 * Раскладка 3D-сцены: из сборки (Build + каталог) получаем список простых фигур с координатами.
 * Чистая функция — без three.js, React и браузера; рисованием занимается components/viewer.
 *
 * Система координат (миллиметры): x — от передней стенки (0) к задней (length), y — вверх от пола,
 * z — от задней панели платы (0) к боковой стеклянной стенке (width). Смотрим со стороны +z,
 * поэтому перед корпуса оказывается слева, а задняя панель — справа.
 *
 * Каждая фигура помнит partId — id детали в каталоге. Позже по нему подставим настоящую 3D-модель
 * конкретного изделия вместо обобщённой формы (см. components/viewer/PcViewer).
 */
import type { Catalog } from "@/catalog/catalog";
import type { SinglePartKind } from "@/domain/build-helpers";
import type { Build, Cooler, Motherboard, PcCase, Storage } from "@/domain/types";
import type { CandidateStatus } from "@/engine";
import { CLEARANCE } from "@/engine/constants";
import { BOARD, BOARD_ORDER, CASE, PARTS, PSU, ramSlotOrder } from "./constants";

export type Vec3 = readonly [number, number, number];

export type SceneRole =
  | "shell"
  | "shroud"
  | "motherboard"
  | "cpu"
  | "cooler"
  | "pump"
  | "radiator"
  | "radiator-fan"
  | "ram"
  | "gpu"
  | "psu"
  | "storage"
  | "fan"
  | "limit-gpu"
  | "limit-cooler";

export interface SceneItem {
  /** Уникален в пределах сцены — по нему рисовалка находит фигуру при обновлении. */
  key: string;
  role: SceneRole;
  /** id детали в каталоге; у служебных форм (кожух, линии предела) нет. */
  partId?: string;
  shape: "box" | "fan";
  center: Vec3;
  size: Vec3;
  /** Как деталь выглядит среди остальных: подходит / подойдёт, но… / не подходит. */
  status: CandidateStatus;
  /** Только у вентиляторов: куда дует воздух (единичный вектор) и вдув это или выдув. */
  flow?: Vec3;
  direction?: "intake" | "exhaust";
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
  items: SceneItem[];
  clearances: Clearance[];
  /** Ни одной детали не выбрано — рисуем только пустой корпус. */
  empty: boolean;
}

export type PartStatuses = Partial<Record<SinglePartKind, CandidateStatus>>;

type FanWall = "front" | "rear" | "top" | "bottom";
const FLOW: Record<FanWall, Record<"intake" | "exhaust", Vec3>> = {
  front: { intake: [1, 0, 0], exhaust: [-1, 0, 0] },
  rear: { intake: [-1, 0, 0], exhaust: [1, 0, 0] },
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

  // --- Корпус -------------------------------------------------------------
  const maxGpu = pcCase?.maxGpuLengthMm ?? CASE.defaultMaxGpuLengthMm;
  const maxCooler = pcCase?.maxCpuCoolerHeightMm ?? CASE.defaultMaxCoolerHeightMm;
  const biggest = BOARD[largestBoard(pcCase)];
  const length = Math.max(maxGpu + CASE.rearGapMm + CASE.frontZoneMm, biggest.depthMm + CASE.boardFrontZoneMm);
  const height = biggest.heightMm + CASE.shroudTopMm + CASE.topGapMm + CASE.topExtraMm;
  const width = Math.max(maxCooler + CASE.widthMarginMm, CASE.minWidthMm);

  items.push({
    key: "shell",
    role: "shell",
    partId: pcCase?.id,
    shape: "box",
    center: [length / 2, height / 2, width / 2],
    size: [length, height, width],
    status: statusOf("case"),
  });
  items.push({
    key: "shroud",
    role: "shroud",
    shape: "box",
    center: [length / 2, CASE.shroudTopMm - CASE.shroudThicknessMm / 2, width / 2],
    size: [length, CASE.shroudThicknessMm, width],
    status: "ok",
  });

  // --- Материнская плата и точки привязки ----------------------------------
  // Плата не выбрана — всё равно считаем, где она стояла бы, чтобы детали не «висели в воздухе».
  const board = BOARD[mb?.formFactor ?? largestBoard(pcCase)];
  const x1 = length - CASE.rearGapMm;
  const y1 = height - CASE.topGapMm;
  const socket = {
    x: x1 - PARTS.socketFromRearFrac * board.depthMm,
    y: y1 - PARTS.socketFromTopFrac * board.heightMm,
  };
  if (mb) {
    items.push({
      key: "motherboard",
      role: "motherboard",
      partId: mb.id,
      shape: "box",
      center: [x1 - board.depthMm / 2, y1 - board.heightMm / 2, PARTS.boardThicknessMm / 2],
      size: [board.depthMm, board.heightMm, PARTS.boardThicknessMm],
      status: statusOf("motherboard"),
    });
  }

  // --- Процессор и охлаждение ----------------------------------------------
  if (cpu) {
    items.push({
      key: "cpu",
      role: "cpu",
      partId: cpu.id,
      shape: "box",
      center: [socket.x, socket.y, PARTS.boardThicknessMm + PARTS.cpuThicknessMm / 2],
      size: [PARTS.cpuSizeMm, PARTS.cpuSizeMm, PARTS.cpuThicknessMm],
      status: statusOf("cpu"),
    });
  }
  if (cooler?.type === "air") {
    const depthZ = Math.max(1, cooler.heightMm - PARTS.towerBaseZMm);
    items.push({
      key: "cooler",
      role: "cooler",
      partId: cooler.id,
      shape: "box",
      center: [socket.x, socket.y, PARTS.towerBaseZMm + depthZ / 2],
      size: [PARTS.towerWidthMm, PARTS.towerDepthMm, depthZ],
      status: statusOf("cooler"),
    });
    if (pcCase) {
      clearances.push({
        kind: "cooler",
        usedMm: cooler.heightMm,
        maxMm: maxCooler,
        spareMm: maxCooler - cooler.heightMm,
        level: level(maxCooler - cooler.heightMm, CLEARANCE.coolerTightMm),
      });
      items.push({
        key: "limit-cooler",
        role: "limit-cooler",
        shape: "box",
        center: [socket.x, socket.y, maxCooler],
        size: [PARTS.towerWidthMm + 30, PARTS.towerDepthMm + 30, 1.5],
        status: "ok",
      });
    }
  }
  if (cooler?.type === "aio") {
    items.push({
      key: "pump",
      role: "pump",
      partId: cooler.id,
      shape: "box",
      center: [socket.x, socket.y, PARTS.boardThicknessMm + PARTS.pumpHeightMm / 2 + 4],
      size: [PARTS.pumpSizeMm, PARTS.pumpSizeMm, PARTS.pumpHeightMm],
      status: statusOf("cooler"),
    });
  }

  // --- Память --------------------------------------------------------------
  if (ram) {
    const slots = mb?.memorySlots ?? 4;
    const count = Math.min(ram.modules * Math.max(1, build.ramKits), slots);
    ramSlotOrder(slots)
      .slice(0, count)
      .forEach((slot, i) => {
        items.push({
          key: `ram-${i}`,
          role: "ram",
          partId: ram.id,
          shape: "box",
          center: [
            socket.x - PARTS.ramFromSocketMm - slot * PARTS.ramPitchMm,
            socket.y,
            PARTS.boardThicknessMm + PARTS.ramHeightMm / 2,
          ],
          size: [PARTS.ramThicknessMm, PARTS.ramLengthMm, PARTS.ramHeightMm],
          status: statusOf("ram"),
        });
      });
  }

  // --- Видеокарта ----------------------------------------------------------
  if (gpu) {
    const thickness = Math.max(1, gpu.slots) * PARTS.gpuSlotThicknessMm;
    const slotY = y1 - PARTS.gpuSlotFromTopFrac * board.heightMm;
    const bottom = Math.max(slotY - PARTS.gpuHeightMm / 2, CASE.shroudTopMm + 5);
    const gpuY = bottom + PARTS.gpuHeightMm / 2;
    const gpuZ = PARTS.gpuBaseZMm + thickness / 2;
    items.push({
      key: "gpu",
      role: "gpu",
      partId: gpu.id,
      shape: "box",
      center: [x1 - gpu.lengthMm / 2, gpuY, gpuZ],
      size: [gpu.lengthMm, PARTS.gpuHeightMm, thickness],
      status: statusOf("gpu"),
    });
    if (pcCase) {
      clearances.push({
        kind: "gpu",
        usedMm: gpu.lengthMm,
        maxMm: maxGpu,
        spareMm: maxGpu - gpu.lengthMm,
        level: level(maxGpu - gpu.lengthMm, CLEARANCE.gpuTightMm),
      });
      items.push({
        key: "limit-gpu",
        role: "limit-gpu",
        shape: "box",
        center: [x1 - maxGpu, gpuY, gpuZ],
        size: [1.5, PARTS.gpuHeightMm + 20, thickness + 30],
        status: "ok",
      });
    }
  }

  // --- Блок питания --------------------------------------------------------
  if (psu) {
    const spec = PSU[psu.formFactor];
    const psuLength = psu.lengthMm ?? spec.defaultLengthMm;
    items.push({
      key: "psu",
      role: "psu",
      partId: psu.id,
      shape: "box",
      center: [length - psuLength / 2, spec.heightMm / 2, width / 2],
      size: [psuLength, spec.heightMm, spec.widthMm],
      status: statusOf("psu"),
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

  // --- Накопители ----------------------------------------------------------
  addDrives(items, drives, mb, socket);

  // --- Вентиляторы и радиатор ---------------------------------------------
  addFans(items, build, catalog, cooler, { length, height, width, socketY: socket.y });

  const empty = !cpu && !mb && !ram && !gpu && !psu && !pcCase && !cooler && drives.length === 0;
  return { size: { length, height, width }, items, clearances, empty };
}

function addDrives(
  items: SceneItem[],
  list: readonly Storage[],
  mb: Motherboard | undefined,
  socket: { x: number; y: number },
) {
  const m2Limit = mb?.m2Slots ?? 3;
  let m2 = 0;
  let sataY = 6;
  let sata = 0;
  list.forEach((d) => {
    if (d.interface.startsWith("m2")) {
      if (m2 >= m2Limit) return;
      items.push({
        key: `storage-m2-${m2}`,
        role: "storage",
        partId: d.id,
        shape: "box",
        center: [
          socket.x,
          socket.y - PARTS.m2.fromSocketMm - m2 * PARTS.m2.pitchMm,
          PARTS.boardThicknessMm + PARTS.m2.thicknessMm / 2,
        ],
        size: [PARTS.m2.lengthMm, PARTS.m2.widthMm, PARTS.m2.thicknessMm],
        status: "ok",
      });
      m2++;
      return;
    }
    if (sata >= PARTS.maxDrawnDrives) return;
    const spec = d.interface === "sata-3.5" ? PARTS.sata35 : PARTS.sata25;
    if (sataY + spec.heightMm > CASE.shroudTopMm - CASE.shroudThicknessMm - 2) return;
    items.push({
      key: `storage-sata-${sata}`,
      role: "storage",
      partId: d.id,
      shape: "box",
      center: [15 + spec.lengthMm / 2, sataY + spec.heightMm / 2, 15 + spec.depthMm / 2],
      size: [spec.lengthMm, spec.heightMm, spec.depthMm],
      status: "ok",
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
  dims: { length: number; height: number; width: number; socketY: number },
) {
  const { length, height, width, socketY } = dims;
  const t = PARTS.fanThicknessMm;
  const edge = PARTS.fanEdgeMm;

  // Курсор по стенке: сколько миллиметров вдоль неё уже занято (радиатором и вентиляторами).
  const used: Record<FanWall, number> = { front: 0, rear: 0, top: 0, bottom: 0 };
  const vertical = (w: FanWall) => w === "front" || w === "rear";
  const start: Record<FanWall, number> = {
    front: height - PARTS.wallInsetMm,
    rear: Math.min(height - PARTS.wallInsetMm, socketY + 70),
    top: length - edge,
    bottom: edge,
  };
  /** Центр отрезка длиной extent на стенке; undefined — не помещается в корпус. */
  const slot = (wall: FanWall, extent: number): number | undefined => {
    const offset = used[wall];
    if (wall === "front" || wall === "rear") {
      const top = start[wall] - offset;
      return top - extent >= 0 ? top - extent / 2 : undefined;
    }
    if (wall === "top") {
      const right = start.top - offset;
      return right - extent >= 0 ? right - extent / 2 : undefined;
    }
    const left = start.bottom + offset;
    return left + extent <= length ? left + extent / 2 : undefined;
  };
  /** Ось стенки: центр по x или по y, остальные координаты — у самой стенки. */
  const place = (wall: FanWall, along: number, depthFromWall: number): Vec3 => {
    const across = width / 2;
    if (wall === "front") return [depthFromWall, along, across];
    if (wall === "rear") return [length - depthFromWall, along, across];
    if (wall === "top") return [along, height - depthFromWall, across];
    return [along, depthFromWall, across];
  };
  const fanBox = (wall: FanWall, size: number): Vec3 => (vertical(wall) ? [t, size, size] : [size, t, size]);

  // Радиатор СЖО занимает место на стенке и несёт свои вентиляторы.
  if (cooler?.type === "aio" && build.radiator && build.radiator.position !== "side") {
    const wall = build.radiator.position as FanWall;
    const len = cooler.radiatorSizeMm;
    const along = slot(wall, len);
    if (along !== undefined) {
      const rt = PARTS.radiatorThicknessMm;
      const thick = vertical(wall) ? ([rt, len, cooler.fanSizeMm] as const) : ([len, rt, cooler.fanSizeMm] as const);
      items.push({
        key: "radiator",
        role: "radiator",
        partId: cooler.id,
        shape: "box",
        center: place(wall, along, rt / 2),
        size: thick,
        status: "ok",
      });
      const fanLen = len / cooler.fanCount;
      for (let i = 0; i < cooler.fanCount; i++) {
        // вентиляторы радиатора стоят с внутренней стороны, подряд вдоль его длинной стороны
        const pos = wall === "bottom" ? along - len / 2 + (i + 0.5) * fanLen : along + len / 2 - (i + 0.5) * fanLen;
        items.push({
          key: `radiator-fan-${i}`,
          role: "radiator-fan",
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
}
