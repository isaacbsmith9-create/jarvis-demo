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
