/**
 * Модели деталей из простых форм. Каждая функция получает фигуру из раскладки (SceneItem)
 * и возвращает группу с началом координат в центре фигуры. Здесь же место для будущих настоящих моделей:
 * по item.partId можно подставить загруженный файл вместо этих обобщённых, но детальных форм.
 */
import * as THREE from "three";
import { BOARD, PARTS } from "@/viewer/constants";
import type { SceneItem, SceneModel } from "@/viewer/scene";
import { buildFan } from "./fan";
import { box, cylinder, finStack, labelPlane, mesh, rbox, socketPinsTexture } from "./geom";
import type { Theme } from "./theme";

export interface BuildContext {
  theme: Theme;
  model: SceneModel;
  /** Сюда складываем вращающиеся роторы вентиляторов. */
  spin: THREE.Object3D[];
}

type V3 = readonly [number, number, number];

/** Повернуть плоскость надписи так, чтобы её оси x, y и нормаль смотрели вдоль заданных направлений. */
function orient(object: THREE.Object3D, xDir: V3, yDir: V3, zDir: V3) {
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(...xDir),
    new THREE.Vector3(...yDir),
    new THREE.Vector3(...zDir),
  );
  object.quaternion.setFromRotationMatrix(basis);
}

// ---------------------------------------------------------------------------
// Материнская плата
// ---------------------------------------------------------------------------

export function buildMotherboard(item: SceneItem, ctx: BuildContext): THREE.Group {
  const { theme } = ctx;
  const [D, H, T] = item.size;
  const group = new THREE.Group();

  if (item.ghost) {
    // Плата ещё не выбрана: показываем место пунктиром.
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(D, H, T)),
      new THREE.LineDashedMaterial({ color: theme.c.muted, dashSize: 8, gapSize: 6, transparent: true, opacity: 0.8 }),
    );
    outline.computeLineDistances();
    group.add(outline);
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(D, H),
      new THREE.MeshBasicMaterial({ color: theme.c.muted, transparent: true, opacity: 0.05, depthWrite: false }),
    );
    fill.position.z = T / 2;
    group.add(fill);
    return group;
  }

  const spec = BOARD[(item.variant as keyof typeof BOARD) ?? "ATX"];
  const top = T / 2; // верхняя поверхность платы
  /** Точка на плате: u — от задней кромки вперёд, v — от верхней кромки вниз, z — высота над платой. */
  const at = (u: number, v: number, z = 0): V3 => [u - D / 2, H / 2 - v, top + z];

  group.add(box(D, H, T, theme.m.pcb, [0, 0, 0]));

  // стойки под платой и винты сверху
  const us = spec.depthMm < 200 ? [0.06, 0.94] : [0.05, 0.5, 0.95];
  const vs = spec.heightMm < 200 ? [0.06, 0.94] : [0.04, 0.5, 0.96];
  for (const fu of us)
    for (const fv of vs) {
      const [x, y] = at(D * fu, H * fv);
      group.add(cylinder(3.2, 6, "z", theme.m.gold, [x, y, -T / 2 - 3], 12, { receive: false }));
      group.add(cylinder(3.4, 1.1, "z", theme.m.nickel, [x, y, top + 0.55], 14, { receive: false }));
    }

  // сокет процессора: рамка, контакты и рычаг
  const su = spec.socketU;
  const sv = spec.socketV;
  group.add(rbox(58, 58, 3.6, 1.2, theme.m.plastic, at(su, sv, 1.8)));
  const pins = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 42),
    new THREE.MeshStandardMaterial({ map: socketPinsTexture(), roughness: 0.5, metalness: 0.6 }),
  );
  pins.position.set(...at(su, sv, 3.7));
  group.add(pins);
  group.add(cylinder(1.3, 50, "y", theme.m.nickel, at(su + 25, sv, 5.4), 10));

  // радиаторы силовых цепей питания процессора: слева (у задней стенки) и сверху
  const vrm = (u: number, v: number, w: number, h: number, height: number) => {
    const g = new THREE.Group();
    g.add(rbox(w, h, height, 1.5, theme.m.aluminiumDark, [0, 0, height / 2]));
    const ribs = Math.floor(h / 6);
    for (let i = 0; i < ribs; i++)
      g.add(box(w * 0.86, 1.1, 0.6, theme.m.black, [0, -h / 2 + 5 + i * 6, height + 0.25], { cast: false }));
    g.position.set(...at(u, v));
    return g;
  };
  group.add(vrm(su - 62, sv, 36, 112, 24));
  group.add(vrm(su - 4, sv - 54, 104, 22, 22));

  // слоты памяти
  const slots = item.spec?.ramSlots ?? 4;
  for (let i = 0; i < slots; i++) {
    const u = su + spec.ramFromSocketMm + i * PARTS.ramPitchMm;
    group.add(box(5.4, PARTS.ramLengthMm, 8, theme.m.slot, at(u, sv, 4)));
    for (const s of [-1, 1]) group.add(box(4, 6, 10, theme.m.black, at(u, sv + s * (PARTS.ramLengthMm / 2 + 3), 5)));
  }

  // слоты расширения: длинный для видеокарты и короткие под ним
  group.add(box(89, 5.8, 11.4, theme.m.slot, at(10 + 44.5, spec.pcieV, 5.7)));
  group.add(box(89, 7.6, 1.2, theme.m.steelLight, at(10 + 44.5, spec.pcieV, 12)));
  for (let k = 1; k <= spec.extraPcie; k++) {
    const length = k === 1 ? 52 : 26;
    group.add(box(length, 5.8, 11.4, theme.m.slot, at(10 + length / 2, spec.pcieV + 40.64 * k, 5.7)));
  }

  // места под M.2: тёмная площадка и крепёжная стойка
  spec.m2.forEach(([u, v]) => {
    group.add(box(PARTS.m2.lengthMm, PARTS.m2.widthMm, 0.5, theme.m.pcbDark, at(u, v, 0.25), { cast: false }));
    group.add(cylinder(2.2, 3, "z", theme.m.gold, at(u + PARTS.m2.lengthMm / 2 + 1, v, 1.5), 10));
  });

  // чипсет под радиатором
  if (spec.depthMm > 200) {
    const [cu, cv] = [su + 68, H - (H > 280 ? 86 : 52)];
    group.add(rbox(42, 42, 11, 2, theme.m.aluminiumDark, at(cu, cv, 5.5)));
    for (let i = 0; i < 6; i++)
      group.add(box(38, 1.2, 0.7, theme.m.black, at(cu, cv - 14 + i * 5.6, 11.3), { cast: false }));
    group.add(cylinder(10.4, 3.2, "z", theme.m.nickel, at(D * 0.58, H - 40, 1.6), 24)); // батарейка BIOS
  }

  // разъёмы питания: большой 24-контактный у переднего края и 8-контактный сверху
  group.add(box(10, 52, 14, theme.m.black, at(D - 8, sv + 38, 7)));
  group.add(box(22, 10, 13, theme.m.black, at(su - 10, 6, 6.5)));
  // порты SATA в углу
  group.add(box(36, 12, 9, theme.m.black, at(D - 34, H - 10, 4.5)));

  // блок портов у задней кромки (USB, сеть, звук)
  for (let i = 0; i < 6; i++) {
    const h = i === 3 ? 17 : 13.5;
    const z = i === 3 ? 15 : 14;
    const port = box(24, h, z, theme.m.nickel, at(8, 14 + i * 17.5, z / 2));
    group.add(port);
    group.add(box(0.6, h - 4, z - 4, theme.m.black, at(-4.1, 14 + i * 17.5, z / 2), { cast: false }));
  }

  if (item.label) {
    const text = labelPlane(item.label, Math.min(130, D * 0.55), 8, theme.c.muted, { align: "left", opacity: 0.55 });
    text.position.set(...at(D * 0.3 + Math.min(130, D * 0.55) / 2 - 10, H - 14, 0.1));
    group.add(text);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Процессор
// ---------------------------------------------------------------------------

export function buildCpu(item: SceneItem, ctx: BuildContext): THREE.Group {
  const { theme } = ctx;
  const [w, h, d] = item.size;
  const group = new THREE.Group();
  group.add(box(w, h, 1.4, theme.m.pcbDark, [0, 0, -d / 2 + 0.7]));
  group.add(rbox(w - 5, h - 5, d - 1.4, 1.2, theme.m.nickel, [0, 0, 0.7]));
  if (item.label) {
    const text = labelPlane(item.label, w - 10, 5, theme.c.fg, { weight: 700, opacity: 0.55 });
    text.position.z = d / 2 + 0.05;
    group.add(text);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Воздушный кулер
// ---------------------------------------------------------------------------

export function buildAirCooler(item: SceneItem, ctx: BuildContext): THREE.Group {
  const { theme, spin } = ctx;
  const [depth, width, finH] = item.size;
  const towers = item.spec?.towers ?? 1;
  const fanSize = item.spec?.fanSizeMm ?? 120;
  const { towerStackMm: stack, fanThicknessMm: fanT } = PARTS.cooler;
  const group = new THREE.Group();

  // положение основания относительно центра ребер
  const anchor = item.anchor ?? item.center;
  const ax = anchor[0] - item.center[0];
  const ay = anchor[1] - item.center[1];
  const az = anchor[2] - item.center[2];
  const finBottom = -finH / 2;

  // основание на процессоре
  const baseTop = az + PARTS.cpuThicknessMm + 9;
  group.add(rbox(54, 54, 9, 1.5, theme.m.nickel, [ax, ay, az + PARTS.cpuThicknessMm + 4.5]));

  // порядок спереди назад: вентилятор, башня (и ещё раз для двух башен); локальный x вперёд к передней стенке
  const stackCenters: number[] = [];
  const fanCenters: number[] = [];
  let x = -depth / 2;
  for (let i = 0; i < towers; i++) {
    stackCenters.push(x + stack / 2);
    x += stack;
    fanCenters.push(x + fanT / 2);
    x += fanT;
  }

  const finCount = Math.max(10, Math.min(70, Math.floor(finH / 2.3)));
  const fanZ = finH / 2 - fanSize / 2;
  stackCenters.forEach((cx) => {
    const fins = finStack([stack, width - 4, 0.55], finCount, finH / (finCount - 1), theme.m.aluminium, "z");
    fins.position.set(cx, 0, 0);
    group.add(fins);
    // верхняя крышка и торцы тепловых трубок
    group.add(rbox(stack, width - 2, 1.6, 0.6, theme.m.steelLight, [cx, 0, finH / 2 + 0.8]));
    for (let k = -1; k <= 1; k++)
      group.add(cylinder(3.3, 0.6, "z", theme.m.copper, [cx, k * (width * 0.24), finH / 2 + 1.7], 16));
    // тепловые трубки изгибаются от основания к башне
    for (let k = -1; k <= 1; k++) {
      const yy = ay + k * 14;
      const sx = cx + (k === 0 ? 0 : k * 6);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ax + k * 10, yy, baseTop),
        new THREE.Vector3(ax + k * 10, yy, baseTop + 8),
        new THREE.Vector3(sx, k * (width * 0.24), Math.min(finBottom, baseTop + 24)),
        new THREE.Vector3(sx, k * (width * 0.24), finBottom + 4),
      ]);
      group.add(mesh(new THREE.TubeGeometry(curve, 20, 3, 8), theme.m.copper));
    }
  });

  // вентиляторы дуют спереди назад — через башни к заднему вентилятору корпуса
  fanCenters.forEach((cx) => {
    const fan = buildFan(fanSize, fanT, theme);
    fan.group.position.set(cx, 0, fanZ);
    fan.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0));
    spin.push(fan.rotor);
    group.add(fan.group);
  });

  if (item.label) {
    const text = labelPlane(item.label, stack - 6, 6, theme.c.fg, { weight: 700, opacity: 0.6 });
    text.position.set(stackCenters[stackCenters.length - 1], 0, finH / 2 + 1.7);
    group.add(text);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Жидкостное охлаждение: помпа, радиатор, шланги
// ---------------------------------------------------------------------------

export function buildPump(item: SceneItem, ctx: BuildContext): THREE.Group {
  const { theme, model } = ctx;
  const [w, h, d] = item.size;
  const group = new THREE.Group();
  group.add(rbox(w, h, d - 4, 5, theme.m.plastic, [0, 0, -2]));
  // крышка с кольцом подсветки и названием
  group.add(cylinder(w * 0.42, 3, "z", theme.m.black, [0, 0, d / 2 - 1.5], 36));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.4, 0.8, 8, 48), theme.m.led);
  ring.position.z = d / 2 + 0.2;
  group.add(ring);
  if (item.label) {
    const text = labelPlane(item.label, w * 0.62, 6, theme.c.fg, { weight: 700, opacity: 0.75 });
    text.position.z = d / 2 + 0.3;
    group.add(text);
  }
  // штуцеры там, где в помпу входят шланги
  for (const hose of model.items.filter((i) => i.role === "hose")) {
    const end = hose.path?.[hose.path.length - 1];
    if (!end) continue;
    const local = new THREE.Vector3(end[0] - item.center[0], end[1] - item.center[1], 0);
    group.add(cylinder(7.5, 9, "z", theme.m.nickel, [local.x, local.y, d / 2 + 2], 20));
  }
  return group;
}

export function buildRadiator(item: SceneItem, ctx: BuildContext): THREE.Group {
  const { theme, model } = ctx;
  const [sx, sy, wz] = item.size;
  const longAlongY = sy > sx;
  const length = longAlongY ? sy : sx;
  const thick = longAlongY ? sx : sy;
  const inner = new THREE.Group(); // длинная сторона вдоль x, толщина вдоль y, ширина вдоль z
  const tank = 26;
  const coreLength = length - tank * 2;
  for (const s of [-1, 1])
    inner.add(rbox(tank, thick, wz, 3, theme.m.aluminiumDark, [s * (length / 2 - tank / 2), 0, 0]));
  const finCount = Math.max(12, Math.min(120, Math.floor(coreLength / 2.1)));
  const fins = finStack([0.55, thick - 2, wz - 3], finCount, coreLength / (finCount - 1), theme.m.aluminium, "x");
  inner.add(fins);
  for (const s of [-1, 1]) inner.add(box(coreLength, thick, 1.4, theme.m.steel, [0, 0, s * (wz / 2 - 0.7)]));

  // патрубки на том конце, куда идут шланги
  const hose = model.items.find((i) => i.role === "hose");
  const first = hose?.path?.[0];
  if (first) {
    const along = longAlongY ? first[1] - item.center[1] : first[0] - item.center[0];
    const sign = Math.sign(along) || 1;
    for (const z of [-16, 16]) inner.add(cylinder(6.5, 9, "x", theme.m.nickel, [sign * (length / 2 + 3.5), 0, z], 18));
  }

  const group = new THREE.Group();
  inner.rotation.z = longAlongY ? Math.PI / 2 : 0;
  group.add(inner);
  return group;
}

export function buildHose(item: SceneItem, ctx: BuildContext): THREE.Group {
  const group = new THREE.Group();
  const path = item.path;
  if (!path || path.length < 2) return group;
  const points = path.map(
    (p) => new THREE.Vector3(p[0] - item.center[0], p[1] - item.center[1], p[2] - item.center[2]),
  );
  // «centripetal» не даёт петель и острых углов на неравных отрезках — шланг выглядит как настоящий.
  const curve = new THREE.CatmullRomCurve3(points, false, "centripetal");
  const radius = 6.2;
  group.add(mesh(new THREE.TubeGeometry(curve, 120, radius, 14), ctx.theme.m.rubber));
  // металлические фитинги на концах: у радиатора и у помпы
  for (const t of [0.012, 0.988]) {
    const at = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const collar = cylinder(radius + 1.6, 9, "y", ctx.theme.m.nickel, [0, 0, 0], 16);
    collar.position.copy(at);
    collar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    group.add(collar);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Оперативная память
// ---------------------------------------------------------------------------

export function buildRam(item: SceneItem, ctx: BuildContext): THREE.Group {
  const { theme } = ctx;
  const [t, len, h] = item.size;
  const group = new THREE.Group();
  group.add(box(1.4, len, h, theme.m.pcbDark, [0, 0, 0]));
  // радиаторы с обеих сторон: нижние 8 мм планки — в слоте
  group.add(rbox(t, len - 5, h - 9, 1, theme.m.ramSpreader, [0, 0, 2.5]));
  // подсвеченная полоса на верхнем торце
  group.add(box(t - 1.6, len - 12, 1.4, theme.m.led, [0, 0, h / 2 - 0.4], { cast: false }));
  if (item.label) {
    const text = labelPlane(item.label, len * 0.7, 5, theme.c.fg, { weight: 700, opacity: 0.5 });
    orient(text, [0, 1, 0], [0, 0, 1], [1, 0, 0]);
    text.position.set(t / 2 + 0.05, 0, 3);
    group.add(text);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Видеокарта
// ---------------------------------------------------------------------------

/**
 * Локальные оси: x — длина (от задней планки вперёд), y — толщина (верх — задняя пластина, низ — вентиляторы),
 * z — высота от платы к стеклу. Карта втыкается в слот нижним краем (−z).
 */
export function buildGpu(item: SceneItem, ctx: BuildContext): THREE.Group {
  const { theme, spin } = ctx;
  const [len, thick, h] = item.size;
  const group = new THREE.Group();
  const top = thick / 2;
  const bottom = -thick / 2;

  // плата и золотые контакты, которые уходят в слот
  group.add(box(len - 6, 1.6, h - 6, theme.m.pcbDark, [3, top - 3, -3 + 0]));
  group.add(box(89, 1.6, 9, theme.m.gold, [-len / 2 + 55, top - 3, -h / 2 - 3.5], { cast: false }));

  // планка с разъёмами у задней стенки
  group.add(box(2, thick, h, theme.m.steelLight, [-len / 2 + 1, 0, 0]));
  for (let i = 0; i < 4; i++)
    group.add(
      box(0.5, Math.min(thick - 8, 9), 15, theme.m.black, [-len / 2 - 0.1, 0, -h / 2 + 22 + i * 24], { cast: false }),
    );

  // кожух кулера и стальная пластина сверху
  const shroudHeight = thick - 3.6;
  group.add(rbox(len - 4, shroudHeight, h - 14, 3, theme.m.gpuShroud, [2, bottom + shroudHeight / 2, 7]));
  group.add(rbox(len - 12, 2, h - 8, 1, theme.m.gpuBack, [2, top - 1, 3]));
  for (let i = 0; i < 9; i++)
    group.add(box(2.4, 0.4, h * 0.5, theme.m.black, [len / 2 - 28 - i * 5, top + 0.05, 8], { cast: false }));

  // видимая со стороны стекла кромка: окно радиатора, подсветка и разъём питания
  const windowLen = Math.min(len * 0.3, 80);
  const windowX = len / 2 - windowLen / 2 - 12;
  const side = h / 2;
  group.add(
    box(windowLen, shroudHeight - 8, 0.6, theme.m.black, [windowX, bottom + shroudHeight / 2, side + 0.05], {
      cast: false,
    }),
  );
  const finTotal = Math.floor(windowLen / 2.4);
  const fins = finStack([0.6, shroudHeight - 12, 9], finTotal, 2.4, theme.m.aluminium, "x");
  fins.position.set(windowX, bottom + shroudHeight / 2, side - 2.5);
  group.add(fins);
  group.add(box(len * 0.42, 1.4, 0.6, theme.m.led, [-len * 0.08, top - 6, side + 0.1], { cast: false }));
  group.add(box(26, 8, 14, theme.m.black, [len / 2 - 40, top - 6, side + 5], { cast: false }));
  group.add(box(24, 6, 1, theme.m.gold, [len / 2 - 40, top - 6, side + 12.4], { cast: false }));

  // вентиляторы смотрят вниз, на кожух блока питания и вентиляторы дна
  const count = item.spec?.fans ?? 2;
  const fanSize = Math.min(h - 18, (len - 24) / count - 3);
  for (let i = 0; i < count; i++) {
    const fan = buildFan(fanSize, 5, theme, true);
    const x = -len / 2 + 14 + ((len - 24) / count) * (i + 0.5);
    fan.group.position.set(x, bottom - 0.5, 7);
    fan.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));
    spin.push(fan.rotor);
    group.add(fan.group);
  }

  if (item.label) {
    const w = Math.min(len * 0.5, 130);
    const text = labelPlane(item.label, w, 11, theme.c.fg, { weight: 700, opacity: 0.8 });
    text.rotation.x = -Math.PI / 2;
    text.position.set(len * 0.12, top + 0.1, 4);
    group.add(text);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Блок питания
// ---------------------------------------------------------------------------

export function buildPsu(item: SceneItem, ctx: BuildContext): THREE.Group {
  const { theme } = ctx;
  const [len, h, w] = item.size;
  const group = new THREE.Group();
  group.add(rbox(len, h, w, 3, theme.m.psuBody, [0, 0, 0]));

  // этикетка на стороне стекла
  if (item.label) {
    const text = labelPlane(item.label, Math.min(len * 0.8, 120), 10, theme.c.fg, { weight: 700, opacity: 0.8 });
    text.position.set(0, h * 0.12, w / 2 + 0.1);
    group.add(text);
  }
  group.add(box(len * 0.9, 2, 0.5, theme.m.led, [0, -h * 0.26, w / 2 + 0.05], { cast: false }));

  // решётка вентилятора снизу
  for (const r of [18, 32, 46]) {
    const grille = new THREE.Mesh(new THREE.TorusGeometry(Math.min(r, w * 0.32), 0.9, 6, 40), theme.m.black);
    grille.rotation.x = Math.PI / 2;
    grille.position.set(len * 0.1, -h / 2 - 0.05, 0);
    group.add(grille);
  }

  // задняя стенка: гнездо питания и выключатель
  group.add(box(0.8, 22, 29, theme.m.black, [-len / 2 - 0.2, h * 0.12, w * 0.28], { cast: false }));
  group.add(box(0.8, 12, 9, theme.m.black, [-len / 2 - 0.2, h * 0.12, -w * 0.28], { cast: false }));

  // передняя стенка: разъёмы под кабели
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 6; i++)
      group.add(
        box(0.8, 9, 14, theme.m.black, [len / 2 + 0.2, h * 0.25 - row * 22, -w * 0.38 + i * (w * 0.15)], {
          cast: false,
        }),
      );
  return group;
}

// ---------------------------------------------------------------------------
// Накопители
// ---------------------------------------------------------------------------

export function buildStorage(item: SceneItem, ctx: BuildContext): THREE.Group {
  const { theme } = ctx;
  const [len, wid, d] = item.size;
  const group = new THREE.Group();

  if (item.variant === "m2") {
    group.add(box(len, wid, 0.8, theme.m.pcb, [0, 0, -d / 2 + 0.4]));
    group.add(box(14, 14, 1.2, theme.m.black, [len * 0.1, 0, -d / 2 + 1.4]));
    group.add(box(9, 9, 1, theme.m.black, [-len * 0.18, 0, -d / 2 + 1.3]));
    group.add(rbox(len - 12, wid - 2, 1.4, 0.5, theme.m.aluminiumDark, [-4, 0, d / 2 - 0.7]));
    if (item.label) {
      const text = labelPlane(item.label, len - 20, 5, theme.c.fg, { weight: 700, opacity: 0.6 });
      text.position.set(-4, 0, d / 2 + 0.05);
      group.add(text);
    }
    return group;
  }

  const material = item.variant === "sata35" ? theme.m.hddBody : theme.m.ssdBody;
  group.add(rbox(len, wid, d, item.variant === "sata35" ? 2 : 1.5, material, [0, 0, 0]));
  // разъёмы на торце и этикетка на стороне стекла
  group.add(box(0.8, wid * 0.5, 22, theme.m.gold, [len / 2 + 0.2, 0, d * 0.3], { cast: false }));
  if (item.label) {
    const text = labelPlane(item.label, len * 0.75, Math.min(10, wid * 0.7), theme.c.fg, { weight: 700, opacity: 0.6 });
    text.rotation.x = -Math.PI / 2;
    text.position.set(0, wid / 2 + 0.05, 0);
    group.add(text);
  }
  return group;
}

// ---------------------------------------------------------------------------
// Вентилятор корпуса
// ---------------------------------------------------------------------------

export function buildCaseFan(item: SceneItem, ctx: BuildContext): THREE.Group {
  const flow = new THREE.Vector3(...(item.flow ?? [1, 0, 0]));
  const thickness = Math.min(...item.size);
  const size = Math.max(...item.size);
  const fan = buildFan(size, thickness, ctx.theme);
  fan.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), flow);
  ctx.spin.push(fan.rotor);
  const group = new THREE.Group();
  group.add(fan.group);
  return group;
}

/** Пустая заглушка размера: линии предела корпуса рисует отдельная функция. */
export function limitFrame(item: SceneItem, model: SceneModel, theme: Theme): THREE.LineSegments {
  const kind = item.role === "limit-gpu" ? "gpu" : "cooler";
  const level = model.clearances.find((c) => c.kind === kind)?.level ?? "ok";
  const color = level === "over" ? theme.c.bad : level === "tight" ? theme.c.warn : theme.c.muted;
  const [sx, sy, sz] = item.size;
  const geometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(sx, sy, sz));
  const lines = new THREE.LineSegments(
    geometry,
    new THREE.LineDashedMaterial({ color, dashSize: 6, gapSize: 4, transparent: true, opacity: 0.95 }),
  );
  lines.computeLineDistances();
  return lines;
}
