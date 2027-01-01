// Pedestrian and crew looks: every one mixes a body from one Mini Characters
// figure with a head from another, then adds props per kind. Picked per ped
// from its kind and look indices, so a ped keeps one look for life.

import * as THREE from 'three';
import type { Ped } from '../game/peds';
import { Extra, GLASSES, Look } from './characters';

const READERS: Extra = { part: 'aid-glasses', bone: 'head', pos: [0, 0.12, 0.2] };
/** tourist's roller bag in the left hand */
// (the pack's arms rest pointing sideways: a hand is ~0.27 out along the arm's x axis,
// and rot z = +-PI/2 stands an item upright when that arm hangs down)
const ROLLER: Extra = { part: 'item-luggage-upright', bone: 'arm-left', pos: [0.3, 0, 0.02], rot: [0, 0, Math.PI / 2], scale: 0.55 };
/** the pack's suitcase shrunk to a briefcase, dark leather */
const BRIEFCASE: Extra = { part: 'item-luggage', bone: 'arm-right', pos: [-0.3, 0, 0], rot: [0, 0, -Math.PI / 2], scale: [0.34, 0.42, 0.5], tint: '#4a2e1c' };
/** the crew's colour: a teal band on the left arm */
const ARMBAND: Extra = {
  bone: 'arm-left',
  pos: [0.08, 0, 0],
  rot: [0, 0, Math.PI / 2],
  make: () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.04, 0.115), new THREE.MeshStandardMaterial({ color: '#14b3aa', roughness: 0.7 }));
    m.castShadow = true;
    return m;
  },
};
/** a little silver chain for tough guys */
const DOG_TAG: Extra = {
  bone: 'torso',
  pos: [0, 0.11, 0.1],
  make: () => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.007, 4, 12, Math.PI), new THREE.MeshStandardMaterial({ color: '#c9ced6', metalness: 0.9, roughness: 0.3 }));
    m.rotation.set(Math.PI * 0.55, 0, Math.PI);
    return m;
  },
};

const L = (body: string, head: string, height: number, extras: Extra[] = [], more: Partial<Look> = {}): Look => ({
  body: `character-${body}`,
  head: `character-${head}`,
  height,
  extras,
  ...more,
});

export const PED_LOOKS: Record<Ped['kind'], Look[]> = {
  local: [
    L('male-a', 'male-b', 1.78),
    L('female-a', 'female-c', 1.66),
    L('male-b', 'male-e', 1.76, [READERS]),
    L('female-c', 'female-e', 1.68),
    L('male-f', 'male-a', 1.8),
  ],
  tourist: [
    L('female-b', 'female-d', 1.66, [GLASSES, ROLLER]),
    L('male-e', 'male-f', 1.78, [GLASSES]),
    L('female-d', 'female-b', 1.68, [GLASSES]),
    L('male-a', 'male-e', 1.8, [GLASSES, ROLLER]),
  ],
  rich: [
    L('male-d', 'male-b', 1.82, [BRIEFCASE]),
    L('female-e', 'female-a', 1.7, [GLASSES, BRIEFCASE]),
    L('male-d', 'male-e', 1.8, [READERS, BRIEFCASE]),
  ],
  tough: [
    L('male-g', 'male-b', 1.88, [DOG_TAG], { torso: [1.16, 1.12, 1.08] }),
    L('worker', 'male-g', 1.86, [], { torso: [1.14, 1.1, 1.06] }),
  ],
  gang: [
    L('male-g', 'raider', 1.86, [ARMBAND, GLASSES], { torso: [1.14, 1.1, 1.06] }),
    L('worker', 'raider', 1.84, [ARMBAND], { torso: [1.12, 1.1, 1.04] }),
    L('male-a', 'raider', 1.82, [ARMBAND, DOG_TAG]),
  ],
};

/** Stable look for a ped: [key into the rig pools, look]. */
export function lookOf(p: Ped): [string, Look] {
  const list = PED_LOOKS[p.kind] ?? PED_LOOKS.local;
  const i = (p.shirt * 3 + p.pants + p.skin) % list.length;
  return [`${p.kind}:${i}`, list[i]];
}

/** The dealer: a worker's body in shades with a tough guy's head. */
export const DEALER_LOOK: Look = L('worker', 'male-b', 1.84, [GLASSES, DOG_TAG]);
