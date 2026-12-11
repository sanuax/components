/**
 * Вентилятор: квадратная рамка с круглым окном, неподвижная втулка со спицами и ротор с изогнутыми лопастями.
 * Локальная ось z — ось потока воздуха; вращаем ротор вокруг неё.
 */
import * as THREE from "three";
import { cylinder, mesh } from "./geom";
import type { Theme } from "./theme";

export interface FanModel {
  group: THREE.Group;
  rotor: THREE.Group;
}

const BLADES = 9;

function bladeGeometry(h: number, depth: number): THREE.BufferGeometry {
  const root = h * 0.2;
  const tip = h * 0.88;
  const shape = new THREE.Shape();
  // лопасть шире к краю и слегка изогнута
  shape.moveTo(root, -h * 0.06);
  shape.quadraticCurveTo((root + tip) / 2, -h * 0.2, tip, -h * 0.1);
  shape.lineTo(tip, h * 0.2);
  shape.quadraticCurveTo((root + tip) / 2, h * 0.14, root, h * 0.12);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
  geometry.translate(0, 0, -depth / 2);
  return geometry;
}

function ringGeometry(size: number, thickness: number): THREE.BufferGeometry {
  const h = size / 2;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, h, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, h * 0.93, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 32 });
  geometry.translate(0, 0, -thickness / 2);
  return geometry;
}

function frameGeometry(size: number, thickness: number): THREE.BufferGeometry {
  const h = size / 2;
  const r = size * 0.07;
  const shape = new THREE.Shape();
  shape.moveTo(-h + r, -h);
  shape.lineTo(h - r, -h);
  shape.quadraticCurveTo(h, -h, h, -h + r);
  shape.lineTo(h, h - r);
  shape.quadraticCurveTo(h, h, h - r, h);
  shape.lineTo(-h + r, h);
  shape.quadraticCurveTo(-h, h, -h, h - r);
  shape.lineTo(-h, -h + r);
  shape.quadraticCurveTo(-h, -h, -h + r, -h);
  const hole = new THREE.Path();
  hole.absarc(0, 0, h * 0.93, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 20 });
  geometry.translate(0, 0, -thickness / 2);
  return geometry;
}

/** round — круглое кольцо вместо квадратной рамки (вентиляторы видеокарты). */
export function buildFan(size: number, thickness: number, theme: Theme, round = false): FanModel {
  const h = size / 2;
  const group = new THREE.Group();

  group.add(mesh(round ? ringGeometry(size, thickness) : frameGeometry(size, thickness), theme.m.fanFrame));

  // углубления под винты в углах рамки
  const dimple = new THREE.CircleGeometry(size * 0.022, 12);
  if (!round)
    for (const sx of [-1, 1])
      for (const sy of [-1, 1])
        for (const sz of [-1, 1]) {
          const d = new THREE.Mesh(dimple, theme.m.black);
          d.position.set(sx * h * 0.86, sy * h * 0.86, sz * (thickness / 2 + 0.05));
          if (sz < 0) d.rotation.y = Math.PI;
          group.add(d);
        }

  // неподвижная часть: мотор на трёх спицах
  const stator = cylinder(h * 0.23, thickness * 0.55, "z", theme.m.black, [0, 0, -thickness * 0.2], 24, {
    cast: false,
  });
  group.add(stator);
  for (let i = 0; i < 3; i++) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(h * 0.78, 2.4, 2.4), theme.m.fanFrame);
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / 3) * Math.PI * 2 + 0.3;
    strut.position.set(h * 0.6, 0, -thickness / 2 + 1.5);
    pivot.add(strut);
    group.add(pivot);
  }

  const rotor = new THREE.Group();
  rotor.position.z = thickness * 0.05;
  const blade = bladeGeometry(h, Math.max(0.8, thickness * 0.05));
  for (let i = 0; i < BLADES; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / BLADES) * Math.PI * 2;
    const b = new THREE.Mesh(blade, theme.m.fanBlade);
    b.rotation.x = 0.62; // наклон лопасти — именно он гонит воздух
    b.castShadow = false;
    pivot.add(b);
    rotor.add(pivot);
  }
  const hub = cylinder(h * 0.22, thickness * 0.5, "z", theme.m.fanBlade, [0, 0, 0], 24, { cast: false });
  rotor.add(hub);
  // «шляпка» втулки
  const cap = cylinder(h * 0.13, 1, "z", theme.m.black, [0, 0, thickness * 0.26], 20, { cast: false });
  rotor.add(cap);
  group.add(rotor);

  return { group, rotor };
}
