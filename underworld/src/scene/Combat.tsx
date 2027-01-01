import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { combat } from '../game/combat';
import { DEALER_SITE } from '../game/city';
import { ringTexture } from '../game/textures';
import { world } from '../game/world';
import { useLoaded } from '../kit/kit';
import { CarKit, loadCarKit } from '../kit/cars';
import { loadParts } from '../kit/kit';
import { buildCharacter, CHARACTER_PARTS } from '../kit/characters';
import { DEALER_LOOK } from '../kit/people';

let dealerP: Promise<ReturnType<typeof buildCharacter> | null> | null = null;
const loadDealer = () => (dealerP ??= loadParts(CHARACTER_PARTS).then((p) => (p ? buildCharacter(p, DEALER_LOOK) : null)));

/** The dealer's kitbashed work van, painted black (one instance so the paint mask applies). */
function KitVan({ kit }: { kit: CarKit }) {
  const v = kit.variants[6];
  const im = useMemo(() => {
    const m = new THREE.InstancedMesh(v.geo, kit.bodyMat, 1);
    m.setMatrixAt(0, new THREE.Matrix4());
    m.setColorAt(0, new THREE.Color('#121317'));
    m.castShadow = m.receiveShadow = true;
    return m;
  }, [kit, v]);
  return (
    <>
      <primitive object={im} />
      {v.wheels.map((w, i) => (
        <mesh key={i} geometry={v.wheelGeo} material={kit.wheelMat} position={w.pos} rotation-y={w.right ? Math.PI : 0} castShadow />
      ))}
    </>
  );
}

const MAX_TRACERS = 6;

/** Bullet streaks + a muzzle flash; pure visuals read from combat state. */
function Shots() {
  const lines = useRef<THREE.Mesh[]>([]);
  const flash = useRef<THREE.Sprite>(null!);
  const flashTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,250,220,1)');
    grd.addColorStop(0.35, 'rgba(255,190,80,0.9)');
    grd.addColorStop(1, 'rgba(255,120,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);
  const mid = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    for (let i = 0; i < MAX_TRACERS; i++) {
      const m = lines.current[i];
      const t = combat.tracers[i];
      if (!m) continue;
      m.visible = !!t;
      if (!t) continue;
      mid.addVectors(t.from, t.to).multiplyScalar(0.5);
      m.position.copy(mid);
      m.lookAt(t.to);
      m.scale.set(1, 1, t.from.distanceTo(t.to));
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t.age / 0.09);
    }
    const p = world.player;
    const on = p.shotT < 0.05;
    flash.current.visible = on;
    if (on) {
      flash.current.position.set(p.pos.x + Math.sin(p.heading) * 0.75, 1.45, p.pos.z + Math.cos(p.heading) * 0.75);
      const s = 0.45 + Math.random() * 0.25;
      flash.current.scale.set(s, s, 1);
    }
  });
  return (
    <>
      {Array.from({ length: MAX_TRACERS }).map((_, i) => (
        <mesh key={i} ref={(m) => { if (m) lines.current[i] = m; }} visible={false}>
          <boxGeometry args={[0.035, 0.035, 1]} />
          <meshBasicMaterial color="#ffe9a8" transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      <sprite ref={flash} visible={false}>
        <spriteMaterial map={flashTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </>
  );
}

/** The back-alley dealer: a guy leaning on a black van, purple marker on the pavement. */
function Dealer() {
  const kit = useLoaded(loadCarKit);
  const dealer = useLoaded(loadDealer);
  const ring = ringTexture();
  const ringMat = useRef<THREE.MeshBasicMaterial>(null!);
  const { x, z, nx, nz } = DEALER_SITE;
  const yaw = Math.atan2(nx, nz);
  useFrame(({ clock }) => {
    ringMat.current.opacity = 0.65 + Math.sin(clock.elapsedTime * 3) * 0.25;
  });
  useFrame((_, dt) => dealer?.mixer.update(Math.min(dt, 0.1)));
  // van in the parking lane beside him, parallel to the curb
  const vx = DEALER_SITE.vanX;
  const vz = DEALER_SITE.vanZ;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[x, 0.22, z]}>
        <planeGeometry args={[4.6, 4.6]} />
        <meshBasicMaterial ref={ringMat} map={ring} color="#b06cff" transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <group position={[x + nx * 0.4, 0.18, z + nz * 0.4]} rotation-y={yaw + Math.PI}>
        {dealer && <primitive object={dealer.root} />}
        {/* figure: dark hoodie, hood up (until the kit dealer loads) */}
        <group visible={!dealer}>
        <mesh position-y={1.27} castShadow>
          <capsuleGeometry args={[0.23, 0.46, 3, 8]} />
          <meshStandardMaterial color="#26222e" roughness={0.9} />
        </mesh>
        <mesh position-y={1.84} castShadow>
          <sphereGeometry args={[0.18, 12, 10]} />
          <meshStandardMaterial color="#26222e" roughness={0.9} />
        </mesh>
        {[-0.11, 0.11].map((lx) => (
          <mesh key={lx} position={[lx, 0.5, 0]} castShadow>
            <capsuleGeometry args={[0.09, 0.62, 2, 6]} />
            <meshStandardMaterial color="#3a3f4a" roughness={0.9} />
          </mesh>
        ))}
        </group>
      </group>
      <group position={[vx, 0, vz]} rotation-y={yaw + Math.PI / 2}>
        {kit ? (
          <KitVan kit={kit} />
        ) : (
          <>
        <mesh position-y={1.25} castShadow receiveShadow>
          <boxGeometry args={[2.0, 1.9, 5.0]} />
          <meshStandardMaterial color="#15161a" metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[0, 1.6, 2.51]}>
          <planeGeometry args={[1.7, 0.7]} />
          <meshStandardMaterial color="#1c2733" metalness={0.9} roughness={0.08} />
        </mesh>
        {[[-0.9, 1.6], [0.9, 1.6], [-0.9, -1.6], [0.9, -1.6]].map(([wx, wz], i) => (
          <mesh key={i} position={[wx, 0.36, wz]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.36, 0.36, 0.28, 10]} />
            <meshStandardMaterial color="#17181b" roughness={0.8} />
          </mesh>
        ))}
          </>
        )}
      </group>
    </group>
  );
}

export function Combat() {
  return (
    <>
      <Shots />
      <Dealer />
    </>
  );
}
