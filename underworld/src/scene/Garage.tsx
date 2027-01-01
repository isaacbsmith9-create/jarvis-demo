import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { GARAGE_SITE } from '../game/city';
import { GARAGE } from '../game/config';

function doorTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#8d949c';
  g.fillRect(0, 0, 256, 256);
  // roll-up slats
  for (let y = 0; y < 256; y += 16) {
    g.fillStyle = '#a7aeb6';
    g.fillRect(0, y, 256, 9);
    g.fillStyle = '#6d737a';
    g.fillRect(0, y + 13, 256, 3);
  }
  g.fillStyle = '#50565c';
  g.fillRect(112, 236, 32, 8); // handle
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0e2a4a';
  g.fillRect(0, 0, 512, 96);
  g.strokeStyle = '#4aa8ff';
  g.lineWidth = 6;
  g.strokeRect(6, 6, 500, 84);
  g.fillStyle = '#ffffff';
  g.font = '800 44px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(GARAGE.name.toUpperCase(), 256, 40);
  g.fillStyle = '#8fd0ff';
  g.font = '700 20px system-ui, sans-serif';
  g.fillText('RESPRAY · STORAGE · PARTS', 256, 74);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Aurelio Auto: roll-up door on the building face, a painted bay at the curb. */
export function Garage() {
  const { nx, nz, doorX, doorZ, bayX, bayZ } = GARAGE_SITE;
  const yaw = Math.atan2(nx, nz);
  const door = useMemo(doorTexture, []);
  const sign = useMemo(signTexture, []);
  const bay = useRef<THREE.MeshBasicMaterial>(null!);
  useFrame(({ clock }) => {
    bay.current.opacity = 0.35 + Math.sin(clock.elapsedTime * 2.5) * 0.12;
  });
  return (
    <group>
      <group position={[doorX + nx * 0.12, 0, doorZ + nz * 0.12]} rotation-y={yaw}>
        {/* frame */}
        <mesh position={[0, 2.35, -0.04]} castShadow>
          <boxGeometry args={[7, 4.9, 0.18]} />
          <meshStandardMaterial color="#2b3038" roughness={0.7} />
        </mesh>
        <mesh position={[0, 2.05, 0.07]}>
          <planeGeometry args={[6, 3.9]} />
          <meshStandardMaterial map={door} roughness={0.6} metalness={0.4} />
        </mesh>
        <mesh position={[0, 4.55, 0.1]}>
          <planeGeometry args={[5.4, 1.0]} />
          <meshBasicMaterial map={sign} toneMapped={false} />
        </mesh>
      </group>
      {/* painted bay in the parking lane */}
      <mesh position={[bayX, 0.2, bayZ]} rotation={[-Math.PI / 2, 0, yaw - Math.PI / 2]}>
        <planeGeometry args={[2.8, 6.2]} />
        <meshBasicMaterial ref={bay} color="#4aa8ff" transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
