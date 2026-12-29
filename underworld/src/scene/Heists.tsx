import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { HeistSite, LAYOUT, STREET, ZONE_RADIUS } from '../game/city';
import { ringTexture } from '../game/textures';
import { crime } from '../game/crime';
import { pedClock } from '../game/peds';
import { Storefront } from './Businesses';

const RED = new THREE.Color('#ff4a4a');
const GREY = new THREE.Color('#8a9099');

function HeistZone({ site }: { site: HeistSite }) {
  const ringMat = useRef<THREE.MeshBasicMaterial>(null!);
  const fill = useRef<THREE.Mesh>(null!);
  const siren = useRef<THREE.MeshStandardMaterial>(null!);
  const ring = ringTexture();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const ready = (crime.readyAt[site.def.id] ?? 0) <= pedClock.now;
    const active = crime.job?.id === site.def.id;
    ringMat.current.color.copy(ready ? RED : GREY);
    ringMat.current.opacity = ready ? 0.7 + 0.3 * Math.sin(t * 3) : 0.35;
    const prog = active ? crime.jobProgress : 0;
    fill.current.visible = prog > 0.001;
    fill.current.scale.setScalar(Math.max(0.001, prog));
    // alarm bell over the door flashes while you're robbing it
    siren.current.emissiveIntensity = active && crime.alarmed ? (Math.sin(t * 16) > 0 ? 5 : 0.2) : 0.15;
  });
  const b = site.building;
  return (
    <group>
      <group position={[site.zx, 0.22, site.zz]}>
        <mesh rotation-x={-Math.PI / 2}>
          <planeGeometry args={[ZONE_RADIUS * 2.2, ZONE_RADIUS * 2.2]} />
          <meshBasicMaterial ref={ringMat} map={ring} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={fill} rotation-x={-Math.PI / 2} position-y={0.01}>
          <circleGeometry args={[ZONE_RADIUS * 0.95, 32]} />
          <meshBasicMaterial color={RED} transparent opacity={0.45} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      <mesh position={[b.x + site.nx * (b.w / 2 + 0.15), 5.6, b.z + site.nz * (b.d / 2 + 0.15)]}>
        <boxGeometry args={[0.5, 0.5, 0.3]} />
        <meshStandardMaterial ref={siren} color="#ff2a2a" emissive="#ff0000" toneMapped={false} />
      </mesh>
    </group>
  );
}

function Atms() {
  const screens = useRef<THREE.MeshStandardMaterial[]>([]);
  useFrame(({ clock }) => {
    STREET.atms.forEach((a, i) => {
      const m = screens.current[i];
      if (!m) return;
      const ready = (crime.readyAt[a.id] ?? 0) <= pedClock.now;
      const active = crime.job?.id === a.id;
      m.emissive.set(!ready ? '#331010' : active ? (Math.sin(clock.elapsedTime * 20) > 0 ? '#ff3030' : '#300000') : '#3fd0ff');
    });
  });
  return (
    <>
      {STREET.atms.map((a, i) => (
        <group key={a.id} position={[a.x, 0.18, a.z]} rotation-y={a.yaw}>
          <mesh position-y={0.85} castShadow receiveShadow>
            <boxGeometry args={[0.8, 1.7, 0.6]} />
            <meshStandardMaterial color="#2c5e8f" metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.95, 0.05]} castShadow>
            <boxGeometry args={[0.9, 0.5, 0.7]} />
            <meshStandardMaterial color="#f2c230" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.25, 0.31]}>
            <planeGeometry args={[0.5, 0.34]} />
            <meshStandardMaterial ref={(m) => { if (m) screens.current[i] = m; }} color="#0b1a24" emissive="#3fd0ff" emissiveIntensity={1.2} />
          </mesh>
          <mesh position={[0, 0.95, 0.33]} rotation-x={-0.5}>
            <boxGeometry args={[0.46, 0.04, 0.2]} />
            <meshStandardMaterial color="#cfd5da" metalness={0.8} roughness={0.3} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export function Heists() {
  const sites = useMemo(() => LAYOUT.heists, []);
  return (
    <>
      {sites.map((s) => (
        <group key={s.def.id}>
          <Storefront site={s} />
          <HeistZone site={s} />
        </group>
      ))}
      <Atms />
    </>
  );
}
