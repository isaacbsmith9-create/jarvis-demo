// Street cars drawn with the kitbashed models (kit/cars.ts): one instanced
// body mesh per model, spinning wheels as separate instances, and a lighter
// wheel (a plain 10-sided drum) for cars far from the camera.

import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { TRAFFIC } from '../game/config';
import { STREET } from '../game/city';
import { carModel } from '../game/vehicle';
import { world } from '../game/world';
import { CarKit } from '../kit/cars';
import { paintHex } from './carModel';

/** past this distance cars get the light wheels */
const NEAR_WHEELS = 45;
/** past this distance cars switch to the box stand-in (no wheels, no shadow) */
const FAR_BODY = 60;

const M = new THREE.Matrix4();
const W = new THREE.Matrix4();
const L = new THREE.Matrix4();
const q = new THREE.Quaternion();
const qw = new THREE.Quaternion();
const qr = new THREE.Quaternion();
const p3 = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const sc = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const XA = new THREE.Vector3(1, 0, 0);
const col = new THREE.Color();

export function KitCars({ kit }: { kit: CarKit }) {
  const total = STREET.parked.length + TRAFFIC.cars + 12;
  const nv = kit.variants.length;
  const bodies = useRef<THREE.InstancedMesh[]>([]);
  const lods = useRef<THREE.InstancedMesh[]>([]);
  const wheels = useRef<THREE.InstancedMesh[]>([]);
  const far = useRef<THREE.InstancedMesh>(null!);
  const spin = useRef(0);
  const { camera } = useThree();
  // the light wheel: radius 1, width 1, scaled per car
  const drum = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 10).rotateZ(Math.PI / 2), []);
  const drumMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1d1f24', roughness: 0.85 }), []);

  useLayoutEffect(() => {
    for (const m of [...bodies.current, ...lods.current, ...wheels.current, far.current]) {
      m.frustumCulled = false; // instances span the district
      m.count = 0;
    }
  }, []);

  useFrame((_, dt) => {
    const used = new Array(nv).fill(0);
    const usedLod = new Array(nv).fill(0);
    const usedW = new Array(nv).fill(0);
    let usedFar = 0;
    const put = (x: number, y: number, z: number, yaw: number, paint: number, roll: number) => {
      const k = carModel(paint);
      const v = kit.variants[k];
      q.setFromAxisAngle(UP, yaw);
      M.compose(p3.set(x, y, z), q, one);
      const d2 = camera.position.distanceToSquared(p3);
      if (d2 > FAR_BODY * FAR_BODY && roll === 0) {
        const j = usedLod[k]++;
        if (j >= total) return;
        lods.current[k].setMatrixAt(j, M);
        lods.current[k].setColorAt(j, col.set(paintHex(paint)));
        return;
      }
      const i = used[k];
      if (i >= total) return;
      used[k]++;
      bodies.current[k].setMatrixAt(i, M);
      bodies.current[k].setColorAt(i, col.set(paintHex(paint)));
      const near = d2 < NEAR_WHEELS * NEAR_WHEELS;
      for (const w of v.wheels) {
        // mirrored on the right side; the roll flips with it
        qw.setFromAxisAngle(UP, w.right ? Math.PI : 0).multiply(qr.setFromAxisAngle(XA, w.right ? -roll : roll));
        if (near) {
          L.compose(p3.set(...w.pos), qw, one);
          W.multiplyMatrices(M, L);
          wheels.current[k].setMatrixAt(usedW[k]++, W);
        } else if (usedFar < total * 4) {
          L.compose(p3.set(...w.pos), qw, sc.set(v.wheelW, v.wheelR, v.wheelR));
          W.multiplyMatrices(M, L);
          far.current.setMatrixAt(usedFar++, W);
        }
      }
    };
    for (const c of world.parked) put(c.pos.x, c.y, c.pos.z, c.heading, c.paint, 0);
    for (const c of world.traffic) put(c.pos.x, 0, c.pos.z, c.heading, c.paint, 0);
    const pv = world.vehicle;
    if (pv) {
      spin.current += (pv.fwd / kit.variants[carModel(pv.paint)].wheelR) * Math.min(dt, 0.05);
      put(pv.pos.x, 0, pv.pos.z, pv.heading, pv.paint, spin.current);
    }
    for (let k = 0; k < nv; k++) {
      const b = bodies.current[k];
      b.count = used[k];
      b.instanceMatrix.needsUpdate = true;
      if (b.instanceColor) b.instanceColor.needsUpdate = true;
      const l = lods.current[k];
      l.count = usedLod[k];
      l.instanceMatrix.needsUpdate = true;
      if (l.instanceColor) l.instanceColor.needsUpdate = true;
      const w = wheels.current[k];
      w.count = usedW[k];
      w.instanceMatrix.needsUpdate = true;
    }
    far.current.count = usedFar;
    far.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      {kit.variants.map((v, k) => (
        <group key={k}>
          <instancedMesh
            ref={(m) => {
              if (m) {
                bodies.current[k] = m;
                // allocate the colour buffer up front (the material reads it from the first frame)
                if (!m.instanceColor) m.setColorAt(0, col.set('#ffffff'));
              }
            }}
            args={[v.geo, kit.bodyMat, total]}
            castShadow
            receiveShadow
          />
          <instancedMesh
            ref={(m) => {
              if (m) {
                lods.current[k] = m;
                if (!m.instanceColor) m.setColorAt(0, col.set('#ffffff'));
              }
            }}
            args={[v.lod, kit.bodyMat, total]}
            receiveShadow
          />
          <instancedMesh ref={(m) => m && (wheels.current[k] = m)} args={[v.wheelGeo, kit.wheelMat, total * 4]} castShadow />
        </group>
      ))}
      <instancedMesh ref={far} args={[drum, drumMat, total * 4]} />
    </>
  );
}
