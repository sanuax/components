/**
 * Цвета и материалы 3D-обзора. Все цвета берутся из CSS-переменных темы (globals.css),
 * чтобы не дублировать палитру: из нескольких токенов смешиваем оттенки металла, пластика и платы.
 */
import * as THREE from "three";

/** Цвет из переменной темы; запасной — серый, чтобы сцена не пропала, если переменной нет. */
export function token(name: string, fallback = "#8b93a1"): THREE.Color {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--color-${name}`).trim();
  return new THREE.Color(raw || fallback);
}

const mix = (a: THREE.Color, b: THREE.Color, t: number) => a.clone().lerp(b, t);
const scale = (c: THREE.Color, k: number) => c.clone().multiplyScalar(k);

export interface Theme {
  /** Цвета-токены для линий, подсветки и стрелок. */
  c: {
    muted: THREE.Color;
    fg: THREE.Color;
    accent: THREE.Color;
    warn: THREE.Color;
    bad: THREE.Color;
    good: THREE.Color;
    line: THREE.Color;
    flowIn: THREE.Color;
    flowOut: THREE.Color;
  };
  m: {
    steel: THREE.MeshStandardMaterial;
    steelLight: THREE.MeshStandardMaterial;
    tray: THREE.MeshStandardMaterial;
    floor: THREE.MeshStandardMaterial;
    pcb: THREE.MeshStandardMaterial;
    pcbDark: THREE.MeshStandardMaterial;
    gold: THREE.MeshStandardMaterial;
    aluminium: THREE.MeshStandardMaterial;
    aluminiumDark: THREE.MeshStandardMaterial;
    copper: THREE.MeshStandardMaterial;
    nickel: THREE.MeshStandardMaterial;
    black: THREE.MeshStandardMaterial;
    plastic: THREE.MeshStandardMaterial;
    rubber: THREE.MeshStandardMaterial;
    slot: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial;
    led: THREE.MeshBasicMaterial;
    ledSoft: THREE.MeshBasicMaterial;
    fanFrame: THREE.MeshStandardMaterial;
    fanBlade: THREE.MeshStandardMaterial;
    gpuShroud: THREE.MeshStandardMaterial;
    gpuBack: THREE.MeshStandardMaterial;
    ramSpreader: THREE.MeshStandardMaterial;
    psuBody: THREE.MeshStandardMaterial;
    ssdBody: THREE.MeshStandardMaterial;
    hddBody: THREE.MeshStandardMaterial;
  };
  dispose(): void;
}

export function createTheme(): Theme {
  const bg = token("bg", "#0b0d10");
  const field = token("field", "#181c22");
  const line = token("line-strong", "#353c48");
  const fg = token("fg", "#e6e9ee");
  const muted = token("muted", "#8b93a1");
  const accent = token("accent", "#4cc2ff");
  const good = token("good", "#3ecf8e");
  const warn = token("warn", "#f5b74e");
  const bad = token("bad", "#f06a6a");

  const steel = mix(field, line, 0.55);
  const std = (color: THREE.Color, roughness: number, metalness: number) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const m: Theme["m"] = {
    steel: std(steel, 0.55, 0.65),
    steelLight: std(mix(line, muted, 0.45), 0.4, 0.8),
    tray: std(mix(field, line, 0.3), 0.7, 0.45),
    floor: std(scale(steel, 0.8), 0.75, 0.4),
    pcb: std(mix(scale(good, 0.1), bg, 0.3), 0.55, 0.1),
    pcbDark: std(mix(scale(good, 0.06), bg, 0.5), 0.6, 0.1),
    gold: std(mix(warn, muted, 0.25), 0.3, 0.95),
    aluminium: std(mix(muted, fg, 0.35), 0.35, 0.85),
    aluminiumDark: std(mix(line, muted, 0.55), 0.45, 0.8),
    copper: std(mix(warn, bad, 0.6).multiplyScalar(0.85), 0.3, 0.95),
    nickel: std(mix(muted, fg, 0.55), 0.2, 1),
    black: std(scale(bg, 1.6), 0.5, 0.3),
    plastic: std(mix(bg, line, 0.35), 0.55, 0.15),
    rubber: std(scale(bg, 1.15), 0.5, 0.05),
    slot: std(mix(bg, line, 0.18), 0.5, 0.2),
    glass: new THREE.MeshStandardMaterial({
      color: mix(line, accent, 0.12),
      roughness: 0.04,
      metalness: 0.2,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    led: new THREE.MeshBasicMaterial({ color: accent }),
    ledSoft: new THREE.MeshBasicMaterial({ color: mix(accent, fg, 0.25) }),
    fanFrame: std(mix(bg, line, 0.45), 0.6, 0.2),
    fanBlade: std(mix(line, muted, 0.25), 0.5, 0.3),
    gpuShroud: std(mix(bg, line, 0.4), 0.45, 0.35),
    gpuBack: std(mix(line, muted, 0.3), 0.35, 0.8),
    ramSpreader: std(mix(line, muted, 0.4), 0.35, 0.85),
    psuBody: std(mix(bg, line, 0.3), 0.55, 0.45),
    ssdBody: std(mix(line, muted, 0.35), 0.4, 0.75),
    hddBody: std(mix(line, muted, 0.8), 0.4, 0.8),
  };

  // Общие материалы не освобождаем при пересборке сцены — только при закрытии вьюера.
  for (const material of Object.values(m)) material.userData.shared = true;

  return {
    c: {
      muted,
      fg,
      accent,
      warn,
      bad,
      good,
      line,
      flowIn: token("flow-in", "#4cc2ff"),
      flowOut: token("flow-out", "#ff9f6b"),
    },
    m,
    dispose() {
      for (const material of Object.values(m)) material.dispose();
    },
  };
}
