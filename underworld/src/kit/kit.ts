// Kit parts: CC0 Kenney pieces in /public/assets/kits/<pack>/ that the
// recipes (recipes.ts, characters.ts) cut apart and recombine into the
// game's own models. Everything here is optional: until a part has loaded
// — or if it never does — the code-drawn models keep rendering.

import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type Pack = 'characters' | 'cars' | 'roads' | 'commercial' | 'modular' | 'nature';

const BASE = `${import.meta.env.BASE_URL}assets/kits/`;
const loader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();

// every pack's parts share one palette texture (the .glb files carry none: scripts/slim-kits.mjs)
const palettes = new Map<Pack, Promise<THREE.Texture | null>>();
function palette(pack: Pack) {
  if (pack === 'nature') return Promise.resolve(null); // flat material colours
  let p = palettes.get(pack);
  if (!p) {
    p = texLoader
      .loadAsync(`${BASE}${pack}/Textures/colormap.png`)
      .then((t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.flipY = false; // glTF UV convention
        // swatches are large flat gradients: no mip bleeding between them
        t.generateMipmaps = false;
        t.minFilter = THREE.LinearFilter;
        t.magFilter = THREE.LinearFilter;
        return t;
      })
      .catch(() => null);
    palettes.set(pack, p);
  }
  return p;
}

/**
 * The shared look for every kit part, so parts from six packs sit together:
 * matte palette colour, a little sheen from the sky.
 */
function restyle(root: THREE.Object3D, map: THREE.Texture | null) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const old = m.material as THREE.MeshStandardMaterial;
    const mat = new THREE.MeshStandardMaterial({
      map: map ?? null,
      color: map ? 0xffffff : old.color,
      roughness: 0.72,
      metalness: 0,
      envMapIntensity: 0.9,
      side: old.side,
    });
    mat.name = old.name;
    m.material = mat;
    old.dispose();
  });
}

export type Part = GLTF & { pack: Pack; name: string };
const parts = new Map<string, Promise<Part | null>>();

/** Load one part, e.g. part('cars', 'sedan'). Resolves null on failure. */
export function part(pack: Pack, name: string): Promise<Part | null> {
  const key = `${pack}/${name}`;
  let p = parts.get(key);
  if (!p) {
    p = Promise.all([loader.loadAsync(`${BASE}${key}.glb`), palette(pack)])
      .then(([g, map]) => {
        restyle(g.scene, map);
        // proportions are set per character; animations must not reset bone scale
        for (const clip of g.animations) clip.tracks = clip.tracks.filter((t) => !t.name.endsWith('.scale'));
        return Object.assign(g, { pack, name });
      })
      .catch((e) => {
        console.warn(`kit part ${key} failed to load`, e);
        return null;
      });
    parts.set(key, p);
  }
  return p;
}

export type PartList = readonly (readonly [Pack, string])[];
export type Parts = Record<string, Part>;

/** Load a set of parts; resolves once all are in (null if any failed). */
export function loadParts(list: PartList): Promise<Parts | null> {
  return Promise.all(list.map(([pk, n]) => part(pk, n))).then((got) => {
    if (got.some((g) => !g)) return null;
    const out: Parts = {};
    got.forEach((g, i) => (out[list[i][1]] = g!));
    return out;
  });
}

/** React hook: builds a model from parts once they're loaded; null until then. */
export function useKit<T>(list: PartList, build: (p: Parts) => T): T | null {
  const [v, setV] = useState<T | null>(null);
  useEffect(() => {
    let alive = true;
    loadParts(list).then((p) => {
      if (alive && p) setV(build(p));
    });
    return () => {
      alive = false;
    };
    // the part list and recipe are module constants
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return v;
}

/** Find a named node inside a part's scene. */
export function node(p: Part, name: string): THREE.Object3D {
  const n = p.scene.getObjectByName(name);
  if (!n) throw new Error(`${p.pack}/${p.name} has no node "${name}"`);
  return n;
}

/**
 * A part's meshes baked into one geometry (world transforms applied, then
 * `m` on top), ready to be merged into a recipe or instanced.
 */
export function bake(obj: THREE.Object3D, m = new THREE.Matrix4()): THREE.BufferGeometry[] {
  obj.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  const out: THREE.BufferGeometry[] = [];
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry.clone();
    // keep only what every part has, so merges line up
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const local = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld);
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(m, local));
    out.push(g.index ? g.toNonIndexed() : g);
  });
  return out;
}

/** Matrix helper: translate, rotate (Euler xyz, radians), scale (number or xyz). */
export function xf(
  t: [number, number, number] = [0, 0, 0],
  r: [number, number, number] = [0, 0, 0],
  s: number | [number, number, number] = 1,
) {
  const sv = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(...t), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sv);
}
