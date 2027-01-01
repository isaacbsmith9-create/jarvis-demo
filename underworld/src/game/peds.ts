import * as THREE from 'three';
import { CITY, CRIME, GANG, HEALTH, PED_KINDS, PedKind, TRAFFIC } from './config';
import { blockCenterX, blockCenterZ, LANDMARKS, LAYOUT, mulberry32 } from './city';
import { useGame } from './store';
import { resolveVsCars } from './vehicle';
import { resolveCircleVsAABBs, world } from './world';

// Pedestrians walk loops around their block on the inner half of the
// sidewalk. When something happens (a mugging, a gun-shy witness) they leave
// the loop, run, and later walk back to it.

export type PedState = 'walk' | 'holdup' | 'fight' | 'cower' | 'flee' | 'return' | 'down' | 'guard' | 'attack' | 'gone';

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
  /** gang only: health, post, turf business, punch timers */
  hp: number;
  postX: number;
  postZ: number;
  postYaw: number;
  turf: string | null;
  punchCd: number;
  /** seconds left in a swing (drives the punch pose) */
  punchT: number;
  /** slide velocity after being knocked down */
  vx: number;
  vz: number;
  /** a raid-crew slot (vs a crew member posted on turf from the start) */
  raider: boolean;
  /** raider currently hitting one of your businesses: hostile even though you own it */
  raiding: boolean;
}

/** Is this crew member still fighting for their spot? */
const hostile = (p: Ped, owned: Record<string, number>) => p.raiding || !owned[p.turf!];

export const GUARD_COUNT = GANG.turf.length * GANG.perTurf;
export const RAID_SIZE = 3;
export const PED_MAX = TRAFFIC.pedestrians + GUARD_COUNT + RAID_SIZE;

export const PED_SHIRTS = ['#f4f1ea', '#2f78c4', '#e0525a', '#f2c230', '#5fb7b0', '#1d1f24', '#e985a6', '#86b35a', '#ffffff', '#8a5bd6'];
export const PED_PANTS = ['#2b3a55', '#3a3a3e', '#c9b99a', '#1d1f24', '#5d6f86', '#e8e2d4'];
export const PED_SKIN = ['#f1c9a5', '#d9a77f', '#b07b55', '#8a5a3c', '#5e3d29'];
// kind-specific wardrobes (indices into the palettes are replaced by literal colors at render)
export const KIND_SHIRTS: Partial<Record<PedKind, string[]>> = {
  tourist: ['#ff8fb1', '#ffd34d', '#4fd1c5', '#ff7a45', '#a2e06b'],
  rich: ['#1b2230', '#2a2f3a', '#3b3f4a'],
  tough: ['#2b2b2e', '#6b6f76', '#f4f1ea', '#7a2a2a'],
  gang: ['#14837f', '#0f6c69'],
};
export const KIND_PANTS: Partial<Record<PedKind, string[]>> = {
  tourist: ['#d8c9a4', '#e8e2d4', '#8fb3d9'],
  rich: ['#1b2230', '#2a2f3a'],
  tough: ['#2b3a55', '#1d1f24', '#4a4f57'],
  gang: ['#1d1f24'],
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
      hp: 1, postX: 0, postZ: 0, postYaw: 0, turf: null, punchCd: 0, punchT: 0, vx: 0, vz: 0, raider: false, raiding: false,
    };
    const start = loopPos(p, p.s);
    p.x = start.x;
    p.z = start.z;
    out.push(p);
  }
  // the crew posted outside each business on their turf
  for (const id of GANG.turf) {
    const site = LAYOUT.sites.find((s) => s.def.id === id);
    if (!site) continue;
    for (let k = 0; k < GANG.perTurf; k++) {
      const along = (k - (GANG.perTurf - 1) / 2) * 2.4;
      const x = site.zx - site.nz * along + site.nx * (k === 1 ? 1.2 : 0.3);
      const z = site.zz + site.nx * along + site.nz * (k === 1 ? 1.2 : 0.3);
      const g: Ped = {
        id: out.length, kind: 'gang', x, z, heading: Math.atan2(site.nx, site.nz), state: 'guard', t: 0, stride: 0, gait: 0,
        cx: x, cz: z, r: 1, s: 0, dir: 1, speed: GANG.speed,
        cash: rollCash('gang', rand), robbedUntil: 0, fromX: 0, fromZ: 0,
        shirt: k, pants: 0, skin: Math.floor(rand() * PED_SKIN.length), scale: 1.06,
        hp: GANG.hp, postX: x, postZ: z, postYaw: Math.atan2(site.nx, site.nz), turf: id, punchCd: 0, punchT: 0, vx: 0, vz: 0,
        raider: false, raiding: false,
      };
      out.push(g);
    }
  }
  // the raid crew waits off the map until raids.ts sends them somewhere
  for (let k = 0; k < RAID_SIZE; k++) {
    out.push({
      id: out.length, kind: 'gang', x: 0, z: -999, heading: 0, state: 'gone', t: 0, stride: 0, gait: 0,
      cx: 0, cz: 0, r: 1, s: 0, dir: 1, speed: GANG.speed,
      cash: rollCash('gang', rand), robbedUntil: 0, fromX: 0, fromZ: 0,
      shirt: 3 + k, pants: 0, skin: Math.floor(rand() * PED_SKIN.length), scale: 1.08,
      hp: GANG.hp, postX: 0, postZ: 0, postYaw: 0, turf: null, punchCd: 0, punchT: 0, vx: 0, vz: 0,
      raider: true, raiding: false,
    });
  }
  world.peds = out;
  syncTurf();
}

/** Crews on businesses you already own are gone; the rest stand guard. */
export function syncTurf() {
  const owned = useGame.getState().owned;
  for (const p of world.peds) {
    if (p.kind !== 'gang') continue;
    if (p.raider) {
      // a raid crew that took a spot holds it until you take it back
      if (!p.raiding && p.turf && owned[p.turf]) {
        p.state = 'gone';
        p.turf = null;
      }
      continue;
    }
    if (owned[p.turf!]) p.state = 'gone';
    else if (p.state === 'gone') reviveGuard(p);
  }
}

function reviveGuard(p: Ped) {
  p.state = 'guard';
  p.hp = GANG.hp;
  const [lo, hi] = PED_KINDS.gang.cash;
  p.cash = Math.round(lo + Math.random() * (hi - lo));
  p.x = p.postX;
  p.z = p.postZ;
  p.heading = p.postYaw;
}

/** Guards of a business still on their feet. */
export function guardsStanding(turf: string) {
  let n = 0;
  for (const p of world.peds) if (p.turf === turf && p.state !== 'down' && p.state !== 'gone') n++;
  return n;
}

export function knockDown(p: Ped, t: number, vx = 0, vz = 0) {
  p.state = 'down';
  p.t = t;
  p.vx = vx;
  p.vz = vz;
  p.punchT = 0;
}

/** Hurt a crew member; returns true if that dropped them. */
export function hurtGuard(p: Ped, dmg: number, fromX: number, fromZ: number) {
  p.hp -= dmg;
  if (p.hp <= 0) {
    const dx = p.x - fromX, dz = p.z - fromZ, l = Math.hypot(dx, dz) || 1;
    knockDown(p, Infinity, (dx / l) * 3, (dz / l) * 3);
    return true;
  }
  p.state = 'attack';
  // stagger back a step
  const dx = p.x - fromX, dz = p.z - fromZ, l = Math.hypot(dx, dz) || 1;
  p.x += (dx / l) * 0.5;
  p.z += (dz / l) * 0.5;
  p.punchCd = Math.max(p.punchCd, 0.6);
  return false;
}

export function damagePlayer(n: number) {
  const pl = world.player;
  if (world.vehicle || pl.hp <= 0) return;
  pl.hp = Math.max(0, pl.hp - n);
  pl.hurtT = 0;
}

const turfDownFor: Record<string, number> = {};
let lastTaunt = -99;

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
  resolveVsCars(tmp, 0.3);
  p.x = tmp.x;
  p.z = tmp.z;
}

/** Make a ped bolt away from a point. */
export function scare(p: Ped, fromX: number, fromZ: number, cowerFirst = false) {
  if (p.kind === 'gang') {
    // the crew doesn't scare: they come at you
    if (p.state === 'guard' || p.state === 'return') {
      for (const o of world.peds) if (o.turf === p.turf && (o.state === 'guard' || o.state === 'return')) o.state = 'attack';
    }
    return;
  }
  if (p.state === 'down' || p.state === 'gone') return;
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
  const player = world.player;
  // health regenerates after a few quiet seconds
  player.hurtT += dt;
  if (player.hurtT > HEALTH.regenDelay && player.hp > 0) player.hp = Math.min(HEALTH.max, player.hp + HEALTH.regenPerSec * dt);
  const owned = useGame.getState().owned;
  const onFoot = !world.vehicle;
  for (const id of GANG.turf) {
    // a wiped-out crew regroups once you've left and the spot is still theirs
    if (owned[id]) continue;
    if (guardsStanding(id) === 0) {
      turfDownFor[id] = (turfDownFor[id] ?? 0) + dt;
      const site = LAYOUT.sites.find((s) => s.def.id === id)!;
      if (turfDownFor[id] > GANG.respawnAfter && Math.hypot(site.zx - pl.x, site.zz - pl.z) > 45) {
        for (const p of world.peds) if (p.turf === id && !p.raider) reviveGuard(p);
        turfDownFor[id] = 0;
      }
    } else turfDownFor[id] = 0;
  }
  for (const p of world.peds) {
    if (p.state === 'gone') continue;
    p.punchT = Math.max(0, p.punchT - dt);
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
      case 'down': {
        // slide to a stop, lie there, then get up and run (the crew stays down)
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.vx *= Math.exp(-4 * dt);
        p.vz *= Math.exp(-4 * dt);
        collide(p);
        p.t -= dt;
        if (p.t <= 0) {
          if (p.kind === 'gang') p.state = 'attack';
          else scare(p, pl.x, pl.z);
        }
        if (p.kind === 'gang' && !hostile(p, owned) && p.t > 1e6) p.t = 6; // business is yours: they limp off
        if (p.kind === 'gang' && !hostile(p, owned) && p.t <= 0) {
          p.state = 'gone';
          if (p.raider) p.turf = null;
        }
        break;
      }
      case 'guard': {
        turnTo(p, p.postYaw + Math.sin(pedClock.now * 0.4 + p.id) * 0.5, dt, 2);
        const d = Math.hypot(pl.x - p.x, pl.z - p.z);
        if (onFoot && d < GANG.aggroRange && hostile(p, owned)) {
          // the whole crew jumps in together
          for (const o of world.peds) if (o.turf === p.turf && (o.state === 'guard' || o.state === 'return')) o.state = 'attack';
          if (pedClock.now - lastTaunt > 8) {
            lastTaunt = pedClock.now;
            useGame.getState().toast(`${GANG.name}: "Wrong block, friend."`, 'bad');
          }
        }
        break;
      }
      case 'attack': {
        const d = Math.hypot(pl.x - p.x, pl.z - p.z);
        const fromPost = Math.hypot(p.postX - p.x, p.postZ - p.z);
        if (!onFoot || fromPost > GANG.leashRange || player.hp <= 0 || !hostile(p, owned)) {
          p.state = 'return';
          break;
        }
        p.punchCd -= dt;
        if (d > GANG.punchRange * 0.85) {
          moved = moveToward(p, pl.x, pl.z, GANG.speed, dt);
          collide(p);
        } else {
          turnTo(p, Math.atan2(pl.x - p.x, pl.z - p.z), dt, 12);
          if (p.punchCd <= 0) {
            p.punchCd = GANG.punchInterval * (0.85 + Math.random() * 0.3);
            p.punchT = 0.4;
          }
        }
        // the swing lands partway through
        if (p.punchT > 0 && p.punchT < 0.22 && p.punchT + dt >= 0.22 && d < GANG.punchRange + 0.4) {
          damagePlayer(GANG.punchDamage);
          const l = d || 1;
          player.vel.x += ((pl.x - p.x) / l) * 3;
          player.vel.z += ((pl.z - p.z) / l) * 3;
        }
        break;
      }
      case 'return': {
        if (p.kind === 'gang') {
          moved = moveToward(p, p.postX, p.postZ, p.speed * 0.6, dt);
          collide(p);
          if (Math.hypot(p.postX - p.x, p.postZ - p.z) < 0.4) p.state = 'guard';
          const d = Math.hypot(pl.x - p.x, pl.z - p.z);
          if (onFoot && d < GANG.aggroRange * 0.7 && hostile(p, owned)) p.state = 'attack';
          break;
        }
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
    if (p.kind === 'gang' || (p.state !== 'walk' && p.state !== 'return')) continue;
    const d = Math.hypot(p.x - pl.x, p.z - pl.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
