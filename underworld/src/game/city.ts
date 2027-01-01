// Deterministic layout for The Narrows district. Pure data: rendering,
// collision, minimap and police navigation all read from this.

import { ATM, BUSINESSES, BusinessDef, CITY, DEALER, ECONOMY, GARAGE, HALF_X, HALF_Z, HEISTS, HeistDef, PITCH, ROAD, Side } from './config';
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

export type BuildingStyle = 'deco' | 'resi' | 'modern' | 'shop';

export interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  color: string;
  /** trim / cornice color */
  accent?: string;
  style?: BuildingStyle;
  /** sides that face a street (get shopfronts, balconies, fins) */
  fronts?: Side[];
  /** business and heist buildings draw their own storefront */
  special?: boolean;
}

export interface HeistSite {
  def: HeistDef;
  building: Building;
  zx: number;
  zz: number;
  nx: number;
  nz: number;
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
// Art Deco trim: the teal / flamingo / sun-yellow bands of Ocean Drive
const ACCENTS = ['#3fa7a3', '#e5809a', '#f0c24b', '#6aa6d8', '#ffffff', '#b98fd6', '#f39a6b'];
const TOWER_TONES = ['#bcd3e3', '#d4e2ec', '#c7d7e0', '#e1e7ec'];

function landmarkAt(bx: number, bz: number) {
  return LANDMARKS.find((l) => l.block[0] === bx && l.block[1] === bz);
}

function buildLayout() {
  const rand = mulberry32(CITY.seed);
  const buildings: Building[] = [];
  const sites: BusinessSite[] = [];
  const heists: HeistSite[] = [];
  const parking: { x: number; z: number; w: number; d: number }[] = [];
  const inner = CITY.block - CITY.sidewalk * 2; // buildable area
  const lot = inner / 3;
  const LOT_OF: Record<Side, [number, number]> = { n: [1, 0], s: [1, 2], e: [2, 1], w: [0, 1] };

  for (let bz = 0; bz < CITY.blocksZ; bz++) {
    for (let bx = 0; bx < CITY.blocksX; bx++) {
      if (landmarkAt(bx, bz)) continue;
      const cx = blockCenterX(bx);
      const cz = blockCenterZ(bz);
      const x0 = cx - inner / 2;
      const z0 = cz - inner / 2;
      // which of the 3x3 lots are taken
      const used = [[false, false, false], [false, false, false], [false, false, false]]; // [j][i]
      const lotCenter = (i: number, j: number) => ({ x: x0 + lot * (i + 0.5), z: z0 + lot * (j + 0.5) });

      // fixed storefront lots first: a business or a heist target
      const biz = BUSINESSES.find((b) => b.block[0] === bx && b.block[1] === bz);
      const heist = HEISTS.find((h) => h.block[0] === bx && h.block[1] === bz);
      for (const spec of [biz, heist]) {
        if (!spec) continue;
        const [i, j] = LOT_OF[spec.side];
        used[j][i] = true;
        const { x, z } = lotCenter(i, j);
        const [nx, nz] = SIDE_DIR[spec.side];
        const isBiz = spec === biz;
        const h = isBiz ? 7 + ((spec as BusinessDef).baseIncome / 220) * 6 : 7.5;
        const b: Building = { x, z, w: lot - 0.2, d: lot - 0.2, h, color: spec.color, accent: spec.signBg, style: 'shop', fronts: [spec.side], special: true };
        buildings.push(b);
        const off = CITY.block / 2 - 0.6; // zone sits on the sidewalk edge
        const site = { building: b, zx: cx + nx * off, zz: cz + nz * off, nx, nz };
        if (isBiz) sites.push({ def: spec as BusinessDef, ...site });
        else heists.push({ def: spec as HeistDef, ...site });
      }

      // downtown (near tower/plaza) is taller
      const distC = Math.hypot(bx - 3, bz - 1.5);
      const tall = Math.max(0.4, 1.4 - distC * 0.22);
      for (let j = 0; j < 3; j++) {
        for (let i = 0; i < 3; i++) {
          if (used[j][i]) continue;
          // interior lot, nobody sees it: sometimes a parking court
          if (i === 1 && j === 1 && rand() < 0.35) {
            used[j][i] = true;
            const { x, z } = lotCenter(i, j);
            parking.push({ x, z, w: lot, d: lot });
            continue;
          }
          // grow into a bigger footprint where neighbours are free
          let w = 1;
          let d = 1;
          if (i < 2 && !used[j][i + 1] && rand() < 0.45) w = 2;
          if (j < 2 && rand() < 0.32 && [...Array(w)].every((_, k) => !used[j + 1][i + k])) d = 2;
          for (let jj = j; jj < j + d; jj++) for (let ii = i; ii < i + w; ii++) used[jj][ii] = true;

          const fronts: Side[] = [];
          if (i === 0) fronts.push('w');
          if (i + w === 3) fronts.push('e');
          if (j === 0) fronts.push('n');
          if (j + d === 3) fronts.push('s');
          const area = w * d;
          let h = ((6 + rand() * 26) * tall + 4) * (1 + 0.18 * (area - 1));
          let style: BuildingStyle;
          if (h > 30) style = 'modern';
          else style = rand() < 0.55 ? 'deco' : 'resi';
          if (style !== 'modern') h = Math.min(h, 24); // deco / apartments stay mid-rise
          const gap = 0.15 + rand() * 0.25;
          buildings.push({
            x: x0 + lot * (i + w / 2),
            z: z0 + lot * (j + d / 2),
            w: lot * w - gap,
            d: lot * d - gap,
            h: Math.round(h * 10) / 10,
            color: style === 'modern' ? TOWER_TONES[Math.floor(rand() * TOWER_TONES.length)] : PALETTE[Math.floor(rand() * PALETTE.length)],
            accent: ACCENTS[Math.floor(rand() * ACCENTS.length)],
            style,
            fronts,
          });
        }
      }
    }
  }
  // keep business order identical to config
  sites.sort((a, b) => BUSINESSES.indexOf(a.def) - BUSINESSES.indexOf(b.def));
  heists.sort((a, b) => HEISTS.indexOf(a.def) - HEISTS.indexOf(b.def));
  return { buildings, sites, heists, parking };
}

export const LAYOUT = buildLayout();

/** Where the back-alley dealer stands: on the sidewalk like a business zone. */
export const DEALER_SITE = (() => {
  const [nx, nz] = SIDE_DIR[DEALER.side];
  const off = CITY.block / 2 - 0.9;
  const x = blockCenterX(DEALER.block[0]) + nx * off;
  const z = blockCenterZ(DEALER.block[1]) + nz * off;
  // his van sits in the parking lane right beside him
  const lane = CITY.block / 2 + (CITY.road / 2 - ROAD.parked) - off;
  return { x, z, nx, nz, vanX: x + nx * lane, vanZ: z + nz * lane };
})();

/** The garage: a roll-up door on the building face, a bay in the parking lane. */
export const GARAGE_SITE = (() => {
  const [nx, nz] = SIDE_DIR[GARAGE.side];
  const cx = blockCenterX(GARAGE.block[0]);
  const cz = blockCenterZ(GARAGE.block[1]);
  const walk = CITY.block / 2 - 0.9; // on the sidewalk, by the door
  const door = CITY.block / 2 - CITY.sidewalk; // the building face
  const bay = CITY.block / 2 + (CITY.road / 2 - ROAD.parked); // parking lane
  return {
    nx, nz,
    x: cx + nx * walk, z: cz + nz * walk,
    doorX: cx + nx * door, doorZ: cz + nz * door,
    bayX: cx + nx * bay, bayZ: cz + nz * bay,
    // cars in the bay point along the curb
    bayHeading: Math.atan2(-nz, nx),
  };
})();

// ---------------- street furniture ----------------

export interface Prop {
  x: number;
  z: number;
  yaw: number;
  /** 0..1 random per prop: picks colors / sizes */
  v: number;
}

function nearZone(x: number, z: number, r: number) {
  return LAYOUT.sites.some((s) => Math.hypot(s.zx - x, s.zz - z) < r) || LAYOUT.heists.some((s) => Math.hypot(s.zx - x, s.zz - z) < r) || Math.hypot(DEALER_SITE.x - x, DEALER_SITE.z - z) < r + 3
    || Math.hypot(GARAGE_SITE.x - x, GARAGE_SITE.z - z) < r + 4
    || Math.hypot(GARAGE_SITE.bayX - x, GARAGE_SITE.bayZ - z) < r + 3;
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
  // ATMs: kiosks backed against a shop wall, on blocks with foot traffic
  const atms: (Prop & { id: string; nx: number; nz: number })[] = [];
  const wall = CITY.block / 2 - CITY.sidewalk + 0.45;
  const blocks: [number, number][] = [];
  for (let bz = 0; bz < CITY.blocksZ; bz++) for (let bx = 0; bx < CITY.blocksX; bx++) if (!landmarkAt(bx, bz)) blocks.push([bx, bz]);
  let tries = 0;
  while (atms.length < ATM.count && tries++ < 200) {
    const [bx, bz] = blocks[Math.floor(rand() * blocks.length)];
    const [nx, nz] = ([[0, -1], [0, 1], [1, 0], [-1, 0]] as const)[Math.floor(rand() * 4)];
    const along = (rand() - 0.5) * 12;
    const x = blockCenterX(bx) + nx * wall - nz * along;
    const z = blockCenterZ(bz) + nz * wall + nx * along;
    if (nearZone(x, z, 7) || atms.some((a) => Math.hypot(a.x - x, a.z - z) < 40)) continue;
    atms.push({ id: `atm${atms.length}`, x, z, nx, nz, yaw: Math.atan2(nx, nz), v: rand() });
  }
  return { palms, hydrants, parked, signals, lamps, atms };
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
    ...STREET.atms.map((a) => ({ minX: a.x - 0.45, maxX: a.x + 0.45, minZ: a.z - 0.45, maxZ: a.z + 0.45 })),
    ...LAYOUT.buildings.map((b) => ({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2, h: b.h })),
    ...landmarkColliders(),
    // parked cars are not boxes: they can be stolen, so they collide as circles (vehicle.ts)
    // the dealer's van: 2 x 5 m, long side along the curb
    (() => {
      const { vanX, vanZ, nx } = DEALER_SITE;
      const hw = nx !== 0 ? 1.0 : 2.5;
      const hd = nx !== 0 ? 2.5 : 1.0;
      return { minX: vanX - hw, maxX: vanX + hw, minZ: vanZ - hd, maxZ: vanZ + hd, h: 2.2 };
    })(),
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
