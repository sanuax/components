/**
 * Мелкие помощники для сборки моделей из простых форм: коробки со скруглением, цилиндры по осям,
 * контуры рёбер, текстуры с надписями. Все размеры — миллиметры.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type Axis = "x" | "y" | "z";

interface MeshOptions {
  cast?: boolean;
  receive?: boolean;
}

export function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  position?: readonly [number, number, number],
  options: MeshOptions = {},
): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  if (position) m.position.set(position[0], position[1], position[2]);
  m.castShadow = options.cast ?? true;
  m.receiveShadow = options.receive ?? true;
  return m;
}

export function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  position?: readonly [number, number, number],
  options?: MeshOptions,
): THREE.Mesh {
  return mesh(new THREE.BoxGeometry(w, h, d), material, position, options);
}

/** Коробка со скруглёнными рёбрами. Радиус не больше трети самой тонкой стороны. */
export function rbox(
  w: number,
  h: number,
  d: number,
  radius: number,
  material: THREE.Material,
  position?: readonly [number, number, number],
  options?: MeshOptions,
): THREE.Mesh {
  const r = Math.min(radius, Math.min(w, h, d) / 3);
  return mesh(new RoundedBoxGeometry(w, h, d, 3, r), material, position, options);
}

/** Цилиндр вдоль заданной оси (по умолчанию у цилиндра three.js ось — y). */
export function cylinder(
  radius: number,
  length: number,
  axis: Axis,
  material: THREE.Material,
  position?: readonly [number, number, number],
  segments = 24,
  options?: MeshOptions,
): THREE.Mesh {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, segments);
  if (axis === "x") geometry.rotateZ(Math.PI / 2);
  if (axis === "z") geometry.rotateX(Math.PI / 2);
  return mesh(geometry, material, position, options);
}

/** Тонкие линии по рёбрам формы — чтобы детали читались и на тёмном фоне. */
export function edges(source: THREE.Mesh, color: THREE.Color, opacity = 0.5, thresholdAngle = 25): THREE.LineSegments {
  const lines = new THREE.LineSegments(
    new THREE.EdgesGeometry(source.geometry, thresholdAngle),
    new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }),
  );
  lines.position.copy(source.position);
  lines.rotation.copy(source.rotation);
  return lines;
}

/** Холст с рисунком → текстура. Рисунок рисуем по холсту `size × size` (или заданной ширине/высоте). */
export function canvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  options: { color?: boolean; repeat?: boolean } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) draw(ctx, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  if (options.color !== false) texture.colorSpace = THREE.SRGBColorSpace;
  if (options.repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  texture.anisotropy = 4;
  return texture;
}

/** Надпись на прозрачном фоне: плоскость размером w × h мм. Текст ужимается, чтобы влезть. */
export function labelPlane(
  text: string,
  w: number,
  h: number,
  color: THREE.Color,
  options: { align?: "left" | "center"; weight?: number; opacity?: number } = {},
): THREE.Mesh {
  const scale = 10; // пикселей на миллиметр: чёткий текст при приближении
  const texture = canvasTexture(
    Math.max(8, Math.round(w * scale)),
    Math.max(8, Math.round(h * scale)),
    (ctx, cw, ch) => {
      ctx.clearRect(0, 0, cw, ch);
      ctx.fillStyle = `#${color.getHexString()}`;
      ctx.textBaseline = "middle";
      const weight = options.weight ?? 600;
      let size = ch * 0.62;
      ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
      const maxWidth = cw * 0.92;
      const measured = ctx.measureText(text).width;
      if (measured > maxWidth) {
        size *= maxWidth / measured;
        ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
      }
      if (options.align === "left") {
        ctx.textAlign = "left";
        ctx.fillText(text, cw * 0.04, ch / 2);
      } else {
        ctx.textAlign = "center";
        ctx.fillText(text, cw / 2, ch / 2);
      }
    },
  );
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: options.opacity ?? 0.9,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  plane.castShadow = false;
  plane.receiveShadow = false;
  return plane;
}

/** Рисунок для сетчатых и вентилируемых панелей: белое — материал, чёрное — дырки. */
export function perforationTexture(kind: "mesh" | "vented"): THREE.CanvasTexture {
  return canvasTexture(
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#000";
      if (kind === "mesh") {
        // круглые отверстия в шахматном порядке
        for (const [x, y] of [
          [16, 16],
          [48, 48],
          [48, -16],
          [-16, 48],
          [16, 80],
          [80, 16],
        ] as const) {
          ctx.beginPath();
          ctx.arc(x, y, 12, 0, Math.PI * 2);
          ctx.fill();
        }
        for (const [x, y] of [
          [48, 16],
          [16, 48],
        ] as const) {
          ctx.beginPath();
          ctx.arc(x, y, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // узкие вертикальные прорези
        for (let i = 0; i < 4; i++) ctx.fillRect(i * 16 + 4, 6, 8, 52);
      }
    },
    { color: false, repeat: true },
  );
}

/** Сетка контактов процессорного сокета: золотистые точки на тёмном. */
export function socketPinsTexture(): THREE.CanvasTexture {
  return canvasTexture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = "#1b1f27";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#b99a4e";
    for (let x = 6; x < w; x += 8) for (let y = 6; y < h; y += 8) ctx.fillRect(x, y, 3, 3);
  });
}

/** Сколько рёбер охлаждения нарисовать: не больше предела, чтобы сцена оставалась лёгкой. */
export function finCount(lengthMm: number, pitchMm: number, max = 90): number {
  return Math.max(2, Math.min(max, Math.floor(lengthMm / pitchMm)));
}

/** Набор одинаковых тонких пластин (рёбра радиатора) одним вызовом отрисовки. Пластины укладываются вдоль оси axis. */
export function finStack(
  plate: readonly [number, number, number],
  count: number,
  pitch: number,
  material: THREE.Material,
  axis: Axis,
): THREE.InstancedMesh {
  const instanced = new THREE.InstancedMesh(new THREE.BoxGeometry(plate[0], plate[1], plate[2]), material, count);
  const dummy = new THREE.Object3D();
  const total = (count - 1) * pitch;
  for (let i = 0; i < count; i++) {
    const offset = -total / 2 + i * pitch;
    dummy.position.set(axis === "x" ? offset : 0, axis === "y" ? offset : 0, axis === "z" ? offset : 0);
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
  }
  instanced.instanceMatrix.needsUpdate = true;
  instanced.castShadow = true;
  instanced.receiveShadow = true;
  return instanced;
}
