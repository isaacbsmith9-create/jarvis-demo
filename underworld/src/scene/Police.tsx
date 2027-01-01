import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MAX_UNITS } from '../game/police';
import { world } from '../game/world';
import { CAR, carGeometries } from './carModel';
import { useLoaded } from '../kit/kit';
import { CarKit, loadCarKit } from '../kit/cars';

/** where the kit cruiser's roof light bar is (its highest, centred vertices) */
function barBox(kit: CarKit) {
  const pos = kit.police.geo.attributes.position;
  const H = kit.police.dims.H;
  const b = new THREE.Box3();
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > H * 0.9 && Math.abs(pos.getX(i)) < 0.7) b.expandByPoint(new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)));
  return b;
}

function PoliceCar({ index, kit }: { index: number; kit: CarKit | null }) {
  const g = useRef<THREE.Group>(null!);
  const red = useRef<THREE.MeshStandardMaterial>(null!);
  const blue = useRef<THREE.MeshStandardMaterial>(null!);
  const glow = useRef<THREE.MeshBasicMaterial>(null!);
  const geo = useMemo(() => carGeometries(), []);
  const bar = useMemo(() => (kit ? barBox(kit) : null), [kit]);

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

  // flashing halves of the light bar, over the kit bar or on the old roof
  const barY = bar ? bar.max.y - 0.05 : 1.55;
  const barZ = bar ? (bar.min.z + bar.max.z) / 2 : -0.25;
  const halfW = bar ? Math.max(0.3, (bar.max.x - bar.min.x) / 2) : 0.7;
  const bars = (
    <>
      <mesh position={[-halfW / 2, barY, barZ]}>
        <boxGeometry args={[halfW * 0.96, 0.14, bar ? Math.max(0.24, bar.max.z - bar.min.z) + 0.02 : 0.32]} />
        <meshStandardMaterial ref={red} color="#ff3030" emissive="#ff0000" toneMapped={false} />
      </mesh>
      <mesh position={[halfW / 2, barY, barZ]}>
        <boxGeometry args={[halfW * 0.96, 0.14, bar ? Math.max(0.24, bar.max.z - bar.min.z) + 0.02 : 0.32]} />
        <meshStandardMaterial ref={blue} color="#3060ff" emissive="#1040ff" toneMapped={false} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.04}>
        <circleGeometry args={[4.5, 24]} />
        <meshBasicMaterial ref={glow} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
    </>
  );
  if (kit) {
    const v = kit.police;
    return (
      <group ref={g} visible={false}>
        <mesh geometry={v.geo} material={kit.bodyMat} castShadow receiveShadow />
        {v.wheels.map((w, i) => (
          <mesh key={i} geometry={v.wheelGeo} material={kit.wheelMat} position={w.pos} rotation-y={w.right ? Math.PI : 0} castShadow />
        ))}
        {bars}
      </group>
    );
  }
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
      {bars}
    </group>
  );
}

export function Police() {
  const kit = useLoaded(loadCarKit);
  return (
    <>
      {Array.from({ length: MAX_UNITS }).map((_, i) => (
        <PoliceCar key={i} index={i} kit={kit} />
      ))}
    </>
  );
}
