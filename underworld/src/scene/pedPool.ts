// Close-up people: the nearest peds get a full kitbashed character (skinned,
// animated with the pack's clips, posed by hand for hold-ups, cowering and
// fist-fights). Everyone further off stays on the light instanced figures in
// Peds.tsx. Rigs are pooled per look and reused as peds come and go.

import * as THREE from 'three';
import type { Ped } from '../game/peds';
import { Parts } from '../kit/kit';
import { aimArm, buildCharacter, Rig } from '../kit/characters';
import { lookOf } from '../kit/people';

const TOUCH = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
/** how many peds get a full character at once */
export const NEAR_PEDS = TOUCH ? 14 : 30;
/** never further than this */
const NEAR_RANGE = 55;
/** building a rig costs a few ms: at most this many new ones per frame */
const BUILDS_PER_FRAME = 2;

interface Slot {
  rig: Rig;
  key: string;
  ped: number; // ped id, -1 when free
  punchWas: number;
  fightWas: boolean;
}

export class PedPool {
  group = new THREE.Group();
  private slots: Slot[] = [];
  private byPed = new Map<number, Slot>();
  /** ped ids drawn as full characters this frame (the instanced figures skip them) */
  shown = new Set<number>();

  constructor(private parts: Parts) {}

  update(peds: Ped[], cam: THREE.Vector3, dt: number, time: number) {
    // nearest living peds within range
    const cand: [number, Ped][] = [];
    for (const p of peds) {
      if (p.state === 'gone') continue;
      const d = (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2;
      if (d < NEAR_RANGE * NEAR_RANGE) cand.push([d, p]);
    }
    cand.sort((a, b) => a[0] - b[0]);
    const want = new Set(cand.slice(0, NEAR_PEDS).map(([, p]) => p.id));

    // free slots whose ped left the near set
    for (const [id, s] of this.byPed) {
      if (!want.has(id)) {
        s.ped = -1;
        s.rig.root.visible = false;
        this.byPed.delete(id);
      }
    }
    this.shown.clear();
    let builds = 0;
    for (const [, p] of cand.slice(0, NEAR_PEDS)) {
      let s = this.byPed.get(p.id);
      if (!s) {
        const [key, look] = lookOf(p);
        s = this.slots.find((x) => x.ped < 0 && x.key === key);
        if (!s) {
          if (builds >= BUILDS_PER_FRAME) continue; // stays on the light figure this frame
          builds++;
          s = { rig: buildCharacter(this.parts, look), key, ped: -1, punchWas: 0, fightWas: false };
          this.slots.push(s);
          this.group.add(s.rig.root);
        }
        s.ped = p.id;
        s.punchWas = 0;
        s.fightWas = false;
        s.rig.current = '';
        this.byPed.set(p.id, s);
      }
      this.pose(s, p, dt, time);
      this.shown.add(p.id);
    }
  }

  private pose(s: Slot, p: Ped, dt: number, time: number) {
    const r = s.rig;
    r.root.visible = true;
    r.root.position.set(p.x, 0.18, p.z);
    r.root.rotation.set(0, p.heading, 0);
    r.root.scale.setScalar(p.scale);

    const punchStart = p.punchT > 0 && s.punchWas <= 0;
    s.punchWas = p.punchT;
    const hitting = p.state === 'fight' && p.t < 0.4;
    const fightStart = hitting && !s.fightWas;
    s.fightWas = hitting;

    switch (p.state) {
      case 'down':
        r.play('die', 0.12, 1.3);
        break;
      case 'cower':
        r.play('crouch', 0.2);
        break;
      case 'holdup':
      case 'guard':
        r.play('idle', 0.25);
        break;
      case 'attack':
      case 'fight':
        if (punchStart || fightStart) {
          r.current = '';
          r.play('attack-melee-right', 0.05, 2);
        } else if (r.current !== 'attack-melee-right' || !r.actions['attack-melee-right'].isRunning()) {
          if (p.gait > 0.1) r.play(p.gait > 1.3 ? 'sprint' : 'walk', 0.2, Math.max(0.7, p.gait));
          else r.play('idle', 0.2);
        }
        break;
      default:
        if (p.gait < 0.05) r.play('idle', 0.3);
        else if (p.gait > 1.3 || p.state === 'flee') r.play('sprint', 0.2, Math.max(0.8, p.gait * 0.75));
        else r.play('walk', 0.2, Math.max(0.6, p.gait));
    }
    r.mixer.update(dt);

    // hand-posed arms over the clip
    if (p.state === 'holdup') {
      const shake = Math.sin(time * 30 + p.id) * 0.05;
      aimArm(r, 'left', 2.85 + shake, 0.35);
      aimArm(r, 'right', 2.85 - shake, 0.35);
    } else if (p.state === 'cower') {
      // arms over the head
      aimArm(r, 'left', 2.3, -0.35);
      aimArm(r, 'right', 2.3, -0.35);
    } else if (p.state === 'guard') {
      // arms folded across the chest
      aimArm(r, 'left', 1.35, -0.75);
      aimArm(r, 'right', 1.2, -0.75);
    } else if ((p.state === 'attack' || p.state === 'fight') && r.current !== 'attack-melee-right') {
      // fists up
      aimArm(r, 'left', 1.5, -0.3);
      aimArm(r, 'right', 1.3, -0.25);
    }
  }
}
