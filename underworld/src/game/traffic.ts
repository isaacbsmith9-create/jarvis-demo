// Ambient civilian traffic. Cars wander the intersection graph in the outer
// lane and brake for anything in front of them (player, police, other cars).
import * as THREE from 'three';
import { ROAD, TRAFFIC } from './config';
import { PAINT_COUNT, pickModel, withModel } from './vehicle';
import { mulberry32, nodeNeighbors, nodePos, NODES_X, NODES_Z } from './city';
import { resolveCircleVsAABBs, world } from './world';

export interface Car {
  pos: THREE.Vector3;
  heading: number;
  speed: number;
  cruise: number;
  prevNode: number;
  targetNode: number;
  paint: number; // index into PAINT
}

const rand = mulberry32(808);
export const CAR_HIT_RADIUS = 1.2;

function spawnCar(used: Set<string>, awayFrom?: THREE.Vector3): Car | null {
  const total = NODES_X * NODES_Z;
  const from = Math.floor(rand() * total);
  const nbrs = nodeNeighbors(from);
  const to = nbrs[Math.floor(rand() * nbrs.length)];
  const key = `${from}-${to}`;
  if (used.has(key)) return null;
  const a = nodePos(from);
  const b = nodePos(to);
  // start partway along the segment, in its outer right-hand lane
  const t = 0.3 + rand() * 0.4;
  const fx = Math.sign(b.x - a.x);
  const fz = Math.sign(b.z - a.z);
  const x = a.x + (b.x - a.x) * t - fz * ROAD.outerLane;
  const z = a.z + (b.z - a.z) * t + fx * ROAD.outerLane;
  if (awayFrom && Math.hypot(x - awayFrom.x, z - awayFrom.z) < 70) return null;
  used.add(key);
  return {
    pos: new THREE.Vector3(x, 0, z),
    heading: Math.atan2(fx, fz),
    speed: 0,
    cruise: TRAFFIC.minSpeed + rand() * (TRAFFIC.maxSpeed - TRAFFIC.minSpeed),
    prevNode: from,
    targetNode: to,
    paint: withModel(Math.floor(rand() * PAINT_COUNT), pickModel(rand())),
  };
}

export function initTraffic() {
  const cars: Car[] = [];
  const used = new Set<string>();
  while (cars.length < TRAFFIC.cars) {
    const c = spawnCar(used);
    if (c) cars.push(c);
  }
  world.traffic = cars;
}

/** Replace carjacked cars somewhere out of sight. */
export function topUpTraffic() {
  if (world.traffic.length >= TRAFFIC.cars) return;
  const used = new Set(world.traffic.map((c) => `${c.prevNode}-${c.targetNode}`));
  for (let tries = 0; tries < 10; tries++) {
    const c = spawnCar(used, world.player.pos);
    if (c) {
      world.traffic.push(c);
      return;
    }
  }
}

/** distance to the nearest obstacle in this car's path, or Infinity */
function clearAhead(c: Car) {
  const fx = Math.sin(c.heading);
  const fz = Math.cos(c.heading);
  let best = Infinity;
  const test = (x: number, z: number, w: number) => {
    const dx = x - c.pos.x;
    const dz = z - c.pos.z;
    const along = dx * fx + dz * fz;
    if (along <= 0.5 || along > 11) return;
    const side = Math.abs(dx * fz - dz * fx);
    if (side < w) best = Math.min(best, along);
  };
  test(world.player.pos.x, world.player.pos.z, 1.6);
  for (const o of world.traffic) if (o !== c) test(o.pos.x, o.pos.z, 1.7);
  for (const u of world.police) test(u.pos.x, u.pos.z, 1.8);
  return best;
}

export function updateTraffic(dt: number) {
  for (const c of world.traffic) {
    const np = nodePos(c.targetNode);
    const pp = nodePos(c.prevNode);
    let fx = np.x - pp.x;
    let fz = np.z - pp.z;
    const fl = Math.hypot(fx, fz) || 1;
    fx /= fl;
    fz /= fl;
    const tx = np.x - fz * ROAD.outerLane;
    const tz = np.z + fx * ROAD.outerLane;
    if (Math.hypot(tx - c.pos.x, tz - c.pos.z) < 3) {
      const nbrs = nodeNeighbors(c.targetNode).filter((n) => n !== c.prevNode);
      // mostly go straight, sometimes turn
      const straight = nbrs.find((n) => {
        const q = nodePos(n);
        return Math.abs(Math.sign(q.x - np.x) - fx) < 0.1 && Math.abs(Math.sign(q.z - np.z) - fz) < 0.1;
      });
      const next = straight !== undefined && rand() < 0.65 ? straight : nbrs[Math.floor(rand() * nbrs.length)];
      c.prevNode = c.targetNode;
      c.targetNode = next ?? c.prevNode;
    }
    const want = Math.atan2(tx - c.pos.x, tz - c.pos.z);
    let diff = want - c.heading;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    c.heading += Math.max(-2.2 * dt, Math.min(2.2 * dt, diff));

    const gap = clearAhead(c);
    let target = c.cruise * (1 - Math.min(0.7, Math.abs(diff) / 1.2));
    if (gap < 11) target = Math.min(target, Math.max(0, (gap - 4) * 1.4));
    const rate = target < c.speed ? 6 : 1.6; // brake hard, accelerate gently
    c.speed += (target - c.speed) * (1 - Math.exp(-rate * dt));
    c.pos.x += Math.sin(c.heading) * c.speed * dt;
    c.pos.z += Math.cos(c.heading) * c.speed * dt;
    resolveCircleVsAABBs(c.pos, 1.0, world.colliders);
  }
}
