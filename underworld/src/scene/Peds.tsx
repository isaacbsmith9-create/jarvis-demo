import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { blockCenterX, blockCenterZ, LANDMARKS, mulberry32 } from '../game/city';
import { CITY, TRAFFIC } from '../game/config';

// Pedestrians walk loops around their block on the inner half of the
// sidewalk (between the shopfronts and the palm line).
interface Ped {
  cx: number;
  cz: number;
  r: number; // half-size of their loop
  s: number; // position along the loop perimeter, 0..8r
  dir: 1 | -1;
  speed: number;
  phase: number;
}

const SHIRTS = ['#f4f1ea', '#2f78c4', '#e0525a', '#f2c230', '#5fb7b0', '#1d1f24', '#e985a6', '#86b35a', '#ffffff', '#8a5bd6'];
const PANTS = ['#2b3a55', '#3a3a3e', '#c9b99a', '#1d1f24', '#5d6f86', '#e8e2d4'];
const SKIN = ['#f1c9a5', '#d9a77f', '#b07b55', '#8a5a3c', '#5e3d29'];

function loopPos(p: Ped) {
  const r = p.r;
  const L = 8 * r;
  const t = ((p.s % L) + L) % L;
  // perimeter walked clockwise from the NW corner
  if (t < 2 * r) return { x: p.cx - r + t, z: p.cz - r, fx: 1, fz: 0 };
  if (t < 4 * r) return { x: p.cx + r, z: p.cz - r + (t - 2 * r), fx: 0, fz: 1 };
  if (t < 6 * r) return { x: p.cx + r - (t - 4 * r), z: p.cz + r, fx: -1, fz: 0 };
  return { x: p.cx - r, z: p.cz + r - (t - 6 * r), fx: 0, fz: -1 };
}

export function Peds() {
  const n = TRAFFIC.pedestrians;
  const peds = useMemo<Ped[]>(() => {
    const rand = mulberry32(321);
    const out: Ped[] = [];
    while (out.length < n) {
      const bx = Math.floor(rand() * CITY.blocksX);
      const bz = Math.floor(rand() * CITY.blocksZ);
      if (LANDMARKS.some((l) => l.kind === 'docks' && l.block[0] === bx && l.block[1] === bz)) continue;
      const r = CITY.block / 2 - 2.1;
      out.push({
        cx: blockCenterX(bx), cz: blockCenterZ(bz), r,
        s: rand() * 8 * r, dir: rand() < 0.5 ? 1 : -1, speed: 1.1 + rand() * 0.6, phase: rand() * 6,
      });
    }
    return out;
  }, [n]);

  const geo = useMemo(() => ({
    torso: new THREE.CapsuleGeometry(0.21, 0.45, 3, 8).translate(0, 1.27, 0),
    head: new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.82, 0),
    leg: new THREE.CapsuleGeometry(0.085, 0.62, 2, 6).translate(0, -0.4, 0), // pivots at the hip
    arm: new THREE.CapsuleGeometry(0.06, 0.5, 2, 6).translate(0, -0.3, 0), // pivots at the shoulder
  }), []);

  const torso = useRef<THREE.InstancedMesh>(null!);
  const head = useRef<THREE.InstancedMesh>(null!);
  const legs = useRef<THREE.InstancedMesh>(null!);
  const arms = useRef<THREE.InstancedMesh>(null!);

  useLayoutEffect(() => {
    const rand = mulberry32(99);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      torso.current.setColorAt(i, c.set(SHIRTS[Math.floor(rand() * SHIRTS.length)]));
      const skin = SKIN[Math.floor(rand() * SKIN.length)];
      head.current.setColorAt(i, c.set(skin));
      const pants = PANTS[Math.floor(rand() * PANTS.length)];
      legs.current.setColorAt(i * 2, c.set(pants));
      legs.current.setColorAt(i * 2 + 1, c.set(pants));
      arms.current.setColorAt(i * 2, c.set(skin));
      arms.current.setColorAt(i * 2 + 1, c.set(skin));
    }
    for (const m of [torso, head, legs, arms]) {
      m.current.instanceColor!.needsUpdate = true;
      m.current.frustumCulled = false;
    }
  }, [n]);

  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const base = useMemo(() => new THREE.Matrix4(), []);
  const local = useMemo(() => new THREE.Matrix4(), []);
  const swing = useMemo(() => new THREE.Matrix4(), []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    const time = state.clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const p = peds[i];
      p.s += p.dir * p.speed * dt;
      const { x, z, fx, fz } = loopPos(p);
      const yaw = Math.atan2(fx * p.dir, fz * p.dir);
      const bob = Math.abs(Math.sin(time * p.speed * 4 + p.phase)) * 0.04;
      base.makeRotationY(yaw).setPosition(x, 0.18 + bob, z);
      torso.current.setMatrixAt(i, base);
      head.current.setMatrixAt(i, base);
      const sw = Math.sin(time * p.speed * 4 + p.phase) * 0.55;
      for (let k = 0; k < 2; k++) {
        const side = k === 0 ? -1 : 1;
        local.makeTranslation(side * 0.11, 0.9, 0);
        swing.makeRotationX(sw * side);
        m4.multiplyMatrices(base, local).multiply(swing);
        legs.current.setMatrixAt(i * 2 + k, m4);
        local.makeTranslation(side * 0.29, 1.55, 0);
        swing.makeRotationX(-sw * side * 0.8);
        m4.multiplyMatrices(base, local).multiply(swing);
        arms.current.setMatrixAt(i * 2 + k, m4);
      }
    }
    for (const m of [torso, head, legs, arms]) m.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={torso} args={[geo.torso, undefined, n]} castShadow>
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={head} args={[geo.head, undefined, n]} castShadow>
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
      <instancedMesh ref={legs} args={[geo.leg, undefined, n * 2]} castShadow>
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh ref={arms} args={[geo.arm, undefined, n * 2]} castShadow>
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </>
  );
}
