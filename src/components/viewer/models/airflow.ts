/**
 * Потоки воздуха: светящиеся точки, которые плывут через каждый вентилятор по направлению потока.
 * Голубые — воздух внутрь корпуса, оранжевые — наружу. Для тех, кто не любит анимацию, точки стоят на месте.
 */
import * as THREE from "three";
import type { SceneItem } from "@/viewer/scene";
import { canvasTexture } from "./geom";
import type { Theme } from "./theme";

export interface Airflow {
  group: THREE.Group;
  update(dt: number): void;
  dispose(): void;
}

const PER_FAN = 16;
const SPEED = 95; // мм в секунду
const BEFORE = 120; // сколько путь тянется до вентилятора (против потока)
const AFTER = 150; // и после него (по потоку)

export function buildAirflow(items: SceneItem[], theme: Theme, animate: boolean): Airflow {
  const fans = items.filter((i) => (i.role === "fan" || i.role === "radiator-fan") && i.flow);
  const total = fans.length * PER_FAN;
  const positions = new Float32Array(total * 3);
  const colors = new Float32Array(total * 3);
  const state = Array.from({ length: total }, () => ({ t: Math.random(), speed: 0.8 + Math.random() * 0.5 }));
  const meta = fans.flatMap((fan) => {
    const flow = new THREE.Vector3(...(fan.flow ?? [1, 0, 0])).normalize();
    // два направления поперёк потока — чтобы разбросать точки по площади вентилятора
    const helper = Math.abs(flow.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
    const u = new THREE.Vector3().crossVectors(flow, helper).normalize();
    const v = new THREE.Vector3().crossVectors(flow, u).normalize();
    const radius = Math.max(...fan.size) * 0.36;
    const color = fan.direction === "intake" ? theme.c.flowIn : theme.c.flowOut;
    return Array.from({ length: PER_FAN }, () => {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      const origin = new THREE.Vector3(...fan.center)
        .addScaledVector(u, Math.cos(angle) * r)
        .addScaledVector(v, Math.sin(angle) * r);
      return { origin, flow, color };
    });
  });

  const write = () => {
    meta.forEach((m, i) => {
      const s = state[i];
      const distance = -BEFORE + s.t * (BEFORE + AFTER);
      const p = m.origin.clone().addScaledVector(m.flow, distance);
      positions.set([p.x, p.y, p.z], i * 3);
      // плавное появление и исчезновение на концах пути
      const fade = Math.sin(Math.PI * s.t) ** 1.5;
      colors.set([m.color.r * fade, m.color.g * fade, m.color.b * fade], i * 3);
    });
  };
  write();

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const dot = canvasTexture(32, 32, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  const material = new THREE.PointsMaterial({
    size: 7,
    map: dot,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  const group = new THREE.Group();
  group.add(points);

  return {
    group,
    update(dt) {
      if (!animate) return;
      for (const s of state) {
        s.t += (dt * SPEED * s.speed) / (BEFORE + AFTER);
        if (s.t > 1) s.t -= 1;
      }
      write();
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      dot.dispose();
      material.dispose();
    },
  };
}
