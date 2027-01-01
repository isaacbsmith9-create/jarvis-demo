// Player driving: stealing cars, arcade handling, collisions, getting out.
// Every car in the district collides as two circles (front + back axle),
// so stolen and abandoned cars need no rebuilt collision boxes.

import * as THREE from 'three';
import { DRIVE } from './config';
import { STREET } from './city';
import { reportCrime } from './crime';
import { knockDown } from './peds';
import { useGame } from './store';
import { resolveCircleVsAABBs, StaticCar, Vehicle, world } from './world';

export const PAINT_COUNT = 12;
/**
 * A car's `paint` value also carries its body model: paint = colour + PAINT_COUNT * model.
 * Colour lookups use paint % PAINT_COUNT everywhere, so old saves (model 0) still work.
 */
export const CAR_MODELS = 7;
export const TAXI_MODEL = 5;
// how common each model is on the street: sedan, racer, hatch, 4x4, luxury, taxi, van
const MODEL_WEIGHTS = [3, 1, 2.2, 1.4, 1, 1.3, 1.1];
const WEIGHT_SUM = MODEL_WEIGHTS.reduce((a, b) => a + b, 0);
export function pickModel(r: number) {
  let x = r * WEIGHT_SUM;
  for (let i = 0; i < MODEL_WEIGHTS.length; i++) if ((x -= MODEL_WEIGHTS[i]) < 0) return i;
  return 0;
}
export const carModel = (paint: number) => Math.floor(paint / PAINT_COUNT) % CAR_MODELS;
export const withModel = (colour: number, model: number) => (colour % PAINT_COUNT) + PAINT_COUNT * model;
export const CAR_CIRCLE = { offset: 1.3, r: 1.0 };

export function initParked() {
  world.parked = STREET.parked.map((p) => ({
    pos: new THREE.Vector3(p.x, 0, p.z),
    heading: p.yaw,
    paint: withModel(Math.floor(p.v * PAINT_COUNT), pickModel((p.v * 7919.37) % 1)),
    y: 0.18,
  }));
}

/** Calls fn with the centers of a car's two collision circles. */
function circles(x: number, z: number, heading: number, fn: (cx: number, cz: number) => void) {
  const fx = Math.sin(heading) * CAR_CIRCLE.offset;
  const fz = Math.cos(heading) * CAR_CIRCLE.offset;
  fn(x + fx, z + fz);
  fn(x - fx, z - fz);
}

/** Every car except the player's: parked, traffic and police. */
function forEachOtherCar(fn: (pos: THREE.Vector3, heading: number, kind: 'parked' | 'traffic' | 'police') => void) {
  for (const c of world.parked) fn(c.pos, c.heading, 'parked');
  for (const c of world.traffic) fn(c.pos, c.heading, 'traffic');
  for (const u of world.police) fn(u.pos, u.heading, 'police');
}

/** Push a circle (on-foot player, ped) out of every car. */
export function resolveVsCars(pos: THREE.Vector3, r: number) {
  const min = r + CAR_CIRCLE.r;
  forEachOtherCar((cp, h) => {
    if (Math.abs(cp.x - pos.x) > 4 || Math.abs(cp.z - pos.z) > 4) return;
    circles(cp.x, cp.z, h, (cx, cz) => {
      const dx = pos.x - cx;
      const dz = pos.z - cz;
      const d = Math.hypot(dx, dz);
      if (d > 1e-4 && d < min) {
        pos.x = cx + (dx / d) * min;
        pos.z = cz + (dz / d) * min;
      }
    });
  });
}

export type EnterTarget = { kind: 'parked' | 'traffic'; index: number; dist: number };

/** Closest car the player can get into right now. */
export function findEnterable(): EnterTarget | null {
  const p = world.player.pos;
  let best: EnterTarget | null = null;
  const consider = (pos: THREE.Vector3, kind: 'parked' | 'traffic', index: number) => {
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d < DRIVE.enterRange && (!best || d < best.dist)) best = { kind, index, dist: d };
  };
  world.parked.forEach((c, i) => consider(c.pos, 'parked', i));
  // traffic only once it has stopped (they brake for you if you stand in front)
  world.traffic.forEach((c, i) => {
    if (c.speed < 3) consider(c.pos, 'traffic', i);
  });
  return best;
}

export function enterCar(t: EnterTarget) {
  const g = useGame.getState();
  let src: { pos: THREE.Vector3; heading: number; paint: number };
  if (t.kind === 'parked') {
    src = world.parked[t.index];
    world.parked.splice(t.index, 1);
    reportCrime(src.pos.x, src.pos.z, DRIVE.breakInHeat, 6);
    g.toast('Hotwired a parked car', 'info');
  } else {
    src = world.traffic[t.index];
    world.traffic.splice(t.index, 1); // traffic tops itself back up off-screen
    reportCrime(src.pos.x, src.pos.z, DRIVE.jackHeat, 16);
    g.toast('Carjacked! The driver ran for it', 'bad');
  }
  const v: Vehicle = {
    pos: src.pos.clone(),
    heading: src.heading,
    vel: new THREE.Vector3(),
    steer: 0,
    paint: src.paint,
    fwd: 0,
    bump: 0,
  };
  v.pos.y = 0;
  world.vehicle = v;
  world.player.vel.set(0, 0, 0);
  world.player.pos.copy(v.pos);
  useGame.setState({ driving: true });
}

/** Put the player behind the wheel of a fresh car (e.g. out of the garage). */
export function spawnVehicle(x: number, z: number, heading: number, paint: number) {
  world.vehicle = {
    pos: new THREE.Vector3(x, 0, z),
    heading,
    vel: new THREE.Vector3(),
    steer: 0,
    paint,
    fwd: 0,
    bump: 0,
  };
  world.player.vel.set(0, 0, 0);
  world.player.pos.set(x, 0, z);
  useGame.setState({ driving: true });
}

export function exitCar(force = false): boolean {
  const v = world.vehicle;
  if (!v) return false;
  if (!force && Math.abs(v.fwd) > DRIVE.exitMaxSpeed) {
    useGame.getState().toast('Slow down to get out', 'info');
    return false;
  }
  const car: StaticCar = { pos: v.pos.clone(), heading: v.heading, paint: v.paint, y: 0 };
  world.parked.push(car);
  // step out on the driver's (left) side
  const lx = Math.cos(v.heading);
  const lz = -Math.sin(v.heading);
  const p = world.player;
  p.pos.set(v.pos.x + lx * 1.8, 0, v.pos.z + lz * 1.8);
  resolveCircleVsAABBs(p.pos, p.radius, world.colliders);
  resolveVsCars(p.pos, p.radius);
  p.heading = v.heading;
  p.vel.set(0, 0, 0);
  p.speed = 0;
  world.vehicle = null;
  useGame.setState({ driving: false });
  return true;
}

const tmp = new THREE.Vector3();
const fwd = new THREE.Vector3();
const right = new THREE.Vector3();

/**
 * Arcade car: throttle/brake on the nose, steering scaled by speed, lateral
 * slip bled off by tyre grip (much less with the handbrake: drifts).
 */
export function updateVehicle(dt: number, throttle: number, steerIn: number, handbrake: boolean) {
  const v = world.vehicle;
  if (!v) return;
  fwd.set(Math.sin(v.heading), 0, Math.cos(v.heading));
  right.set(-Math.cos(v.heading), 0, Math.sin(v.heading));
  let vf = v.vel.dot(fwd);
  let vl = v.vel.dot(right);

  // ---- longitudinal ----
  if (throttle > 0.05) {
    if (vf < -0.5) vf += DRIVE.brake * throttle * dt;
    else vf += DRIVE.accel * throttle * (1 - Math.max(0, vf) / DRIVE.maxSpeed) * dt;
  } else if (throttle < -0.05) {
    if (vf > 0.5) vf -= DRIVE.brake * -throttle * dt;
    else vf = Math.max(-DRIVE.reverseMax, vf + DRIVE.accel * 0.7 * throttle * dt);
  } else {
    const roll = Math.min(Math.abs(vf), DRIVE.rolling * dt);
    vf -= Math.sign(vf) * roll;
  }
  vf -= vf * DRIVE.drag * dt;
  if (handbrake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 7 * dt);

  // ---- steering ----
  v.steer += (steerIn - v.steer) * (1 - Math.exp(-8 * dt));
  const speedK = Math.min(1, Math.abs(vf) / 5);
  const highK = 1 - 0.5 * Math.min(1, Math.abs(vf) / DRIVE.maxSpeed);
  const yaw = -v.steer * DRIVE.steerRate * speedK * highK * Math.sign(vf || 1) * (handbrake ? 1.55 : 1);
  v.heading += yaw * dt;

  // ---- grip: lateral slip decays ----
  vl *= Math.exp(-(handbrake ? DRIVE.handbrakeGrip : DRIVE.grip) * dt);
  // rebuild velocity on the *new* heading: grip is what turns the car
  fwd.set(Math.sin(v.heading), 0, Math.cos(v.heading));
  right.set(-Math.cos(v.heading), 0, Math.sin(v.heading));
  v.vel.copy(fwd).multiplyScalar(vf).addScaledVector(right, vl);
  v.pos.addScaledVector(v.vel, dt);

  // ---- collisions: buildings / props ----
  let hit = 0;
  const pushX: number[] = [];
  const pushZ: number[] = [];
  circles(v.pos.x, v.pos.z, v.heading, (cx, cz) => {
    tmp.set(cx, 0, cz);
    resolveCircleVsAABBs(tmp, CAR_CIRCLE.r, world.colliders);
    pushX.push(tmp.x - cx);
    pushZ.push(tmp.z - cz);
  });
  // cars: circle vs circle
  forEachOtherCar((cp, h, kind) => {
    if (Math.abs(cp.x - v.pos.x) > 6 || Math.abs(cp.z - v.pos.z) > 6) return;
    let k = 0;
    circles(v.pos.x, v.pos.z, v.heading, (ax, az) => {
      circles(cp.x, cp.z, h, (bx, bz) => {
        const dx = ax - bx;
        const dz = az - bz;
        const d = Math.hypot(dx, dz);
        const min = CAR_CIRCLE.r * 2;
        if (d > 1e-4 && d < min) {
          const push = min - d;
          // shove the other car a little too (not curb-parked ones' slots: they just move)
          const share = kind === 'police' ? 0.35 : 0.5;
          pushX[k] += (dx / d) * push * (1 - share);
          pushZ[k] += (dz / d) * push * (1 - share);
          cp.x -= (dx / d) * push * share;
          cp.z -= (dz / d) * push * share;
        }
      });
      k++;
    });
  });
  const px = Math.abs(pushX[0]) + Math.abs(pushZ[0]) > Math.abs(pushX[1]) + Math.abs(pushZ[1]) ? pushX[0] : pushX[1];
  const pz = Math.abs(pushX[0]) + Math.abs(pushZ[0]) > Math.abs(pushX[1]) + Math.abs(pushZ[1]) ? pushZ[0] : pushZ[1];
  const pl = Math.hypot(px, pz);
  if (pl > 1e-4) {
    v.pos.x += px;
    v.pos.z += pz;
    // kill the velocity going into whatever we hit, with a little bounce
    const nx = px / pl;
    const nz = pz / pl;
    const into = v.vel.x * nx + v.vel.z * nz;
    if (into < 0) {
      v.vel.x -= into * 1.3 * nx;
      v.vel.z -= into * 1.3 * nz;
      hit = -into;
    }
  }
  v.bump = Math.max(v.bump * Math.exp(-6 * dt), Math.min(1, hit / 15));
  v.fwd = v.vel.dot(fwd);

  // ---- people in the way ----
  const speed = v.vel.length();
  if (speed > 3) {
    for (const p of world.peds) {
      if (p.state === 'down') continue;
      let struck = false;
      circles(v.pos.x, v.pos.z, v.heading, (cx, cz) => {
        if (Math.hypot(p.x - cx, p.z - cz) < CAR_CIRCLE.r + 0.35) struck = true;
      });
      if (struck) {
        knockDown(p, 4 + Math.random() * 2, v.vel.x * 0.4, v.vel.z * 0.4);
        reportCrime(p.x, p.z, DRIVE.hitPedHeat, 16);
        useGame.getState().toast(speed > 14 ? 'Hit and run!' : 'You clipped someone', 'bad');
        v.vel.multiplyScalar(0.85);
      }
    }
  }

  const pp = world.player;
  pp.pos.copy(v.pos);
  pp.heading = v.heading;
  pp.speed = speed;
}
