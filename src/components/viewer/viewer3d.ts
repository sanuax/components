/**
 * Рисовалка 3D-обзора на three.js. Берёт готовую раскладку (SceneModel из src/viewer/scene.ts)
 * и показывает её. Ничего не знает про React и каталог — только про фигуры.
 *
 * Сейчас каждая роль детали рисуется обобщённой формой. Когда появятся настоящие модели,
 * достаточно в `buildPart` смотреть на item.partId и подставлять загруженную модель — остальное не меняется.
 *
 * Цвета берём из CSS-переменных темы (globals.css), чтобы не дублировать палитру.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { CandidateStatus } from "@/engine";
import type { SceneItem, SceneModel, SceneRole } from "@/viewer/scene";

export type ViewName = "default" | "side" | "top" | "front";

export interface Viewer3D {
  update(model: SceneModel): void;
  setView(view: ViewName): void;
  rotate(deltaAzimuth: number, deltaPolar: number): void;
  zoom(factor: number): void;
  /** Включить/выключить отрисовку (когда схему не видно на экране). */
  setActive(active: boolean): void;
  dispose(): void;
}

interface Options {
  onContextLost(): void;
}

const VIEW_ANGLES: Record<ViewName, { azimuth: number; elevation: number }> = {
  // azimuth: 0 — смотрим со стороны стеклянной панели; положительный — смещаемся к передней стенке.
  default: { azimuth: 0.62, elevation: 0.32 },
  side: { azimuth: 0, elevation: 0.05 },
  top: { azimuth: 0.15, elevation: 1.35 },
  front: { azimuth: 1.45, elevation: 0.12 },
};

/** Цвет из переменной темы; запасной — серый, чтобы сцена не пропала, если переменной нет. */
function token(name: string, fallback = "#8b93a1"): THREE.Color {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
  return new THREE.Color(raw || fallback);
}

function palette() {
  const mix = (name: string, k: number) => token(name).multiplyScalar(k);
  return {
    line: token("line-strong"),
    shroudDark: token("bg"),
    muted: token("muted"),
    warn: token("warn"),
    bad: token("bad"),
    flowIn: token("flow-in", "#4cc2ff"),
    flowOut: token("flow-out", "#ff9f6b"),
    roles: {
      shell: token("line-strong"),
      shroud: mix("field", 1.3),
      motherboard: mix("good", 0.28),
      cpu: token("muted"),
      cooler: mix("fg", 0.62),
      pump: mix("accent", 0.45),
      radiator: mix("fg", 0.3),
      "radiator-fan": mix("fg", 0.5),
      ram: mix("info", 0.55),
      gpu: mix("fg", 0.14),
      psu: mix("line-strong", 0.9),
      storage: mix("muted", 0.8),
      fan: mix("fg", 0.5),
      "limit-gpu": token("muted"),
      "limit-cooler": token("muted"),
    } satisfies Record<SceneRole, THREE.Color>,
  };
}

const STATUS_TINT: Record<CandidateStatus, "warn" | "bad" | undefined> = {
  ok: undefined,
  warn: "warn",
  blocked: "bad",
};

export function createViewer(container: HTMLElement, options: Options): Viewer3D {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = window.matchMedia("(pointer: coarse)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.domElement.style.display = "block";
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.touchAction = "none";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 10, 6000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x20242c, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-400, 700, 900);
  scene.add(sun);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.enablePan = false;
  controls.minPolarAngle = 0.15;
  controls.maxPolarAngle = Math.PI / 2 + 0.2;
  controls.autoRotate = !reduceMotion;
  controls.autoRotateSpeed = 0.9;
  // Колесо мыши листает страницу, пока схема не выбрана (на телефоне щипок работает всегда).
  controls.enableZoom = coarse;
  const onFocus = () => (controls.enableZoom = true);
  const onBlur = () => (controls.enableZoom = coarse);
  renderer.domElement.addEventListener("focus", onFocus);
  renderer.domElement.addEventListener("blur", onBlur);
  controls.addEventListener("start", () => (controls.autoRotate = false));

  let world = new THREE.Group();
  scene.add(world);
  let spinners: THREE.Object3D[] = [];
  let radius = 600;
  let framed = false;
  let active = true;
  let raf = 0;
  let last = 0;
  let disposed = false;
  let target = new THREE.Vector3();

  function frame(view: ViewName) {
    const { azimuth, elevation } = VIEW_ANGLES[view];
    const aspect = Math.max(0.5, renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight));
    const fov = THREE.MathUtils.degToRad(camera.fov);
    const fit = (radius / Math.sin(fov / 2) / Math.min(1, aspect * 0.9 + 0.25)) * 0.8;
    const dir = new THREE.Vector3(
      -Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(azimuth) * Math.cos(elevation),
    );
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(dir, fit);
    controls.minDistance = fit * 0.35;
    controls.maxDistance = fit * 1.6;
    controls.update();
  }

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(() => {
    resize();
    if (!active) render();
  });
  observer.observe(container);
  resize();

  function render() {
    renderer.render(scene, camera);
  }

  function tick(now: number) {
    raf = 0;
    if (disposed || !active) return;
    // На телефонах рисуем не чаще 30 кадров в секунду — экономим батарею.
    if (!coarse || now - last >= 33) {
      last = now;
      if (!reduceMotion) for (const s of spinners) s.rotation.z += 0.18;
      controls.update();
      render();
    }
    // Без движения (reduce-motion) кадры нужны только пока крутят камеру — цикл остаётся простым.
    raf = requestAnimationFrame(tick);
  }
  function start() {
    if (!raf && !disposed) raf = requestAnimationFrame(tick);
  }

  const onLost = (e: Event) => {
    e.preventDefault();
    options.onContextLost();
  };
  renderer.domElement.addEventListener("webglcontextlost", onLost);

  // Управление с клавиатуры: стрелки вращают, + и − приближают, Home сбрасывает.
  const onKey = (e: KeyboardEvent) => {
    const step = 0.15;
    const handled = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "_", "Home"];
    if (!handled.includes(e.key)) return;
    e.preventDefault();
    controls.autoRotate = false;
    if (e.key === "ArrowLeft") api.rotate(-step, 0);
    else if (e.key === "ArrowRight") api.rotate(step, 0);
    else if (e.key === "ArrowUp") api.rotate(0, -step);
    else if (e.key === "ArrowDown") api.rotate(0, step);
    else if (e.key === "+" || e.key === "=") api.zoom(0.85);
    else if (e.key === "-" || e.key === "_") api.zoom(1.18);
    else api.setView("default");
  };
  renderer.domElement.addEventListener("keydown", onKey);

  function disposeGroup(group: THREE.Group) {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
    scene.remove(group);
  }

  const api: Viewer3D = {
    update(model) {
      const colors = palette();
      const next = new THREE.Group();
      const spin: THREE.Object3D[] = [];
      const { length, height, width } = model.size;
      // Центрируем корпус в начале координат.
      next.position.set(-length / 2, -height / 2, -width / 2);
      for (const item of model.items) {
        const obj = buildPart(item, model, colors, spin);
        if (obj) next.add(obj);
      }
      disposeGroup(world);
      world = next;
      spinners = spin;
      scene.add(world);
      radius = 0.5 * Math.hypot(length, height, width);
      target = new THREE.Vector3(0, 0, 0);
      if (!framed) {
        framed = true;
        frame("default");
      }
      render();
    },
    setView(view) {
      controls.autoRotate = false;
      frame(view);
      render();
    },
    rotate(dAz, dPolar) {
      const offset = camera.position.clone().sub(controls.target);
      const sph = new THREE.Spherical().setFromVector3(offset);
      sph.theta -= dAz;
      sph.phi = THREE.MathUtils.clamp(sph.phi + dPolar, controls.minPolarAngle, controls.maxPolarAngle);
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
      controls.update();
      render();
    },
    zoom(factor) {
      const offset = camera.position.clone().sub(controls.target);
      const dist = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(offset.setLength(dist));
      controls.update();
      render();
    },
    setActive(on) {
      active = on;
      if (on) start();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("keydown", onKey);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      renderer.domElement.removeEventListener("focus", onFocus);
      renderer.domElement.removeEventListener("blur", onBlur);
      disposeGroup(world);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
  start();
  return api;
}

type Colors = ReturnType<typeof palette>;

function tint(material: THREE.MeshStandardMaterial, status: CandidateStatus, colors: Colors) {
  const which = STATUS_TINT[status];
  if (!which) return;
  material.emissive = colors[which].clone();
  material.emissiveIntensity = 0.3;
}

function outline(mesh: THREE.Mesh, color: THREE.Color, opacity = 1): THREE.LineSegments {
  const lines = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry),
    new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }),
  );
  return lines;
}

/** Одна фигура сцены → объект three.js. Здесь же место, где позже подставим настоящие модели по partId. */
function buildPart(
  item: SceneItem,
  model: SceneModel,
  colors: Colors,
  spin: THREE.Object3D[],
): THREE.Object3D | undefined {
  const [cx, cy, cz] = item.center;
  const [sx, sy, sz] = item.size;
  const status = item.status;

  if (item.role === "shell") return buildShell(item, colors);
  if (item.role === "limit-gpu" || item.role === "limit-cooler") return buildLimit(item, model, colors);
  if (item.shape === "fan") return buildFan(item, colors, spin);

  const geometry = new THREE.BoxGeometry(sx, sy, sz);
  const transparent = item.role === "shroud";
  const material = new THREE.MeshStandardMaterial({
    color: colors.roles[item.role],
    roughness: item.role === "motherboard" ? 0.8 : 0.55,
    metalness: item.role === "cooler" || item.role === "radiator" ? 0.5 : 0.15,
    transparent,
    opacity: transparent ? 0.55 : 1,
  });
  tint(material, status, colors);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(cx, cy, cz);
  const edge = status === "ok" ? colors.line : colors[STATUS_TINT[status] ?? "warn"];
  const group = new THREE.Group();
  group.add(mesh);
  if (item.role === "gpu") addGpuFans(group, item, colors);
  const lines = outline(mesh, edge, status === "ok" ? 0.6 : 1);
  lines.position.copy(mesh.position);
  group.add(lines);
  return group;
}

/** Вентиляторы на лицевой стороне видеокарты — чтобы карту было легко отличить от кулера процессора. */
function addGpuFans(group: THREE.Group, item: SceneItem, colors: Colors) {
  const [cx, cy, cz] = item.center;
  const [sx, sy, sz] = item.size;
  const count = Math.max(2, Math.min(3, Math.round(sx / 100)));
  const r = Math.min(sy * 0.4, (sx / count) * 0.45);
  const rim = new THREE.MeshStandardMaterial({ color: colors.muted, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: colors.shroudDark, roughness: 0.7 });
  for (let i = 0; i < count; i++) {
    const x = cx - sx / 2 + (sx / count) * (i + 0.5);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.07, 8, 28), rim);
    ring.position.set(x, cy, cz + sz / 2 + 0.5);
    const hub = new THREE.Mesh(new THREE.CircleGeometry(r * 0.93, 28), dark);
    hub.position.set(x, cy, cz + sz / 2 + 0.6);
    group.add(ring, hub);
  }
}

function buildShell(item: SceneItem, colors: Colors): THREE.Object3D {
  const [sx, sy, sz] = item.size;
  const group = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    new THREE.MeshBasicMaterial({
      color: colors.line,
      transparent: true,
      opacity: 0.07,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  box.position.set(...item.center);
  group.add(box);
  const edge = item.status === "ok" ? colors.muted : colors[STATUS_TINT[item.status] ?? "warn"];
  const lines = outline(box, edge, item.status === "ok" ? 0.55 : 1);
  lines.position.copy(box.position);
  group.add(lines);
  return group;
}

/** Тонкая пунктирная рамка — предел корпуса; красная, если деталь за неё заходит. */
function buildLimit(item: SceneItem, model: SceneModel, colors: Colors): THREE.Object3D {
  const kind = item.role === "limit-gpu" ? "gpu" : "cooler";
  const level = model.clearances.find((c) => c.kind === kind)?.level ?? "ok";
  const color = level === "over" ? colors.bad : level === "tight" ? colors.warn : colors.muted;
  const [sx, sy, sz] = item.size;
  const plane = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz));
  const lines = new THREE.LineSegments(
    new THREE.EdgesGeometry(plane.geometry),
    new THREE.LineDashedMaterial({ color, dashSize: 6, gapSize: 4, transparent: true, opacity: 0.9 }),
  );
  lines.computeLineDistances();
  lines.position.set(...item.center);
  plane.geometry.dispose();
  return lines;
}

function buildFan(item: SceneItem, colors: Colors, spin: THREE.Object3D[]): THREE.Object3D {
  const flow = new THREE.Vector3(...(item.flow ?? [1, 0, 0]));
  const thickness = Math.min(...item.size);
  const size = Math.max(...item.size);
  const group = new THREE.Group();
  group.position.set(...item.center);
  // Локальная ось z вентилятора — ось потока.
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), flow);

  const frameShape = new THREE.Shape();
  const h = size / 2;
  frameShape.moveTo(-h, -h);
  frameShape.lineTo(h, -h);
  frameShape.lineTo(h, h);
  frameShape.lineTo(-h, h);
  frameShape.lineTo(-h, -h);
  const hole = new THREE.Path();
  hole.absarc(0, 0, h * 0.92, 0, Math.PI * 2, true);
  frameShape.holes.push(hole);
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: thickness, bevelEnabled: false });
  frameGeo.translate(0, 0, -thickness / 2);
  group.add(new THREE.Mesh(frameGeo, new THREE.MeshStandardMaterial({ color: colors.roles.fan, roughness: 0.6 })));

  const rotor = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({ color: colors.roles["radiator-fan"], roughness: 0.5 });
  for (let i = 0; i < 7; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(h * 0.78, h * 0.3, thickness * 0.25), bladeMat);
    blade.position.set(h * 0.45, 0, 0);
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / 7) * Math.PI * 2;
    blade.rotation.x = 0.5;
    pivot.add(blade);
    rotor.add(pivot);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.22, h * 0.22, thickness * 0.7, 20), bladeMat);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);
  group.add(rotor);
  spin.push(rotor);

  // Стрелка воздуха: вдув — снаружи внутрь, выдув — изнутри наружу.
  const color = item.direction === "intake" ? colors.flowIn : colors.flowOut;
  const length = 70;
  const tipOffset = item.direction === "intake" ? 15 : 60;
  const origin = new THREE.Vector3(...item.center).add(flow.clone().multiplyScalar(tipOffset - length));
  const arrow = new THREE.ArrowHelper(flow.clone(), origin, length, color, 22, 14);
  const wrapper = new THREE.Group();
  wrapper.add(group);
  arrow.position.copy(origin);
  wrapper.add(arrow);
  return wrapper;
}
