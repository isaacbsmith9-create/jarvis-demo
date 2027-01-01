// Characters kitbashed from Kenney Mini Characters: a body from one figure,
// a head from another, re-proportioned bone by bone (longer legs, smaller
// head: grown-ups, not minis), plus rigid extras hung on bones. Limbs stay
// separate bones, so the pack's animations drive walking, aiming and
// punching, and the game can still pose arms by hand.

import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { bake, Part, PartList, Parts } from './kit';

export type BoneName = 'root' | 'torso' | 'head' | 'arm-left' | 'arm-right' | 'leg-left' | 'leg-right';

export interface Extra {
  /** a kit part, or a small code-made detail */
  part?: string;
  make?: () => THREE.Object3D;
  bone: BoneName;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: number | [number, number, number];
  /** name so the game can show/hide it (e.g. the pistol) */
  id?: string;
  /** multiply the part's palette colour (e.g. a plastic toy blaster -> gunmetal) */
  tint?: string;
}

export interface Look {
  body: string;
  head: string;
  /** target standing height in metres */
  height: number;
  legs?: number; // leg length factor
  torso?: [number, number, number];
  arms?: number;
  head_?: number; // head size factor
  extras?: Extra[];
}

export interface Rig {
  root: THREE.Group; // place + rotate this
  model: THREE.Object3D; // skinned model (mixer root)
  bones: Record<BoneName, THREE.Bone>;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  extras: Record<string, THREE.Object3D>;
  current: string;
  /** cross-fade to a clip (no-op if already playing) */
  play: (name: string, fade?: number, speed?: number) => void;
}

/** Every character part the game's looks use (animations live in male-a). */
export const CHARACTER_PARTS: PartList = [
  ['characters', 'character-male-a'],
  ['characters', 'character-male-b'],
  ['characters', 'character-male-d'],
  ['characters', 'character-male-e'],
  ['characters', 'character-male-f'],
  ['characters', 'character-male-g'],
  ['characters', 'character-female-a'],
  ['characters', 'character-female-b'],
  ['characters', 'character-female-c'],
  ['characters', 'character-female-d'],
  ['characters', 'character-female-e'],
  ['characters', 'character-raider'],
  ['characters', 'character-worker'],
  ['characters', 'aid-sunglasses'],
  ['characters', 'aid-glasses'],
  ['characters', 'weapon-shooter'],
  ['characters', 'item-luggage'],
  ['characters', 'item-luggage-upright'],
];

const RAW_HIP = 0.176; // leg bone height in the pack's rig

/** Rigid prop from a part, baked to one mesh so it's a single draw call. */
function rigid(p: Part) {
  const geos = bake(p.scene);
  const mat = (p.scene.getObjectByProperty('isMesh', true) as THREE.Mesh).material as THREE.Material;
  const g = geos.length === 1 ? geos[0] : mergeAll(geos);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  return m;
}

function mergeAll(geos: THREE.BufferGeometry[]) {
  // tiny local merge to avoid importing BufferGeometryUtils for 2-3 pieces
  let count = 0;
  for (const g of geos) count += g.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const key of ['position', 'normal', 'uv'] as const) {
    const size = key === 'uv' ? 2 : 3;
    const arr = new Float32Array(count * size);
    let o = 0;
    for (const g of geos) {
      arr.set((g.attributes[key] as THREE.BufferAttribute).array as Float32Array, o);
      o += g.attributes.position.count * size;
    }
    out.setAttribute(key, new THREE.BufferAttribute(arr, size));
  }
  return out;
}

export function buildCharacter(parts: Parts, look: Look): Rig {
  const body = parts[look.body];
  const head = parts[look.head];
  const anims = parts['character-male-a'].animations;

  const model = cloneSkinned(body.scene);
  const bones = {} as Record<BoneName, THREE.Bone>;
  model.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[o.name as BoneName] = o as THREE.Bone;
  });

  // ---- head swap: the other figure's head mesh, rebound to this skeleton ----
  if (look.head !== look.body) {
    const own = model.getObjectByName('head-mesh');
    own?.parent?.remove(own);
    const donor = cloneSkinned(head.scene).getObjectByName('head-mesh') as THREE.SkinnedMesh;
    const skel = new THREE.Skeleton(
      donor.skeleton.bones.map((b) => bones[b.name as BoneName]),
      donor.skeleton.boneInverses,
    );
    donor.bind(skel, donor.bindMatrix);
    model.add(donor);
  }
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh) {
      m.castShadow = true;
      m.frustumCulled = false; // bounds come from the bind pose; animated limbs leave them
    }
  });

  // ---- proportions ----
  const legs = look.legs ?? 2.0;
  const torso = look.torso ?? [1.05, 1.1, 1.0];
  bones['leg-left'].scale.set(1.08, legs, 1.08);
  bones['leg-right'].scale.set(1.08, legs, 1.08);
  bones.torso.scale.set(...torso);
  const arms = look.arms ?? 1.2;
  bones['arm-left'].scale.set(0.88, arms, 0.88);
  bones['arm-right'].scale.set(0.88, arms, 0.88);
  const hs = (look.head_ ?? 0.5) / torso[1];
  bones.head.scale.set(hs * (torso[1] / torso[0]), hs, hs * (torso[1] / torso[2]));

  // measure the re-proportioned figure and scale it to the asked height
  const lift = RAW_HIP * (legs - 1); // longer legs push the feet under the floor
  model.position.y = lift;
  model.updateMatrixWorld(true);
  const box = new THREE.Box3();
  model.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh) return;
    m.skeleton.update(); // bone scales into the skinning matrices before measuring
    const pos = m.geometry.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      m.getVertexPosition(i, v);
      v.applyMatrix4(m.matrixWorld);
      box.expandByPoint(v);
    }
  });
  const k = look.height / Math.max(0.01, box.max.y - box.min.y);
  const root = new THREE.Group();
  const scaler = new THREE.Group();
  scaler.scale.setScalar(k);
  scaler.position.y = -box.min.y * k;
  scaler.add(model);
  root.add(scaler);

  // ---- extras on bones ----
  const extras: Record<string, THREE.Object3D> = {};
  for (const e of look.extras ?? []) {
    const m: THREE.Object3D = e.make ? e.make() : rigid(parts[e.part!]);
    const mesh = m as THREE.Mesh;
    if (e.tint && mesh.isMesh) {
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mat.color.set(e.tint);
      mat.metalness = 0.55;
      mat.roughness = 0.4;
      mesh.material = mat;
    }
    if (e.rot) m.rotation.set(...e.rot);
    if (e.scale !== undefined) typeof e.scale === 'number' ? m.scale.setScalar(e.scale) : m.scale.set(...e.scale);
    // a socket on the bone that undoes the bone chain's *uneven* stretch, so a
    // pistol on a long arm stays pistol-shaped but still sits at the hand
    const cum = new THREE.Vector3(1, 1, 1);
    for (let b: THREE.Object3D | null = bones[e.bone]; b && b !== model; b = b.parent) cum.multiply(b.scale);
    const even = Math.cbrt(cum.x * cum.y * cum.z);
    const socket = new THREE.Group();
    socket.scale.set(even / cum.x, even / cum.y, even / cum.z);
    if (e.pos) socket.position.set(...e.pos);
    socket.add(m);
    bones[e.bone].add(socket);
    if (e.id) extras[e.id] = socket;
  }

  const mixer = new THREE.AnimationMixer(model);
  const actions: Record<string, THREE.AnimationAction> = {};
  for (const clip of anims) actions[clip.name] = mixer.clipAction(clip);
  for (const name of ['die', 'attack-melee-right', 'holding-right-shoot', 'pick-up', 'interact-right']) {
    const a = actions[name];
    if (a) {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
  }
  const rig: Rig = {
    root, model, bones, mixer, actions, extras, current: '',
    play(name, fade = 0.18, speed = 1) {
      const next = actions[name];
      if (!next) return;
      next.timeScale = speed;
      if (rig.current === name) return;
      const prev = actions[rig.current];
      next.reset().setEffectiveWeight(1).fadeIn(fade).play();
      prev?.fadeOut(fade);
      rig.current = name;
    },
  };
  rig.play('idle', 0);
  return rig;
}

// ---------------- hand posing ----------------

const qa = new THREE.Quaternion();
const qb = new THREE.Quaternion();
const ZA = new THREE.Vector3(0, 0, 1);
const XA = new THREE.Vector3(1, 0, 0);
/**
 * Point an arm (the pack's arms rest straight out sideways).
 * pitch: 0 = hanging down, PI/2 = straight ahead, PI = straight up.
 * spread: + swings it out to the side, - across the chest.
 */
export function aimArm(rig: Rig, side: 'left' | 'right', pitch: number, spread = 0) {
  const s = side === 'left' ? 1 : -1; // the arm's outward axis is +x (left) / -x (right)
  const b = rig.bones[side === 'left' ? 'arm-left' : 'arm-right'];
  // hang it down, swing it forward/up, then out/in
  b.quaternion
    .setFromAxisAngle(ZA, s * spread)
    .multiply(qa.setFromAxisAngle(XA, -pitch))
    .multiply(qb.setFromAxisAngle(ZA, -s * Math.PI / 2));
}

/** Pistol in the right hand: barrel along the arm, grip down when the arm points ahead. */
const GUN_ROT = (() => {
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0));
  const e = new THREE.Euler().setFromRotationMatrix(m);
  return [e.x, e.y, e.z] as [number, number, number];
})();

// ---------------- looks ----------------

const gold = () => new THREE.MeshStandardMaterial({ color: '#e7b74a', metalness: 0.9, roughness: 0.28 });

/** thin gold chain hanging over the tie */
function chain() {
  const m = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.008, 4, 14, Math.PI), gold());
  m.rotation.set(Math.PI * 0.55, 0, Math.PI);
  return m;
}
/** chunky watch on the left wrist */
function watch() {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 0.075), gold());
  const face = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.01), new THREE.MeshStandardMaterial({ color: '#1b2a3a', metalness: 0.6, roughness: 0.2 }));
  face.position.z = 0.042;
  g.add(band, face);
  return g;
}

export const GLASSES: Extra = { part: 'aid-sunglasses', bone: 'head', pos: [0, 0.12, 0.2] };

/** The player: a dark suit under a casual head, shades, a chain and (when armed) a pistol. */
export const PLAYER_LOOK: Look = {
  body: 'character-male-d',
  head: 'character-male-f',
  height: 1.86,
  legs: 2.1,
  torso: [1.1, 1.12, 1.02],
  head_: 0.48,
  extras: [
    GLASSES,
    { make: chain, bone: 'torso', pos: [0, 0.115, 0.1] },
    { make: watch, bone: 'arm-left', pos: [0.2, 0, 0], rot: [0, 0, Math.PI / 2] },
    { part: 'weapon-shooter', bone: 'arm-right', pos: [-0.27, 0, 0], rot: GUN_ROT, scale: 0.6, id: 'gun', tint: '#3a3d44' },
  ],
};
