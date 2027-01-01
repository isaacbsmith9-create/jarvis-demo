// Lab entries for each kitbashed model (dev only).
import * as THREE from 'three';
import { loadParts } from '../kit/kit';
import { buildCharacter, CHARACTER_PARTS, Look, PLAYER_LOOK } from '../kit/characters';
import { registerLab } from './Lab';

function charLab(look: Look, clip = new URLSearchParams(location.search).get('clip') ?? 'walk') {
  return async () => {
    const parts = (await loadParts(CHARACTER_PARTS))!;
    const rig = buildCharacter(parts, look);
    rig.play(clip, 0);
    (window as unknown as { __rig: unknown }).__rig = rig;
    const g = rig.root as THREE.Object3D & { userData: { tick?: (dt: number) => void } };
    g.userData.tick = (dt) => rig.mixer.update(dt);
    return g;
  };
}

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
      const im = new THREE.InstancedMesh(v.geo, kit.bodyMat, 1);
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
