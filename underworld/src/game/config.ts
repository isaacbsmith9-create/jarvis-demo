// Central tuning values for the slice. Tweak here, not in components.

export const PLAYER = {
  walkSpeed: 5,
  sprintSpeed: 10,
  accel: 12,
  decel: 10,
  // low chase camera, looking down the street ahead of the player
  camDistance: 6.2,
  camHeight: 2.7,
  lookAhead: 5,
  camAutoFollow: 1.6, // rad/s the camera swings behind a moving player
};

export const CITY = {
  name: 'San Aurelio',
  district: 'The Narrows',
  blocksX: 6,
  blocksZ: 6,
  block: 26, // block size (m), includes sidewalk ring
  road: 16, // road width (m): parking lane + 2 travel lanes each way
  sidewalk: 3,
  seed: 1931,
};
export const PITCH = CITY.block + CITY.road;
export const HALF_X = (CITY.blocksX * CITY.block + (CITY.blocksX + 1) * CITY.road) / 2;
export const HALF_Z = (CITY.blocksZ * CITY.block + (CITY.blocksZ + 1) * CITY.road) / 2;

export type Side = 'n' | 's' | 'e' | 'w';

export interface BusinessDef {
  id: string;
  name: string;
  kind: string;
  block: [number, number]; // block column (x), row (z)
  side: Side; // which side of the block the storefront faces (n = -z)
  color: string; // facade color
  signBg: string;
  signFg: string;
  baseIncome: number; // $ per payout tick at level 1
  captureTime: number; // seconds standing in zone
  heatGain: number; // heat added on successful takeover
  /** Optional swap-in art in /public/assets (falls back to code-drawn sign). */
  signImage?: string;
}

export const BUSINESSES: BusinessDef[] = [
  { id: 'laundromat', name: 'Lucky Star Laundromat', kind: 'Laundromat', block: [1, 1], side: 's', color: '#4f7a8c', signBg: '#1d3b4a', signFg: '#9ff0ff', baseIncome: 40, captureTime: 3, heatGain: 12, signImage: '/assets/ui/sign_laundromat.png' },
  { id: 'taqueria', name: 'Marisol Taqueria', kind: 'Restaurant', block: [2, 1], side: 'w', color: '#c46a2f', signBg: '#5a1e0e', signFg: '#ffd36b', baseIncome: 55, captureTime: 3.5, heatGain: 14, signImage: '/assets/ui/sign_taqueria.png' },
  { id: 'pawn', name: "Vito's Pawn & Loan", kind: 'Pawn Shop', block: [4, 2], side: 'n', color: '#7c6a3a', signBg: '#2b230e', signFg: '#f2d27a', baseIncome: 70, captureTime: 4, heatGain: 18, signImage: '/assets/ui/sign_pawn.png' },
  { id: 'arcade', name: 'Golden Reel Arcade', kind: 'Arcade', block: [1, 3], side: 'e', color: '#5b3f8c', signBg: '#1c0f33', signFg: '#ff7af0', baseIncome: 85, captureTime: 4, heatGain: 20, signImage: '/assets/ui/sign_arcade.png' },
  { id: 'liquor', name: 'Dos Rios Liquor', kind: 'Liquor Store', block: [3, 3], side: 's', color: '#3c6b45', signBg: '#0f2a16', signFg: '#8dff9e', baseIncome: 100, captureTime: 4.5, heatGain: 22, signImage: '/assets/ui/sign_liquor.png' },
  { id: 'chopshop', name: 'Harbor Chop Shop', kind: 'Garage', block: [2, 4], side: 'n', color: '#6b6f76', signBg: '#222428', signFg: '#ff9a3d', baseIncome: 130, captureTime: 5, heatGain: 26, signImage: '/assets/ui/sign_chopshop.png' },
  { id: 'club', name: 'Neon Palms Club', kind: 'Nightclub', block: [4, 4], side: 'w', color: '#8c2f5b', signBg: '#2a0718', signFg: '#ff4fa8', baseIncome: 170, captureTime: 5.5, heatGain: 30, signImage: '/assets/ui/sign_club.png' },
  { id: 'hotel', name: 'Hotel Bellaventura', kind: 'Hotel', block: [5, 1], side: 'w', color: '#a8865a', signBg: '#2e1f0c', signFg: '#ffe2a6', baseIncome: 220, captureTime: 6, heatGain: 34, signImage: '/assets/ui/sign_hotel.png' },
];

export const ECONOMY = {
  startCash: 250,
  payoutInterval: 5, // seconds between income ticks
  maxLevel: 4,
  levelMultiplier: [0, 1, 1.6, 2.4, 3.5], // index by level
  upgradeCost: (baseIncome: number, level: number) => Math.round(baseIncome * 18 * level),
  zoneRadius: 2.6,
};

export const HEAT = {
  max: 100,
  decayPerSec: 1.2, // when no police are chasing
  decayWhileChased: 0.25,
  chaseThreshold: 40, // heat at which patrols start chasing on sight
  sightRange: 26,
  loseRange: 55, // chase dropped when this far away
  bustRange: 1.6,
  bustPenaltyPct: 0.25,
  bustMinPenalty: 100,
  bustHeatAfter: 10,
  wanted: [20, 40, 60, 80, 95], // star thresholds
  patrolUnits: 4,
  extraUnitsPerStar: 1,
  patrolSpeed: 7,
  chaseSpeed: 9.2, // player sprint is 10 — outrunnable, but barely
};

export const SAVE_KEY = 'underworld.save.v1';

/** Cross-section of a road, measured from its center line (m). */
export const ROAD = {
  laneDivider: 2.8, // dashed white between the two travel lanes
  parkingLine: 5.6, // solid white edge of the parking lane
  innerLane: 1.4, // center of the lane next to the double yellow
  outerLane: 4.2,
  parked: 6.8, // center of a parked car
};

export const TRAFFIC = { cars: 18, pedestrians: 54, minSpeed: 7, maxSpeed: 11 };

// ---------------- street crime ----------------

export type PedKind = 'local' | 'tourist' | 'rich' | 'tough' | 'gang';

export const PED_KINDS: Record<PedKind, { label: string; weight: number; cash: [number, number]; fightChance: number; speed: number }> = {
  local: { label: 'Local', weight: 0.5, cash: [15, 60], fightChance: 0.08, speed: 1.3 },
  tourist: { label: 'Tourist', weight: 0.24, cash: [40, 130], fightChance: 0.02, speed: 1.1 },
  rich: { label: 'Big spender', weight: 0.12, cash: [140, 380], fightChance: 0, speed: 1.0 },
  tough: { label: 'Tough guy', weight: 0.14, cash: [30, 90], fightChance: 0.45, speed: 1.35 },
  gang: { label: 'Saltwater King', weight: 0, cash: [60, 140], fightChance: 1, speed: 1.2 },
};

export const CRIME = {
  mugRange: 2.4, // how close you must be to start a mugging
  holdRange: 4.2, // victim bolts if you back off further than this
  mugTime: 1.3, // seconds of "hands up" before they hand it over
  mugHeat: 6,
  witnessRange: 16,
  witnessHeat: 2, // per witness...
  witnessHeatMax: 10, // ...capped
  robbedCooldown: 120, // seconds before a victim has cash again
  stunTime: 1.1, // knocked down by a tough guy
  fleeSpeed: 6.2,
  fleeTime: 7,
};

export interface HeistDef {
  id: string;
  name: string;
  kind: 'store' | 'jewelry';
  block: [number, number];
  side: Side;
  color: string;
  signBg: string;
  signFg: string;
  holdTime: number; // seconds you must hold the register
  cash: [number, number];
  heat: number;
  cooldown: number; // seconds until the till refills
}

/** Places to hold up. Unlike businesses you don't keep them — you hit them and run. */
export const HEISTS: HeistDef[] = [
  { id: 'minimart', name: 'Sunshine 24/7 Mini Mart', kind: 'store', block: [0, 2], side: 'e', color: '#e9e2cf', signBg: '#0f5c8c', signFg: '#ffffff', holdTime: 5, cash: [280, 520], heat: 24, cooldown: 150 },
  { id: 'jewelry', name: 'Brillante Fine Jewelry', kind: 'jewelry', block: [3, 4], side: 'w', color: '#f2ece0', signBg: '#14161c', signFg: '#e8c46a', holdTime: 9, cash: [1400, 2400], heat: 48, cooldown: 300 },
];

export const ATM = { holdTime: 3.5, cash: [120, 300] as [number, number], heat: 14, cooldown: 120, count: 6 };

// ---------------- driving ----------------

export const DRIVE = {
  enterRange: 3.2, // how close to a car door you must be
  maxSpeed: 34, // m/s (~76 mph)
  reverseMax: 9,
  accel: 11,
  brake: 24,
  drag: 0.22, // per second, proportional
  rolling: 1.6, // m/s² when coasting
  steerRate: 2.1, // rad/s at full lock
  grip: 9, // lateral slip decay per second
  handbrakeGrip: 1.3,
  exitMaxSpeed: 6,
  jackHeat: 8, // pulling a driver out
  breakInHeat: 3, // a parked car
  hitPedHeat: 10,
  policeChaseSpeed: 25, // patrol cars floor it once you're driving
  pulloverSpeed: 3, // police can only drag you out below this
  camDistance: 8.6,
  camHeight: 3.3,
};

// ---------------- weapons + health ----------------

export const WEAPON = {
  pistolPrice: 450,
  ammoPrice: 60,
  ammoPack: 24,
  startAmmo: 24,
  fireInterval: 0.3,
  range: 32,
  aimCone: 0.32, // radians each side of the camera's forward
  shotHeat: 2, // gunfire gets reported
  hitPedHeat: 12,
  shootCopHeat: 30,
  armedMugTime: 0.5,
  armedMugHeat: 4,
};

export const HEALTH = { max: 100, regenDelay: 4, regenPerSec: 6, knockoutPenaltyPct: 0.15, knockoutMinPenalty: 50 };

// ---------------- rival crew ----------------

export const GANG = {
  name: 'Saltwater Kings',
  turf: ['chopshop', 'club', 'hotel'], // businesses they guard
  perTurf: 3,
  hp: 3, // punches to drop one
  pistolDamage: 1.5,
  aggroRange: 12,
  leashRange: 22, // give up and walk back to post beyond this
  punchRange: 1.5,
  punchDamage: 11,
  punchInterval: 1.1,
  speed: 4.4,
  respawnAfter: 90, // seconds, once all are down and you've left
  playerPunchRange: 1.9,
  playerPunchInterval: 0.42,
};

export const DEALER = { block: [0, 4] as [number, number], side: 'e' as Side, name: 'Back-alley dealer' };

// ---------------- raids on your businesses ----------------

export const RAID = {
  minOwned: 2, // raids start once you hold this many businesses
  firstAfter: 120, // seconds after that
  interval: [150, 240] as [number, number], // between raids
  duration: 60, // seconds to get there and clear them, or the business is theirs
  reward: 300, // cash for beating one off
  preferAway: 45, // they'd rather hit a spot at least this far from you
};

// ---------------- police fire at high wanted levels ----------------

export const COP_FIRE = {
  minStars: 4,
  range: 26,
  interval: [1.0, 1.7] as [number, number],
  hitChance: 0.5, // standing still; less the faster you move
  damage: 7,
  carDamage: 4, // through the bodywork
};

// ---------------- the garage ----------------

export const GARAGE = {
  block: [1, 2] as [number, number],
  side: 'e' as Side,
  name: 'Aurelio Auto',
  slots: 3,
  repaintCost: 250,
  repaintHeat: 35, // fresh paint: the cops lose your description
  sellPrice: [160, 320] as [number, number],
  sellCooldown: 45, // seconds before the buyer takes another car
};
