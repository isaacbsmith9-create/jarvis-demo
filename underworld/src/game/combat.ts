// Fists and the pistol. Shooting aims down the camera with a forgiving
// auto-aim cone; hits knock people down (no gore: they get up and run),
// drop crew members, and every shot is heard.

import * as THREE from 'three';
import { GANG, HEAT, WEAPON } from './config';
import { reportCrime } from './crime';
import { hurtGuard, knockDown, Ped, scare } from './peds';
import { useGame } from './store';
import { segmentHit, world } from './world';

export interface Tracer {
  from: THREE.Vector3;
  to: THREE.Vector3;
  age: number;
}

export const combat = {
  fireCd: 0,
  punchCd: 0,
  tracers: [] as Tracer[],
};

const MUZZLE_H = 1.45;

/** Crew member close enough to punch, if any. */
export function punchTarget(): Ped | null {
  const pl = world.player.pos;
  let best: Ped | null = null;
  let bestD: number = GANG.playerPunchRange;
  for (const p of world.peds) {
    if (p.kind !== 'gang' || p.state === 'down' || p.state === 'gone') continue;
    const d = Math.hypot(p.x - pl.x, p.z - pl.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Throw a punch at the nearest crew member. Returns true if one was in reach. */
export function punch(): boolean {
  if (combat.punchCd > 0 || world.vehicle) return false;
  const t = punchTarget();
  if (!t) return false;
  const pl = world.player;
  combat.punchCd = GANG.playerPunchInterval;
  pl.punchT = 0.3;
  pl.heading = Math.atan2(t.x - pl.pos.x, t.z - pl.pos.z);
  if (hurtGuard(t, 1, pl.pos.x, pl.pos.z)) dropped(t);
  return true;
}

/** A crew member hits the pavement: you pocket what they were carrying. */
function dropped(p: Ped) {
  const g = useGame.getState();
  const take = p.cash;
  p.cash = 0;
  if (take > 0) g.addCash(take);
  const who = GANG.name.replace(/s$/, '');
  g.toast(take > 0 ? `Dropped a ${who} · +$${take}` : `Dropped a ${who}`, 'good');
}

export function fire() {
  const g = useGame.getState();
  const pl = world.player;
  if (!g.pistol || !g.armed || world.vehicle || pl.stun > 0 || combat.fireCd > 0) return;
  if (g.ammo <= 0) {
    combat.fireCd = 0.5;
    g.toast('Out of ammo — see the dealer', 'info');
    return;
  }
  combat.fireCd = WEAPON.fireInterval;
  useGame.setState({ ammo: g.ammo - 1 });
  pl.shotT = 0;

  // aim: camera forward, snapped to the best target inside the cone
  const ax = -Math.sin(world.camYaw);
  const az = -Math.cos(world.camYaw);
  const ox = pl.pos.x;
  const oz = pl.pos.z;
  let best: { x: number; z: number; ped?: Ped; cop?: boolean; score: number } | null = null;
  const consider = (x: number, z: number, ped?: Ped, cop?: boolean) => {
    const dx = x - ox;
    const dz = z - oz;
    const d = Math.hypot(dx, dz);
    if (d < 0.5 || d > WEAPON.range) return;
    const ang = Math.acos(Math.max(-1, Math.min(1, (dx * ax + dz * az) / d)));
    if (ang > WEAPON.aimCone) return;
    if (segmentHit(ox, MUZZLE_H, oz, x, MUZZLE_H, z, world.colliders) < 1) return;
    // prefer what's nearest the crosshair, then what's closest; the crew first
    // cops only get picked when you're really aiming at one
    if (cop && ang > WEAPON.aimCone * 0.35) return;
    const score = ang * 2 + d / WEAPON.range - (ped?.kind === 'gang' ? 0.25 : 0) + (cop ? 0.4 : 0);
    if (!best || score < best.score) best = { x, z, ped, cop, score };
  };
  for (const p of world.peds) if (p.state !== 'down' && p.state !== 'gone') consider(p.x, p.z, p);
  for (const u of world.police) consider(u.pos.x, u.pos.z, undefined, true);

  const from = new THREE.Vector3(ox + ax * 0.5, MUZZLE_H, oz + az * 0.5);
  let to: THREE.Vector3;
  const hit = best as { x: number; z: number; ped?: Ped; cop?: boolean } | null;
  if (hit) {
    to = new THREE.Vector3(hit.x, MUZZLE_H - 0.15, hit.z);
    pl.heading = Math.atan2(hit.x - ox, hit.z - oz);
    if (hit.ped) {
      if (hit.ped.kind === 'gang') {
        if (hurtGuard(hit.ped, GANG.pistolDamage, ox, oz)) dropped(hit.ped);
      } else {
        const dx = hit.ped.x - ox, dz = hit.ped.z - oz, l = Math.hypot(dx, dz) || 1;
        knockDown(hit.ped, 10, (dx / l) * 2, (dz / l) * 2);
        reportCrime(hit.ped.x, hit.ped.z, WEAPON.hitPedHeat, 30);
      }
    } else if (hit.cop) {
      const s = useGame.getState();
      s.setHeat(Math.min(HEAT.max, s.heat + WEAPON.shootCopHeat));
      g.toast('You shot at a cop car!', 'bad');
    }
  } else {
    // nothing in the cone: the round flies straight until it hits a wall
    const ex = ox + ax * WEAPON.range;
    const ez = oz + az * WEAPON.range;
    const t = segmentHit(ox, MUZZLE_H, oz, ex, MUZZLE_H, ez, world.colliders);
    to = new THREE.Vector3(ox + ax * WEAPON.range * Math.min(1, t), MUZZLE_H, oz + az * WEAPON.range * Math.min(1, t));
    pl.heading = Math.atan2(ax, az);
  }
  combat.tracers.push({ from, to, age: 0 });

  // gunfire: everyone nearby panics, the crew comes running, someone calls it in
  for (const p of world.peds) {
    const d = Math.hypot(p.x - ox, p.z - oz);
    if (d < 28 && p !== hit?.ped) scare(p, ox, oz, d < 10);
  }
  const s = useGame.getState();
  s.setHeat(Math.min(HEAT.max, s.heat + WEAPON.shotHeat));
}

export function updateCombat(dt: number) {
  combat.fireCd = Math.max(0, combat.fireCd - dt);
  combat.punchCd = Math.max(0, combat.punchCd - dt);
  const pl = world.player;
  pl.punchT = Math.max(0, pl.punchT - dt);
  pl.shotT += dt;
  for (const t of combat.tracers) t.age += dt;
  combat.tracers = combat.tracers.filter((t) => t.age < 0.09);
}
