// Dev-only model lab: /?lab=<name> shows one kitbashed model on a grid with
// a height pole, the old code-built model beside it, and its animations.
import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Atmosphere } from '../scene/Atmosphere';

export type LabEntry = { build: () => Promise<THREE.Object3D & { userData: { tick?: (dt: number) => void } }>; ref?: () => THREE.Object3D };
const entries: Record<string, LabEntry> = {};
export function registerLab(name: string, e: LabEntry) {
  entries[name] = e;
}

function Stage({ name }: { name: string }) {
  const [obj, setObj] = useState<THREE.Object3D | null>(null);
  const { camera, scene } = useThree();
  const t = useRef(0);
  useEffect(() => {
    entries[name]?.build().then(setObj);
  }, [name]);
  useFrame((_, dt) => {
    t.current += dt;
    const p = new URLSearchParams(location.search);
    const yaw = Number(p.get('yaw') ?? 0.6);
    const dist = Number(p.get('dist') ?? 5);
    const h = Number(p.get('h') ?? 1.6);
    camera.position.set(Math.sin(yaw) * dist, h + dist * 0.25, Math.cos(yaw) * dist);
    camera.lookAt(0, h * 0.6, 0);
    obj?.userData.tick?.(dt);
    void scene;
  });
  const ref = entries[name]?.ref?.();
  return (
    <>
      {obj && <primitive object={obj} />}
      {ref && <primitive object={ref} position={[-2.6, 0, 0]} />}
      {/* 1 m checker pole */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[1.8, i + 0.5, 0]}>
          <boxGeometry args={[0.1, 1, 0.1]} />
          <meshStandardMaterial color={i % 2 ? '#222' : '#eee'} />
        </mesh>
      ))}
      {/* +z arrow: models should face it */}
      <mesh position={[0, 0.02, 1.6]} rotation-x={-Math.PI / 2}>
        <coneGeometry args={[0.25, 0.6, 3]} />
        <meshBasicMaterial color="#ff5533" />
      </mesh>
      <gridHelper args={[20, 20, '#555', '#888']} />
      <mesh rotation-x={-Math.PI / 2} position-y={-0.01} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#cfc8bb" />
      </mesh>
    </>
  );
}

export function Lab({ name }: { name: string }) {
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <Canvas shadows camera={{ fov: 45 }}>
        <Atmosphere />
        <Stage name={name} />
      </Canvas>
      <div style={{ position: 'fixed', top: 8, left: 8, color: '#000', font: '14px sans-serif' }}>lab: {name}</div>
    </div>
  );
}
