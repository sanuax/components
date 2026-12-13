/**
 * Рисунок корпуса — два вида рядом:
 * - сбоку через боковую панель, перёд справа (как в 3D-обзоре): где вентиляторы и куда дуют;
 * - спереди, как корпус стоит в магазине: сетка или глухая панель, круги вентиляторов за ней.
 *
 * Размер — из того, что в корпус помещается (`caseBox`, общая с 3D функция), поэтому все корпуса
 * в одном масштабе. Видно: где сетка, какие вентиляторы есть в комплекте и куда дуют, где пустые места
 * под вентиляторы, бледным — плата и кожух блока питания для понимания размера.
 */
import type { PanelTypeT, PcCase } from "@/domain/types";
import { BOARD, CASE } from "@/viewer/constants";
import { caseBox } from "@/viewer/scene";
import type { Picture, Shape } from "./types";

/**
 * Рамка всех корпусов: влезают оба вида самого большого корпуса каталога
 * (сбоку ≈520 × 490 мм, спереди ≈200 мм в ширину) и стрелки у стенок.
 */
export const CASE_FRAME = { width: 800, height: 540 } as const;
/** Расстояние между видом сбоку и видом спереди. */
const VIEWS_GAP = 36;

type Wall = "front" | "top" | "rear" | "bottom";
const WALLS: Wall[] = ["front", "top", "rear", "bottom"];

/** Сквозь какие панели виден воздух — их рисуем сеткой из точек. */
const AIRY: PanelTypeT[] = ["mesh", "filtered-mesh", "open"];

const FAN_THICKNESS = 25;
const FAN_GAP = 8;
const WALL = 6;
const ARROW = 34;
const DOT_STEP = 14;

export function casePicture(pcCase: PcCase): Picture {
  const { length, height, width, biggestBoard } = caseBox(pcCase);
  const board = BOARD[biggestBoard];
  const ox = (CASE_FRAME.width - (length + VIEWS_GAP + width)) / 2;
  const oy = CASE_FRAME.height - 10 - height;
  const shapes: Shape[] = [];

  shapes.push({ kind: "rect", x: ox, y: oy, w: length, h: height, r: 8, role: "body" });
  // ножки
  for (const fx of [ox + 24, ox + length - 54]) {
    shapes.push({ kind: "rect", x: fx, y: oy + height, w: 30, h: 7, r: 2, role: "detail" });
  }
  // плата и кожух блока питания — для масштаба
  shapes.push({
    kind: "rect",
    x: ox + CASE.rearGapMm + WALL,
    y: oy + CASE.topGapMm,
    w: board.depthMm,
    h: board.heightMm,
    r: 3,
    role: "ghost",
  });
  shapes.push({
    kind: "rect",
    x: ox + WALL,
    y: oy + height - CASE.shroudTopMm,
    w: length - 2 * WALL,
    h: CASE.shroudTopMm - WALL,
    r: 3,
    role: "ghost",
  });

  shapes.push(...meshDots(pcCase, ox, oy, length, height));

  for (const wall of WALLS) shapes.push(...wallFans(pcCase, wall, ox, oy, length, height));
  shapes.push(...frontView(pcCase, ox + length + VIEWS_GAP, oy, width, height));
  return { ...CASE_FRAME, shapes };
}

/**
 * Вид спереди: панель (сетка — точками, с прорезями — полосками по краям, глухая — гладкая)
 * и передние вентиляторы кругами — так они видны сквозь сетку у настоящего корпуса.
 */
function frontView(pcCase: PcCase, x: number, y: number, width: number, height: number): Shape[] {
  const out: Shape[] = [{ kind: "rect", x, y, w: width, h: height, r: 8, role: "body" }];
  for (const fx of [x + 16, x + width - 46]) {
    out.push({ kind: "rect", x: fx, y: y + height, w: 30, h: 7, r: 2, role: "detail" });
  }
  const panel = pcCase.panels.front;
  if (panel !== undefined && AIRY.includes(panel)) {
    for (let dy = 14, row = 0; dy < height - 10; dy += DOT_STEP, row++) {
      for (let dx = 12 + (row % 2) * (DOT_STEP / 2); dx < width - 10; dx += DOT_STEP) {
        out.push({ kind: "circle", cx: x + dx, cy: y + dy, r: 3, role: "mesh" });
      }
    }
  } else if (panel === "vented") {
    for (const sx of [x + 8, x + width - 14]) {
      out.push({ kind: "rect", x: sx, y: y + 20, w: 6, h: height - 40, r: 3, role: "detail" });
    }
  }

  const mounts = pcCase.fanMounts.filter((m) => m.position === "front");
  const best = mounts.reduce<{ size: number; count: number } | undefined>(
    (acc, m) => (!acc || m.count > acc.count || (m.count === acc.count && m.size > acc.size) ? m : acc),
    undefined,
  );
  const included = pcCase.includedFans.filter((f) => f.position === "front").reduce((n, g) => n + g.count, 0);
  const slots = Math.max(best?.count ?? 0, included);
  if (slots === 0) return out;
  const size = best?.size ?? 120;
  const span = height - 32;
  // не влезают по высоте — рисуем помельче, чтобы все места были видны
  const r = Math.min(size / 2, width / 2 - 10, (span / slots - FAN_GAP) / 2);
  const step = span / slots;
  for (let i = 0; i < slots; i++) {
    const cx = x + width / 2;
    const cy = y + 16 + step * (i + 0.5);
    if (i < included) {
      out.push({ kind: "circle", cx, cy, r, role: "fan" });
      out.push({ kind: "circle", cx, cy, r: r * 0.3, role: "detail" });
    } else {
      out.push({ kind: "circle", cx, cy, r, role: "fan-slot" });
    }
  }
  return out;
}

/** Точки сетки вдоль стенок с продуваемыми панелями. */
function meshDots(pcCase: PcCase, ox: number, oy: number, length: number, height: number): Shape[] {
  const out: Shape[] = [];
  const dot = (cx: number, cy: number) => out.push({ kind: "circle", cx, cy, r: 3, role: "mesh" });
  const airy = (wall: Wall) => {
    const panel = pcCase.panels[wall];
    return panel !== undefined && AIRY.includes(panel);
  };
  if (airy("front")) {
    for (let y = oy + 18; y < oy + height - 14; y += DOT_STEP) {
      dot(ox + length - 4, y);
      dot(ox + length - 4 - DOT_STEP / 2, y + DOT_STEP / 2);
    }
  }
  for (const wall of ["top", "bottom"] as const) {
    if (!airy(wall)) continue;
    const y = wall === "top" ? oy + 4 : oy + height - 4;
    const inward = wall === "top" ? 1 : -1;
    for (let x = ox + 40; x < ox + length - 40; x += DOT_STEP) {
      dot(x, y);
      dot(x + DOT_STEP / 2, y + inward * (DOT_STEP / 2));
    }
  }
  return out;
}

/**
 * Вентиляторы на одной стенке. Мест — по самому «многоместному» креплению стенки
 * (3×120 и 2×140 спереди — это варианты, а не 5 мест). Комплектные занимают первые места,
 * остальные рисуем пунктиром. Вентилятор в виде сбоку — плашка толщиной 25 мм.
 */
function wallFans(pcCase: PcCase, wall: Wall, ox: number, oy: number, length: number, height: number): Shape[] {
  const mounts = pcCase.fanMounts.filter((m) => m.position === wall);
  const best = mounts.reduce<{ size: number; count: number } | undefined>(
    (acc, m) => (!acc || m.count > acc.count || (m.count === acc.count && m.size > acc.size) ? m : acc),
    undefined,
  );
  const groups = pcCase.includedFans.filter((f) => f.position === wall);
  const included = groups.flatMap((g) => Array.from({ length: g.count }, () => g.direction));
  const slots = Math.max(best?.count ?? 0, included.length);
  if (slots === 0) return [];
  const size = best?.size ?? 120;

  const vertical = wall === "front" || wall === "rear";
  // вдоль какой линии раскладываем вентиляторы
  const [from, to] =
    wall === "front"
      ? [oy + 16, oy + height - CASE.shroudTopMm]
      : wall === "rear"
        ? [oy + CASE.topGapMm, oy + CASE.topGapMm + size + FAN_GAP]
        : wall === "top"
          ? [ox + 40, ox + length - 40]
          : [ox + length * 0.35, ox + length - 20];
  const span = slots * size + (slots - 1) * FAN_GAP;
  // не влезают — плотнее, но в пределах стенки
  const step = span <= to - from ? size + FAN_GAP : (to - from - size) / Math.max(1, slots - 1);
  const start = span <= to - from ? (wall === "rear" ? from : from + (to - from - span) / 2) : from;

  const out: Shape[] = [];
  for (let i = 0; i < slots; i++) {
    const a = start + i * step; // начало вентилятора вдоль стенки
    const fixed =
      wall === "front"
        ? ox + length - WALL - FAN_THICKNESS
        : wall === "rear"
          ? ox + WALL
          : wall === "top"
            ? oy + WALL
            : oy + height - WALL - FAN_THICKNESS;
    const direction = included[i];
    const rect: Shape = vertical
      ? { kind: "rect", x: fixed, y: a, w: FAN_THICKNESS, h: size, r: 3, role: direction ? "fan" : "fan-slot" }
      : { kind: "rect", x: a, y: fixed, w: size, h: FAN_THICKNESS, r: 3, role: direction ? "fan" : "fan-slot" };
    out.push(rect);
    if (!direction) continue;

    // стрелка через центр вентилятора, поперёк стенки; «внутрь» — к центру корпуса
    const c = a + size / 2;
    const mid = fixed + FAN_THICKNESS / 2;
    const inward = wall === "front" || wall === "bottom" ? -1 : 1;
    const sign = direction === "intake" ? inward : -inward;
    const [p1, p2] = [mid - (sign * ARROW) / 2, mid + (sign * ARROW) / 2];
    out.push(
      vertical
        ? { kind: "line", x1: p1, y1: c, x2: p2, y2: c, role: direction }
        : { kind: "line", x1: c, y1: p1, x2: c, y2: p2, role: direction },
    );
  }
  return out;
}
