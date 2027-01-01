import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { consumeCamYaw, getMoveIntent, isActionHeld } from '../game/input';
import { resolveCircleVsAABBs, segmentHit, world } from '../game/world';
import { DRIVE, PLAYER } from '../game/config';
import { resolveVsCars, updateVehicle } from '../game/vehicle';
import { useGame } from '../game/store';
import { useKit } from '../kit/kit';
import { buildCharacter, CHARACTER_PARTS, PLAYER_LOOK, Rig } from '../kit/characters';

const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();
const desiredVel = new THREE.Vector3();
// [extra height, distance factor]: progressively steeper views to clear a wall behind the player
const LIFTS: [number, number][] = [[0, 1], [3, 0.85], [7, 0.65], [12, 0.45], [20, 0.3], [30, 0.18]];
/** Drive the kit character from the same state the old figure used. */
function animateRig(rig: Rig, p: typeof world.player, armed: boolean, dt: number, punchWas: { current: number }) {
  const punching = p.punchT > 0;
  const punchStart = punching && punchWas.current <= 0;
  punchWas.current = p.punchT;
  if (p.stun > 0) rig.play('die', 0.1, 1.6);
  else if (punchStart) {
    rig.current = '';
    rig.play('attack-melee-right', 0.05, 2.2);
  } else if (punching && rig.current === 'attack-melee-right') {
    // let the swing finish
  } else if (p.speed > 5.6) rig.play('sprint', 0.2, p.speed / 7.5);
  else if (p.speed > 0.35) rig.play('walk', 0.2, Math.max(0.6, p.speed / 2.4));
  else rig.play(armed ? 'holding-right' : 'idle', 0.25);
  rig.mixer.update(dt);
  // pistol out and pointed: the arm is posed by hand over whatever clip runs
  const gun = rig.extras.gun;
  if (gun) gun.visible = armed;
  if (armed && p.stun <= 0 && !punching) {
    const recoil = p.shotT < 0.12 ? (0.12 - p.shotT) * 3 : 0;
    rig.bones['arm-right'].rotation.set(-Math.PI / 2 + 0.08 - recoil, 0, 0);
  }
}

export function Player() {
  const root = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Group>(null!);
  const legL = useRef<THREE.Group>(null!);
  const legR = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Group>(null!);
  const armR = useRef<THREE.Group>(null!);
  const walkPhase = useRef(0);
  const camLift = useRef(0);
  const camDist = useRef(1);
  const sinceManual = useRef(10);
  const fovKick = useRef(0);
  const gun = useRef<THREE.Mesh>(null!);
  const { camera, size } = useThree();
  // the kitbashed player; the code-built figure below stands in until it loads
  const rig = useKit(CHARACTER_PARTS, (parts) => buildCharacter(parts, PLAYER_LOOK));
  const punchWas = useRef(0);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const p = world.player;
    const paused = useGame.getState().paused;

    // manual camera turn (Q/E or drag) — pauses the auto-follow for a moment
    const manual = consumeCamYaw(dt);
    if (manual !== 0) sinceManual.current = 0;
    else sinceManual.current += dt;
    world.camYaw += manual;

    if (p.stun > 0) p.stun = Math.max(0, p.stun - dt);
    const intent = paused || p.stun > 0 ? { x: 0, y: 0, sprint: false } : getMoveIntent();
    const v = world.vehicle;
    const { armed } = useGame.getState();

    if (v) {
      // ---- driving: stick/WASD is throttle + steering, action is the handbrake ----
      updateVehicle(dt, intent.y, intent.x, !paused && isActionHeld());
      root.current.visible = false;
      // camera hangs behind the car's nose
      if (sinceManual.current > 0.8 && Math.abs(v.fwd) > 1) {
        let d = v.heading + Math.PI - world.camYaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        world.camYaw += d * (1 - Math.exp(-3.2 * dt));
      }
    } else {
      root.current.visible = true;
    }
    let sin = 0;
    let cos = 1;
    if (!v) {
    // movement relative to camera yaw
    const maxSpeed = intent.sprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    sin = Math.sin(world.camYaw);
    cos = Math.cos(world.camYaw);
    const fx = -sin, fz = -cos; // forward
    const rx = cos, rz = -sin; // right
    desiredVel.set(fx * intent.y + rx * intent.x, 0, fz * intent.y + rz * intent.x).multiplyScalar(maxSpeed);

    const accel = desiredVel.lengthSq() > 0 ? PLAYER.accel : PLAYER.decel;
    p.vel.lerp(desiredVel, 1 - Math.exp(-accel * dt));
    p.pos.addScaledVector(p.vel, dt);
    resolveCircleVsAABBs(p.pos, p.radius, world.colliders);
    resolveVsCars(p.pos, p.radius);
    resolveCircleVsAABBs(p.pos, p.radius, world.colliders);
    p.speed = Math.hypot(p.vel.x, p.vel.z);

    if (p.speed > 0.3) {
      const targetHeading = Math.atan2(p.vel.x, p.vel.z);
      let diff = targetHeading - p.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      p.heading += diff * (1 - Math.exp(-14 * dt));
    }

    // camera swings in behind the player while they run forward (chase-cam feel)
    if (!paused && sinceManual.current > 1.2 && p.speed > 2 && intent.y > 0.3) {
      let d = p.heading + Math.PI - world.camYaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      world.camYaw += d * (1 - Math.exp(-PLAYER.camAutoFollow * dt)) * Math.min(1, p.speed / PLAYER.sprintSpeed + 0.3);
      sin = Math.sin(world.camYaw);
      cos = Math.cos(world.camYaw);
    }

    root.current.position.copy(p.pos);
    root.current.rotation.y = p.heading;

    walkPhase.current += dt * p.speed * 1.7;
    const amt = Math.min(1, p.speed / 4);
    const swing = Math.sin(walkPhase.current) * amt * 0.75;
    legL.current.rotation.x = swing;
    legR.current.rotation.x = -swing;
    armL.current.rotation.x = -swing * 0.9;
    armR.current.rotation.x = swing * 0.9;
    body.current.position.y = Math.abs(Math.sin(walkPhase.current)) * 0.06 * amt;
    // lean into the run; knocked flat on your back after a punch
    const down = p.stun > 0 ? Math.min(1, p.stun * 3) * Math.min(1, (1.1 - p.stun) * 6 + 0.2) : 0;
    body.current.rotation.x = down > 0 ? -1.35 * down : Math.min(0.2, p.speed * 0.016);
    body.current.position.y += down * 0.25;
    // pistol held out, kicking up on each shot; a straight right when punching
    gun.current.visible = armed;
    if (p.punchT > 0) {
      armR.current.rotation.x = -Math.PI / 2 * Math.sin((p.punchT / 0.3) * Math.PI);
    } else if (armed) {
      const recoil = p.shotT < 0.12 ? (0.12 - p.shotT) * 3 : 0;
      armR.current.rotation.x = -Math.PI / 2 + 0.1 - recoil;
    }
    body.current.visible = !rig;
    if (rig) animateRig(rig, p, armed, dt, punchWas);
    }
    sin = Math.sin(world.camYaw);
    cos = Math.cos(world.camYaw);

    // ---- chase camera: low, behind, looking down the street ----
    const portrait = size.width < size.height;
    const persp = camera as THREE.PerspectiveCamera;
    const kick = v ? 14 * Math.min(1, Math.abs(v.fwd) / DRIVE.maxSpeed) : intent.sprint && p.speed > 7 ? 7 : 0;
    fovKick.current += (kick - fovKick.current) * (1 - Math.exp(-3 * dt));
    const fov = (portrait ? 70 : 58) + fovKick.current;
    if (Math.abs(persp.fov - fov) > 0.01) {
      persp.fov = fov;
      persp.updateProjectionMatrix();
    }
    const dist = (v ? DRIVE.camDistance : PLAYER.camDistance) * (portrait ? 1.25 : 1);
    const baseH = (v ? DRIVE.camHeight : PLAYER.camHeight) * (portrait ? 1.2 : 1);
    camTarget.set(p.pos.x, 1.5, p.pos.z);
    // keep the view clear: lift over a wall behind the player, then pull in as a last resort
    let wantLift = 0;
    let wantDist = 1;
    let hit = 1;
    for (const [lift, f] of LIFTS) {
      const d = dist * f;
      hit = segmentHit(camTarget.x, camTarget.y, camTarget.z, p.pos.x + sin * d, baseH + lift, p.pos.z + cos * d, world.colliders);
      if (hit >= 1) {
        wantLift = lift;
        wantDist = f;
        break;
      }
    }
    if (hit < 1) {
      wantLift = 0;
      wantDist = 1;
    }
    const k = 1 - Math.exp(-6 * dt);
    camLift.current += (wantLift - camLift.current) * k;
    camDist.current += (wantDist - camDist.current) * k;
    const d = dist * camDist.current;
    camPos.set(p.pos.x + sin * d, baseH + camLift.current, p.pos.z + cos * d);
    hit = segmentHit(camTarget.x, camTarget.y, camTarget.z, camPos.x, camPos.y, camPos.z, world.colliders);
    if (hit < 1) {
      camPos.lerpVectors(camTarget, camPos, Math.max(0.15, hit - 0.06));
      camera.position.lerp(camPos, 1 - Math.exp(-25 * dt));
    } else {
      camera.position.lerp(camPos, 1 - Math.exp(-9 * dt));
    }
    // aim past the player down the street, so the road ahead fills the frame
    const ahead = (v ? 7 : PLAYER.lookAhead) * (1 - camLift.current / 40);
    camTarget.set(p.pos.x - sin * ahead, 1.6, p.pos.z - cos * ahead);
    if (v && v.bump > 0.05) {
      // crunch: a quick shake on impact
      camera.position.x += (Math.random() - 0.5) * v.bump * 0.5;
      camera.position.y += (Math.random() - 0.5) * v.bump * 0.4;
    }
    if (import.meta.env.DEV && (window as unknown as { __aerial?: boolean }).__aerial) {
      camera.position.set(p.pos.x + 70, 190, p.pos.z + 140);
      camTarget.copy(p.pos);
    }
    camera.lookAt(camTarget);
  });

  const shirt = '#f3f1ec';
  const jacket = '#2f5f8a';
  const jeans = '#33435e';
  const skin = '#c99a74';
  return (
    <group ref={root}>
      {rig && <primitive object={rig.root} />}
      <group ref={body}>
        {/* legs pivot at the hips */}
        {[-1, 1].map((side) => (
          <group key={side} ref={side < 0 ? legL : legR} position={[side * 0.13, 0.95, 0]}>
            <mesh position-y={-0.45} castShadow>
              <capsuleGeometry args={[0.1, 0.7, 3, 8]} />
              <meshStandardMaterial color={jeans} roughness={0.9} />
            </mesh>
            <mesh position={[0, -0.9, 0.06]} castShadow>
              <boxGeometry args={[0.18, 0.1, 0.3]} />
              <meshStandardMaterial color="#f5f5f5" roughness={0.6} />
            </mesh>
          </group>
        ))}
        {/* torso: white tee under an open blue overshirt */}
        <mesh position={[0, 1.32, 0]} castShadow>
          <capsuleGeometry args={[0.23, 0.42, 4, 10]} />
          <meshStandardMaterial color={shirt} roughness={0.85} />
        </mesh>
        {[-1, 1].map((side) => (
          <mesh key={side} position={[side * 0.17, 1.33, 0.02]} castShadow>
            <boxGeometry args={[0.16, 0.66, 0.44]} />
            <meshStandardMaterial color={jacket} roughness={0.85} />
          </mesh>
        ))}
        <mesh position={[0, 1.5, 0.215]}>
          <torusGeometry args={[0.1, 0.012, 6, 16, Math.PI]} />
          <meshStandardMaterial color="#e8b84a" metalness={1} roughness={0.25} />
        </mesh>
        {/* arms pivot at the shoulders */}
        {[-1, 1].map((side) => (
          <group key={side} ref={side < 0 ? armL : armR} position={[side * 0.32, 1.6, 0]}>
            {side > 0 && (
              <mesh ref={gun} position={[0, -0.66, 0.06]} visible={false} castShadow>
                <boxGeometry args={[0.07, 0.24, 0.14]} />
                <meshStandardMaterial color="#1b1d21" metalness={0.8} roughness={0.35} />
              </mesh>
            )}
            <mesh position-y={-0.2} castShadow>
              <capsuleGeometry args={[0.075, 0.26, 3, 8]} />
              <meshStandardMaterial color={jacket} roughness={0.85} />
            </mesh>
            <mesh position-y={-0.5} castShadow>
              <capsuleGeometry args={[0.06, 0.22, 3, 8]} />
              <meshStandardMaterial color={skin} roughness={0.7} />
            </mesh>
          </group>
        ))}
        {/* head */}
        <mesh position={[0, 1.83, 0]} castShadow>
          <sphereGeometry args={[0.15, 16, 12]} />
          <meshStandardMaterial color={skin} roughness={0.65} />
        </mesh>
        {/* cap, worn forward */}
        <mesh position={[0, 1.93, 0]} castShadow>
          <sphereGeometry args={[0.158, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#8a1c2b" roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.93, 0.16]} rotation-x={0.15}>
          <boxGeometry args={[0.24, 0.02, 0.16]} />
          <meshStandardMaterial color="#8a1c2b" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
}
