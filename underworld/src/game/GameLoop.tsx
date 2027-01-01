import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BUSINESSES, ECONOMY, HEALTH, HEAT } from './config';
import { LAYOUT, SPAWN, ZONE_RADIUS } from './city';
import { incomePerTick, useGame, wantedStars } from './store';
import { initPolice, standDown, updatePolice } from './police';
import { initTraffic, topUpTraffic, updateTraffic } from './traffic';
import { guardsStanding, initPeds, syncTurf, updatePeds } from './peds';
import { resetCrime, updateCrime } from './crime';
import { fire, updateCombat } from './combat';
import { raid, updateRaids } from './raids';
import { updateGarage } from './garage';
import { enterCar, exitCar, findEnterable, initParked } from './vehicle';
import { clearPresses, consumePress, isActionHeld, isFireHeld } from './input';
import { world } from './world';

/** Mutable loop state shared with scene components (zone visuals read this). */
export const loop = {
  captureId: null as string | null,
  captureProgress: 0, // 0..1
  payoutTimer: ECONOMY.payoutInterval,
  heatAcc: 0, // fractional heat change not yet committed to the store
};

/** Back to the plaza after a bust or a beating. */
function respawn() {
  if (world.vehicle) exitCar(true);
  standDown();
  resetCrime();
  world.bustedCooldown = 5;
  world.player.pos.set(SPAWN.x, 0, SPAWN.z);
  world.player.vel.set(0, 0, 0);
  world.player.stun = 0;
  world.player.hp = HEALTH.max;
  loop.captureId = null;
  loop.captureProgress = 0;
  loop.heatAcc = 0;
}

// Single place where game rules run each frame. Scene components only render.
export function GameLoop() {
  const actionWasHeld = useRef(false);
  const policeReady = useRef(false);
  const ownedCount = useRef(-1);
  const warnedShots = useRef(false);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    // city life keeps moving behind the title screen too
    if (world.traffic.length === 0) initTraffic();
    if (world.parked.length === 0) initParked();
    updateTraffic(dt);
    topUpTraffic();
    if (world.peds.length === 0) initPeds();
    updatePeds(dt);
    updateCombat(dt);
    const g = useGame.getState();
    if (g.paused) {
      clearPresses();
      return;
    }
    // crews leave the businesses you take (and come back on a new game)
    const oc = Object.keys(g.owned).length;
    if (oc !== ownedCount.current) {
      ownedCount.current = oc;
      syncTurf();
    }
    // 1 game minute every 2 real seconds: a long Miami morning
    world.clockMin = (world.clockMin + dt / 2) % (24 * 60);
    const p = world.player.pos;
    const driving = !!world.vehicle;

    // ---- getting in and out of cars ----
    const carPress = consumePress('car');
    if (driving) {
      if (carPress) exitCar();
      if (g.carHint !== 'exit') useGame.setState({ carHint: 'exit' });
    } else {
      const car = world.player.stun > 0 ? null : findEnterable();
      if (car && carPress) enterCar(car);
      const hint = car ? (car.kind === 'traffic' ? 'jack' : 'steal') : null;
      if (g.carHint !== hint) useGame.setState({ carHint: hint });
    }

    // ---- which zone are we in? (on foot only) ----
    let zone: string | null = null;
    if (!world.vehicle) {
      for (const s of LAYOUT.sites) {
        const dx = p.x - s.zx;
        const dz = p.z - s.zz;
        if (dx * dx + dz * dz < ZONE_RADIUS * ZONE_RADIUS) {
          zone = s.def.id;
          break;
        }
      }
    }
    world.inZone = zone;
    if (g.zoneId !== zone) useGame.setState({ zoneId: zone });

    // ---- takeover: stand in an unowned zone (once its crew is cleared) ----
    const guarded = zone && !g.owned[zone] ? guardsStanding(zone) : 0;
    if (g.guarded !== guarded) useGame.setState({ guarded });
    if (zone && !g.owned[zone] && guarded === 0) {
      const def = BUSINESSES.find((b) => b.id === zone)!;
      if (loop.captureId !== zone) {
        loop.captureId = zone;
        loop.captureProgress = 0;
      }
      loop.captureProgress += dt / def.captureTime;
      if (loop.captureProgress >= 1) {
        loop.captureProgress = 0;
        loop.captureId = null;
        g.takeOver(zone);
      }
    } else if (loop.captureId) {
      // leaving the zone bleeds progress quickly
      loop.captureProgress -= dt * 1.5;
      if (loop.captureProgress <= 0) {
        loop.captureProgress = 0;
        loop.captureId = null;
      }
    }
    // mirror to the store at 2% resolution so the HUD isn't re-rendered every frame
    const q = loop.captureId ? Math.round(loop.captureProgress * 50) / 50 : -1;
    const cur = g.capture ? g.capture.progress : -1;
    if (q !== cur || (g.capture?.id ?? null) !== loop.captureId) {
      useGame.setState({ capture: loop.captureId ? { id: loop.captureId, progress: q } : null });
    }

    // ---- action button: fight > crime > upgrade (in a car it's the handbrake) ----
    const held = isActionHeld() && !world.vehicle;
    const pressed = held && !actionWasHeld.current;
    actionWasHeld.current = isActionHeld();
    const used = updateCrime(dt, pressed, held && !zone, !world.vehicle, !!zone);
    if (pressed && !used && zone && g.owned[zone]) g.upgrade(zone);

    // ---- the pistol ----
    if (consumePress('gun') && g.pistol && !world.vehicle) {
      useGame.setState({ armed: !g.armed });
    }
    if (consumePress('fire') || (isFireHeld() && g.armed)) fire();

    // ---- rivals and the garage ----
    updateRaids(dt);
    updateGarage(dt);

    // ---- income tick ----
    loop.payoutTimer -= dt;
    if (loop.payoutTimer <= 0) {
      loop.payoutTimer += ECONOMY.payoutInterval;
      // a business under attack doesn't pay
      const owned = { ...useGame.getState().owned };
      if (raid.active) delete owned[raid.active.id];
      const income = incomePerTick(owned);
      if (income > 0) {
        g.addCash(income);
        useGame.setState({ lastPayout: { amount: income, at: Date.now() } });
      }
    }
    const payoutIn = Math.ceil(loop.payoutTimer);
    if (payoutIn !== g.payoutIn) useGame.setState({ payoutIn });

    // ---- health ----
    const hp = Math.ceil(world.player.hp);
    if (hp !== g.hp) useGame.setState({ hp });
    if (world.player.hp <= 0) {
      const cash = useGame.getState().cash;
      const penalty = Math.min(cash, Math.max(HEALTH.knockoutMinPenalty, Math.round(cash * HEALTH.knockoutPenaltyPct)));
      g.addCash(-penalty);
      useGame.setState({ busted: { penalty, at: Date.now(), title: 'KNOCKED OUT', sub: `Hospital bill: −$${penalty.toLocaleString()}` } });
      g.toast(`Knocked out — lost $${penalty.toLocaleString()}`, 'bad');
      // you wake up in a hospital bed: nobody is looking for you there
      g.setHeat(Math.min(useGame.getState().heat, HEAT.bustHeatAfter));
      respawn();
      return;
    }

    // ---- police + heat ----
    if (!policeReady.current) {
      initPolice();
      policeReady.current = true;
    }
    const heat = useGame.getState().heat;
    const stars = wantedStars(heat);
    const ev = updatePolice(dt, heat, stars);
    if (ev.spotted && !g.chased) g.toast('Cops spotted you — run!', 'bad');
    if (ev.fired && !warnedShots.current) {
      warnedShots.current = true;
      g.toast('Shots fired — the cops are shooting!', 'bad');
    }
    if (stars < 4) warnedShots.current = false;
    if (ev.anyChasing !== g.chased) useGame.setState({ chased: ev.anyChasing });

    if (ev.busted) {
      const penalty = useGame.getState().bust();
      g.toast(`BUSTED — lost $${penalty.toLocaleString()}`, 'bad');
      respawn();
    } else {
      // heat cools off — slowly while a unit is on your tail
      loop.heatAcc -= (ev.anyChasing ? HEAT.decayWhileChased : HEAT.decayPerSec) * dt;
      if (loop.heatAcc <= -1) {
        const whole = Math.ceil(loop.heatAcc);
        loop.heatAcc -= whole;
        if (heat > 0) g.setHeat(heat + whole);
      }
    }
  });

  return null;
}

