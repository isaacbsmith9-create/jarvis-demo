// Rival raids: once you hold a few businesses, the Saltwater Kings send a
// crew to take one back. Get there and drop them before the clock runs out,
// or the business is theirs (and they stay posted outside it).

import { BUSINESSES, GANG, PED_KINDS, RAID } from './config';
import { LAYOUT } from './city';
import { useGame } from './store';
import { world } from './world';

export const raid = {
  active: null as null | { id: string; t: number },
  next: RAID.firstAfter,
};

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function resetRaids() {
  raid.active = null;
  raid.next = RAID.firstAfter;
  useGame.setState({ raid: null });
}

function raiders() {
  return world.peds.filter((p) => p.raider);
}

function standing() {
  let n = 0;
  for (const p of world.peds) if (p.raiding && p.state !== 'down' && p.state !== 'gone') n++;
  return n;
}

function startRaid(id: string) {
  const site = LAYOUT.sites.find((s) => s.def.id === id)!;
  const crew = raiders();
  // free slots only: a crew still holding a spot it won stays there
  const free = crew.filter((p) => p.state === 'gone' || !p.turf);
  if (free.length === 0) return false;
  const [lo, hi] = PED_KINDS.gang.cash;
  free.forEach((p, k) => {
    const along = (k - (free.length - 1) / 2) * 2.2;
    // posts inside the capture zone, in front of the door
    p.postX = site.zx - site.nz * along + site.nx * 0.6;
    p.postZ = site.zz + site.nx * along + site.nz * 0.6;
    p.postYaw = Math.atan2(site.nx, site.nz);
    // they walk in from down the sidewalk
    const from = 10 + k * 1.5;
    p.x = p.postX - site.nz * from;
    p.z = p.postZ + site.nx * from;
    p.heading = Math.atan2(p.postX - p.x, p.postZ - p.z);
    p.turf = id;
    p.raiding = true;
    p.hp = GANG.hp;
    p.cash = Math.round(rnd(lo, hi));
    p.state = 'return';
    p.t = 0;
    p.vx = p.vz = 0;
  });
  raid.active = { id, t: RAID.duration };
  const def = BUSINESSES.find((b) => b.id === id)!;
  useGame.getState().toast(`${GANG.name} are hitting ${def.name}!`, 'bad');
  return true;
}

export function updateRaids(dt: number) {
  const g = useGame.getState();
  const owned = g.owned;
  const ownedIds = Object.keys(owned);

  if (!raid.active) {
    if (ownedIds.length < RAID.minOwned) return;
    raid.next -= dt;
    if (raid.next > 0) return;
    const pl = world.player.pos;
    const sites = LAYOUT.sites.filter((s) => owned[s.def.id]);
    const far = sites.filter((s) => Math.hypot(s.zx - pl.x, s.zz - pl.z) > RAID.preferAway);
    const pool = far.length ? far : sites;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (!pick || !startRaid(pick.def.id)) raid.next = 30;
    return;
  }

  const a = raid.active;
  const def = BUSINESSES.find((b) => b.id === a.id)!;
  a.t -= dt;
  const left = standing();

  if (!owned[a.id]) {
    // lost some other way (new game etc.): call it off
    for (const p of raiders()) if (p.raiding) { p.raiding = false; p.state = 'gone'; p.turf = null; }
    raid.active = null;
  } else if (left === 0) {
    for (const p of raiders()) if (p.raiding) p.raiding = false; // downed: they limp off
    g.addCash(RAID.reward);
    g.toast(`Raid beaten off at ${def.name} · +$${RAID.reward}`, 'money');
    raid.active = null;
  } else if (a.t <= 0) {
    for (const p of raiders()) {
      if (!p.raiding) continue;
      p.raiding = false; // now ordinary guards on a spot that's theirs
      // anyone you'd dropped gets back up to hold it
      if (p.state === 'down') p.hp = GANG.hp;
      p.state = 'return';
    }
    g.loseBusiness(a.id);
    g.toast(`${GANG.name} took ${def.name}. Take it back!`, 'bad');
    raid.active = null;
  }

  if (!raid.active) {
    raid.next = rnd(RAID.interval[0], RAID.interval[1]);
    if (g.raid) useGame.setState({ raid: null });
    return;
  }
  const secs = Math.max(0, Math.ceil(a.t));
  if (!g.raid || g.raid.secs !== secs || g.raid.left !== left || g.raid.id !== a.id) {
    useGame.setState({ raid: { id: a.id, secs, left } });
  }
}
