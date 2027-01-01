// Cars kitbashed from Kenney Car Kit bodies. Each body is stretched to the
// game's street proportions: longer and lower than the pack's toy cars, at
// the game's 1.8-1.9 m width. Wheels are swapped between models and stay
// separate parts so they can spin. Then parts from other kit files and small
// code-made details go on top: spoilers, push bars, racks, a ladder,
// mirrors, plates and exhausts.
//
// Forward is +Z (same as the code-built car), wheels touch y = 0, and every
// model fits the game's two-circle car collision (vehicle.ts CAR_CIRCLE).
//
// The body colour is painted per car in the shader: only the triangles on the
// body's paint swatch take the car's colour, keeping the swatch's shading;
// trim, glass, lights and tyres keep the kit's palette.

import * as THREE from 'three';
import { bake, loadParts, merge, node, palette, paletteLuma, Part, PartList, Parts, swatch, xf } from './kit';

export const CAR_PARTS: PartList = [
  ['cars', 'sedan'],
  ['cars', 'sedan-sports'],
  ['cars', 'hatchback-sports'],
  ['cars', 'suv'],
  ['cars', 'suv-luxury'],
  ['cars', 'taxi'],
  ['cars', 'van'],
  ['cars', 'police'],
  ['cars', 'wheel-default'],
  ['cars', 'wheel-dark'],
  ['cars', 'wheel-racing'],
  ['cars', 'wheel-truck'],
  ['cars', 'debris-spoiler-b'],
  ['cars', 'debris-bumper'],
];

type V3 = [number, number, number];
type Cell = [number, number];

/** Palette swatches (column, row) in the Car Kit colormap. */
const SW = {
  dark: [2, 2] as Cell,
  trim: [3, 2] as Cell,
  steel: [5, 2] as Cell,
  white: [6, 2] as Cell,
  plate: [0, 3] as Cell,
  amber: [1, 3] as Cell,
  red: [2, 3] as Cell,
};

interface Dims {
  L: number; // length
  W: number; // width
  H: number; // height
  zf: number; // front face z
  zb: number; // back face z
  s: V3; // kit -> game scale
}

interface Recipe {
  body: string;
  /** the body's paint swatch */
  paint: Cell;
  wheel: 'wheel-default' | 'wheel-dark' | 'wheel-racing' | 'wheel-truck';
  length: number;
  height: number;
  width: number;
  /** other nodes of the body file to keep (the body node is always kept) */
  keep?: string[];
  /** lights: y of the lamp line as a fraction of height, and lamp spread */
  lampY: number;
  lampX?: number;
  /** pieces added in game space */
  extras?: (d: Dims, parts: Parts) => THREE.BufferGeometry[];
  /** always this colour (taxis are yellow) */
  fixedPaint?: string;
}

// ---------- small code-made details ----------

function box(w: number, h: number, d: number, at: V3, cell: Cell, rot: V3 = [0, 0, 0]) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.applyMatrix4(xf(at, rot));
  return swatch(g, ...cell);
}
function rod(r: number, len: number, at: V3, rot: V3, cell: Cell, seg = 6) {
  const g = new THREE.CylinderGeometry(r, r, len, seg);
  g.applyMatrix4(xf(at, rot));
  return swatch(g, ...cell);
}
const mirrors = (d: Dims, y: number, z: number) =>
  [-1, 1].map((s) => box(0.1, 0.1, 0.16, [s * (d.W / 2 + 0.03), y, z], SW.dark));
const plates = (d: Dims, yf: number, yb: number) => [
  box(0.48, 0.13, 0.03, [0, yf, d.zf + 0.005], SW.plate),
  box(0.48, 0.13, 0.03, [0, yb, d.zb - 0.005], SW.plate),
];
const exhaust = (d: Dims, x = 0.5) => [rod(0.045, 0.22, [x, 0.24, d.zb + 0.02], [Math.PI / 2, 0, 0], SW.steel)];
/** two rails with cross bars, for SUV and van roofs */
function roofRack(y: number, z0: number, z1: number, halfW: number, bars = 3) {
  const out = [-1, 1].map((s) => box(0.05, 0.05, z1 - z0, [s * halfW, y, (z0 + z1) / 2], SW.trim));
  for (let i = 0; i < bars; i++) {
    const z = z0 + ((z1 - z0) * (i + 0.5)) / bars;
    out.push(box(halfW * 2, 0.035, 0.05, [0, y + 0.03, z], SW.trim));
  }
  // feet
  for (const s of [-1, 1]) for (const z of [z0 + 0.05, z1 - 0.05]) out.push(box(0.05, 0.08, 0.05, [s * halfW, y - 0.05, z], SW.dark));
  return out;
}
/** a kit part placed in game space and recoloured to one swatch */
function kitPiece(p: Part, m: THREE.Matrix4, cell?: Cell) {
  const g = merge(bake(p.scene, m));
  return cell ? swatch(g, ...cell) : g;
}

// ---------- the line-up ----------

/** Civilian models; index = model number stored in a car's paint value (vehicle.ts). */
export const CAR_RECIPES: Recipe[] = [
  {
    // 0 · four-door: sedan body on sport rims, antenna
    body: 'sedan', paint: [6, 1], wheel: 'wheel-racing',
    length: 4.5, height: 1.52, width: 1.84, lampY: 0.36,
    extras: (d) => [
      ...mirrors(d, d.H * 0.6, d.L * 0.12), ...plates(d, 0.36, 0.42), ...exhaust(d),
      rod(0.012, 0.55, [-0.55, d.H * 0.62 + 0.27, d.zb + 0.55], [-0.25, 0, 0], SW.dark, 4),
    ],
  },
  {
    // 1 · street racer: the sports body, its wing swapped for the bigger debris wing
    body: 'sedan-sports', paint: [6, 1], wheel: 'wheel-dark',
    length: 4.55, height: 1.3, width: 1.86, lampY: 0.36,
    extras: (d, p) => [
      ...mirrors(d, d.H * 0.62, d.L * 0.1), ...plates(d, 0.3, 0.4), ...exhaust(d, 0.42), ...exhaust(d, -0.42),
      kitPiece(p['debris-spoiler-b'], xf([0, 0.5 * d.s[1], -1.06 * d.s[2]], [0, 0, 0], [d.s[0] * 1.05, 1.15, 1.2]), SW.dark),
    ],
  },
  {
    // 2 · hatch: sports hatch on plain steel wheels
    body: 'hatchback-sports', paint: [3, 1], wheel: 'wheel-default',
    length: 4.2, height: 1.45, width: 1.8, lampY: 0.38,
    extras: (d) => [...mirrors(d, d.H * 0.6, d.L * 0.15), ...plates(d, 0.34, 0.44), ...exhaust(d)],
  },
  {
    // 3 · 4x4: SUV on truck tyres, push bar from the debris bumper, rack, spare on the tailgate
    body: 'suv', paint: [3, 1], wheel: 'wheel-truck', keep: ['wheel-back'],
    length: 4.6, height: 1.85, width: 1.92, lampY: 0.42,
    extras: (d, p) => [
      ...mirrors(d, d.H * 0.6, d.L * 0.16), ...plates(d, 0.4, 0.5), ...exhaust(d),
      kitPiece(p['debris-bumper'], xf([0, 0.12, d.zf + 0.08], [0, 0, 0], [d.s[0] * 1.05, 1.2, 0.9]), SW.dark),
      ...roofRack(d.H + 0.06, -d.L * 0.28, d.L * 0.12, d.W * 0.36),
    ],
  },
  {
    // 4 · luxury SUV: chrome roof rails, twin pipes, racing rims
    body: 'suv-luxury', paint: [4, 1], wheel: 'wheel-racing',
    length: 4.75, height: 1.78, width: 1.92, lampY: 0.42,
    extras: (d) => [
      ...mirrors(d, d.H * 0.6, d.L * 0.16), ...plates(d, 0.4, 0.5), ...exhaust(d, 0.45), ...exhaust(d, -0.45),
      ...[-1, 1].map((s) => box(0.045, 0.045, d.L * 0.42, [s * d.W * 0.38, d.H + 0.02, -d.L * 0.08], SW.steel)),
    ],
  },
  {
    // 5 · taxi: always yellow, roof sign from the kit, steel wheels
    body: 'taxi', paint: [4, 1], wheel: 'wheel-default', fixedPaint: '#f2c230',
    length: 4.6, height: 1.72, width: 1.84, lampY: 0.34,
    extras: (d) => [...mirrors(d, d.H * 0.5, d.L * 0.12), ...plates(d, 0.34, 0.42), ...exhaust(d)],
  },
  {
    // 6 · work van: truck tyres, roof rack and a ladder
    body: 'van', paint: [7, 1], wheel: 'wheel-truck',
    length: 4.9, height: 2.05, width: 1.94, lampY: 0.4,
    extras: (d) => {
      const out = [
        ...mirrors(d, d.H * 0.55, d.L * 0.26), ...plates(d, 0.36, 0.42), ...exhaust(d),
        ...roofRack(d.H + 0.06, -d.L * 0.42, d.L * 0.1, d.W * 0.4, 4),
      ];
      // ladder strapped to the rack
      const y = d.H + 0.16;
      for (const s of [-1, 1]) out.push(box(0.04, 0.04, d.L * 0.55, [0.35 + s * 0.2, y, -d.L * 0.15], SW.steel));
      for (let i = 0; i < 7; i++) out.push(rod(0.015, 0.4, [0.35, y, -d.L * 0.15 - d.L * 0.25 + (i * d.L * 0.5) / 6], [0, 0, Math.PI / 2], SW.steel, 4));
      return out;
    },
  },
];

/** The cruiser: kit police body with its push bar, dark wheels, spotlight. */
export const POLICE_RECIPE: Recipe = {
  body: 'police', paint: [6, 2], wheel: 'wheel-dark', keep: ['grill'],
  length: 4.7, height: 1.6, width: 1.86, lampY: 0.4,
  extras: (d) => [
    ...mirrors(d, d.H * 0.58, d.L * 0.14), ...plates(d, 0.3, 0.46), ...exhaust(d),
    // pillar spotlight by the driver's mirror
    rod(0.06, 0.12, [d.W / 2 - 0.02, d.H * 0.66, d.L * 0.08], [Math.PI / 2, 0, 0], SW.steel, 8),
  ],
};

export interface CarVariant {
  geo: THREE.BufferGeometry;
  /** far version: a few painted boxes with the same footprint (~70 triangles) */
  lod: THREE.BufferGeometry;
  wheelGeo: THREE.BufferGeometry;
  /** wheel centres, and whether that wheel is on the right (mirrored) */
  wheels: { pos: V3; right: boolean }[];
  wheelR: number;
  wheelW: number;
  dims: Dims;
  fixedPaint?: string;
  tris: number;
}

export interface CarKit {
  variants: CarVariant[];
  police: CarVariant;
  bodyMat: THREE.MeshStandardMaterial;
  wheelMat: THREE.MeshStandardMaterial;
}

/** per-vertex extras every body piece carries: paint reference and lamp glow */
function withAttrs(g: THREE.BufferGeometry, paintRef = 0, glow: V3 = [0, 0, 0]) {
  const n = g.attributes.position.count;
  g.setAttribute('aPaint', new THREE.BufferAttribute(new Float32Array(n).fill(paintRef), 1));
  const gl = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) gl.set(glow, i * 3);
  g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 3));
  return g;
}

function buildVariant(parts: Parts, r: Recipe, tex: THREE.Texture | null): CarVariant {
  const p = parts[r.body];
  const bodyNode = node(p, 'body');
  // kit extents of the body (in the file's frame)
  const kb = new THREE.Box3().setFromObject(bodyNode);
  const s: V3 = [r.width / (kb.max.x - kb.min.x), r.height / kb.max.y, r.length / (kb.max.z - kb.min.z)];
  // centre the stretched body on the origin along its length
  const zMid = (kb.max.z + kb.min.z) / 2;
  const S = xf([0, 0, -zMid * s[2]], [0, 0, 0], s);
  const d: Dims = { L: r.length, W: r.width, H: r.height, zf: r.length / 2, zb: -r.length / 2, s };

  // body: triangles on the paint swatch carry the swatch's brightness so the shader can keep its shading
  const body = merge(bake(bodyNode, S, p.scene));
  const uv = body.attributes.uv;
  const n = uv.count;
  const ref = tex ? paletteLuma(tex, (r.paint[0] + 0.25) / 8, (r.paint[1] + 0.5) / 4) : 0.3;
  const paintAttr = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const cu = Math.floor(uv.getX(i) * 8);
    const cv = Math.floor(uv.getY(i) * 4);
    if (cu === r.paint[0] && cv === r.paint[1]) paintAttr[i] = Math.max(0.02, ref);
  }
  withAttrs(body);
  body.setAttribute('aPaint', new THREE.BufferAttribute(paintAttr, 1));

  const pieces = [body];
  for (const k of r.keep ?? []) pieces.push(withAttrs(merge(bake(node(p, k), S, p.scene))));
  for (const e of r.extras?.(d, parts) ?? []) pieces.push(withAttrs(e));

  // lamps: head lamps glow warm white, tail lamps red (emissive, no extra draw call)
  const lx = (r.lampX ?? 0.34) * r.width;
  const ly = r.lampY * r.height;
  for (const sx of [-1, 1]) {
    pieces.push(withAttrs(box(0.34, 0.1, 0.05, [sx * lx, ly, d.zf - 0.01], SW.plate), 0, [2.2, 2.0, 1.6]));
    pieces.push(withAttrs(box(0.32, 0.1, 0.05, [sx * lx, ly + 0.08, d.zb + 0.01], SW.red), 0, [1.6, 0.05, 0.04]));
  }
  const geo = merge(pieces);
  geo.computeVertexNormals();

  // wheels: centres from the kit's wheel nodes, scaled with the body; tyres stay round
  const wheels: CarVariant['wheels'] = [];
  for (const name of ['wheel-front-left', 'wheel-front-right', 'wheel-back-left', 'wheel-back-right']) {
    const w = p.scene.getObjectByName(name);
    if (!w) continue;
    const wb = new THREE.Box3().setFromObject(w);
    const c = wb.getCenter(new THREE.Vector3());
    const right = c.x < 0;
    // the kit's wheels hang half inside the body; centre ours on the tyre's outer half
    const x = (right ? wb.min.x + 0.175 : wb.max.x - 0.175) * s[0];
    wheels.push({ pos: [x, c.y * s[1], (c.z - zMid) * s[2]], right });
  }
  const wheelR = 0.3 * s[1];
  const wheelW = 0.32 * s[0];
  const wp = parts[r.wheel];
  const wbox = new THREE.Box3().setFromObject(wp.scene);
  const wheelGeo = merge(bake(wp.scene, xf([0, 0, 0], [0, 0, 0], [wheelW / (wbox.max.x - wbox.min.x), wheelR / 0.3, wheelR / 0.3])));
  wheelGeo.computeVertexNormals();

  // lighter version for far cars: body block on the paint swatch, glass cabin, dark wheel blocks
  const bodyBox = withAttrs(box(r.width, r.height * 0.45, r.length, [0, r.height * 0.375, 0], r.paint), Math.max(0.02, ref));
  const cabin = withAttrs(box(r.width * 0.8, r.height * 0.36, r.length * 0.46, [0, r.height * 0.78, -r.length * 0.04], SW.trim));
  const wheelBlocks = wheels.map((w) => withAttrs(box(wheelW, wheelR * 1.8, wheelR * 1.8, [w.pos[0] * 1.02, wheelR, w.pos[2]], SW.dark)));
  const lod = merge([bodyBox, cabin, ...wheelBlocks]);

  return {
    geo, lod, wheelGeo, wheels, wheelR, wheelW, dims: d, fixedPaint: r.fixedPaint,
    tris: geo.attributes.position.count / 3 + (wheelGeo.attributes.position.count / 3) * wheels.length,
  };
}

/** Car body material: kit palette + per-car paint on the paint swatch + lamp glow. */
function carMaterial(tex: THREE.Texture | null) {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.05, envMapIntensity: 1.1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aPaint;\nattribute vec3 aGlow;\nvarying float vPaint;\nvarying vec3 vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = aPaint;\nvGlow = aGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPaint;\nvarying vec3 vGlow;')
      .replace(
        '#include <color_fragment>',
        `float pm = step(0.001, vPaint);
#if defined( USE_INSTANCING_COLOR ) || defined( USE_COLOR )
  float shade = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) / max(vPaint, 0.01), 0.55, 1.4);
  diffuseColor.rgb = mix(diffuseColor.rgb, vColor * shade, pm);
#endif`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, pm);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.45, pm);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;');
  };
  m.customProgramCacheKey = () => 'kit-car';
  return m;
}

export async function buildCars(parts: Parts): Promise<CarKit> {
  const tex = await palette('cars');
  const wheelMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, metalness: 0 });
  return {
    variants: CAR_RECIPES.map((r) => buildVariant(parts, r, tex)),
    police: buildVariant(parts, POLICE_RECIPE, tex),
    bodyMat: carMaterial(tex),
    wheelMat,
  };
}

let carKitP: Promise<CarKit | null> | null = null;
/** The car kit, built once and shared (street cars, police, the dealer's van). */
export function loadCarKit() {
  return (carKitP ??= loadParts(CAR_PARTS).then((p) => (p ? buildCars(p) : null)));
}
