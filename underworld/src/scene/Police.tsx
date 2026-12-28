import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MAX_UNITS } from '../game/police';
import { world } from '../game/world';
import { CAR, carGeometries } from './carModel';

function PoliceCar({ index }: { index: number }) {
  const g = useRef<THREE.Group>(null!);
  const red = useRef<THREE.MeshStandardMaterial>(null!);
  const blue = useRef<THREE.MeshStandardMaterial>(null!);
  const glow = useRef<THREE.MeshBasicMaterial>(null!);
  const geo = useMemo(() => carGeometries(), []);

  useFrame(({ clock }) => {
    const u = world.police[index];
    g.current.visible = !!u;
    if (!u) return;
    g.current.position.set(u.pos.x, 0, u.pos.z);
    g.current.rotation.y = u.heading;
    const chasing = u.mode === 'chase';
    const on = Math.sin(clock.elapsedTime * 14 + index) > 0;
    red.current.emissiveIntensity = chasing ? (on ? 6 : 0.2) : 0.1;
    blue.current.emissiveIntensity = chasing ? (on ? 0.2 : 6) : 0.1;
    glow.current.opacity = chasing ? 0.28 : 0;
    glow.current.color.set(on ? '#ff2a2a' : '#2a5bff');
  });

  return (
    <group ref={g} visible={false}>
      <mesh geometry={geo.body} castShadow receiveShadow>
        <meshStandardMaterial color="#f4f5f7" metalness={0.5} roughness={0.3} />
      </mesh>
      {/* black-and-white doors */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (CAR.width / 2 + 0.005), 0.62, -0.1]}>
          <boxGeometry args={[0.02, 0.5, 2.3]} />
          <meshStandardMaterial color="#121418" metalness={0.5} roughness={0.35} />
        </mesh>
      ))}
      <mesh geometry={geo.cabin} castShadow>
        <meshStandardMaterial color="#1c2733" metalness={0.9} roughness={0.08} />
      </mesh>
      <mesh geometry={geo.lights}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      {geo.wheelOffsets.map(([x, y, z], i) => (
        <mesh key={i} geometry={geo.wheel} position={[x, y, z]}>
          <meshStandardMaterial color="#17181b" roughness={0.8} />
        </mesh>
      ))}
      {/* light bar */}
      <mesh position={[-0.38, 1.55, -0.25]}>
        <boxGeometry args={[0.66, 0.16, 0.32]} />
        <meshStandardMaterial ref={red} color="#ff3030" emissive="#ff0000" toneMapped={false} />
      </mesh>
      <mesh position={[0.38, 1.55, -0.25]}>
        <boxGeometry args={[0.66, 0.16, 0.32]} />
        <meshStandardMaterial ref={blue} color="#3060ff" emissive="#1040ff" toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.04}>
        <circleGeometry args={[4.5, 24]} />
        <meshBasicMaterial ref={glow} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </group>
  );
}

export function Police() {
  return (
    <>
      {Array.from({ length: MAX_UNITS }).map((_, i) => (
        <PoliceCar key={i} index={i} />
      ))}
    </>
  );
}
