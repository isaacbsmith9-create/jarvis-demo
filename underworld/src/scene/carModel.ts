// Code-built car: a side profile extruded across the width, with beveled
// edges so the paint catches environment reflections. Forward = local +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { carModel, TAXI_MODEL } from '../game/vehicle';

export const CAR = { length: 4.5, width: 1.84, wheelR: 0.34 };

function extrudeProfile(points: [number, number][], width: number, bevel: number) {
  const shape = new THREE.Shape(points.map(([u, v]) => new THREE.Vector2(u, v)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 4,
  });
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2); // profile length (x) -> forward (z)
  g.computeVertexNormals();
  return g;
}

let cache: ReturnType<typeof build> | null = null;
export function carGeometries() {
  return (cache ??= build());
}

function build() {
  // lower body: bumpers, hood and trunk up to the beltline (front at +u)
  const body = extrudeProfile(
    [
      [-2.2, 0.3], [2.18, 0.3], [2.26, 0.5], [2.22, 0.74], [1.95, 0.84], [1.05, 0.93],
      [-1.55, 0.95], [-2.05, 0.93], [-2.25, 0.78], [-2.27, 0.5],
    ],
    CAR.width,
    0.08,
  );
  // greenhouse: raked windshield, roof, fastback rear glass
  const cabin = extrudeProfile(
    [[1.05, 0.9], [0.32, 1.38], [-0.85, 1.42], [-1.55, 0.92]],
    CAR.width - 0.24,
    0.06,
  );
  // roof panel sits just above the glass so the car reads as painted, not a glass bubble
  const roof = new THREE.BoxGeometry(CAR.width - 0.42, 0.05, 1.05);
  roof.translate(0, 1.44, -0.25);

  const wheel = new THREE.CylinderGeometry(CAR.wheelR, CAR.wheelR, 0.26, 10).rotateZ(Math.PI / 2);
  const wheelOffsets: [number, number, number][] = [
    [-0.84, CAR.wheelR, 1.38], [0.84, CAR.wheelR, 1.38], [-0.84, CAR.wheelR, -1.36], [0.84, CAR.wheelR, -1.36],
  ];

  // head + tail lights merged into one mesh with vertex colors
  const light = (x: number, z: number, w: number, color: string) => {
    const g = new THREE.BoxGeometry(w, 0.12, 0.06);
    g.translate(x, 0.72, z);
    const c = new THREE.Color(color);
    const arr = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < arr.length; i += 3) arr.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return g;
  };
  const lights = mergeGeometries([
    light(-0.6, 2.24, 0.42, '#fff6dc'), light(0.6, 2.24, 0.42, '#fff6dc'),
    light(-0.62, -2.26, 0.4, '#ff2a24'), light(0.62, -2.26, 0.4, '#ff2a24'),
  ])!;

  return { body: mergeGeometries([body, roof.toNonIndexed()])!, cabin, wheel, wheelOffsets, lights };
}

/** Civilian paint colors, weighted toward Miami: whites, reds, taxis, pastels. */
export const PAINT = ['#f4f4f2', '#c8202a', '#f2c230', '#1f2a44', '#9aa3ad', '#e985a6', '#2f78c4', '#f4f4f2', '#111214', '#5fb7b0', '#f2c230', '#d4d7db'];

/** The colour a car's paint value shows (taxis are always yellow). */
export function paintHex(paint: number) {
  return carModel(paint) === TAXI_MODEL ? '#f2c230' : PAINT[paint % PAINT.length];
}
