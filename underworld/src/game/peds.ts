import * as THREE from 'three';
import { CITY, CRIME, PED_KINDS, PedKind, TRAFFIC } from './config';
import { blockCenterX, blockCenterZ, LANDMARKS, mulberry32 } from './city';
import { resolveCircleVsAABBs, world } from './world';

// Pedestrians walk loops around their block on the inner half of the
// sidewalk. When something happens (a mugging, a gun-shy witness) they leave
// the loop, run, and later walk back to it.

export type PedState = 'walk' | 'holdup' | 'fight' | 'cower' | 'flee' | 'return';

export interface Ped {
  id: number;
  kind: PedKind;
  x: number;
  z: number;
  heading: number;
  state: PedState;
  /** seconds left in the current state (cower / fight / flee) */
  t: number;
  /** walk-cycle phase, advanced by distance moved */
  stride: number;
  /** how fast the limbs are swinging right now (0 = still) */
  gait: number;
  // home loop
  cx: number;
  cz: number;
  r: number;
  s: number;
  dir: 1 | -1;
  speed: number;
  /** cash on them right now; 0 after being robbed until robbedUntil */
  cash: number;
  robbedUntil: number;
  /** point they're running from */
  fromX: number;
  fromZ: number;
  /** look indices */
  shirt: number;
  pants: number;
  skin: number;
  scale: number;
}

export const PED_SHIRTS = ['#f4f1ea', '#2f78c4', '#e0525a', '#f2c230', '#5fb7b0', '#1d1f24', '#e985a6', '#86b35a', '#ffffff', '#8a5bd6'];
export const PED_PANTS = ['#2b3a55', '#3a3a3e', '#c9b99a', '#1d1f24', '#5d6f86', '#e8e2d4'];
export const PED_SKIN = ['#f1c9a5', '#d9a77f', '#b07b55', '#8a5a3c', '#5e3d29'];
// kind-specific wardrobes (indices into the palettes are replaced by literal colors at render)
export const KIND_SHIRTS: Partial<Record<PedKind, string[]>> = {
  tourist: ['#ff8fb1', '#ffd34d', '#4fd1c5', '#ff7a45', '#a2e06b'],
  rich: ['#1b2230', '#2a2f3a', '#3b3f4a'],
  tough: ['#2b2b2e', '#6b6f76', '#f4f1ea', '#7a2a2a'],
};
export const KIND_PANTS: Partial<Record<PedKind, string[]>> = {
  tourist: ['#d8c9a4', '#e8e2d4', '#8fb3d9'],
  rich: ['#1b2230', '#2a2f3a'],
  tough: ['#2b3a55', '#1d1f24', '#4a4f57'],
};

/** shared clock (s) so robbedUntil survives frame-rate changes */
export const pedClock = { now: 0 };

function loopPos(p: Ped, s: number) {
  const r = p.r;
  const L = 8 * r;
  const t = ((s % L) + L) % L;
  // perimeter walked clockwise from the NW corner
  if (t < 2 * r) return { x: p.cx - r + t, z: p.cz - r };
  if (t < 4 * r) return { x: p.cx + r, z: p.cz - r + (t - 2 * r) };
  if (t < 6 * r) return { x: p.cx + r - (t - 4 * r), z: p.cz + r };
  return { x: p.cx - r, z: p.cz + r - (t - 6 * r) };
}

/** Nearest point on the ped's loop, as a perimeter parameter. */
function nearestS(p: Ped) {
  const r = p.r;
  const lx = Math.max(-r, Math.min(r, p.x - p.cx));
  const lz = Math.max(-r, Math.min(r, p.z - p.cz));
  // distance to each edge of the square
  const dn = Math.abs(lz + r), ds = Math.abs(r - lz), dw = Math.abs(lx + r), de = Math.abs(r - lx);
  const m = Math.min(dn, ds, dw, de);
  if (m === dn) return lx + r; // north edge, walking +x
  if (m === de) return 2 * r + (lz + r); // east edge, +z
  if (m === ds) return 4 * r + (r - lx); // south edge, -x
  return 6 * r + (r - lz); // west edge, -z
}

function pickKind(v: number): PedKind {
  let acc = 0;
  for (const k of Object.keys(PED_KINDS) as PedKind[]) {
    acc += PED_KINDS[k].weight;
    if (v < acc) return k;
  }
  return 'local';
}

export function rollCash(kind: PedKind, rand = Math.random) {
  const [a, b] = PED_KINDS[kind].cash;
  return Math.round(a + rand() * (b - a));
}

export function initPeds() {
  const rand = mulberry32(321);
  const out: Ped[] = [];
  while (out.length < TRAFFIC.pedestrians) {
    const bx = Math.floor(rand() * CITY.blocksX);
    const bz = Math.floor(rand() * CITY.blocksZ);
    if (LANDMARKS.some((l) => l.kind === 'docks' && l.block[0] === bx && l.block[1] === bz)) continue;
    const kind = pickKind(rand());
    const r = CITY.block / 2 - 2.1;
    const p: Ped = {
      id: out.length, kind, x: 0, z: 0, heading: 0, state: 'walk', t: 0, stride: rand() * 6, gait: 1,
      cx: blockCenterX(bx), cz: blockCenterZ(bz), r,
      s: rand() * 8 * r, dir: rand() < 0.5 ? 1 : -1,
      speed: PED_KINDS[kind].speed * (0.85 + rand() * 0.3),
      cash: rollCash(kind, rand), robbedUntil: 0, fromX: 0, fromZ: 0,
      shirt: Math.floor(rand() * 10), pants: Math.floor(rand() * 10), skin: Math.floor(rand() * PED_SKIN.length),
      scale: kind === 'tough' ? 1.09 : 0.94 + rand() * 0.1,
    };
    const start = loopPos(p, p.s);
    p.x = start.x;
    p.z = start.z;
    out.push(p);
  }
  world.peds = out;
}

const tmp = new THREE.Vector3();

function moveToward(p: Ped, tx: number, tz: number, speed: number, dt: number) {
  const dx = tx - p.x;
  const dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-4) return 0;
  const step = Math.min(d, speed * dt);
  p.x += (dx / d) * step;
  p.z += (dz / d) * step;
  turnTo(p, Math.atan2(dx, dz), dt, 10);
  return step;
}

function turnTo(p: Ped, yaw: number, dt: number, rate: number) {
  const diff = Math.atan2(Math.sin(yaw - p.heading), Math.cos(yaw - p.heading));
  p.heading += diff * (1 - Math.exp(-rate * dt));
}

function collide(p: Ped) {
  tmp.set(p.x, 0, p.z);
  resolveCircleVsAABBs(tmp, 0.3, world.colliders);
  p.x = tmp.x;
  p.z = tmp.z;
}

/** Make a ped bolt away from a point. */
export function scare(p: Ped, fromX: number, fromZ: number, cowerFirst = false) {
  p.fromX = fromX;
  p.fromZ = fromZ;
  if (cowerFirst) {
    p.state = 'cower';
    p.t = 0.8 + Math.random() * 0.8;
  } else {
    p.state = 'flee';
    p.t = CRIME.fleeTime * (0.8 + Math.random() * 0.4);
  }
}

export function updatePeds(dt: number) {
  pedClock.now += dt;
  const pl = world.player.pos;
  for (const p of world.peds) {
    if (p.cash === 0 && pedClock.now > p.robbedUntil) p.cash = rollCash(p.kind);
    let moved = 0;
    switch (p.state) {
      case 'walk': {
        const target = loopPos(p, p.s);
        const d = Math.hypot(target.x - p.x, target.z - p.z);
        // only advance along the loop when we're keeping up with it
        if (d < 1.2) p.s += p.dir * p.speed * dt;
        moved = moveToward(p, target.x, target.z, p.speed * (d > 1.2 ? 1.3 : 1.05), dt);
        // step around the player instead of walking through them
        const px = p.x - pl.x;
        const pz = p.z - pl.z;
        const pd = Math.hypot(px, pz);
        if (pd < 0.85 && pd > 1e-4) {
          p.x = pl.x + (px / pd) * 0.85;
          p.z = pl.z + (pz / pd) * 0.85;
        }
        break;
      }
      case 'holdup':
        // frozen with hands up, watching the player
        turnTo(p, Math.atan2(pl.x - p.x, pl.z - p.z), dt, 8);
        break;
      case 'fight':
        turnTo(p, Math.atan2(pl.x - p.x, pl.z - p.z), dt, 14);
        p.t -= dt;
        if (p.t <= 0) scare(p, pl.x, pl.z);
        break;
      case 'cower':
        turnTo(p, Math.atan2(p.fromX - p.x, p.fromZ - p.z), dt, 8);
        p.t -= dt;
        if (p.t <= 0) scare(p, p.fromX, p.fromZ);
        break;
      case 'flee': {
        let ax = p.x - p.fromX;
        let az = p.z - p.fromZ;
        const l = Math.hypot(ax, az) || 1;
        ax /= l;
        az /= l;
        // a little zig-zag so a crowd doesn't run in lockstep
        const wob = Math.sin(pedClock.now * 2.3 + p.id) * 0.5;
        const c = Math.cos(wob), sn = Math.sin(wob);
        moved = moveToward(p, p.x + (ax * c - az * sn) * 3, p.z + (ax * sn + az * c) * 3, CRIME.fleeSpeed, dt);
        collide(p);
        p.t -= dt;
        if (p.t <= 0) {
          p.state = 'return';
          p.t = 14; // give up and pop home after this long (only when unseen)
        }
        break;
      }
      case 'return': {
        const s = nearestS(p);
        const target = loopPos(p, s);
        moved = moveToward(p, target.x, target.z, p.speed * 1.25, dt);
        collide(p);
        p.t -= dt;
        const home = Math.hypot(target.x - p.x, target.z - p.z) < 0.6;
        const stuck = p.t <= 0 && Math.hypot(p.x - pl.x, p.z - pl.z) > 30;
        if (home || stuck) {
          p.s = s;
          if (stuck) {
            p.x = target.x;
            p.z = target.z;
          }
          p.state = 'walk';
        }
        break;
      }
    }
    p.stride += moved * 2.6;
    const targetGait = dt > 0 ? Math.min(1.6, moved / dt / 3.5) : 0;
    p.gait += (targetGait - p.gait) * (1 - Math.exp(-8 * dt));
  }
}

/** Nearest ped the player could mug right now (walking, has cash, in range). */
export function findMugTarget(range: number): Ped | null {
  const pl = world.player.pos;
  let best: Ped | null = null;
  let bestD = range;
  for (const p of world.peds) {
    if (p.state !== 'walk' && p.state !== 'return') continue;
    const d = Math.hypot(p.x - pl.x, p.z - pl.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
