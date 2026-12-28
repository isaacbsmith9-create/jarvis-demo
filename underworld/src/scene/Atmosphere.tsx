import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { world } from '../game/world';

// "Miami morning": high late-morning sun (low sun would bury the streets in shade), humid haze.
export const SUN_DIR = new THREE.Vector3(0.5, 0.86, 0.32).normalize();
export const HAZE = '#cddbe6';

function makeSky(scale: number) {
  const sky = new Sky();
  sky.scale.setScalar(scale);
  const u = sky.material.uniforms;
  u.turbidity.value = 5.5;
  u.rayleigh.value = 1.35;
  u.mieCoefficient.value = 0.004;
  u.mieDirectionalG.value = 0.82;
  u.sunPosition.value.copy(SUN_DIR).multiplyScalar(1000);
  return sky;
}

/**
 * Sky dome + image-based lighting. The sky is rendered once into a
 * prefiltered environment map (PMREM): every PBR material picks up soft
 * sky light from all directions and glass/car paint reflects the sky.
 */
export function Atmosphere({ shadowSize = 2048 }: { shadowSize?: number }) {
  const { gl, scene, camera } = useThree();
  const sky = useMemo(() => makeSky(900), []);
  const sun = useRef<THREE.DirectionalLight>(null!);

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envScene = new THREE.Scene();
    envScene.add(makeSky(50));
    // a warm ground bounce so undersides aren't lit by black
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#a69a88' }),
    );
    ground.position.y = -1;
    envScene.add(ground);
    const env = pmrem.fromScene(envScene, 0.02).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.7;
    scene.fog = new THREE.Fog(HAZE, 110, 520);
    return () => {
      scene.environment = null;
      scene.fog = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __sun: sun.current, __gl: gl, __scene: scene });
  }, [gl, scene]);

  useFrame(() => {
    // keep the dome centered on the camera so it never clips
    sky.position.copy(camera.position);
    // sun shadow box follows the player: crisp shadows from a small map
    const p = world.player.pos;
    const snap = 4; // snap to texel-ish steps to avoid shimmering
    const cx = Math.round(p.x / snap) * snap;
    const cz = Math.round(p.z / snap) * snap;
    sun.current.position.set(cx + SUN_DIR.x * 120, SUN_DIR.y * 120, cz + SUN_DIR.z * 120);
    sun.current.target.position.set(cx, 0, cz);
    sun.current.target.updateMatrixWorld();
  });

  return (
    <>
      <primitive object={sky} />
      <hemisphereLight args={['#dcecff', '#b9a98f', 0.35]} />
      <directionalLight
        ref={sun}
        intensity={3.1}
        color="#fff1dc"
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-camera-near={1}
        shadow-camera-far={300}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
      />
    </>
  );
}
