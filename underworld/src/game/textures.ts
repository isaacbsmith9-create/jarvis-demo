// Placeholder art drawn in code. Each generator has a matching optional
// file in /public/assets (see assets.ts) that replaces it when present.

import * as THREE from 'three';
import { mulberry32 } from './city';

export const WINDOW_TILE = { cellW: 3, cellH: 3.5, cells: 4 };

function canvas(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}

function finish(c: HTMLCanvasElement, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

let windowCache: { map: THREE.Texture; emissive: THREE.Texture } | null = null;
/** Facade tile: 4x4 window cells. Wall is near-white so vertex colors tint it. */
export function windowTextures() {
  if (windowCache) return windowCache;
  const S = 512;
  const n = WINDOW_TILE.cells;
  const cell = S / n;
  const [c1, g1] = canvas(S, S);
  const [c2, g2] = canvas(S, S);
  g1.fillStyle = '#d8d6d2';
  g1.fillRect(0, 0, S, S);
  g2.fillStyle = '#000';
  g2.fillRect(0, 0, S, S);
  const rand = mulberry32(77);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = i * cell + cell * 0.2;
      const y = j * cell + cell * 0.22;
      const w = cell * 0.6;
      const h = cell * 0.56;
      // slight horizontal band (floor slab)
      g1.fillStyle = '#c4c1bc';
      g1.fillRect(i * cell, j * cell + cell * 0.92, cell, cell * 0.08);
      g1.fillStyle = '#26303d';
      g1.fillRect(x, y, w, h);
      g1.fillStyle = 'rgba(255,255,255,0.08)';
      g1.fillRect(x, y, w * 0.45, h);
      const lit = rand();
      if (lit < 0.32) {
        const warm = rand() < 0.75;
        g2.fillStyle = warm ? `rgb(255,${190 + Math.floor(rand() * 40)},120)` : 'rgb(150,200,255)';
        g2.fillRect(x, y, w, h);
        g1.fillStyle = warm ? '#7a6440' : '#4b6070';
        g1.fillRect(x, y, w, h);
      }
    }
  }
  windowCache = { map: finish(c1), emissive: finish(c2) };
  return windowCache;
}

export function signTexture(text: string, bg: string, fg: string) {
  const [c, g] = canvas(512, 128);
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.strokeStyle = fg;
  g.lineWidth = 6;
  g.strokeRect(8, 8, 496, 112);
  let size = 56;
  g.font = `900 ${size}px system-ui, sans-serif`;
  while (g.measureText(text.toUpperCase()).width > 460 && size > 20) {
    size -= 2;
    g.font = `900 ${size}px system-ui, sans-serif`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = fg;
  g.shadowBlur = 18;
  g.fillStyle = fg;
  g.fillText(text.toUpperCase(), 256, 68);
  const t = finish(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function labelTexture(text: string, fg = '#fff', bg = 'rgba(0,0,0,0)') {
  const [c, g] = canvas(512, 128);
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 128);
  g.font = '800 64px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // dark outline keeps light text readable against a bright sky
  g.lineJoin = 'round';
  g.lineWidth = 10;
  g.strokeStyle = 'rgba(20,24,30,0.75)';
  g.strokeText(text, 256, 66);
  g.fillStyle = fg;
  g.fillText(text, 256, 66);
  const t = finish(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

let asphalt: THREE.Texture | null = null;
export function asphaltTexture() {
  if (asphalt) return asphalt;
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#2b2c31';
  g.fillRect(0, 0, 256, 256);
  const rand = mulberry32(3);
  for (let i = 0; i < 2500; i++) {
    const v = 30 + Math.floor(rand() * 30);
    g.fillStyle = `rgb(${v},${v},${v + 4})`;
    g.fillRect(rand() * 256, rand() * 256, 2, 2);
  }
  asphalt = finish(c);
  return asphalt;
}

/** Ring texture for capture zones: soft radial glow. */
let ring: THREE.Texture | null = null;
export function ringTexture() {
  if (ring) return ring;
  const [c, g] = canvas(256, 256);
  const grd = g.createRadialGradient(128, 128, 60, 128, 128, 126);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.75, 'rgba(255,255,255,0.25)');
  grd.addColorStop(0.92, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  ring = finish(c);
  ring.wrapS = ring.wrapT = THREE.ClampToEdgeWrapping;
  return ring;
}

// ---------------- daytime ("Miami morning") set ----------------

let dayFacade: { map: THREE.Texture; orm: THREE.Texture } | null = null;
/**
 * Facade tile for daylight: near-white stucco (tinted by vertex color), blue glass
 * with white frames. `orm` packs roughness (G) and metalness (B) so the glass
 * reflects the sky environment while the walls stay matte.
 */
export function dayFacadeTextures() {
  if (dayFacade) return dayFacade;
  const S = 512;
  const n = WINDOW_TILE.cells;
  const cell = S / n;
  const [c1, g1] = canvas(S, S);
  const [c2, g2] = canvas(S, S);
  g1.fillStyle = '#f4f2ee';
  g1.fillRect(0, 0, S, S);
  g2.fillStyle = 'rgb(0,215,0)'; // walls: rough, not metal
  g2.fillRect(0, 0, S, S);
  const rand = mulberry32(91);
  for (let j = 0; j < n; j++) {
    // floor slab / balcony band
    g1.fillStyle = '#e2ded6';
    g1.fillRect(0, j * cell + cell * 0.88, S, cell * 0.12);
    g1.fillStyle = 'rgba(0,0,0,0.06)';
    g1.fillRect(0, j * cell + cell * 0.88, S, 3);
    for (let i = 0; i < n; i++) {
      const x = i * cell + cell * 0.14;
      const y = j * cell + cell * 0.16;
      const w = cell * 0.72;
      const h = cell * 0.62;
      // white frame
      g1.fillStyle = '#ffffff';
      g1.fillRect(x - 4, y - 4, w + 8, h + 8);
      // glass: sky-tinted gradient, a few with blinds drawn
      const grd = g1.createLinearGradient(x, y, x + w * 0.4, y + h);
      const blinds = rand() < 0.22;
      grd.addColorStop(0, blinds ? '#d9d4c8' : '#9ec3dd');
      grd.addColorStop(1, blinds ? '#b9b2a4' : '#3f6584');
      g1.fillStyle = grd;
      g1.fillRect(x, y, w, h);
      // mullion
      g1.fillStyle = '#ffffff';
      g1.fillRect(x + w / 2 - 2, y, 4, h);
      // glass is smooth and metallic so it mirrors the sky; blinds are matte
      g2.fillStyle = blinds ? 'rgb(0,160,0)' : 'rgb(0,22,235)';
      g2.fillRect(x, y, w, h);
      g2.fillStyle = 'rgb(0,215,0)';
      g2.fillRect(x + w / 2 - 2, y, 4, h);
    }
  }
  const map = finish(c1);
  const orm = finish(c2, false);
  dayFacade = { map, orm };
  return dayFacade;
}

let dayAsphalt: THREE.Texture | null = null;
export function dayAsphaltTexture() {
  if (dayAsphalt) return dayAsphalt;
  const S = 512;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#5c5c5c';
  g.fillRect(0, 0, S, S);
  const rand = mulberry32(17);
  // broad, soft tonal variation so the repeat doesn't read as a grid
  for (let i = 0; i < 14; i++) {
    const x = rand() * S, y = rand() * S, r = 60 + rand() * 120;
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const v = rand() < 0.5 ? '255,255,255' : '0,0,0';
    grd.addColorStop(0, `rgba(${v},0.05)`);
    grd.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = grd;
    g.fillRect(0, 0, S, S);
  }
  // aggregate speckle
  for (let i = 0; i < 9000; i++) {
    const v = 80 + Math.floor(rand() * 50);
    g.fillStyle = `rgba(${v},${v},${v + 3},0.55)`;
    g.fillRect(rand() * S, rand() * S, 1.5, 1.5);
  }
  // darker repair patches
  for (let i = 0; i < 2; i++) {
    g.fillStyle = 'rgba(40,42,46,0.08)';
    g.fillRect(rand() * S, rand() * S, 40 + rand() * 60, 30 + rand() * 50);
  }
  // hairline cracks
  g.strokeStyle = 'rgba(30,30,34,0.3)';
  g.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    let x = rand() * S;
    let y = rand() * S;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 8; k++) {
      x += (rand() - 0.5) * 40;
      y += (rand() - 0.3) * 30;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  dayAsphalt = finish(c);
  return dayAsphalt;
}

let sidewalk: THREE.Texture | null = null;
/** Concrete slabs with expansion joints; one tile = 3 m. */
export function sidewalkTexture() {
  if (sidewalk) return sidewalk;
  const S = 256;
  const [c, g] = canvas(S, S);
  g.fillStyle = '#d6d1c6';
  g.fillRect(0, 0, S, S);
  const rand = mulberry32(5);
  for (let i = 0; i < 2500; i++) {
    const v = 190 + Math.floor(rand() * 40);
    g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.5)`;
    g.fillRect(rand() * S, rand() * S, 2, 2);
  }
  g.fillStyle = 'rgba(90,85,78,0.45)';
  for (let k = 0; k <= 2; k++) {
    g.fillRect(0, (k * S) / 2 - 1, S, 2);
    g.fillRect((k * S) / 2 - 1, 0, 2, S);
  }
  sidewalk = finish(c);
  return sidewalk;
}

export function stripeTexture(color: string) {
  const [c, g] = canvas(128, 16);
  for (let i = 0; i < 8; i++) {
    g.fillStyle = i % 2 ? '#f7f5f0' : color;
    g.fillRect(i * 16, 0, 16, 16);
  }
  const t = finish(c);
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/**
 * Ground-floor shopfront strip, one tile = 6 m wide x 3.5 m tall.
 * White parts take the building's accent color via vertex colors:
 * sign band, frames and kick plate.
 */
let storefront: { map: THREE.Texture; orm: THREE.Texture } | null = null;
export const STOREFRONT_TILE = { w: 6, h: 3.5 };
export function storefrontTextures() {
  if (storefront) return storefront;
  const W = 512, H = 300;
  const [c1, g1] = canvas(W, H);
  const [c2, g2] = canvas(W, H);
  g1.fillStyle = '#ffffff';
  g1.fillRect(0, 0, W, H);
  g2.fillStyle = 'rgb(0,200,0)';
  g2.fillRect(0, 0, W, H);
  const band = H * 0.2; // sign band across the top
  const kick = H * 0.1; // kick plate at the bottom
  // darker strip under the sign band reads as the shop's own sign
  g1.fillStyle = '#e9e9e9';
  g1.fillRect(0, band * 0.2, W, band * 0.6);
  const panes = 3;
  const pw = W / panes;
  for (let i = 0; i < panes; i++) {
    const x = i * pw + 10;
    const y = band + 8;
    const w = pw - 20;
    const h = H - band - kick - 16;
    const door = i === 1;
    const grd = g1.createLinearGradient(x, y, x + w * 0.5, y + h);
    grd.addColorStop(0, '#a9c6da');
    grd.addColorStop(0.55, '#5f7f96');
    grd.addColorStop(1, '#3e5566');
    g1.fillStyle = grd;
    g1.fillRect(x, y, w, door ? H - band - 18 : h);
    // displays / shelves glimpsed through the glass
    if (!door) {
      g1.fillStyle = 'rgba(255,230,170,0.18)';
      g1.fillRect(x + 6, y + h * 0.55, w - 12, h * 0.08);
      g1.fillRect(x + 6, y + h * 0.8, w - 12, h * 0.08);
    } else {
      g1.fillStyle = '#d8d8d8';
      g1.fillRect(x + w / 2 - 3, y, 6, H - band - 18); // door split
      g1.fillRect(x + w / 2 - 22, y + h * 0.5, 14, 4); // handles
      g1.fillRect(x + w / 2 + 8, y + h * 0.5, 14, 4);
    }
    g2.fillStyle = 'rgb(0,30,200)';
    g2.fillRect(x, y, w, door ? H - band - 18 : h);
  }
  storefront = { map: finish(c1), orm: finish(c2, false) };
  return storefront;
}
