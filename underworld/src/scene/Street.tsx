import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Prop, STREET } from '../game/city';
import { TRAFFIC } from '../game/config';
import { world } from '../game/world';
import { CAR, carGeometries, PAINT } from './carModel';
import { useLoaded } from '../kit/kit';
import { loadCarKit } from '../kit/cars';
import { KitCars } from './KitCars';
import { loadPropKit, PropKit } from '../kit/props';

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const v = new THREE.Vector3();
const s = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
const off = new THREE.Vector3();
const wq = new THREE.Quaternion();
const wq2 = new THREE.Quaternion();
const XAXIS = new THREE.Vector3(1, 0, 0);

function placeAll(mesh: THREE.InstancedMesh, props: Prop[], scale = (_p: Prop) => 1, tilt = 0) {
  const e = new THREE.Euler();
  props.forEach((p, i) => {
    e.set((p.v - 0.5) * tilt, p.yaw, (p.v * 7.3 % 1 - 0.5) * tilt);
    q.setFromEuler(e);
    const k = scale(p);
    m4.compose(v.set(p.x, 0.18, p.z), q, s.set(k, k, k));
    mesh.setMatrixAt(i, m4);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}

// ---------------- cars (parked + traffic share one instanced set) ----------------

function Cars() {
  const g = useMemo(() => carGeometries(), []);
  // curb-parked + abandoned + traffic + the player's car, with headroom for cars you dump
  const total = STREET.parked.length + TRAFFIC.cars + 12;
  const body = useRef<THREE.InstancedMesh>(null!);
  const cabin = useRef<THREE.InstancedMesh>(null!);
  const lights = useRef<THREE.InstancedMesh>(null!);
  const wheels = useRef<THREE.InstancedMesh>(null!);
  const spin = useRef(0);

  const setCar = (i: number, x: number, z: number, yaw: number, y = 0, roll = 0) => {
    q.setFromAxisAngle(UP, yaw);
    m4.compose(v.set(x, y, z), q, s.set(1, 1, 1));
    body.current.setMatrixAt(i, m4);
    cabin.current.setMatrixAt(i, m4);
    lights.current.setMatrixAt(i, m4);
    for (let w = 0; w < 4; w++) {
      const [ox, oy, oz] = g.wheelOffsets[w];
      off.set(ox, oy + y, oz).applyQuaternion(q);
      wq.setFromAxisAngle(XAXIS, roll);
      m4.compose(v.set(x + off.x, off.y, z + off.z), wq2.copy(q).multiply(wq), s);
      wheels.current.setMatrixAt(i * 4 + w, m4);
    }
  };

  useLayoutEffect(() => {
    for (const m of [body, cabin, lights, wheels]) m.current.frustumCulled = false; // instances span the district
  }, []);

  useFrame((_, dt) => {
    const col = new THREE.Color();
    let i = 0;
    const put = (x: number, z: number, yaw: number, paint: number, y = 0, roll = 0) => {
      if (i >= total) return;
      setCar(i, x, z, yaw, y, roll);
      body.current.setColorAt(i, col.set(PAINT[paint % PAINT.length]));
      i++;
    };
    for (const c of world.parked) put(c.pos.x, c.pos.z, c.heading, c.paint, c.y);
    for (const c of world.traffic) put(c.pos.x, c.pos.z, c.heading, c.paint);
    const pv = world.vehicle;
    if (pv) {
      spin.current += (pv.fwd / CAR.wheelR) * Math.min(dt, 0.05);
      put(pv.pos.x, pv.pos.z, pv.heading, pv.paint, 0, spin.current);
    }
    for (; i < total; i++) setCar(i, 0, -999, 0);
    for (const m of [body, cabin, lights, wheels]) m.current.instanceMatrix.needsUpdate = true;
    if (body.current.instanceColor) body.current.instanceColor.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={body} args={[g.body, undefined, total]} castShadow receiveShadow>
        <meshStandardMaterial metalness={0.55} roughness={0.32} envMapIntensity={1.2} />
      </instancedMesh>
      <instancedMesh ref={cabin} args={[g.cabin, undefined, total]} castShadow>
        <meshStandardMaterial color="#1c2733" metalness={0.9} roughness={0.08} envMapIntensity={1.5} />
      </instancedMesh>
      <instancedMesh ref={lights} args={[g.lights, undefined, total]}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={wheels} args={[g.wheel, undefined, total * 4]} castShadow>
        <meshStandardMaterial color="#17181b" roughness={0.8} />
      </instancedMesh>
    </>
  );
}

// ---------------- palms ----------------

function palmGeometries() {
  const H = 7.5;
  const lean = 0.035; // curve: x offset = lean * y^2
  const trunk = new THREE.CylinderGeometry(0.15, 0.26, H, 7, 6, true);
  trunk.translate(0, H / 2, 0);
  const pos = trunk.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // ring bumps on the bark
    const ring = 1 + 0.06 * Math.sin(y * 9);
    pos.setX(i, pos.getX(i) * ring + lean * y * y);
    pos.setZ(i, pos.getZ(i) * ring);
  }
  trunk.computeVertexNormals();
  const topX = lean * H * H;

  // fronds: tapered strips arcing out and drooping, with a V fold down the rib
  const fronds: THREE.BufferGeometry[] = [];
  const N = 11;
  for (let f = 0; f < N; f++) {
    const segs = 9;
    const len = 3.4 + (f % 3) * 0.35;
    const verts: number[] = [];
    const idx: number[] = [];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs;
      const r = t * len;
      const y = 0.9 * t - 2.1 * t * t; // rise then droop
      const w = 0.62 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 0.04;
      verts.push(r, y - 0.12 * w, -w, r, y + 0.08, 0, r, y - 0.12 * w, w);
      if (k < segs) {
        const a = k * 3;
        idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(idx);
    geo.rotateZ(((f % 2) - 0.5) * 0.25);
    geo.rotateY((f / N) * Math.PI * 2 + (f % 3) * 0.2);
    geo.translate(topX, H, 0);
    geo.computeVertexNormals();
    fronds.push(geo);
  }
  const nuts = new THREE.SphereGeometry(0.34, 6, 4);
  nuts.translate(topX, H - 0.25, 0);
  return { trunk, fronds: mergeGeometries(fronds)!, nuts };
}

/** Kitbashed palms: each palm gets one of the three variants, placed like the old ones. */
function KitPalms({ kit }: { kit: PropKit }) {
  const refs = useRef<THREE.InstancedMesh[]>([]);
  const groups = useMemo(() => kit.palms.map((_, k) => STREET.palms.filter((p) => Math.floor(p.v * 997) % kit.palms.length === k)), [kit]);
  useLayoutEffect(() => {
    groups.forEach((list, k) => {
      const m = refs.current[k];
      // kit palms are ~7.2 m: keep the old 0.85-1.25 spread, a touch smaller
      placeAll(m, list, (p) => 0.82 + p.v * 0.34, 0.1);
      m.count = list.length;
    });
  }, [groups]);
  return (
    <>
      {groups.map((list, k) => (
        <instancedMesh key={k} ref={(m) => m && (refs.current[k] = m)} args={[kit.palms[k], kit.palmMat, Math.max(1, list.length)]} castShadow receiveShadow />
      ))}
    </>
  );
}

function Palms() {
  const g = useMemo(palmGeometries, []);
  const trunk = useRef<THREE.InstancedMesh>(null!);
  const fronds = useRef<THREE.InstancedMesh>(null!);
  const nuts = useRef<THREE.InstancedMesh>(null!);
  const n = STREET.palms.length;
  useLayoutEffect(() => {
    const scale = (p: Prop) => 0.85 + p.v * 0.4;
    placeAll(trunk.current, STREET.palms, scale, 0.12);
    placeAll(fronds.current, STREET.palms, scale, 0.12);
    placeAll(nuts.current, STREET.palms, scale, 0.12);
    const col = new THREE.Color();
    STREET.palms.forEach((p, i) => fronds.current.setColorAt(i, col.setHSL(0.24 + p.v * 0.06, 0.5, 0.3 + p.v * 0.08)));
    fronds.current.instanceColor!.needsUpdate = true;
  }, []);
  return (
    <>
      <instancedMesh ref={trunk} args={[g.trunk, undefined, n]} castShadow receiveShadow>
        <meshStandardMaterial color="#8f7a5e" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={fronds} args={[g.fronds, undefined, n]} castShadow>
        <meshStandardMaterial side={THREE.DoubleSide} roughness={0.75} />
      </instancedMesh>
      <instancedMesh ref={nuts} args={[g.nuts, undefined, n]}>
        <meshStandardMaterial color="#5a4a2a" roughness={0.9} />
      </instancedMesh>
    </>
  );
}

// ---------------- small street furniture ----------------

function Hydrants() {
  const geo = useMemo(() => {
    const a = new THREE.CylinderGeometry(0.16, 0.19, 0.6, 10).translate(0, 0.3, 0);
    const b = new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.6, 0);
    const c = new THREE.CylinderGeometry(0.07, 0.07, 0.42, 8).rotateZ(Math.PI / 2).translate(0, 0.42, 0);
    return mergeGeometries([a, b, c])!;
  }, []);
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => placeAll(ref.current, STREET.hydrants), []);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, STREET.hydrants.length]} castShadow>
      <meshStandardMaterial color="#d8261d" roughness={0.45} metalness={0.2} />
    </instancedMesh>
  );
}

function Lamps({ kit }: { kit: PropKit | null }) {
  const code = useMemo(() => {
    const pole = new THREE.CylinderGeometry(0.08, 0.12, 7.6, 8).translate(0, 3.8, 0);
    const arm = new THREE.BoxGeometry(0.08, 0.08, 2.6).translate(0, 7.5, 1.25);
    const head = new THREE.BoxGeometry(0.34, 0.14, 0.8).translate(0, 7.45, 2.5);
    return mergeGeometries([pole, arm, head])!;
  }, []);
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => placeAll(ref.current, STREET.lamps), [kit]);
  if (kit) return <instancedMesh key="kit" ref={ref} args={[kit.lamp, kit.roadsMat, STREET.lamps.length]} castShadow />;
  return (
    <instancedMesh ref={ref} args={[code, undefined, STREET.lamps.length]} castShadow>
      <meshStandardMaterial color="#8d939a" metalness={0.6} roughness={0.4} />
    </instancedMesh>
  );
}

function Signals({ kit }: { kit: PropKit | null }) {
  const { frame, lens, kitHeads } = useMemo(() => {
    const pole = new THREE.CylinderGeometry(0.11, 0.14, 6.2, 8).translate(0, 3.1, 0);
    const arm = new THREE.CylinderGeometry(0.07, 0.09, 6.5, 6).rotateX(Math.PI / 2).translate(0, 6, 3.25);
    const heads = [2.6, 5.4].map((z) => new THREE.BoxGeometry(0.42, 1.15, 0.36).translate(0, 5.35, z));
    // kit traffic-light heads hung from the mast in place of the code boxes (lenses facing +x)
    const kitHeads = kit
      ? mergeGeometries([2.6, 5.4].map((z) => kit.signalHead.clone().rotateY(Math.PI).translate(0, 5.95, z)))!
      : null;
    const frame = mergeGeometries(kit ? [pole, arm] : [pole, arm, ...heads])!;
    const lensParts: THREE.BufferGeometry[] = [];
    const colors = ['#ff3b30', '#ffb020', '#34e07a'];
    for (const z of [2.6, 5.4]) {
      colors.forEach((c, k) => {
        const lg = new THREE.CircleGeometry(0.12, 12).rotateY(Math.PI / 2).translate(0.22, 5.72 - k * 0.36, z);
        // only one lit per head; the rest dim
        const lit = k === 2;
        const col = new THREE.Color(c).multiplyScalar(lit ? 1.6 : 0.22);
        const arr = new Float32Array(lg.attributes.position.count * 3);
        for (let i = 0; i < arr.length; i += 3) arr.set([col.r, col.g, col.b], i);
        lg.setAttribute('color', new THREE.BufferAttribute(arr, 3));
        lensParts.push(lg);
      });
    }
    return { frame, lens: mergeGeometries(lensParts)!, kitHeads };
  }, [kit]);
  const a = useRef<THREE.InstancedMesh>(null!);
  const b = useRef<THREE.InstancedMesh>(null!);
  const c = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    // arm reaches out over the road; yaw from the corner direction
    const props = STREET.signals.map((p) => ({ ...p, yaw: p.yaw + Math.PI / 4 }));
    placeAll(a.current, props);
    placeAll(b.current, props);
    if (c.current) placeAll(c.current, props);
  }, [frame]);
  return (
    <>
      {kitHeads && kit && <instancedMesh ref={c} args={[kitHeads, kit.roadsMat, STREET.signals.length]} castShadow />}
      <instancedMesh key={kit ? 'kit' : 'code'} ref={a} args={[frame, undefined, STREET.signals.length]} castShadow>
        <meshStandardMaterial color="#3b3f44" metalness={0.5} roughness={0.5} />
      </instancedMesh>
      <instancedMesh key={kit ? 'kit-l' : 'code-l'} ref={b} args={[lens, undefined, STREET.signals.length]}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </instancedMesh>
    </>
  );
}

export function Street() {
  // kitbashed cars once their parts are in; the code-built cars until then
  const kit = useLoaded(loadCarKit);
  const props = useLoaded(loadPropKit);
  return (
    <>
      {kit ? <KitCars kit={kit} /> : <Cars />}
      {props ? <KitPalms kit={props} /> : <Palms />}
      <Hydrants />
      <Lamps kit={props} />
      <Signals kit={props} />
    </>
  );
}
