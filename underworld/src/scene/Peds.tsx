import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KIND_PANTS, KIND_SHIRTS, PED_MAX, PED_PANTS, PED_SHIRTS, PED_SKIN, Ped } from '../game/peds';
import { useGame } from '../game/store';
import { world } from '../game/world';
import { crime } from '../game/crime';
import { loadParts, useLoaded } from '../kit/kit';
import { CHARACTER_PARTS } from '../kit/characters';
import { PedPool } from './pedPool';

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

function shirtOf(p: Ped) {
  const list = KIND_SHIRTS[p.kind] ?? PED_SHIRTS;
  return list[p.shirt % list.length];
}
function pantsOf(p: Ped) {
  const list = KIND_PANTS[p.kind] ?? PED_PANTS;
  return list[p.pants % list.length];
}

function markerTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.beginPath();
  g.arc(64, 64, 54, 0, Math.PI * 2);
  g.fillStyle = 'rgba(20,24,30,0.78)';
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = '#ffffff';
  g.stroke();
  g.font = '900 78px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.fillText('$', 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function Peds() {
  const n = PED_MAX;
  const geo = useMemo(() => ({
    torso: new THREE.CapsuleGeometry(0.21, 0.45, 3, 8).translate(0, 1.27, 0),
    head: new THREE.SphereGeometry(0.15, 10, 8).translate(0, 1.82, 0),
    leg: new THREE.CapsuleGeometry(0.085, 0.62, 2, 6).translate(0, -0.4, 0), // pivots at the hip
    arm: new THREE.CapsuleGeometry(0.06, 0.5, 2, 6).translate(0, -0.3, 0), // pivots at the shoulder
    // wide-brim sun hat
    hat: (() => {
      const brim = new THREE.CylinderGeometry(0.3, 0.3, 0.025, 16);
      const crown = new THREE.CylinderGeometry(0.13, 0.15, 0.13, 12).translate(0, 0.07, 0);
      const g = new THREE.BufferGeometry();
      // simple manual merge (both non-indexed after conversion)
      const a = brim.toNonIndexed(), b = crown.toNonIndexed();
      const pos = new Float32Array([...a.attributes.position.array, ...b.attributes.position.array]);
      const nor = new Float32Array([...a.attributes.normal.array, ...b.attributes.normal.array]);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      return g.translate(0, 1.95, 0);
    })(),
    case: new THREE.BoxGeometry(0.1, 0.3, 0.42).translate(0, -0.72, 0), // hangs from the right hand
  }), []);

  const torso = useRef<THREE.InstancedMesh>(null!);
  const head = useRef<THREE.InstancedMesh>(null!);
  const legs = useRef<THREE.InstancedMesh>(null!);
  const arms = useRef<THREE.InstancedMesh>(null!);
  const hats = useRef<THREE.InstancedMesh>(null!);
  const cases = useRef<THREE.InstancedMesh>(null!);
  const marker = useRef<THREE.Sprite>(null!);
  const markerMat = useRef<THREE.SpriteMaterial>(null!);
  const markerTex = useMemo(markerTexture, []);
  const colored = useRef(false);
  // full kitbashed characters for the nearest peds, once the parts are in
  const parts = useLoaded(() => loadParts(CHARACTER_PARTS));
  const pool = useMemo(() => (parts ? new PedPool(parts) : null), [parts]);

  useLayoutEffect(() => {
    for (const m of [torso, head, legs, arms, hats, cases]) m.current.frustumCulled = false;
  }, []);

  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const base = useMemo(() => new THREE.Matrix4(), []);
  const local = useMemo(() => new THREE.Matrix4(), []);
  const rot = useMemo(() => new THREE.Matrix4(), []);
  const scl = useMemo(() => new THREE.Matrix4(), []);
  const eul = useMemo(() => new THREE.Euler(), []);

  useFrame((state, rawDt) => {
    const peds = world.peds;
    if (peds.length === 0) return;
    pool?.update(peds, state.camera.position, Math.min(rawDt, 0.1), state.clock.elapsedTime);
    if (!colored.current) {
      // colors are fixed per ped: set once the sim has spawned them
      colored.current = true;
      const c = new THREE.Color();
      for (const p of peds) {
        torso.current.setColorAt(p.id, c.set(shirtOf(p)));
        head.current.setColorAt(p.id, c.set(PED_SKIN[p.skin]));
        const pants = pantsOf(p);
        const skin = PED_SKIN[p.skin];
        // suits have sleeves; everyone else is in short sleeves or a tank top
        const sleeve = p.kind === 'rich' ? shirtOf(p) : skin;
        for (let k = 0; k < 2; k++) {
          legs.current.setColorAt(p.id * 2 + k, c.set(pants));
          arms.current.setColorAt(p.id * 2 + k, c.set(sleeve));
        }
        hats.current.setColorAt(p.id, c.set(p.kind === 'gang' ? '#0b2e2d' : ['#e9d7a8', '#f4f1ea', '#d1b37a'][p.pants % 3]));
        cases.current.setColorAt(p.id, c.set('#3a2618'));
      }
      for (const m of [torso, head, legs, arms, hats, cases]) m.current.instanceColor!.needsUpdate = true;
    }

    const time = state.clock.elapsedTime;
    for (const p of peds) {
      const i = p.id;
      if (p.state === 'gone' || pool?.shown.has(i)) {
        for (const m of [torso, head, hats, cases]) m.current.setMatrixAt(i, HIDDEN);
        for (let k = 0; k < 2; k++) {
          legs.current.setMatrixAt(i * 2 + k, HIDDEN);
          arms.current.setMatrixAt(i * 2 + k, HIDDEN);
        }
        continue;
      }
      const swing = Math.sin(p.stride) * 0.6 * Math.min(1.4, p.gait);
      const bob = Math.abs(Math.sin(p.stride)) * 0.05 * Math.min(1.4, p.gait);
      let crouch = 0;
      let lean = Math.min(0.35, p.gait * 0.12); // runners lean forward
      // per-limb rotation [x, z] for left/right arm and legs
      let armL = [-swing * 0.8, 0], armR = [swing * 0.8, 0];
      let legL = swing, legR = -swing;
      if (p.state === 'holdup') {
        // hands up, shaking a little
        const shake = Math.sin(time * 30 + i) * 0.04;
        armL = [-Math.PI * 0.92 + shake, -0.25];
        armR = [-Math.PI * 0.92 - shake, 0.25];
        legL = legR = 0;
        lean = -0.08;
      } else if (p.state === 'cower') {
        crouch = 0.28;
        armL = [-Math.PI * 0.8, -0.4];
        armR = [-Math.PI * 0.8, 0.4];
        legL = legR = 0.5;
        lean = 0.35;
      } else if (p.state === 'down') {
        // flat on their back, arms out
        lean = -Math.PI / 2 + 0.06;
        armL = [-0.3, -1.2];
        armR = [-0.3, 1.2];
        legL = 0.15;
        legR = -0.1;
      } else if (p.state === 'guard') {
        // arms folded, weight on one leg
        armL = [-1.25, 0.9];
        armR = [-1.15, -0.9];
        legL = 0.08;
        legR = -0.05;
        lean = -0.04;
      } else if (p.state === 'attack' && p.punchT > 0) {
        const k = Math.sin((1 - p.punchT / 0.4) * Math.PI);
        armL = [-1.2, 0.35];
        armR = [-0.5 - k * 1.1, -0.2 * (1 - k)];
        lean = 0.1 + k * 0.15;
      } else if (p.state === 'attack') {
        // fists up while closing in
        armL = [-1.2 + swing * 0.2, 0.35];
        armR = [-1.1 - swing * 0.2, -0.35];
      } else if (p.state === 'fight') {
        // wind-up, then a straight right
        const hit = p.t < 0.4;
        armL = [-1.3, 0.3];
        armR = [hit ? -Math.PI / 2 : -0.6, hit ? 0 : -0.3];
        legL = 0.3;
        legR = -0.3;
        lean = hit ? 0.25 : -0.1;
      }
      scl.makeScale(p.scale, p.scale, p.scale);
      rot.makeRotationFromEuler(eul.set(lean, p.heading, 0, 'YXZ'));
      // lying down pivots around the hips so they end up on the pavement
      const lyingY = p.state === 'down' ? 0.04 : 0; // torso radius rests on the pavement
      base.makeTranslation(p.x, 0.18 + bob - crouch + lyingY, p.z).multiply(rot).multiply(scl);
      if (p.state === 'down') base.multiply(local.makeTranslation(0, -0.9, 0));
      torso.current.setMatrixAt(i, base);
      head.current.setMatrixAt(i, base);
      hats.current.setMatrixAt(i, p.kind === 'tourist' || p.kind === 'gang' ? base : HIDDEN);
      for (let k = 0; k < 2; k++) {
        const side = k === 0 ? -1 : 1;
        local.makeTranslation(side * 0.11, 0.9 + crouch * 0.5, 0);
        rot.makeRotationX(k === 0 ? legL : legR);
        m4.multiplyMatrices(base, local).multiply(rot);
        legs.current.setMatrixAt(i * 2 + k, m4);
        const a = k === 0 ? armL : armR;
        local.makeTranslation(side * 0.29, 1.55, 0);
        rot.makeRotationFromEuler(eul.set(a[0], 0, a[1], 'XYZ'));
        m4.multiplyMatrices(base, local).multiply(rot);
        arms.current.setMatrixAt(i * 2 + k, m4);
        if (k === 1) cases.current.setMatrixAt(i, p.kind === 'rich' && p.state !== 'holdup' ? m4 : HIDDEN);
      }
    }
    for (const m of [torso, head, legs, arms, hats, cases]) m.current.instanceMatrix.needsUpdate = true;

    // "$" over whoever you can rob (or are robbing) right now
    const prompt = useGame.getState().prompt;
    const id = crime.victim ? crime.victim.id : prompt?.kind === 'mug' || prompt?.kind === 'fight' ? prompt.target : undefined;
    const tp = id !== undefined ? peds[id] : null;
    marker.current.visible = !!tp;
    if (tp) {
      marker.current.position.set(tp.x, 2.55 * tp.scale + Math.sin(time * 4) * 0.08, tp.z);
      markerMat.current.color.set(tp.kind === 'gang' ? '#ff5a5a' : tp.cash > 0 ? '#5fd38a' : '#9aa3ad');
    }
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
      <instancedMesh ref={hats} args={[geo.hat, undefined, n]} castShadow>
        <meshStandardMaterial roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={cases} args={[geo.case, undefined, n]} castShadow>
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      {pool && <primitive object={pool.group} />}
      <sprite ref={marker} scale={[0.55, 0.55, 1]} visible={false}>
        <spriteMaterial ref={markerMat} map={markerTex} transparent depthTest={false} toneMapped={false} />
      </sprite>
    </>
  );
}
