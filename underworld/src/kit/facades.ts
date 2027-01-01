// Building details kitbashed from Kenney City Kit (Commercial) and Modular
// Buildings parts, instanced across the district:
// - awnings over shopfront bays, stretched to bay width and tinted per street
// - wall-mounted AC units hung under upper-floor windows
// - rooftop AC units and vent plates, scaled up from the modular kit
// Placement is seeded, so the city looks the same every visit.

import * as THREE from 'three';
import { bake, loadParts, merge, palette, PartList, xf } from './kit';

export const FACADE_PARTS: PartList = [
  ['commercial', 'detail-awning-wide'],
  ['modular', 'detail-ac-a'],
  ['modular', 'detail-ac-b'],
  ['modular', 'roof-flat-detail-a'],
];

export interface FacadeKit {
  /** each piece is modelled facing +z with its back on the wall at z = 0 */
  awning: THREE.BufferGeometry;
  wallAc: THREE.BufferGeometry;
  roofAc: THREE.BufferGeometry;
  vent: THREE.BufferGeometry;
  commercialMat: THREE.MeshStandardMaterial;
  modularMat: THREE.MeshStandardMaterial;
}

let p: Promise<FacadeKit | null> | null = null;
export function loadFacadeKit() {
  return (p ??= loadParts(FACADE_PARTS).then(async (parts) => {
    if (!parts) return null;
    const [ct, mt] = await Promise.all([palette('commercial'), palette('modular')]);
    const g = (name: string, m: THREE.Matrix4) => {
      const out = merge(bake(parts[name].scene, m));
      out.computeVertexNormals();
      return out;
    };
    return {
      // 0.8 x 0.4 kit awning -> a 4 m x 1.1 m canopy reaching 1.2 m out
      awning: g('detail-awning-wide', xf([0, 0, -0.1 * 8], [0, 0, 0], [5, 2.8, 8])),
      // window unit: 1.1 m wide, sticking 0.45 m out of the wall
      wallAc: g('detail-ac-b', xf([0, 0, 0.05 * 3.4], [0, 0, 0], [3.4, 3.4, 3.4])),
      roofAc: g('detail-ac-a', xf([0, 0, 0], [0, 0, 0], [6.5, 7, 6.5])),
      vent: g('roof-flat-detail-a', xf([0, 0, 0], [0, 0, 0], [3.2, 2.2, 3.2])),
      commercialMat: new THREE.MeshStandardMaterial({ map: ct, roughness: 0.75 }),
      modularMat: new THREE.MeshStandardMaterial({ map: mt, roughness: 0.6, metalness: 0.15 }),
    };
  }));
}
