// Lab entries for each kitbashed model (dev only).
import * as THREE from 'three';
import { loadParts } from '../kit/kit';
import { aimArm, buildCharacter, CHARACTER_PARTS, Look, PLAYER_LOOK } from '../kit/characters';
import { registerLab } from './Lab';

function charLab(look: Look, clip = new URLSearchParams(location.search).get('clip') ?? 'walk') {
  return async () => {
    const parts = (await loadParts(CHARACTER_PARTS))!;
    const rig = buildCharacter(parts, look);
    rig.play(clip, 0);
    const pose = new URLSearchParams(location.search).get('pose');
    if (rig.extras.gun) rig.extras.gun.visible = pose === 'aim';
    g0tick = pose === 'aim' ? () => aimArm(rig, 'right', 1.52, -0.08) : null;
    (window as unknown as { __rig: unknown }).__rig = rig;
    const g = rig.root as THREE.Object3D & { userData: { tick?: (dt: number) => void } };
    const t = g0tick;
    g.userData.tick = (dt) => {
      rig.mixer.update(dt);
      t?.();
    };
    return g;
  };
}
let g0tick: (() => void) | null = null;

registerLab('player', { build: charLab(PLAYER_LOOK) });

// ---- cars: the whole line-up in a row, painted, wheels spinning ----
import { buildCars, CAR_PARTS } from '../kit/cars';
import { CAR, carGeometries, PAINT } from '../scene/carModel';

registerLab('cars', {
  build: async () => {
    const kit = await buildCars((await loadParts(CAR_PARTS))!);
    const g = new THREE.Group() as THREE.Group & { userData: { tick?: (dt: number) => void } };
    const all = [...kit.variants, kit.police];
    const wheels: THREE.Mesh[] = [];
    all.forEach((v, i) => {
      const x = (i - all.length / 2) * 2.5;
      const lod = new URLSearchParams(location.search).has('lod');
      const im = new THREE.InstancedMesh(lod ? v.lod : v.geo, kit.bodyMat, 1);
      im.setMatrixAt(0, new THREE.Matrix4());
      if (i < kit.variants.length) im.setColorAt(0, new THREE.Color(v.fixedPaint ?? PAINT[(i * 5 + 1) % PAINT.length]));
      im.castShadow = true;
      const car = new THREE.Group();
      car.position.x = x;
      car.add(im);
      for (const w of v.wheels) {
        const m = new THREE.Mesh(v.wheelGeo, kit.wheelMat);
        m.position.set(...w.pos);
        if (w.right) m.rotation.y = Math.PI;
        m.castShadow = true;
        car.add(m);
        wheels.push(m);
      }
      g.add(car);
      console.log('car', i, 'tris', Math.round(v.tris), 'dims', v.dims.L, v.dims.W, v.dims.H, 'wheelR', v.wheelR.toFixed(2));
    });
    // the old code-built car for scale
    const old = carGeometries();
    const ref = new THREE.Mesh(old.body, new THREE.MeshStandardMaterial({ color: '#888' }));
    ref.position.set(-((all.length / 2) + 1) * 2.5, 0, 0);
    g.add(ref);
    void CAR;
    g.userData.tick = (dt) => wheels.forEach((w) => (w.rotation.x += dt * 2 * (w.rotation.y ? -1 : 1)));
    return g;
  },
});

// ---- people: every ped look in a row; ?pose=holdup|cower|guard|fists ----
import { PED_LOOKS, DEALER_LOOK } from '../kit/people';
registerLab('peds', {
  build: async () => {
    const parts = (await loadParts(CHARACTER_PARTS))!;
    const q = new URLSearchParams(location.search);
    const clip = q.get('clip') ?? 'idle';
    const pose = q.get('pose');
    const all = [...Object.values(PED_LOOKS).flat(), DEALER_LOOK];
    const only = q.get('only');
    const looks = only ? only.split(',').map((i) => all[+i]) : all;
    const g = new THREE.Group() as THREE.Group & { userData: { tick?: (dt: number) => void } };
    const rigs = looks.map((l, i) => {
      const r = buildCharacter(parts, l);
      r.root.position.x = (i - (looks.length - 1) / 2) * 1.1;
      r.play(clip, 0);
      g.add(r.root);
      return r;
    });
    g.userData.tick = (dt) =>
      rigs.forEach((r) => {
        r.mixer.update(dt);
        const P: Record<string, [number, number, number, number]> = {
          holdup: [2.85, 0.35, 2.85, 0.35], cower: [2.3, -0.35, 2.3, -0.35], guard: [1.35, -0.75, 1.2, -0.75], fists: [1.5, -0.3, 1.3, -0.25], aim: [0, 0, 1.52, -0.08],
        };
        const a = pose && P[pose];
        if (a) {
          if (pose !== 'aim') aimArm(r, 'left', a[0], a[1]);
          aimArm(r, 'right', a[2], a[3]);
        }
      });
    return g;
  },
});

// ---- props: three palms, a lamp, a signal head ----
import { loadPropKit } from '../kit/props';
registerLab('props', {
  build: async () => {
    const k = (await loadPropKit())!;
    const g = new THREE.Group() as THREE.Group & { userData: { tick?: (dt: number) => void } };
    k.palms.forEach((p, i) => {
      const m = new THREE.Mesh(p, k.palmMat);
      m.position.x = -6 + i * 3;
      m.castShadow = true;
      g.add(m);
    });
    const lamp = new THREE.Mesh(k.lamp, k.roadsMat);
    lamp.position.x = 3.5;
    lamp.castShadow = true;
    const head = new THREE.Mesh(k.signalHead, k.roadsMat);
    head.position.set(6.5, 5.9, 0);
    g.add(lamp, head);
    console.log('tris', JSON.stringify(k.tris));
    return g;
  },
});
