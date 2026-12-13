/**
 * Рисунки всех деталей, кроме корпуса (он в case.ts). Размеры — из каталога, недостающее —
 * из той же типовой геометрии, что у 3D (`src/viewer/constants.ts`).
 */
import type { Cooler, Cpu, Fan, Gpu, Motherboard, Psu, Ram, Storage } from "@/domain/types";
import { BOARD, PARTS, PSU, ramSlotOrder } from "@/viewer/constants";
import { airCoolerShape } from "@/viewer/scene";
import type { Picture, Shape } from "./types";

/** Рамки категорий — постоянные, поэтому детали одной категории сравнимы по размеру. */
export const FRAMES = {
  gpu: { width: 430, height: 190 },
  cpu: { width: 70, height: 70 },
  motherboard: { width: 330, height: 340 },
  ram: { width: 200, height: 90 },
  airCooler: { width: 190, height: 190 },
  aio: { width: 480, height: 200 },
  psu: { width: 200, height: 220 },
  fan: { width: 210, height: 210 },
  storage: { width: 160, height: 115 },
} as const;

const rect = (x: number, y: number, w: number, h: number, role: Shape["role"], r = 3): Shape => ({
  kind: "rect",
  x,
  y,
  w,
  h,
  r,
  role,
});
const circle = (cx: number, cy: number, r: number, role: Shape["role"]): Shape => ({ kind: "circle", cx, cy, r, role });
const line = (x1: number, y1: number, x2: number, y2: number, role: Shape["role"]): Shape => ({
  kind: "line",
  x1,
  y1,
  x2,
  y2,
  role,
});

/** Вентилятор «в лоб»: круг лопастей и ступица. */
const fanFace = (cx: number, cy: number, r: number): Shape[] => [
  circle(cx, cy, r, "fan"),
  circle(cx, cy, r * 0.3, "detail"),
];

/**
 * Видеокарта: вид сбоку на кожух. Длина — из каталога; полоса сверху — толщина (по слотам),
 * как если смотреть чуть сверху. Вентиляторов рисуем два у всех открытых кожухов: сколько их
 * на самом деле, каталог не знает.
 */
export function gpuPicture(gpu: Gpu): Picture {
  const f = FRAMES.gpu;
  const edge = Math.max(1, gpu.slots) * PARTS.gpuSlotThicknessMm * 0.5;
  const len = Math.min(gpu.lengthMm, f.width - 30);
  const face = Math.min(PARTS.gpuHeightMm, f.height - 20 - edge);
  const x = (f.width - len) / 2;
  const y = f.height - 10 - face - edge;
  const shapes: Shape[] = [
    rect(x, y, len, face + edge, "body", 6),
    rect(x, y, len, edge, "detail", 6),
    // планка с разъёмами у заднего края
    rect(x - 6, y + edge - 4, 6, face + 8, "detail", 1),
  ];
  if (gpu.coolerType === "open-air") {
    const r = Math.min(face * 0.4, len / 4 - 6);
    for (const k of [1, 3]) shapes.push(...fanFace(x + (len * k) / 4, y + edge + face / 2, r));
  } else {
    // турбина: один вентилятор у заднего края, кожух закрыт
    shapes.push(...fanFace(x + len - face / 2 - 6, y + edge + face / 2, face * 0.32));
  }
  return { ...f, shapes };
}

/** Процессор: квадратный чип. У AM4 ножки на самом процессоре — рисуем их снизу. */
export function cpuPicture(cpu: Cpu): Picture {
  const f = FRAMES.cpu;
  const s = PARTS.cpuSizeMm;
  const x = (f.width - s) / 2;
  const y = 8;
  const shapes: Shape[] = [rect(x, y, s, s, "body", 3), rect(x + 7, y + 7, s - 14, s - 14, "detail", 2)];
  if (cpu.socket === "AM4") {
    for (let px = x + 3; px <= x + s - 3; px += 4) shapes.push(line(px, y + s, px, y + s + 6, "detail"));
  } else {
    shapes.push(rect(x + 2, y + s, s - 4, 2.5, "detail", 1));
  }
  if (cpu.boxedCooler) shapes.push(...fanFace(x + s + 4, y + s + 6, 9));
  return { ...f, shapes };
}

/** Материнская плата: размер по форм-фактору, сокет, слоты памяти, слот видеокарты, слоты M.2. */
export function motherboardPicture(mb: Motherboard): Picture {
  const f = FRAMES.motherboard;
  const b = BOARD[mb.formFactor];
  const x = (f.width - b.depthMm) / 2;
  const y = f.height - 6 - b.heightMm;
  const shapes: Shape[] = [rect(x, y, b.depthMm, b.heightMm, "body", 4)];
  shapes.push(rect(x + b.socketU - 22, y + b.socketV - 22, 44, 44, "detail", 2));
  const ramX = x + b.socketU + b.ramFromSocketMm;
  const order = ramSlotOrder(mb.memorySlots);
  for (let i = 0; i < order.length; i++) {
    shapes.push(rect(ramX + i * PARTS.ramPitchMm, y + b.socketV - 62, 4, Math.min(124, b.heightMm - 20), "detail", 1));
  }
  shapes.push(rect(x + 12, y + b.pcieV - 3, Math.min(90, b.depthMm - 20), 6, "detail", 1));
  for (const [u, v] of b.m2.slice(0, mb.m2Slots)) shapes.push(rect(x + u - 30, y + v - 5, 60, 10, "ghost", 2));
  return { ...f, shapes };
}

/** Память: планки комплекта чуть веером, высота — из каталога (нет — обычные 32 мм). */
export function ramPicture(ram: Ram): Picture {
  const f = FRAMES.ram;
  const h = Math.min(ram.heightMm ?? PARTS.ramHeightMm, f.height - 30);
  const n = Math.min(ram.modules, 4);
  const shapes: Shape[] = [];
  for (let i = 0; i < n; i++) {
    const x = 10 + (n - 1 - i) * 14;
    const y = f.height - 8 - h - (n - 1 - i) * 6;
    shapes.push(rect(x, y, PARTS.ramLengthMm, h, "body", 2));
    shapes.push(rect(x + 4, y + h - 5, PARTS.ramLengthMm - 8, 3, "detail", 1));
  }
  return { ...f, shapes };
}

/** Кулер: башня (высота из каталога) с вентилятором сбоку или водянка — радиатор с вентиляторами и помпа. */
export function coolerPicture(cooler: Cooler): Picture {
  if (cooler.type === "air") {
    const f = FRAMES.airCooler;
    const shape = airCoolerShape(cooler.heightMm);
    const h = Math.min(cooler.heightMm, f.height - 10);
    const { towerStackMm: tower, fanThicknessMm: fanT } = PARTS.cooler;
    const total = shape.towers * (tower + fanT);
    let x = (f.width - total) / 2;
    const yBase = f.height - 6;
    const shapes: Shape[] = [rect(f.width / 2 - 22, yBase - 8, 44, 8, "detail", 2)];
    for (let i = 0; i < shape.towers; i++) {
      const fanH = Math.min(shape.fanSizeMm, h - 14);
      shapes.push(rect(x, yBase - 8 - fanH, fanT, fanH, "fan", 3));
      x += fanT;
      shapes.push(rect(x, yBase - h, tower, h - 8, "body", 2));
      for (let fy = yBase - h + 8; fy < yBase - 14; fy += 9) shapes.push(line(x + 3, fy, x + tower - 3, fy, "detail"));
      x += tower;
    }
    return { ...f, shapes };
  }
  const f = FRAMES.aio;
  const width = cooler.fanSizeMm + 10;
  const len = cooler.radiatorSizeMm + 20;
  const x = 12;
  const y = (f.height - width) / 2;
  const shapes: Shape[] = [rect(x, y, len, width, "body", 4)];
  const step = cooler.radiatorSizeMm / cooler.fanCount;
  for (let i = 0; i < cooler.fanCount; i++) {
    shapes.push(...fanFace(x + 10 + step * (i + 0.5), y + width / 2, cooler.fanSizeMm * 0.45));
  }
  const pumpX = f.width - 12 - PARTS.pumpSizeMm / 2;
  shapes.push(line(x + len, y + width * 0.35, pumpX, f.height / 2 - 10, "detail"));
  shapes.push(line(x + len, y + width * 0.65, pumpX, f.height / 2 + 10, "detail"));
  shapes.push(circle(pumpX, f.height / 2, PARTS.pumpSizeMm / 2, "body"));
  shapes.push(circle(pumpX, f.height / 2, PARTS.pumpSizeMm / 4, "detail"));
  return { ...f, shapes };
}

/** Блок питания: вид сверху на коробку с вентилятором; длина из каталога или типовая. */
export function psuPicture(psu: Psu): Picture {
  const f = FRAMES.psu;
  const spec = PSU[psu.formFactor];
  const len = Math.min(psu.lengthMm ?? spec.defaultLengthMm, f.height - 10);
  const w = spec.widthMm;
  const x = (f.width - w) / 2;
  const y = f.height - 6 - len;
  const r = Math.min(w, len) * 0.38;
  return {
    ...f,
    shapes: [rect(x, y, w, len, "body", 4), ...fanFace(x + w / 2, y + len / 2, r)],
  };
}

/** Вентилятор: рамка и круг лопастей нужного размера. */
export function fanPicture(fan: Fan): Picture {
  const f = FRAMES.fan;
  const s = fan.sizeMm;
  const x = (f.width - s) / 2;
  const y = (f.height - s) / 2;
  return { ...f, shapes: [rect(x, y, s, s, "body", 8), ...fanFace(f.width / 2, f.height / 2, s * 0.46)] };
}

/** Накопитель: планка M.2, плоский 2,5″ или толстый 3,5″ — по размеру. */
export function storagePicture(storage: Storage): Picture {
  const f = FRAMES.storage;
  const shapes: Shape[] = [];
  if (storage.interface === "m2-nvme" || storage.interface === "m2-sata") {
    const { lengthMm: l, widthMm: w } = PARTS.m2;
    const x = (f.width - l) / 2;
    const y = (f.height - w) / 2;
    shapes.push(rect(x, y, l, w, "body", 2));
    for (const cx of [x + 18, x + 40]) shapes.push(rect(cx, y + 4, 16, w - 8, "detail", 1));
    shapes.push(rect(x + l - 6, y + 2, 4, w - 4, "detail", 1));
  } else {
    const big = storage.interface === "sata-3.5";
    const spec = big ? PARTS.sata35 : PARTS.sata25;
    const x = (f.width - spec.lengthMm) / 2;
    const y = (f.height - spec.depthMm) / 2;
    shapes.push(rect(x, y, spec.lengthMm, spec.depthMm, "body", 4));
    if (big) shapes.push(circle(x + spec.lengthMm * 0.45, y + spec.depthMm / 2, spec.depthMm * 0.36, "detail"));
    shapes.push(rect(x + spec.lengthMm - 6, y + 10, 4, 26, "detail", 1));
  }
  return { ...f, shapes };
}
