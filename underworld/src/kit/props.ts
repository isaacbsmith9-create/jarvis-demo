// Street props kitbashed from Kenney Nature Kit and City Kit (Roads) parts.
// Sizes match the code-built props they replace (palms ~7 m, lamps 7.6 m
// with the head 2.5 m out over the road, signals 6.2 m with a 6.5 m mast),
// so the colliders in city.ts still fit.
//
// - palms: trunks and crowns from different palm models, re-scaled, plus
//   code-made coconut clusters and an iron tree grate at the base
// - lamps: the kit's curved streetlight, warped vertex by vertex so the pole
//   stays slim while the arm reaches out over the road; a banner on the pole
// - signals: the code-built mast arm carrying the kit's traffic-light heads

import * as THREE from 'three';
import { bake, loadParts, merge, palette, PartList, Parts, swatch, xf } from './kit';

export const PROP_PARTS: PartList = [
  ['nature', 'tree_palm'],
  ['nature', 'tree_palmBend'],
  ['nature', 'tree_palmDetailedTall'],
  ['nature', 'tree_palmShort'],
  ['roads', 'light-curved'],
  ['roads', 'traffic-light'],
];

/** Bake a flat-coloured (no texture) part with its material colours as vertex colours. */
function bakeColored(obj: THREE.Object3D, m: THREE.Matrix4, recolor?: (name: string, c: THREE.Color) => void, only?: string) {
  obj.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  const out: THREE.BufferGeometry[] = [];
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    const groups = src.groups.length ? src.groups : [{ start: 0, count: src.attributes.position.count, materialIndex: 0 }];
    for (const gr of groups) {
      const mat = mats[gr.materialIndex ?? 0] as THREE.MeshStandardMaterial;
      if (only && !mat.name.startsWith(only)) continue;
      const c = mat.color.clone();
      recolor?.(mat.name, c);
      const g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal'] as const) {
        const a = src.attributes[k];
        g.setAttribute(k, new THREE.BufferAttribute((a.array as Float32Array).slice(gr.start * 3, (gr.start + gr.count) * 3), 3));
      }
      const col = new Float32Array(gr.count * 3);
      for (let i = 0; i < gr.count; i++) col.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(m, new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld)));
      out.push(g);
    }
  });
  return out;
}

function colored(g: THREE.BufferGeometry, hex: string) {
  const n = (g.index ? (g = g.toNonIndexed()) : g).attributes.position.count;
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
  const c = new THREE.Color(hex);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// the game's palette for plants, so kit greens sit with the rest of the city
const LEAF = new THREE.Color('#5f9a3c');
const BARK = new THREE.Color('#a08663');
function palmColors(name: string, c: THREE.Color) {
  if (name.startsWith('leaf')) c.copy(LEAF);
  else if (name.startsWith('wood')) c.copy(BARK);
}

/** a cluster of three coconuts under the crown, and an iron grate at the foot */
function palmDetails(crownY: number) {
  const out: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    out.push(colored(new THREE.IcosahedronGeometry(0.16, 0).translate(Math.cos(a) * 0.2, crownY - 0.25, Math.sin(a) * 0.2), '#6b5530'));
  }
  // grate: four flat bars around the trunk
  for (let k = 0; k < 4; k++) {
    const bar = new THREE.BoxGeometry(1.3, 0.04, 0.16).translate(0, 0.02, 0.57).applyMatrix4(xf([0, 0, 0], [0, (k * Math.PI) / 2, 0]));
    out.push(colored(bar, '#3b3f45'));
  }
  return out;
}

export interface PropKit {
  /** palm variants (vertex-coloured), each with its own instanced mesh */
  palms: THREE.BufferGeometry[];
  palmMat: THREE.MeshStandardMaterial;
  lamp: THREE.BufferGeometry;
  signalHead: THREE.BufferGeometry;
  roadsMat: THREE.MeshStandardMaterial;
  tris: Record<string, number>;
}

function buildPalms(parts: Parts) {
  const out: THREE.BufferGeometry[] = [];
  // A · tall royal: the detailed palm's slim trunk stretched to 6.4 m, both its crowns stacked and turned
  {
    const p = parts.tree_palmDetailedTall;
    const geos: THREE.BufferGeometry[] = [];
    const leafs: THREE.Object3D[] = [];
    p.scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && (o.name.startsWith('leafs') || o.parent?.name.startsWith('leafs'))) leafs.push(o);
    });
    const S = xf([0, 0, 0], [0, 0, 0], [3.4, 5.2, 3.4]);
    p.scene.updateWorldMatrix(true, true);
    for (const g of bakeColored(p.scene, S, palmColors)) geos.push(g);
    // the crown again, smaller and turned, under the first: a fuller head
    const crown = leafs[0];
    if (crown) {
      const top = new THREE.Box3().setFromObject(crown).min.y * 5.2;
      for (const g of bakeColored(crown, xf([0, top - 0.35, 0], [0.15, 0.9, 0], [3.6, 3.2, 3.6]), palmColors)) geos.push(g);
      geos.push(...palmDetails(top));
    }
    out.push(merge(geos));
  }
  // B · leaning: the bent palm, taller and thinner than the pack's
  {
    const p = parts.tree_palmBend;
    out.push(merge([...bakeColored(p.scene, xf([0, 0, 0], [0, 0, 0], [4.2, 5.2, 4.2]), palmColors), ...palmDetails(1.38 * 5.2 - 0.3)]));
  }
  // C · classic: the plain palm's trunk under the short palm's wider crown
  {
    const a = parts.tree_palm;
    const b = parts.tree_palmShort;
    const trunk = bakeColored(a.scene, xf([0, 0, 0], [0, 0, 0], [3.8, 4.8, 3.8]), palmColors, 'wood');
    const crown = bakeColored(b.scene, xf([0, 7.25 - 1.06 * 4.2, 0], [0, 0.6, 0], [4.6, 4.2, 4.6]), palmColors, 'leaf');
    out.push(merge([...trunk, ...crown, ...palmDetails(7.2)]));
  }
  for (const g of out) g.computeVertexNormals();
  return out;
}

/**
 * Warp the kit's curved streetlight to street size: it is 0.67 tall with the
 * head 0.2 out along -z. Heights scale by 11.3, the pole keeps a slim 4x
 * girth, and everything past the pole stretches out so the head lands 2.5 m
 * over the road. Turned to reach along +z like the old lamp.
 */
function warpLamp(parts: Parts) {
  const g = merge(bake(parts['light-curved'].scene));
  const pos = g.attributes.position;
  const POLE = 0.032;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const out = -z; // reach, along the arm
    const zz = out <= POLE ? out * 4 : POLE * 4 + (out - POLE) * ((2.5 - POLE * 4) / (0.2 - POLE));
    pos.setXYZ(i, x * 4, y * 11.3, zz);
  }
  // triangles were mirrored by the z flip: swap winding
  for (let i = 0; i < pos.count; i += 3) {
    const t = [pos.getX(i + 1), pos.getY(i + 1), pos.getZ(i + 1)];
    pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
    pos.setXYZ(i + 2, t[0], t[1], t[2]);
    for (const k of ['uv'] as const) {
      const a = g.attributes[k];
      const u = [a.getX(i + 1), a.getY(i + 1)];
      a.setXY(i + 1, a.getX(i + 2), a.getY(i + 2));
      a.setXY(i + 2, u[0], u[1]);
    }
  }
  // details: a banner on the pole and a concrete foot
  const banner = swatch(new THREE.BoxGeometry(0.03, 1.1, 0.55).translate(0.0, 4.6, 0.36), 7, 1, 8, 4);
  const bannerArm = swatch(new THREE.BoxGeometry(0.04, 0.04, 0.6).translate(0, 5.18, 0.32), 0, 2, 8, 4);
  const foot = swatch(new THREE.CylinderGeometry(0.22, 0.26, 0.4, 8).translate(0, 0.2, 0), 1, 2, 8, 4);
  const geo = merge([g, banner, bannerArm, foot]);
  geo.computeVertexNormals();
  return geo;
}

/** the head of the kit's traffic light (everything above its pole), for the mast arm */
function signalHead(parts: Parts) {
  const g = merge(bake(parts['traffic-light'].scene));
  const pos = g.attributes.position;
  const keep: number[] = [];
  let minY = Infinity;
  for (let i = 0; i < pos.count; i += 3) {
    const lo = Math.min(pos.getY(i), pos.getY(i + 1), pos.getY(i + 2));
    if (lo > 0.28) {
      keep.push(i);
      minY = Math.min(minY, lo);
    }
  }
  const out = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv'] as const) {
    const a = g.attributes[k];
    const size = a.itemSize;
    const arr = new Float32Array(keep.length * 3 * size);
    keep.forEach((i, n) => {
      for (let v = 0; v < 3; v++) for (let c = 0; c < size; c++) arr[(n * 3 + v) * size + c] = a.getComponent(i + v, c);
    });
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  // to head-size (about 1.1 m tall), centred, hanging from its top
  const b = new THREE.Box3().setFromBufferAttribute(out.attributes.position as THREE.BufferAttribute);
  const k = 1.1 / (b.max.y - b.min.y);
  out.applyMatrix4(xf([0, 0, 0], [0, 0, 0], k).multiply(xf([-(b.min.x + b.max.x) / 2, -b.max.y, -(b.min.z + b.max.z) / 2])));
  out.computeVertexNormals();
  return out;
}

const tris = (g: THREE.BufferGeometry) => Math.round((g.index ? g.index.count : g.attributes.position.count) / 3);

export async function buildProps(parts: Parts): Promise<PropKit> {
  const tex = await palette('roads');
  const palms = buildPalms(parts);
  const lamp = warpLamp(parts);
  const head = signalHead(parts);
  return {
    palms,
    palmMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }),
    lamp,
    signalHead: head,
    roadsMat: new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.2 }),
    tris: { palmA: tris(palms[0]), palmB: tris(palms[1]), palmC: tris(palms[2]), lamp: tris(lamp), head: tris(head) },
  };
}

let propsP: Promise<PropKit | null> | null = null;
export function loadPropKit() {
  return (propsP ??= loadParts(PROP_PARTS).then((p) => (p ? buildProps(p) : null)));
}
