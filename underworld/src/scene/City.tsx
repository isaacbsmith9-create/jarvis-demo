import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CITY, HALF_X, HALF_Z, ROAD, Side } from '../game/config';
import {
  blockCenterX, blockCenterZ, Building, dockContainers, LANDMARKS, LAYOUT, mulberry32, roadX, roadZ,
} from '../game/city';
import { dayAsphaltTexture, dayFacadeTextures, labelTexture, sidewalkTexture, STOREFRONT_TILE, storefrontTextures, WINDOW_TILE } from '../game/textures';
import { useSwappableTexture } from '../game/assets';
import { useLoaded } from '../kit/kit';
import { FacadeKit, loadFacadeKit } from '../kit/facades';

const TILE_U = WINDOW_TILE.cellW * WINDOW_TILE.cells;
const TILE_V = WINDOW_TILE.cellH * WINDOW_TILE.cells;

/** Merge many boxes into one mesh with world-scaled facade UVs and per-building tint. */
function buildingGeometry(list: Building[], roofShade = 0.78) {
  const rand = mulberry32(11);
  const col = new THREE.Color();
  const geos = list.map((b) => {
    const g = new THREE.BoxGeometry(b.w, b.h, b.d);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    // offset u per building so neighbours don't share identical window patterns
    const uOff = Math.floor(rand() * 4) * 0.25;
    for (let f = 0; f < 6; f++) {
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        if (f === 2 || f === 3) {
          uv.setXY(i, 0.01, 0.01); // roof/bottom: plain wall
        } else {
          const span = f < 2 ? b.d : b.w;
          uv.setXY(i, uv.getX(i) * (span / TILE_U) + uOff, uv.getY(i) * (b.h / TILE_V));
        }
      }
    }
    g.translate(b.x, b.h / 2, b.z);
    col.set(b.color).multiplyScalar(0.94 + rand() * 0.08);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) {
      const v = Math.floor(i / 3);
      const roof = v >= 8 && v < 12 ? roofShade : 1;
      colors[i] = col.r * roof;
      colors[i + 1] = col.g * roof;
      colors[i + 2] = col.b * roof;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  return mergeGeometries(geos)!;
}

function FacadeMaterial({ envMapIntensity = 1 }: { envMapIntensity?: number }) {
  const day = dayFacadeTextures();
  const map = useSwappableTexture('/assets/textures/facade.png', () => day.map);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return (
    <meshStandardMaterial
      vertexColors
      map={map}
      roughnessMap={day.orm}
      metalnessMap={day.orm}
      roughness={1}
      metalness={1}
      envMapIntensity={envMapIntensity}
    />
  );
}

interface Mass { x: number; z: number; w: number; d: number; y0: number; h: number; color: string }
interface Trim { x: number; y: number; z: number; w: number; h: number; d: number; color: string }

const GROUND = 3.5; // ground-floor height = one window row, so floors line up
const FLOOR = WINDOW_TILE.cellH;
const SIDE_N: Record<Side, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/**
 * Break each building into parts: a glass shopfront ground floor, the
 * windowed body, optional set-back crown, and trim (cornices, Deco fins and
 * eyebrow ledges, apartment balconies). Colliders still use the plain box.
 */
function buildingParts(list: Building[]) {
  const rand = mulberry32(77);
  const body: Mass[] = [];
  const shop: Mass[] = [];
  const trim: Trim[] = [];
  const tops: Building[] = [];
  const white = '#f7f5f0';
  for (const b of list) {
    const accent = b.accent ?? '#ffffff';
    if (b.special || b.style === 'shop') {
      body.push({ x: b.x, z: b.z, w: b.w, d: b.d, y0: 0, h: b.h, color: b.color });
      trim.push({ x: b.x, y: b.h - 0.2, z: b.z, w: b.w + 0.3, h: 0.4, d: b.d + 0.3, color: accent });
      tops.push(b);
      continue;
    }
    // ground floor: recessed glass shopfronts under a canopy band
    shop.push({ x: b.x, z: b.z, w: b.w - 0.5, d: b.d - 0.5, y0: 0, h: GROUND, color: accent });
    trim.push({ x: b.x, y: GROUND + 0.1, z: b.z, w: b.w + 0.5, h: 0.32, d: b.d + 0.5, color: b.style === 'modern' ? '#3a4048' : accent });

    // body, with a set-back crown on tall towers
    const topY = b.h;
    let tw = b.w, td = b.d;
    let lowerTop = b.h; // top of the full-footprint part of the body
    if (b.style === 'modern' && b.h > 34) {
      const split = Math.round((b.h * 0.64) / FLOOR) * FLOOR;
      lowerTop = split;
      body.push({ x: b.x, z: b.z, w: b.w, d: b.d, y0: GROUND, h: split - GROUND, color: b.color });
      tw = b.w * 0.72;
      td = b.d * 0.72;
      body.push({ x: b.x, z: b.z, w: tw, d: td, y0: split, h: b.h - split, color: new THREE.Color(b.color).offsetHSL(0, 0, 0.03).getStyle() });
      trim.push({ x: b.x, y: split, z: b.z, w: b.w + 0.2, h: 0.5, d: b.d + 0.2, color: '#e6ebef' });
    } else {
      body.push({ x: b.x, z: b.z, w: b.w, d: b.d, y0: GROUND, h: b.h - GROUND, color: b.color });
    }
    // roof cornice
    const cor = b.style === 'deco' ? accent : b.style === 'modern' ? '#dfe5ea' : white;
    trim.push({ x: b.x, y: topY - 0.25, z: b.z, w: tw + 0.35, h: 0.5, d: td + 0.35, color: cor });
    if (b.style === 'deco') trim.push({ x: b.x, y: topY - 0.85, z: b.z, w: tw + 0.15, h: 0.18, d: td + 0.15, color: white });
    tops.push({ ...b, w: tw, d: td });

    const fronts = b.fronts ?? [];
    for (const side of fronts) {
      const [nx, nz] = SIDE_N[side];
      const faceW = nx !== 0 ? b.d : b.w; // width of this face
      const half = (nx !== 0 ? b.w : b.d) / 2; // distance from center to face
      const fx = b.x + nx * half;
      const fz = b.z + nz * half;
      // place a box sticking out of the face: along = position along face, out = depth
      const out = (along: number, y: number, w: number, h: number, depth: number, color: string) => {
        const cx = fx + nx * depth / 2 + (nz !== 0 ? along : 0);
        const cz = fz + nz * depth / 2 + (nx !== 0 ? along : 0);
        trim.push({ x: cx, y, z: cz, w: nx !== 0 ? depth : w, h, d: nx !== 0 ? w : depth, color });
      };
      if (b.style === 'deco') {
        // eyebrow ledges over every window row
        for (let y = GROUND + FLOOR; y < b.h - 1; y += FLOOR) out(0, y - 0.12, faceW - 0.4, 0.1, 0.55, white);
        // the signature fin: a tall accent blade rising past the roof
        if (faceW > 7 && rand() < 0.7) {
          const along = (rand() - 0.5) * (faceW - 4);
          out(along, (b.h + 3.5) / 2 + GROUND / 2, 0.45, b.h + 3.5 - GROUND, 1.1, accent);
        }
      } else if (b.style === 'resi') {
        // balconies: slab + solid parapet, in bays across the face
        const bays = Math.max(1, Math.floor(faceW / 4.6));
        const pitch = faceW / bays;
        for (let y = GROUND + FLOOR; y < b.h - 1.5; y += FLOOR) {
          for (let k = 0; k < bays; k++) {
            const along = -faceW / 2 + pitch * (k + 0.5);
            out(along, y - 0.6, pitch * 0.62, 0.14, 1.05, white);
            // solid parapet plate at the slab's outer edge
            out(along, y - 0.15, pitch * 0.62, 0.8, 0.06, accent);
            const plate = trim[trim.length - 1];
            plate.x += nx * 1.0;
            plate.z += nz * 1.0;
          }
        }
      } else if (b.style === 'modern') {
        // vertical aluminium mullions every 3 m up the glass
        for (let a = -faceW / 2 + 1.5; a < faceW / 2 - 1; a += 3) out(a, (lowerTop + GROUND) / 2, 0.14, lowerTop - GROUND, 0.22, '#d6dde3');
      }
    }
  }
  return { body, shop, trim, tops };
}

/** Box with facade UVs in world meters, so window rows line up with floors. */
function massGeometry(list: Mass[], tileU: number, tileV: number, worldV: boolean, seed: number) {
  const rand = mulberry32(seed);
  const col = new THREE.Color();
  const geos = list.map((m) => {
    const g = new THREE.BoxGeometry(m.w, m.h, m.d);
    const uv = g.attributes.uv as THREE.BufferAttribute;
    const uOff = Math.floor(rand() * 4) * 0.25;
    for (let f = 0; f < 6; f++) {
      for (let k = 0; k < 4; k++) {
        const i = f * 4 + k;
        if (f === 2 || f === 3) {
          uv.setXY(i, 0.01, 0.01);
        } else {
          const span = f < 2 ? m.d : m.w;
          const v = worldV ? (m.y0 + uv.getY(i) * m.h) / tileV : uv.getY(i);
          uv.setXY(i, uv.getX(i) * (span / tileU) + uOff, v);
        }
      }
    }
    g.translate(m.x, m.y0 + m.h / 2, m.z);
    col.set(m.color).multiplyScalar(0.95 + rand() * 0.07);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) {
      const v = Math.floor(i / 3);
      const roof = v >= 8 && v < 12 ? 0.8 : 1;
      colors[i] = col.r * roof;
      colors[i + 1] = col.g * roof;
      colors[i + 2] = col.b * roof;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  return mergeGeometries(geos)!;
}

function trimGeometry(list: Trim[]) {
  const col = new THREE.Color();
  const geos = list.map((t) => {
    const g = new THREE.BoxGeometry(t.w, t.h, t.d);
    g.deleteAttribute('uv');
    g.translate(t.x, t.y, t.z);
    col.set(t.color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) {
      colors[i] = col.r;
      colors[i + 1] = col.g;
      colors[i + 2] = col.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  return mergeGeometries(geos)!;
}

/** Parapets and rooftop AC units / water tanks so roofs read as roofs from the street. */
function roofDetailGeometry(list: Building[]) {
  const rand = mulberry32(23);
  const parts: THREE.BufferGeometry[] = [];
  for (const b of list) {
    const units = 1 + Math.floor(rand() * 3);
    for (let k = 0; k < units; k++) {
      parts.push(new THREE.BoxGeometry(1.4, 0.9, 1.1).translate(b.x + (rand() - 0.5) * (b.w - 2.5), b.h + 0.45, b.z + (rand() - 0.5) * (b.d - 2.5)));
    }
    if (b.h > 14 && rand() < 0.4) {
      // stair / elevator bulkhead
      parts.push(new THREE.BoxGeometry(2.6, 2.4, 2.2).translate(b.x + (rand() - 0.5) * (b.w - 4), b.h + 1.2, b.z + (rand() - 0.5) * (b.d - 4)));
    }
    if (b.style === 'resi' && rand() < 0.5) {
      const x = b.x + (rand() - 0.5) * (b.w - 3);
      const z = b.z + (rand() - 0.5) * (b.d - 3);
      parts.push(new THREE.CylinderGeometry(0.9, 0.9, 1.8, 10).toNonIndexed().translate(x, b.h + 2.1, z));
      for (const [ox, oz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) {
        parts.push(new THREE.BoxGeometry(0.12, 1.2, 0.12).toNonIndexed().translate(x + ox, b.h + 0.6, z + oz));
      }
    }
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

/** Kit awnings, wall AC units and rooftop kit (kit/facades.ts), placed from the same building list. */
function KitDetails({ list, tops, kit }: { list: Building[]; tops: Building[]; kit: FacadeKit }) {
  const sets = useMemo(() => {
    const rand = mulberry32(91);
    const awn: THREE.Matrix4[] = [];
    const awnCol: THREE.Color[] = [];
    const ac: THREE.Matrix4[] = [];
    const roofAc: THREE.Matrix4[] = [];
    const vent: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    const UP = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    const tints = ['#ffffff', '#ffd9e4', '#d9f3ff', '#fff1c9', '#e3ffe6'];
    for (const b of list) {
      if (b.special || b.style === 'shop') continue;
      for (const side of b.fronts ?? []) {
        const [nx, nz] = SIDE_N[side];
        const faceW = nx !== 0 ? b.d : b.w;
        const half = (nx !== 0 ? b.w : b.d) / 2;
        q.setFromAxisAngle(UP, Math.atan2(nx, nz));
        const at = (along: number, y: number, out = 0) =>
          new THREE.Vector3(b.x + nx * (half + out) + (nz !== 0 ? along : 0), y, b.z + nz * (half + out) + (nx !== 0 ? along : 0));
        // awnings over some shopfront bays, one tint per front
        const tint = new THREE.Color(tints[Math.floor(rand() * tints.length)]);
        const bays = Math.floor((faceW - 1) / 4.6);
        for (let k = 0; k < bays; k++) {
          if (rand() < 0.45) continue;
          const along = (k - (bays - 1) / 2) * 4.6;
          awn.push(new THREE.Matrix4().compose(at(along, GROUND - 1.45, 0.25), q, one));
          awnCol.push(tint);
        }
        // window AC units on resi/deco/mixed blocks, under a window (3 m cells)
        if (b.style !== 'modern') {
          for (let y = GROUND + 0.35; y < b.h - FLOOR; y += FLOOR) {
            for (let c = -faceW / 2 + 1.5; c < faceW / 2 - 1; c += WINDOW_TILE.cellW) {
              if (rand() > 0.09) continue;
              ac.push(new THREE.Matrix4().compose(at(c, y, 0), q, one));
            }
          }
        }
      }
    }
    for (const b of tops) {
      const n = Math.floor(rand() * 3);
      for (let k = 0; k < n; k++) {
        q.setFromAxisAngle(UP, Math.floor(rand() * 4) * (Math.PI / 2));
        roofAc.push(new THREE.Matrix4().compose(new THREE.Vector3(b.x + (rand() - 0.5) * (b.w - 3), b.h, b.z + (rand() - 0.5) * (b.d - 3)), q, one));
      }
      if (rand() < 0.5) vent.push(new THREE.Matrix4().compose(new THREE.Vector3(b.x + (rand() - 0.5) * (b.w - 4), b.h, b.z + (rand() - 0.5) * (b.d - 4)), q.identity(), one));
    }
    return { awn, awnCol, ac, roofAc, vent };
  }, [list, tops]);
  const place = (ms: THREE.Matrix4[], cols?: THREE.Color[]) => (m: THREE.InstancedMesh | null) => {
    if (!m) return;
    ms.forEach((x, i) => {
      m.setMatrixAt(i, x);
      if (cols) m.setColorAt(i, cols[i]);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
  };
  return (
    <>
      <instancedMesh ref={place(sets.awn, sets.awnCol)} args={[kit.awning, kit.commercialMat, Math.max(1, sets.awn.length)]} castShadow receiveShadow />
      <instancedMesh ref={place(sets.ac)} args={[kit.wallAc, kit.modularMat, Math.max(1, sets.ac.length)]} castShadow />
      <instancedMesh ref={place(sets.roofAc)} args={[kit.roofAc, kit.modularMat, Math.max(1, sets.roofAc.length)]} castShadow />
      <instancedMesh ref={place(sets.vent)} args={[kit.vent, kit.modularMat, Math.max(1, sets.vent.length)]} receiveShadow />
    </>
  );
}

function ShopMaterial() {
  const t = storefrontTextures();
  return <meshStandardMaterial vertexColors map={t.map} roughnessMap={t.orm} metalnessMap={t.orm} roughness={1} metalness={1} envMapIntensity={1.2} />;
}

function Buildings({ list }: { list: Building[] }) {
  const parts = useMemo(() => buildingParts(list), [list]);
  const body = useMemo(() => massGeometry(parts.body, TILE_U, TILE_V, true, 11), [parts]);
  const shop = useMemo(() => massGeometry(parts.shop, STOREFRONT_TILE.w, STOREFRONT_TILE.h, false, 12), [parts]);
  const trim = useMemo(() => trimGeometry(parts.trim), [parts]);
  const roofs = useMemo(() => roofDetailGeometry(parts.tops), [parts]);
  const kit = useLoaded(loadFacadeKit);
  return (
    <>
      {kit && <KitDetails list={list} tops={parts.tops} kit={kit} />}
      <mesh geometry={body} castShadow receiveShadow>
        <FacadeMaterial />
      </mesh>
      <mesh geometry={shop} receiveShadow>
        <ShopMaterial />
      </mesh>
      <mesh geometry={trim} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.75} />
      </mesh>
      <mesh geometry={roofs} castShadow receiveShadow>
        <meshStandardMaterial color="#d9d4ca" roughness={0.9} />
      </mesh>
    </>
  );
}

function Ground() {
  const tex = useSwappableTexture('/assets/textures/asphalt.png', dayAsphaltTexture);
  useMemo(() => {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set((HALF_X * 2) / 16, (HALF_Z * 2) / 16);
  }, [tex]);
  return (
    <>
      {/* outskirts: sun-bleached concrete lots */}
      <mesh rotation-x={-Math.PI / 2} position-y={-0.05} receiveShadow>
        <planeGeometry args={[2400, 2400]} />
        <meshStandardMaterial color="#a49f94" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0} receiveShadow>
        <planeGeometry args={[HALF_X * 2, HALF_Z * 2]} />
        <meshStandardMaterial map={tex} roughness={0.92} />
      </mesh>
      <Water />
    </>
  );
}

function Water() {
  const mat = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(({ clock }) => {
    mat.current.roughness = 0.12 + Math.sin(clock.elapsedTime * 0.7) * 0.03;
  });
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.6, HALF_Z + 250]}>
        <planeGeometry args={[2400, 500]} />
        <meshStandardMaterial ref={mat} color="#2b9bb0" metalness={0.35} roughness={0.12} envMapIntensity={1.3} />
      </mesh>
      <mesh position={[0, -0.25, HALF_Z + 0.5]} receiveShadow>
        <boxGeometry args={[HALF_X * 2 + 8, 0.9, 1]} />
        <meshStandardMaterial color="#d8d2c4" />
      </mesh>
      <mesh position={[0, 0.65, HALF_Z + 0.3]}>
        <boxGeometry args={[HALF_X * 2, 0.07, 0.07]} />
        <meshStandardMaterial color="#e9eef2" metalness={0.8} roughness={0.25} />
      </mesh>
    </>
  );
}

function Sidewalks() {
  const geo = useMemo(() => {
    const geos: THREE.BufferGeometry[] = [];
    for (let bz = 0; bz < CITY.blocksZ; bz++) {
      for (let bx = 0; bx < CITY.blocksX; bx++) {
        const g = new THREE.BoxGeometry(CITY.block, 0.18, CITY.block);
        g.translate(blockCenterX(bx), 0.09, blockCenterZ(bz));
        geos.push(g);
      }
    }
    return mergeGeometries(geos)!;
  }, []);
  const tex = useMemo(() => {
    const t = sidewalkTexture();
    t.repeat.set(CITY.block / 3, CITY.block / 3);
    return t;
  }, []);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial map={tex} roughness={0.95} />
    </mesh>
  );
}

function RoadMarkings() {
  const { yellow, white } = useMemo(() => {
    const y: THREE.BufferGeometry[] = [];
    const w: THREE.BufferGeometry[] = [];
    // a flat strip: (x, z) center, size along x and z
    const strip = (x: number, z: number, sx: number, sz: number, list: THREE.BufferGeometry[]) => {
      list.push(new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(x, 0.02, z));
    };
    const r = CITY.road / 2;
    const gap = r + 3.2; // keep markings out of the intersection + crosswalk
    // run(): markings along a road segment; `along` picks the axis
    const run = (c: number, a0: number, a1: number, alongZ: boolean) => {
      const put = (lat: number, at: number, len: number, wid: number, list: THREE.BufferGeometry[]) =>
        alongZ ? strip(c + lat, at, wid, len, list) : strip(at, c + lat, len, wid, list);
      const mid = (a0 + a1) / 2;
      const len = a1 - a0;
      // double yellow center line
      put(-0.16, mid, len, 0.12, y);
      put(0.16, mid, len, 0.12, y);
      for (const side of [-1, 1]) {
        // solid parking-lane edge
        put(side * ROAD.parkingLine, mid, len, 0.12, w);
        // dashed lane divider: 3 m dash, 6 m gap
        for (let a = a0 + 1.5; a < a1 - 1.5; a += 9) put(side * ROAD.laneDivider, a + 1.5, 3, 0.12, w);
        // parking stall ticks
        for (let a = a0 + 3; a < a1; a += 6.2) put(side * (ROAD.parkingLine + 1.2), a, 0.1, 2.4, w);
      }
    };
    for (let i = 0; i <= CITY.blocksX; i++) {
      for (let j = 0; j < CITY.blocksZ; j++) run(roadX(i), roadZ(j) + gap, roadZ(j + 1) - gap, true);
    }
    for (let j = 0; j <= CITY.blocksZ; j++) {
      for (let i = 0; i < CITY.blocksX; i++) run(roadZ(j), roadX(i) + gap, roadX(i + 1) - gap, false);
    }
    // zebra crossings + stop lines on every approach
    for (let i = 0; i <= CITY.blocksX; i++) {
      for (let j = 0; j <= CITY.blocksZ; j++) {
        const x = roadX(i);
        const z = roadZ(j);
        for (let k = -6; k <= 6; k++) {
          const o = k * 1.15;
          if (j > 0) strip(x + o, z - r - 1.4, 0.55, 2.4, w);
          if (j < CITY.blocksZ) strip(x + o, z + r + 1.4, 0.55, 2.4, w);
          if (i > 0) strip(x - r - 1.4, z + o, 2.4, 0.55, w);
          if (i < CITY.blocksX) strip(x + r + 1.4, z + o, 2.4, 0.55, w);
        }
        // stop bars across the incoming lanes (right-hand side of each approach)
        if (j > 0) strip(x - ROAD.parkingLine / 2, z - r - 3, ROAD.parkingLine, 0.35, w);
        if (j < CITY.blocksZ) strip(x + ROAD.parkingLine / 2, z + r + 3, ROAD.parkingLine, 0.35, w);
        if (i > 0) strip(x - r - 3, z + ROAD.parkingLine / 2, 0.35, ROAD.parkingLine, w);
        if (i < CITY.blocksX) strip(x + r + 3, z - ROAD.parkingLine / 2, 0.35, ROAD.parkingLine, w);
      }
    }
    return { yellow: mergeGeometries(y)!, white: mergeGeometries(w)! };
  }, []);
  return (
    <>
      <mesh geometry={yellow} receiveShadow>
        <meshStandardMaterial color="#e8b72e" roughness={0.7} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh geometry={white} receiveShadow>
        <meshStandardMaterial color="#f0efea" roughness={0.7} polygonOffset polygonOffsetFactor={-2} />
      </mesh>
    </>
  );
}

function Parking() {
  return (
    <>
      {LAYOUT.parking.map((p, i) => (
        <group key={i} position={[p.x, 0.19, p.z]}>
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <planeGeometry args={[p.w, p.d]} />
            <meshStandardMaterial color="#77797c" roughness={0.95} />
          </mesh>
          {[-2, -1, 0, 1, 2].map((s) => (
            <mesh key={s} rotation-x={-Math.PI / 2} position={[s * 1.3, 0.01, -p.d / 2 + 1.5]}>
              <planeGeometry args={[0.1, 2.4]} />
              <meshStandardMaterial color="#f0efea" />
            </mesh>
          ))}
        </group>
      ))}
    </>
  );
}

// ---------------- landmarks ----------------

function Label3D({ text, position, scale = 6, color = '#fff' }: { text: string; position: [number, number, number]; scale?: number; color?: string }) {
  const tex = useMemo(() => labelTexture(text, color), [text, color]);
  return (
    <sprite position={position} scale={[scale, scale / 4, 1]}>
      <spriteMaterial map={tex} transparent depthWrite={false} />
    </sprite>
  );
}

function Plaza({ cx, cz }: { cx: number; cz: number }) {
  const water = useRef<THREE.Mesh>(null!);
  useFrame(({ clock }) => {
    water.current.position.y = 0.85 + Math.sin(clock.elapsedTime * 2) * 0.02;
  });
  const inner = CITY.block - CITY.sidewalk * 2;
  return (
    <group position={[cx, 0, cz]}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.19} receiveShadow>
        <planeGeometry args={[inner, inner]} />
        <meshStandardMaterial color="#6f9a4a" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.2} receiveShadow>
        <planeGeometry args={[3, inner]} />
        <meshStandardMaterial color="#e2d6c0" />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.2} receiveShadow>
        <planeGeometry args={[inner, 3]} />
        <meshStandardMaterial color="#e2d6c0" />
      </mesh>
      <mesh position-y={0.5} castShadow receiveShadow>
        <cylinderGeometry args={[2.4, 2.6, 0.7, 28]} />
        <meshStandardMaterial color="#efe8da" />
      </mesh>
      <mesh ref={water} position-y={0.85} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[2.1, 28]} />
        <meshStandardMaterial color="#3fb3c9" metalness={0.3} roughness={0.08} />
      </mesh>
      <mesh position-y={1.6} castShadow>
        <boxGeometry args={[0.9, 1.6, 0.9]} />
        <meshStandardMaterial color="#e8e1d2" />
      </mesh>
      <mesh position-y={3.1} castShadow>
        <capsuleGeometry args={[0.35, 1, 4, 10]} />
        <meshStandardMaterial color="#c9a14a" metalness={0.9} roughness={0.3} />
      </mesh>
      <Label3D text="Plaza de la Fortuna" position={[0, 6.5, 0]} scale={9} color="#fff4d6" />
    </group>
  );
}

function Tower({ cx, cz }: { cx: number; cz: number }) {
  const beacon = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(({ clock }) => {
    beacon.current.emissiveIntensity = Math.sin(clock.elapsedTime * 3) > 0.6 ? 4 : 0.3;
  });
  const geo = useMemo(
    () => buildingGeometry([
      { x: 0, z: 0, w: 16, d: 16, h: 60, color: '#b9cfe0' },
      { x: 0, z: 0, w: 11, d: 11, h: 78, color: '#c9dcea' },
    ]),
    [],
  );
  return (
    <group position={[cx, 0, cz]}>
      <mesh geometry={geo} castShadow receiveShadow>
        <FacadeMaterial envMapIntensity={1.4} />
      </mesh>
      <mesh position-y={86}>
        <cylinderGeometry args={[0.15, 0.4, 16, 6]} />
        <meshStandardMaterial color="#cfd5da" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position-y={94.5}>
        <sphereGeometry args={[0.6, 10, 10]} />
        <meshStandardMaterial ref={beacon} color="#ff2a2a" emissive="#ff0000" />
      </mesh>
      <mesh position-y={78.3}>
        <boxGeometry args={[11.4, 0.6, 11.4]} />
        <meshStandardMaterial color="#e8b84a" metalness={0.9} roughness={0.25} />
      </mesh>
      <Label3D text="Aurelio Tower" position={[0, 64, 9]} scale={14} color="#fff4d6" />
    </group>
  );
}

function Precinct({ cx, cz }: { cx: number; cz: number }) {
  const red = useRef<THREE.MeshStandardMaterial>(null!);
  const blue = useRef<THREE.MeshStandardMaterial>(null!);
  useFrame(({ clock }) => {
    const on = Math.sin(clock.elapsedTime * 8) > 0;
    red.current.emissiveIntensity = on ? 3 : 0.2;
    blue.current.emissiveIntensity = on ? 0.2 : 3;
  });
  return (
    <group position={[cx, 0, cz]}>
      <mesh position={[0, 4.5, -3]} castShadow receiveShadow>
        <boxGeometry args={[18, 9, 10]} />
        <meshStandardMaterial color="#ece6d8" />
      </mesh>
      <mesh position={[0, 6.2, 2.05]}>
        <boxGeometry args={[18, 0.8, 0.1]} />
        <meshStandardMaterial color="#1f4fa8" />
      </mesh>
      <mesh position={[0, 1.6, 2.06]}>
        <boxGeometry args={[3, 3.2, 0.1]} />
        <meshStandardMaterial color="#26303c" metalness={0.8} roughness={0.15} />
      </mesh>
      <mesh position={[-4, 9.3, -3]}>
        <boxGeometry args={[1.4, 0.4, 0.5]} />
        <meshStandardMaterial ref={red} color="#ff3030" emissive="#ff0000" />
      </mesh>
      <mesh position={[4, 9.3, -3]}>
        <boxGeometry args={[1.4, 0.4, 0.5]} />
        <meshStandardMaterial ref={blue} color="#3060ff" emissive="#0040ff" />
      </mesh>
      <Label3D text="SAPD 9th Precinct" position={[0, 7.6, 2.4]} scale={10} color="#ffffff" />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.19, 6.5]} receiveShadow>
        <planeGeometry args={[20, 7]} />
        <meshStandardMaterial color="#77797c" />
      </mesh>
    </group>
  );
}

function Church({ cx, cz }: { cx: number; cz: number }) {
  return (
    <group position={[cx, 0, cz]}>
      <mesh position={[0, 5, 1]} castShadow receiveShadow>
        <boxGeometry args={[10, 10, 16]} />
        <meshStandardMaterial color="#f3ecdc" />
      </mesh>
      <mesh position={[0, 11.5, 1]} rotation-z={Math.PI / 4} castShadow>
        <boxGeometry args={[7.1, 7.1, 16]} />
        <meshStandardMaterial color="#c8643c" roughness={0.8} />
      </mesh>
      <mesh position={[0, 9, -8]} castShadow>
        <boxGeometry args={[5, 18, 5]} />
        <meshStandardMaterial color="#f3ecdc" />
      </mesh>
      <mesh position={[0, 21, -8]} castShadow>
        <coneGeometry args={[3.6, 6, 4]} />
        <meshStandardMaterial color="#c8643c" roughness={0.8} />
      </mesh>
      <mesh position={[0, 14, -5.45]}>
        <circleGeometry args={[1.2, 24]} />
        <meshStandardMaterial color="#3a6fa0" metalness={0.6} roughness={0.2} />
      </mesh>
      <Label3D text="Santa Lucia" position={[0, 26, -8]} scale={8} color="#fff4d6" />
    </group>
  );
}

function Docks({ bx, cx, cz, crane }: { bx: number; cx: number; cz: number; crane: boolean }) {
  const containers = useMemo(() => dockContainers(bx), [bx]);
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[cx, 0.19, cz]} receiveShadow>
        <planeGeometry args={[CITY.block - 2, CITY.block - 2]} />
        <meshStandardMaterial color="#9c988f" />
      </mesh>
      {containers.map((c, i) => (
        <group key={i}>
          {Array.from({ length: Math.round(c.h / 2.6) }).map((_, k) => (
            <mesh key={k} position={[c.x, 0.18 + 1.3 + k * 2.6, c.z]} castShadow receiveShadow>
              <boxGeometry args={[c.w, 2.5, c.d]} />
              <meshStandardMaterial color={k % 2 ? new THREE.Color(c.color).offsetHSL(0.05, 0, -0.08) : c.color} roughness={0.6} metalness={0.4} />
            </mesh>
          ))}
        </group>
      ))}
      {crane && (
        <group position={[cx, 0, cz + 11]}>
          {[-5, 5].map((x) => (
            <mesh key={x} position={[x, 9, 0]} castShadow>
              <boxGeometry args={[0.8, 18, 0.8]} />
              <meshStandardMaterial color="#e0a520" metalness={0.3} roughness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, 18, 6]} castShadow>
            <boxGeometry args={[11, 1.2, 26]} />
            <meshStandardMaterial color="#e0a520" metalness={0.3} roughness={0.5} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function Landmarks() {
  let craneDone = false;
  return (
    <>
      {LANDMARKS.map((l, i) => {
        const cx = blockCenterX(l.block[0]);
        const cz = blockCenterZ(l.block[1]);
        switch (l.kind) {
          case 'plaza': return <Plaza key={i} cx={cx} cz={cz} />;
          case 'tower': return <Tower key={i} cx={cx} cz={cz} />;
          case 'precinct': return <Precinct key={i} cx={cx} cz={cz} />;
          case 'church': return <Church key={i} cx={cx} cz={cz} />;
          case 'docks': {
            const crane = !craneDone && l.block[0] === 4;
            if (crane) craneDone = true;
            return <Docks key={i} bx={l.block[0]} cx={cx} cz={cz} crane={crane} />;
          }
        }
        return null;
      })}
      <Label3D text="PORT AURELIO" position={[blockCenterX(4), 24, HALF_Z - 4]} scale={12} color="#fff4d6" />
    </>
  );
}

/** Distant skyline beyond the playable district for depth. */
function Skyline() {
  const geo = useMemo(() => {
    const rand = mulberry32(404);
    const list: Building[] = [];
    const ring = Math.max(HALF_X, HALF_Z) + 50;
    const tones = ['#e9e4da', '#d7e3ec', '#efe0cf', '#cfdce6', '#f2eee6'];
    for (let k = 0; k < 80; k++) {
      const a = (k / 80) * Math.PI * 2;
      if (Math.sin(a) > 0.5) continue; // keep the bay side open
      const r = ring + rand() * 80;
      list.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, w: 14 + rand() * 18, d: 14 + rand() * 18, h: 18 + rand() * 80, color: tones[Math.floor(rand() * tones.length)] });
    }
    return buildingGeometry(list);
  }, []);
  return (
    <mesh geometry={geo}>
      <FacadeMaterial />
    </mesh>
  );
}

export function City() {
  return (
    <group>
      <Ground />
      <Sidewalks />
      <RoadMarkings />
      <Parking />
      <Buildings list={LAYOUT.buildings} />
      <Landmarks />
      <Skyline />
    </group>
  );
}
