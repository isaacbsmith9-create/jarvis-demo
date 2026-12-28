// Deterministic layout for The Narrows district. Pure data: rendering,
// collision, minimap and police navigation all read from this.

import { BUSINESSES, BusinessDef, CITY, ECONOMY, HALF_X, HALF_Z, PITCH, ROAD, Side } from './config';
import type { AABB } from './world';

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const blockCenterX = (bx: number) => -HALF_X + CITY.road + CITY.block / 2 + bx * PITCH;
export const blockCenterZ = (bz: number) => -HALF_Z + CITY.road + CITY.block / 2 + bz * PITCH;
export const roadX = (i: number) => -HALF_X + CITY.road / 2 + i * PITCH;
export const roadZ = (i: number) => -HALF_Z + CITY.road / 2 + i * PITCH;

export type LandmarkKind = 'plaza' | 'tower' | 'precinct' | 'docks' | 'church';
export interface Landmark {
  kind: LandmarkKind;
  name: string;
  block: [number, number];
}

export const LANDMARKS: Landmark[] = [
  { kind: 'plaza', name: 'Plaza de la Fortuna', block: [2, 2] },
  { kind: 'tower', name: 'Aurelio Tower', block: [3, 1] },
  { kind: 'precinct', name: 'SAPD 9th Precinct', block: [5, 4] },
  { kind: 'church', name: 'Santa Lucia', block: [0, 0] },
  { kind: 'docks', name: 'Port Aurelio', block: [3, 5] },
  { kind: 'docks', name: 'Port Aurelio', block: [4, 5] },
  { kind: 'docks', name: 'Port Aurelio', block: [5, 5] },
];

export interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
}

export interface BusinessSite {
  def: BusinessDef;
  building: Building;
  /** capture zone center */
  zx: number;
  zz: number;
  /** outward facing direction (unit) */
  nx: number;
  nz: number;
}

const SIDE_DIR: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

// sun-bleached Miami stucco: whites, creams and pastels, with the odd glass tower tone
const PALETTE = ['#f2efe8', '#efe6d4', '#f4dcc8', '#d9ece4', '#dfe8f1', '#f3e7b9', '#f0d3cf', '#e8e8e8', '#cfdde6', '#f6f1e4'];

function landmarkAt(bx: number, bz: number) {
  return LANDMARKS.find((l) => l.block[0] === bx && l.block[1] === bz);
}

function buildLayout() {
  const rand = mulberry32(CITY.seed);
  const buildings: Building[] = [];
  const sites: BusinessSite[] = [];
  const parking: { x: number; z: number; w: number; d: number }[] = [];
  const inner = CITY.block - CITY.sidewalk * 2; // buildable area
  const lot = inner / 3;

  for (let bz = 0; bz < CITY.blocksZ; bz++) {
    for (let bx = 0; bx < CITY.blocksX; bx++) {
      if (landmarkAt(bx, bz)) continue;
      const cx = blockCenterX(bx);
      const cz = blockCenterZ(bz);
      const biz = BUSINESSES.find((b) => b.block[0] === bx && b.block[1] === bz);
      // lot coords: i (x) and j (z) in 0..2
      let bizLot: [number, number] | null = null;
      if (biz) {
        bizLot = { n: [1, 0], s: [1, 2], e: [2, 1], w: [0, 1] }[biz.side] as [number, number];
      }
      // downtown (near tower/plaza) is taller
      const distC = Math.hypot(bx - 3, bz - 1.5);
      const tall = Math.max(0.4, 1.4 - distC * 0.22);
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) {
          const x = cx - inner / 2 + lot * (i + 0.5);
          const z = cz - inner / 2 + lot * (j + 0.5);
          if (bizLot && bizLot[0] === i && bizLot[1] === j && biz) {
            const [nx, nz] = SIDE_DIR[biz.side];
            const b: Building = { x, z, w: lot - 0.4, d: lot - 0.4, h: 7 + (biz.baseIncome / 220) * 6, color: biz.color };
            buildings.push(b);
            const off = CITY.block / 2 - 0.6; // zone sits on the sidewalk edge
            sites.push({ def: biz, building: b, zx: cx + nx * off, zz: cz + nz * off, nx, nz });
            continue;
          }
          if (i === 1 && j === 1 && rand() < 0.35) {
            parking.push({ x, z, w: lot, d: lot });
            continue;
          }
          const h = (6 + rand() * 26) * tall + 4;
          const shrink = 0.2 + rand() * 0.5;
          buildings.push({ x, z, w: lot - shrink, d: lot - shrink, h, color: PALETTE[Math.floor(rand() * PALETTE.length)] });
        }
      }
    }
  }
  // keep business order identical to config
  sites.sort((a, b) => BUSINESSES.indexOf(a.def) - BUSINESSES.indexOf(b.def));
  return { buildings, sites, parking };
}

export const LAYOUT = buildLayout();

// ---------------- street furniture ----------------

export interface Prop {
  x: number;
  z: number;
  yaw: number;
  /** 0..1 random per prop: picks colors / sizes */
  v: number;
}

function nearZone(x: number, z: number, r: number) {
  return LAYOUT.sites.some((s) => Math.hypot(s.zx - x, s.zz - z) < r);
}

function buildStreet() {
  const rand = mulberry32(CITY.seed + 7);
  const palms: Prop[] = [];
  const hydrants: Prop[] = [];
  const parked: Prop[] = [];
  const signals: Prop[] = [];
  const lamps: Prop[] = [];
  const half = CITY.block / 2;
  const curbIn = half - 1.1; // furniture line on the sidewalk, just inside the curb

  for (let bz = 0; bz < CITY.blocksZ; bz++) {
    for (let bx = 0; bx < CITY.blocksX; bx++) {
      const cx = blockCenterX(bx);
      const cz = blockCenterZ(bz);
      const lm = landmarkAt(bx, bz);
      // four sides: [outward normal x, z]
      for (const [nx, nz] of [[0, -1], [0, 1], [1, 0], [-1, 0]] as const) {
        const tx = -nz; // along the side
        const tz = nx;
        // palms every ~8 m, clear of corners and capture zones
        if (lm?.kind !== 'docks') {
          for (let s = -half + 4.5; s <= half - 4.5; s += 8.5) {
            const x = cx + nx * curbIn + tx * s;
            const z = cz + nz * curbIn + tz * s;
            if (nearZone(x, z, 4.5)) continue;
            palms.push({ x, z, yaw: rand() * Math.PI * 2, v: rand() });
          }
        }
        // one hydrant per side
        {
          const s = (rand() - 0.5) * (half - 4);
          const x = cx + nx * (curbIn + 0.4) + tx * (s + 3.7);
          const z = cz + nz * (curbIn + 0.4) + tz * (s + 3.7);
          if (!nearZone(x, z, 3.5)) hydrants.push({ x, z, yaw: 0, v: rand() });
        }
        // parked cars in the parking lane beside this side of the block
        const lane = half + (CITY.road / 2 - ROAD.parked);
        for (let s = -half + 3.4; s <= half - 3.4; s += 6.2) {
          if (rand() < 0.38) continue;
          const x = cx + nx * lane + tx * s;
          const z = cz + nz * lane + tz * s;
          if (nearZone(x, z, 5.5)) continue;
          // face along traffic flow on this side (right-hand driving)
          parked.push({ x, z, yaw: Math.atan2(tx, tz) + (rand() - 0.5) * 0.05, v: rand() });
        }
      }
      if (lm?.kind === 'plaza') {
        for (const [px, pz] of [[-7, -7], [7, -7], [-7, 7], [7, 7], [-3.5, -8], [3.5, 8], [-8, 3.5], [8, -3.5]]) {
          palms.push({ x: cx + px, z: cz + pz, yaw: rand() * Math.PI * 2, v: rand() });
        }
      }
      // streetlights on two corners, signals on the other two
      for (const [sx, sz, kind] of [[-1, -1, 'lamp'], [1, 1, 'lamp'], [1, -1, 'sig'], [-1, 1, 'sig']] as const) {
        const p = { x: cx + sx * curbIn, z: cz + sz * curbIn, yaw: Math.atan2(sx, sz), v: rand() };
        (kind === 'lamp' ? lamps : signals).push(p);
      }
    }
  }
  return { palms, hydrants, parked, signals, lamps };
}

export const STREET = buildStreet();


/** Collision boxes for landmarks (in addition to buildings). */
function landmarkColliders(): AABB[] {
  const out: AABB[] = [];
  const box = (x: number, z: number, w: number, d: number, h = 0) =>
    out.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
  for (const l of LANDMARKS) {
    const cx = blockCenterX(l.block[0]);
    const cz = blockCenterZ(l.block[1]);
    switch (l.kind) {
      case 'tower': box(cx, cz, 16, 16, 80); break;
      case 'precinct': box(cx, cz - 3, 18, 10, 9); break;
      case 'church': box(cx, cz + 1, 10, 16, 14); box(cx, cz - 8, 5, 5, 20); break;
      case 'plaza': box(cx, cz, 3.2, 3.2); break; // fountain
      case 'docks':
        for (const c of dockContainers(l.block[0])) box(c.x, c.z, c.w, c.d, c.h);
        break;
    }
  }
  return out;
}

export function dockContainers(bx: number) {
  const cx = blockCenterX(bx);
  const cz = blockCenterZ(CITY.blocksZ - 1);
  const rand = mulberry32(bx * 97 + 5);
  const list: { x: number; z: number; w: number; d: number; h: number; color: string }[] = [];
  const colors = ['#a8382c', '#2f6aa1', '#c48a24', '#3b7d4a', '#7b3f8c'];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const stacks = 1 + Math.floor(rand() * 3);
      list.push({ x: cx - 5 + c * 10, z: cz - 6 + r * 9, w: 7, d: 3, h: stacks * 2.6, color: colors[Math.floor(rand() * colors.length)] });
    }
  }
  return list;
}

function boundaryColliders(): AABB[] {
  const t = 4;
  return [
    { minX: -HALF_X - t, maxX: HALF_X + t, minZ: -HALF_Z - t, maxZ: -HALF_Z }, // north
    { minX: -HALF_X - t, maxX: HALF_X + t, minZ: HALF_Z, maxZ: HALF_Z + t }, // south (waterfront)
    { minX: -HALF_X - t, maxX: -HALF_X, minZ: -HALF_Z, maxZ: HALF_Z },
    { minX: HALF_X, maxX: HALF_X + t, minZ: -HALF_Z, maxZ: HALF_Z },
  ];
}

export function buildColliders(): AABB[] {
  return [
    ...LAYOUT.buildings.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2, h: b.h })),
    ...landmarkColliders(),
    // parked cars (low: they never block the camera)
    ...STREET.parked.map((c) => {
      const along = Math.abs(Math.sin(c.yaw)) > 0.5; // car runs along x
      const hw = along ? 2.2 : 0.95;
      const hd = along ? 0.95 : 2.2;
      return { minX: c.x - hw, maxX: c.x + hw, minZ: c.z - hd, maxZ: c.z + hd };
    }),
    ...STREET.palms.map((p) => ({ minX: p.x - 0.3, maxX: p.x + 0.3, minZ: p.z - 0.3, maxZ: p.z + 0.3 })),
    ...boundaryColliders(),
  ];
}

// ---- road graph (intersections) for police navigation ----
export const NODES_X = CITY.blocksX + 1;
export const NODES_Z = CITY.blocksZ + 1;
export const nodeIndex = (i: number, j: number) => j * NODES_X + i;
export const nodePos = (n: number) => ({ x: roadX(n % NODES_X), z: roadZ(Math.floor(n / NODES_X)) });
export function nodeNeighbors(n: number): number[] {
  const i = n % NODES_X;
  const j = Math.floor(n / NODES_X);
  const out: number[] = [];
  if (i > 0) out.push(nodeIndex(i - 1, j));
  if (i < NODES_X - 1) out.push(nodeIndex(i + 1, j));
  if (j > 0) out.push(nodeIndex(i, j - 1));
  if (j < NODES_Z - 1) out.push(nodeIndex(i, j + 1));
  return out;
}
export function nearestNode(x: number, z: number) {
  const i = Math.max(0, Math.min(NODES_X - 1, Math.round((x - roadX(0)) / PITCH)));
  const j = Math.max(0, Math.min(NODES_Z - 1, Math.round((z - roadZ(0)) / PITCH)));
  return nodeIndex(i, j);
}

export const SPAWN = { x: roadX(2), z: roadZ(3) };
export const PRECINCT_NODE = nodeIndex(5, 4);
export const ZONE_RADIUS = ECONOMY.zoneRadius;
