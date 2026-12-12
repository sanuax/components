/**
 * Рисовалка 3D-обзора на three.js. Берёт готовую раскладку (SceneModel из src/viewer/scene.ts)
 * и показывает её. Ничего не знает про React и каталог — только про фигуры.
 *
 * Модели деталей лежат в models/. Когда появятся настоящие модели изделий, достаточно в `buildItem`
 * смотреть на item.partId и подставлять загруженную модель — раскладка и всё остальное не меняются.
 *
 * Цвета берём из CSS-переменных темы (globals.css), чтобы не дублировать палитру.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { SceneGroup, SceneItem, SceneModel } from "@/viewer/scene";
import { buildAirflow, type Airflow } from "./models/airflow";
import { buildCase, type CaseView } from "./models/case";
import { canvasTexture } from "./models/geom";
import {
  buildAirCooler,
  buildCaseFan,
  buildCpu,
  buildGpu,
  buildHose,
  buildMotherboard,
  buildPsu,
  buildPump,
  buildRadiator,
  buildRam,
  buildStorage,
  limitFrame,
  type BuildContext,
} from "./models/parts";
import { createTheme, token, type Theme } from "./models/theme";

export type ViewName = "default" | "side" | "top" | "front";

/** То, что пользователь переключает кнопками. */
export interface ViewState {
  /** Корпус виден; выключено — остаются только границы. */
  caseVisible: boolean;
  /** Боковая стеклянная дверца открыта. */
  doorOpen: boolean;
  /** Показывать потоки воздуха. */
  airflow: boolean;
  /** Детали раздвинуты — видно, как всё собирается. */
  exploded: boolean;
}

export interface HoverInfo {
  group: SceneGroup;
  /** Положение курсора внутри схемы и размер схемы, пиксели. */
  x: number;
  y: number;
  width: number;
}

export interface Viewer3D {
  update(model: SceneModel): void;
  setState(state: Partial<ViewState>): void;
  setView(view: ViewName): void;
  rotate(deltaAzimuth: number, deltaPolar: number): void;
  zoom(factor: number): void;
  /** Подсветить все детали одной категории (выбранные в списке под схемой). */
  setSelected(group: SceneGroup | null): void;
  /** Картинка схемы (PNG) на тёмном фоне. */
  snapshot(): Promise<Blob | null>;
  /** Включить/выключить отрисовку (когда схему не видно на экране). */
  setActive(active: boolean): void;
  dispose(): void;
}

interface Options {
  onContextLost(): void;
  onHover(info: HoverInfo | null): void;
  onSelect(group: SceneGroup | null): void;
}

const VIEW_ANGLES: Record<ViewName, { azimuth: number; elevation: number }> = {
  // azimuth: 0 — смотрим строго со стороны стекла; положительный — смещаемся к передней стенке (она справа).
  // Чуть назад от прямого вида: открытая дверца при этом видна ребром и не закрывает детали.
  default: { azimuth: -0.17, elevation: 0.26 },
  side: { azimuth: 0, elevation: 0.03 },
  top: { azimuth: -0.1, elevation: 1.38 },
  front: { azimuth: 1.5, elevation: 0.1 },
};

const SPIN_SPEED = 13; // радиан в секунду
/** Насколько каждая категория «отъезжает» при разборе, мм вдоль нормали к плате (z). */
const EXPLODE_Z: Partial<Record<SceneItem["role"], number>> = {
  cpu: 55,
  cooler: 150,
  pump: 120,
  ram: 80,
  gpu: 115,
  psu: 120,
};
const EXPLODE_FAN = 90;

interface Part {
  item: SceneItem;
  holder: THREE.Group;
  base: THREE.Vector3;
  offset: THREE.Vector3;
}

function disposeObject(root: THREE.Object3D) {
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    m.geometry?.dispose();
    const materials = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const material of materials) {
      if (material.userData?.shared) continue;
      const withMaps = material as THREE.MeshStandardMaterial;
      withMaps.map?.dispose();
      withMaps.alphaMap?.dispose();
      material.dispose();
    }
  });
}

export function createViewer(container: HTMLElement, options: Options): Viewer3D {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = window.matchMedia("(pointer: coarse)").matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "default" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = !coarse;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.touchAction = "none";
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 8000);
  const theme: Theme = createTheme();

  // Свет: мягкое окружение для бликов на металле, основной свет со стороны стекла и холодная подсветка сзади.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = environment;
  scene.environmentIntensity = 0.7;
  scene.add(new THREE.HemisphereLight(theme.c.fg, theme.c.line, 0.35));
  const key = new THREE.DirectionalLight(theme.c.fg, 2.2);
  key.position.set(380, 900, 1000);
  key.castShadow = !coarse;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.8;
  const cam = key.shadow.camera;
  cam.near = 200;
  cam.far = 3000;
  cam.left = -650;
  cam.right = 650;
  cam.top = 650;
  cam.bottom = -650;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(theme.c.accent, 0.7);
  rim.position.set(-700, 300, -400);
  scene.add(rim);

  // Тень под корпусом, чтобы он не «висел» над фоном.
  const groundTexture = canvasTexture(256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(0,0,0,0.65)");
    g.addColorStop(0.55, "rgba(0,0,0,0.25)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: groundTexture, transparent: true, depthWrite: false }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.renderOrder = -1;
  scene.add(ground);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.enablePan = false;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI / 2 + 0.25;
  // Колесо мыши листает страницу, пока схема не выбрана (на телефоне щипок работает всегда).
  controls.enableZoom = coarse;
  const onFocus = () => (controls.enableZoom = true);
  const onBlur = () => (controls.enableZoom = coarse);
  canvas.addEventListener("focus", onFocus);
  canvas.addEventListener("blur", onBlur);
  // Пока человек не трогал схему, она слегка покачивается — так видно, что это объём.
  let idle = !reduceMotion;
  let idleTime = 0;
  const stopIdle = () => (idle = false);
  controls.addEventListener("start", stopIdle);

  let world = new THREE.Group();
  scene.add(world);
  let parts: Part[] = [];
  let pickables: THREE.Object3D[] = [];
  let spinners: THREE.Object3D[] = [];
  let caseView: CaseView | undefined;
  let airflow: Airflow | undefined;
  // Рамки подсветки считаются в мировых координатах, поэтому лежат в корне сцены, а не внутри сдвинутой группы world.
  let highlights = new THREE.Group();
  scene.add(highlights);
  let radius = 600;
  let framed = false;
  let active = true;
  let raf = 0;
  let last = 0;
  let disposed = false;

  // Состояние и его плавные «текущие» значения (0..1), чтобы переключатели не дёргали картинку.
  const state: ViewState = { caseVisible: true, doorOpen: true, airflow: true, exploded: false };
  const shown = { solid: 1, door: 1, explode: 0 };
  let hoverGroup: SceneGroup | null = null;
  let selectedGroup: SceneGroup | null = null;

  /** Отодвигаем камеру так, чтобы корпус целиком помещался и по высоте, и по ширине схемы. */
  let currentView: ViewName = "default";
  function frame(view: ViewName) {
    currentView = view;
    const { azimuth, elevation } = VIEW_ANGLES[view];
    const aspect = Math.max(0.4, canvas.clientWidth / Math.max(1, canvas.clientHeight));
    const vfov = THREE.MathUtils.degToRad(camera.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const fit = (radius * 0.82) / Math.sin(Math.min(vfov, hfov) / 2);
    const dir = new THREE.Vector3(
      Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(azimuth) * Math.cos(elevation),
    );
    controls.target.set(0, 0, 0);
    camera.position.copy(dir.multiplyScalar(fit));
    controls.minDistance = fit * 0.3;
    controls.maxDistance = fit * 1.7;
    controls.update();
    idleTime = 0;
  }

  function resize() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Пока схему не трогали, подгоняем кадр под новый размер (например, при повороте телефона).
    if (framed && idle) frame(currentView);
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

  // --- Подсветка выбранной и наведённой категории ------------------------------
  function rebuildHighlights() {
    disposeObject(highlights);
    scene.remove(highlights);
    highlights = new THREE.Group();
    scene.add(highlights);
    const wanted: [SceneGroup | null, THREE.Color][] = [
      [selectedGroup, theme.c.accent],
      [hoverGroup && hoverGroup !== selectedGroup ? hoverGroup : null, theme.c.fg],
    ];
    for (const [group, color] of wanted) {
      if (!group) continue;
      // Одна рамка на «целую деталь»: радиатор СЖО вместе с его вентиляторами, соседние вентиляторы одной стенки.
      // Шланги не обводим — они тянутся через весь корпус и дали бы огромную рамку.
      const clusters = new Map<string, THREE.Object3D[]>();
      for (const part of parts) {
        const { item } = part;
        if (item.group !== group || item.ghost || item.role === "hose") continue;
        const key =
          item.role === "radiator" || item.role === "radiator-fan"
            ? "radiator"
            : item.role === "fan" && item.flow
              ? `fan:${item.flow.findIndex((v) => v !== 0)}:${Math.round(item.center[item.flow.findIndex((v) => v !== 0)] / 40)}`
              : item.key;
        clusters.set(key, [...(clusters.get(key) ?? []), part.holder]);
      }
      for (const holders of clusters.values()) {
        const helper = new THREE.Box3Helper(new THREE.Box3(), color);
        (helper.material as THREE.LineBasicMaterial).depthTest = false;
        helper.renderOrder = 8;
        helper.userData.holders = holders;
        highlights.add(helper);
      }
    }
  }
  function syncHighlights() {
    if (highlights.children.length) world.updateMatrixWorld(true);
    const part = new THREE.Box3();
    for (const child of highlights.children) {
      const holders = child.userData.holders as THREE.Object3D[] | undefined;
      if (!holders) continue;
      const box = (child as THREE.Box3Helper).box.makeEmpty();
      for (const holder of holders) box.union(part.setFromObject(holder));
    }
  }

  // --- Анимация ------------------------------------------------------------------
  const ease = (current: number, target: number, dt: number, rate: number) => {
    const next = current + (target - current) * (1 - Math.exp(-rate * dt));
    return Math.abs(next - target) < 0.002 ? target : next;
  };

  function applyAnimated(dt: number) {
    const wantExplode = state.exploded ? 1 : 0;
    // Раскрытая дверца нужна, чтобы детали при разборе не упирались в стекло.
    const wantDoor = state.doorOpen || state.exploded ? 1 : 0;
    const wantSolid = state.caseVisible ? 1 : 0;
    const prev = { ...shown };
    shown.explode = ease(shown.explode, wantExplode, dt, 5);
    shown.door = ease(shown.door, wantDoor, dt, 5);
    shown.solid = ease(shown.solid, wantSolid, dt, 7);
    if (caseView) {
      if (prev.solid !== shown.solid) caseView.setSolid(shown.solid);
      if (prev.door !== shown.door) caseView.setDoor(caseView.doorOpenAngle * smooth(shown.door));
    }
    if (prev.explode !== shown.explode) positionParts();
  }
  const smooth = (t: number) => t * t * (3 - 2 * t);

  function positionParts() {
    const k = smooth(shown.explode);
    for (const part of parts) {
      part.holder.position.copy(part.base).addScaledVector(part.offset, k);
      if (part.item.role === "hose") part.holder.visible = shown.explode < 0.05;
    }
    if (airflow) airflow.group.visible = state.airflow && shown.explode < 0.05;
  }

  function tick(now: number) {
    raf = 0;
    if (disposed || !active) return;
    // На телефонах рисуем не чаще 30 кадров в секунду — экономим батарею.
    if (!coarse || now - last >= 33) {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      applyAnimated(dt);
      if (!reduceMotion) {
        for (const s of spinners) s.rotation.z += SPIN_SPEED * dt;
        airflow?.update(dt);
      }
      if (idle) {
        idleTime += dt;
        const offset = camera.position.clone().sub(controls.target);
        const sph = new THREE.Spherical().setFromVector3(offset);
        sph.theta = VIEW_ANGLES.default.azimuth + 0.16 * Math.sin(idleTime * 0.45);
        camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
      }
      controls.update();
      syncHighlights();
      render();
    }
    raf = requestAnimationFrame(tick);
  }
  function start() {
    if (!raf && !disposed) raf = requestAnimationFrame(tick);
  }

  const onLost = (e: Event) => {
    e.preventDefault();
    options.onContextLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  // --- Наведение и выбор детали -------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let moveQueued = false;
  let lastEvent: PointerEvent | undefined;
  let down: { x: number; y: number; time: number } | undefined;

  function groupAt(clientX: number, clientY: number): SceneGroup | null {
    const rect = canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    for (const hit of hits) {
      let o: THREE.Object3D | null = hit.object;
      let visible = true;
      while (o) {
        if (!o.visible) visible = false;
        o = o.parent;
      }
      if (visible && hit.object.userData.group) return hit.object.userData.group as SceneGroup;
    }
    return null;
  }
  function setHover(group: SceneGroup | null, e?: PointerEvent) {
    if (group !== hoverGroup) {
      hoverGroup = group;
      rebuildHighlights();
      canvas.style.cursor = group ? "pointer" : "";
    }
    if (group && e) {
      const rect = canvas.getBoundingClientRect();
      options.onHover({ group, x: e.clientX - rect.left, y: e.clientY - rect.top, width: rect.width });
    } else if (!group) options.onHover(null);
  }
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.buttons) return;
    lastEvent = e;
    if (moveQueued) return;
    moveQueued = true;
    requestAnimationFrame(() => {
      moveQueued = false;
      if (disposed || !lastEvent) return;
      setHover(groupAt(lastEvent.clientX, lastEvent.clientY), lastEvent);
    });
  };
  const onLeave = () => setHover(null);
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY, time: performance.now() };
    setHover(null);
  };
  const onUp = (e: PointerEvent) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.time < 450;
    down = undefined;
    if (moved > 6 || !quick) return;
    // короткое касание без сдвига — это выбор детали, а не поворот камеры
    options.onSelect(groupAt(e.clientX, e.clientY));
  };
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);

  // Управление с клавиатуры: стрелки вращают, + и − приближают, Home сбрасывает.
  const onKey = (e: KeyboardEvent) => {
    const step = 0.15;
    const handled = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", "_", "Home"];
    if (!handled.includes(e.key)) return;
    e.preventDefault();
    stopIdle();
    if (e.key === "ArrowLeft") api.rotate(-step, 0);
    else if (e.key === "ArrowRight") api.rotate(step, 0);
    else if (e.key === "ArrowUp") api.rotate(0, -step);
    else if (e.key === "ArrowDown") api.rotate(0, step);
    else if (e.key === "+" || e.key === "=") api.zoom(0.85);
    else if (e.key === "-" || e.key === "_") api.zoom(1.18);
    else api.setView("default");
  };
  canvas.addEventListener("keydown", onKey);

  // --- Сборка сцены из раскладки ---------------------------------------------------
  function buildItem(item: SceneItem, ctx: BuildContext): THREE.Object3D | undefined {
    switch (item.role) {
      case "motherboard":
        return buildMotherboard(item, ctx);
      case "cpu":
        return buildCpu(item, ctx);
      case "cooler":
        return buildAirCooler(item, ctx);
      case "pump":
        return buildPump(item, ctx);
      case "radiator":
        return buildRadiator(item, ctx);
      case "hose":
        return buildHose(item, ctx);
      case "ram":
        return buildRam(item, ctx);
      case "gpu":
        return buildGpu(item, ctx);
      case "psu":
        return buildPsu(item, ctx);
      case "storage":
        return buildStorage(item, ctx);
      case "fan":
      case "radiator-fan":
        return buildCaseFan(item, ctx);
      case "limit-gpu":
      case "limit-cooler":
        return limitFrame(item, ctx.model, ctx.theme);
      default:
        return undefined;
    }
  }

  /** Подкрашиваем деталь с замечанием: жёлтым — «есть замечание», красным — «не подходит». */
  function tintStatus(holder: THREE.Object3D, item: SceneItem) {
    if (item.status === "ok") return;
    const color = item.status === "blocked" ? theme.c.bad : theme.c.warn;
    const clones = new Map<THREE.Material, THREE.Material>();
    holder.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh || !(m.material instanceof THREE.MeshStandardMaterial)) return;
      let copy = clones.get(m.material);
      if (!copy) {
        const c = m.material.clone();
        c.userData.shared = false;
        c.emissive = color.clone();
        c.emissiveIntensity = 0.16;
        clones.set(m.material, c);
        copy = c;
      }
      m.material = copy;
    });
    const [sx, sy, sz] = item.size;
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(sx, sy, sz)),
      new THREE.LineBasicMaterial({ color }),
    );
    holder.add(outline);
  }

  function explodeOffset(item: SceneItem, model: SceneModel): THREE.Vector3 {
    const z = EXPLODE_Z[item.role];
    if (z !== undefined) return new THREE.Vector3(0, 0, z);
    if (item.role === "storage") return new THREE.Vector3(0, 0, item.variant === "m2" ? 45 : 110);
    if (item.role === "fan" || item.role === "radiator-fan" || item.role === "radiator") {
      // вентилятор отъезжает наружу от своей стенки: против потока, если воздух идёт внутрь
      const reference = item.flow ? item : model.items.find((i) => i.role === "radiator-fan");
      const flow = new THREE.Vector3(...(reference?.flow ?? [0, 0, 0]));
      const outward = reference?.direction === "intake" ? flow.negate() : flow;
      return outward.multiplyScalar(EXPLODE_FAN * (item.role === "radiator" ? 0.6 : 1));
    }
    return new THREE.Vector3();
  }

  function buildWorld(model: SceneModel) {
    const { length, height, width } = model.size;
    const next = new THREE.Group();
    // Центрируем корпус в начале координат.
    next.position.set(-length / 2, -height / 2, -width / 2);

    caseView = buildCase(model, theme);
    caseView.setSolid(shown.solid);
    caseView.setDoor(caseView.doorOpenAngle * smooth(shown.door));
    next.add(caseView.group);

    const ctx: BuildContext = { theme, model, spin: [] };
    const nextParts: Part[] = [];
    const nextPickables: THREE.Object3D[] = [];
    for (const item of model.items) {
      const built = buildItem(item, ctx);
      if (!built) continue;
      const holder = new THREE.Group();
      holder.position.set(...item.center);
      holder.add(built);
      if (!item.role.startsWith("limit")) tintStatus(holder, item);
      next.add(holder);
      if (item.group && !item.ghost) {
        holder.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.userData.group = item.group;
            nextPickables.push(o);
          }
        });
      }
      nextParts.push({
        item,
        holder,
        base: new THREE.Vector3(...item.center),
        offset: explodeOffset(item, model),
      });
    }

    const nextAirflow = buildAirflow(model.items, theme, !reduceMotion);
    next.add(nextAirflow.group);

    disposeObject(world);
    airflow?.dispose();
    scene.remove(world);
    world = next;
    parts = nextParts;
    pickables = nextPickables;
    spinners = ctx.spin;
    airflow = nextAirflow;
    scene.add(world);
    rebuildHighlights();
    positionParts();
    airflow.group.visible = state.airflow && shown.explode < 0.05;

    radius = 0.5 * Math.hypot(length, height, width);
    ground.scale.set(length * 1.7, width * 2.1, 1);
    ground.position.set(0, -height / 2 - 12, 0);
    // тень от света должна накрывать весь корпус
    const span = radius * 1.15;
    cam.left = -span;
    cam.right = span;
    cam.top = span;
    cam.bottom = -span;
    cam.updateProjectionMatrix();
  }

  const api: Viewer3D = {
    update(model) {
      buildWorld(model);
      if (!framed) {
        framed = true;
        frame("default");
      }
      render();
    },
    setState(patch) {
      Object.assign(state, patch);
      if (airflow) airflow.group.visible = state.airflow && shown.explode < 0.05;
      if (!active) render();
    },
    setView(view) {
      stopIdle();
      frame(view);
      render();
    },
    rotate(dAz, dPolar) {
      const offset = camera.position.clone().sub(controls.target);
      const sph = new THREE.Spherical().setFromVector3(offset);
      sph.theta += dAz;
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
    setSelected(group) {
      selectedGroup = group;
      rebuildHighlights();
      if (!active) render();
    },
    snapshot() {
      render();
      return new Promise((resolve) => {
        const out = document.createElement("canvas");
        out.width = canvas.width;
        out.height = canvas.height;
        const ctx = out.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.fillStyle = `#${token("field", "#181c22").getHexString()}`;
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.drawImage(canvas, 0, 0);
        out.toBlob((blob) => resolve(blob), "image/png");
      });
    },
    setActive(on) {
      active = on;
      if (on) {
        last = 0;
        start();
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    },
    dispose() {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener("keydown", onKey);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("focus", onFocus);
      canvas.removeEventListener("blur", onBlur);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      disposeObject(world);
      disposeObject(highlights);
      airflow?.dispose();
      groundTexture.dispose();
      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      environment.dispose();
      theme.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
  start();
  return api;
}
