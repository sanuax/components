/**
 * Корпус: пол, подложка платы, задняя и верхняя стенки, передняя панель, «кожух» над блоком питания,
 * стеклянная боковая дверца на петлях (её можно открыть) и тонкая рамка-контур, которая остаётся,
 * когда корпус скрыт.
 *
 * Вид сбоку — со стороны стекла: перед корпуса справа, задняя стенка слева. Дверца висит на задней петле
 * и открывается наружу; в открытом положении, если смотреть почти ровно сбоку, она видна ребром и не мешает.
 */
import * as THREE from "three";
import { BOARD, CASE, PSU } from "@/viewer/constants";
import type { SceneModel } from "@/viewer/scene";
import type { PanelTypeT } from "@/domain/types";
import { box, canvasTexture, cylinder, mesh, perforationTexture } from "./geom";
import type { Theme } from "./theme";

export interface CaseView {
  group: THREE.Group;
  /** 1 — корпус виден целиком, 0 — остаются только границы. */
  setSolid(amount: number): void;
  /** Угол открытия дверцы, радианы. */
  setDoor(angle: number): void;
  readonly doorOpenAngle: number;
}

const DOOR_OPEN = (105 * Math.PI) / 180;

/** Отверстие в плоской детали: прямоугольник или круг. */
type Hole = { rect: [number, number, number, number] } | { circle: [number, number, number] };

function panelShape(w: number, h: number, holes: Hole[]): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(w, 0);
  shape.lineTo(w, h);
  shape.lineTo(0, h);
  shape.closePath();
  for (const hole of holes) {
    const path = new THREE.Path();
    if ("rect" in hole) {
      const [x, y, rw, rh] = hole.rect;
      path.moveTo(x, y);
      path.lineTo(x, y + rh);
      path.lineTo(x + rw, y + rh);
      path.lineTo(x + rw, y);
      path.closePath();
    } else {
      const [cx, cy, r] = hole.circle;
      path.absarc(cx, cy, r, 0, Math.PI * 2, true);
    }
    shape.holes.push(path);
  }
  return shape;
}

export function buildCase(model: SceneModel, theme: Theme): CaseView {
  const { length: L, height: H, width: W } = model.size;
  const wall = CASE.wallMm;
  const group = new THREE.Group();
  const solid = new THREE.Group();
  group.add(solid);

  // Материалы корпуса свои: их прозрачность меняется при скрытии, поэтому общие трогать нельзя.
  const faders: { material: THREE.Material; base: number }[] = [];
  const own = <T extends THREE.Material>(source: T): T => {
    const copy = source.clone() as T;
    copy.userData.shared = false;
    faders.push({ material: copy, base: copy.opacity });
    return copy;
  };
  const steel = own(theme.m.steel);
  const floor = own(theme.m.floor);
  const tray = own(theme.m.tray);
  const rubber = own(theme.m.rubber);
  const glass = own(theme.m.glass);
  const frameDark = own(theme.m.black);

  const ff = (model.items.find((i) => i.role === "motherboard")?.variant ?? "ATX") as keyof typeof BOARD;
  const spec = BOARD[ff];
  const y1 = H - CASE.topGapMm;
  const z0 = 8.4;
  const psu = model.items.find((i) => i.role === "psu");
  const psuSpec = PSU[(psu?.variant as keyof typeof PSU) ?? "ATX"];

  // --- Пол и ножки ---------------------------------------------------------
  solid.add(box(L, wall, W, floor, [L / 2, -wall / 2, W / 2]));
  for (const x of [32, L - 32])
    for (const z of [32, W - 32]) solid.add(cylinder(9, 8, "y", rubber, [x, -wall - 4, z], 16, { receive: false }));

  // --- Подложка для платы с вырезом под процессор и проёмами для кабелей --------
  const trayHoles: Hole[] = [
    { rect: [model.socket[0] - 38, model.socket[1] - 42, 76, 84] },
    { rect: [L - 46, H * 0.62, 22, 80] },
    { rect: [L - 46, H * 0.4, 22, 80] },
    { rect: [L - 46, H * 0.18, 22, 60] },
    { rect: [12, H * 0.5, 16, 90] },
  ];
  const trayGeometry = new THREE.ExtrudeGeometry(panelShape(L, H, trayHoles), { depth: wall, bevelEnabled: false });
  trayGeometry.translate(0, 0, -wall);
  solid.add(mesh(trayGeometry, tray, undefined, { cast: false }));

  // --- Задняя стенка: порты платы, слоты расширения, отсек блока питания и вентилятор ---
  const slotCount = ff === "E-ATX" ? 8 : ff === "ATX" ? 7 : ff === "mATX" ? 4 : 2;
  const firstSlot = ff === "ITX" ? 0 : ff === "mATX" ? -1 : -2;
  const rearHoles: Hole[] = [
    { rect: [z0 - 4, y1 - spec.heightMm * 0.42, 52, spec.heightMm * 0.42 - 6] },
    { rect: [W / 2 - 70, CASE.floorMm + 4, 140, psuSpec.heightMm - 6] },
  ];
  for (let j = 0; j < slotCount; j++) {
    const centerY = y1 - spec.pcieV - (firstSlot + j) * 20.32;
    if (centerY - 8 > CASE.shroudTopMm) rearHoles.push({ rect: [14, centerY - 8, 112, 16] });
  }
  for (const fan of model.items.filter((i) => i.role === "fan" && i.center[0] - i.size[0] / 2 < 1))
    rearHoles.push({ circle: [fan.center[2], fan.center[1], Math.max(fan.size[1], fan.size[2]) * 0.46] });
  const rearGeometry = new THREE.ExtrudeGeometry(panelShape(W, H, rearHoles), { depth: wall, bevelEnabled: false });
  rearGeometry.rotateY(-Math.PI / 2); // плоскость: z вдоль a, y вдоль b, толщина — по x от −wall до 0
  solid.add(mesh(rearGeometry, steel, undefined, { cast: false }));

  // --- Панели: верх и перед. Рисунок зависит от типа панели в каталоге -----------
  const addPanel = (
    kind: PanelTypeT | undefined,
    w: number,
    h: number,
    place: (m: THREE.Object3D) => void,
    railPlace: (rail: THREE.Mesh, side: "a" | "b", s: number) => void,
  ) => {
    const type = kind ?? "restricted";
    if (type !== "open") {
      let panel: THREE.Mesh;
      if (type === "restricted") {
        panel = mesh(new THREE.PlaneGeometry(w, h), steel, undefined, { cast: false });
        (panel.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      } else {
        const alphaMap = perforationTexture(type === "vented" ? "vented" : "mesh");
        alphaMap.repeat.set(w / (type === "filtered-mesh" ? 10 : 14), h / (type === "filtered-mesh" ? 10 : 14));
        const material = own(
          new THREE.MeshStandardMaterial({
            color: theme.m.steel.color,
            roughness: 0.55,
            metalness: 0.65,
            alphaMap,
            alphaTest: 0.5,
            side: THREE.DoubleSide,
          }),
        );
        panel = mesh(new THREE.PlaneGeometry(w, h), material, undefined, { cast: false });
      }
      place(panel);
      solid.add(panel);
    }
    // рамка по краю панели
    const rail = (rw: number, rh: number, side: "a" | "b", s: number) => {
      const r = box(rw, rh, 7, steel);
      railPlace(r, side, s);
      solid.add(r);
    };
    rail(w, 8, "b", 1);
    rail(w, 8, "b", -1);
    rail(8, h, "a", 1);
    rail(8, h, "a", -1);
  };

  // верхняя панель
  addPanel(
    model.caseInfo.panels.top,
    L,
    W,
    (m) => {
      m.rotation.x = -Math.PI / 2;
      m.position.set(L / 2, H + wall / 2, W / 2);
    },
    (r, side, s) => {
      r.rotation.x = -Math.PI / 2;
      if (side === "b") r.position.set(L / 2, H + wall / 2, W / 2 + (s * (W - 8)) / 2);
      else r.position.set(L / 2 + (s * (L - 8)) / 2, H + wall / 2, W / 2);
    },
  );
  // передняя панель
  addPanel(
    model.caseInfo.panels.front,
    W,
    H,
    (m) => {
      m.rotation.y = Math.PI / 2;
      m.position.set(L + wall / 2, H / 2, W / 2);
    },
    (r, side, s) => {
      r.rotation.y = Math.PI / 2;
      if (side === "b") r.position.set(L + wall / 2, H / 2 + (s * (H - 8)) / 2, W / 2);
      else r.position.set(L + wall / 2, H / 2, W / 2 + (s * (W - 8)) / 2);
    },
  );

  // --- «Кожух» над блоком питания ----------------------------------------------
  solid.add(box(L, CASE.shroudThicknessMm, W, steel, [L / 2, CASE.shroudTopMm - CASE.shroudThicknessMm / 2, W / 2]));

  // --- Рамка проёма для стекла: две стойки и две перекладины ----------------------
  for (const x of [3, L - 3]) solid.add(box(6, H, 6, steel, [x, H / 2, W]));
  for (const y of [3, H - 3]) solid.add(box(L, 6, 6, steel, [L / 2, y, W]));

  // --- Стеклянная дверца на задней петле --------------------------------------
  const pivot = new THREE.Group();
  pivot.position.set(0, 0, W + 3);
  solid.add(pivot);
  const door = new THREE.Group();
  pivot.add(door);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(L - 14, H - 14), glass);
  pane.position.set(L / 2, H / 2, 0);
  pane.renderOrder = 5;
  door.add(pane);
  // блик по диагонали: мягкая светлая полоса на стекле
  const sheenTexture = canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0.28, "rgba(255,255,255,0)");
    g.addColorStop(0.42, "rgba(255,255,255,0.9)");
    g.addColorStop(0.5, "rgba(255,255,255,0)");
    g.addColorStop(0.62, "rgba(255,255,255,0.5)");
    g.addColorStop(0.7, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const sheen = own(
    new THREE.MeshBasicMaterial({
      map: sheenTexture,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
  );
  const sheenPlane = new THREE.Mesh(new THREE.PlaneGeometry(L - 14, H - 14), sheen);
  sheenPlane.position.set(L / 2, H / 2, 0.2);
  sheenPlane.renderOrder = 6;
  door.add(sheenPlane);
  // рамка дверцы, петли и ручка
  for (const s of [-1, 1]) {
    door.add(box(L, 7, 4, frameDark, [L / 2, H / 2 + (s * (H - 7)) / 2, 0]));
    door.add(box(7, H, 4, frameDark, [L / 2 + (s * (L - 7)) / 2, H / 2, 0]));
  }
  for (const y of [H * 0.14, H * 0.5, H * 0.86]) door.add(cylinder(4, 26, "y", theme.m.nickel, [1, y, 0], 14));
  door.add(cylinder(4.5, 5, "z", theme.m.nickel, [L - 14, H * 0.5, 4], 16));

  // --- Рамка-контур: остаётся, когда корпус скрыт ----------------------------------
  const outlineMaterial = new THREE.LineBasicMaterial({ color: theme.c.muted, transparent: true, opacity: 0.45 });
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(L, H, W)), outlineMaterial);
  outline.position.set(L / 2, H / 2, W / 2);
  group.add(outline);
  // контур отсека блока питания — пунктиром: подсказывает, где «кожух»
  const shroudLine = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(L, 0.01, W)),
    new THREE.LineDashedMaterial({ color: theme.c.muted, dashSize: 6, gapSize: 5, transparent: true, opacity: 0 }),
  );
  shroudLine.computeLineDistances();
  shroudLine.position.set(L / 2, CASE.shroudTopMm, W / 2);
  group.add(shroudLine);

  const view: CaseView = {
    group,
    doorOpenAngle: DOOR_OPEN,
    setSolid(amount) {
      for (const { material, base } of faders) {
        material.opacity = base * amount;
        material.transparent = amount < 0.999 || base < 1;
        material.needsUpdate = true;
      }
      solid.visible = amount > 0.01;
      outlineMaterial.opacity = 0.45 + 0.35 * (1 - amount);
      (shroudLine.material as THREE.LineDashedMaterial).opacity = 0.7 * (1 - amount);
    },
    setDoor(angle) {
      pivot.rotation.y = -angle;
    },
  };
  return view;
}
