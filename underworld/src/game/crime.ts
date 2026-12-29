import { ATM, CRIME, GANG, HEAT, HEISTS, PED_KINDS, WEAPON } from './config';
import { DEALER_SITE, LAYOUT, STREET, ZONE_RADIUS } from './city';
import { punch, punchTarget } from './combat';
import { findMugTarget, Ped, pedClock, scare } from './peds';
import { Prompt, useGame } from './store';
import { world } from './world';

// Street crime: mugging pedestrians, holding up stores, cracking ATMs.
// Called once per frame from the game loop when the player isn't in a
// business zone (owning things beats robbing them).

type Job = { kind: 'heist' | 'atm'; id: string } | null;

export const crime = {
  /** ped being held up right now */
  victim: null as Ped | null,
  mugProgress: 0,
  /** store / ATM being worked on */
  job: null as Job,
  jobProgress: 0,
  alarmed: false,
  /** id -> pedClock time when it can be hit again */
  readyAt: {} as Record<string, number>,
  /** fight in progress: has the punch landed yet */
  punchDone: false,
  puncher: null as Ped | null,
};

export function resetCrime() {
  if (crime.victim) scare(crime.victim, world.player.pos.x, world.player.pos.z);
  crime.victim = null;
  crime.mugProgress = 0;
  crime.job = null;
  crime.jobProgress = 0;
  crime.alarmed = false;
  crime.puncher = null;
}

const TOUCH = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
const PRESS = TOUCH ? 'Tap ACT' : 'Press F / Space';
const HOLD = TOUCH ? 'Hold ACT' : 'Hold F / Space';

const rand = (a: number, b: number) => Math.round(a + Math.random() * (b - a));
const fmt = (n: number) => '$' + n.toLocaleString();

/** Any crime in public: bystanders in range scatter and add heat. Used by cars and guns too. */
export function reportCrime(x: number, z: number, baseHeat: number, range = CRIME.witnessRange) {
  return witnesses(x, z, null, baseHeat, range);
}

/** Everyone nearby sees it: they scatter, and a few call it in. Returns extra heat. */
function witnesses(x: number, z: number, except: Ped | null, baseHeat: number, range = CRIME.witnessRange) {
  let n = 0;
  for (const p of world.peds) {
    if (p === except || p.state === 'flee' || p.state === 'down' || p.state === 'gone' || p.kind === 'gang') continue;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < range) {
      n++;
      scare(p, x, z, d < 8);
    }
  }
  let heat = baseHeat + Math.min(CRIME.witnessHeatMax, n * CRIME.witnessHeat);
  const g = useGame.getState();
  // a cop in sight of it is worse than any witness
  const copNear = world.police.some((u) => Math.hypot(u.pos.x - x, u.pos.z - z) < 30);
  if (copNear) heat += 15;
  g.setHeat(Math.min(HEAT.max, g.heat + heat));
  return { n, copNear, heat };
}

function payout(amount: number) {
  const g = useGame.getState();
  g.addCash(amount);
  useGame.setState({ lastPayout: { amount, at: Date.now() }, robberies: g.robberies + 1 });
}

function setPrompt(next: Prompt | null) {
  // 2% steps so the HUD re-renders a few times a second, not every frame
  if (next?.progress !== undefined) next.progress = Math.round(next.progress * 50) / 50;
  const cur = useGame.getState().prompt;
  if (JSON.stringify(cur) !== JSON.stringify(next)) useGame.setState({ prompt: next });
}

/**
 * @param inZone standing in a business zone: only fighting works there
 * @returns true if the action press was used (so it doesn't also upgrade)
 */
export function updateCrime(dt: number, pressed: boolean, held: boolean, enabled: boolean, inZone: boolean): boolean {
  const g = useGame.getState();
  const pl = world.player.pos;
  const now = pedClock.now;

  if (!enabled || world.player.stun > 0) {
    if (!enabled) resetCrime();
    setPrompt(null);
    return false;
  }

  // ---- the crew: fists (the pistol fires on its own button) ----
  const foe = punchTarget();
  if (foe && !crime.victim) {
    if (pressed) punch();
    setPrompt({ kind: 'fight', title: 'FIGHT', name: GANG.name.replace(/s$/, ''), sub: `${PRESS} to punch · ${Math.max(1, Math.ceil(foe.hp))} hit${Math.ceil(foe.hp) > 1 ? 's' : ''} to drop`, target: foe.id });
    return pressed;
  }
  if (inZone) {
    if (crime.victim) resetCrime();
    setPrompt(null);
    return false;
  }

  // ---- the back-alley dealer ----
  if (Math.hypot(pl.x - DEALER_SITE.x, pl.z - DEALER_SITE.z) < 2.6) {
    const price = g.pistol ? WEAPON.ammoPrice : WEAPON.pistolPrice;
    if (pressed) {
      if (g.cash < price) g.toast(`Need ${fmt(price)}`, 'bad');
      else {
        g.addCash(-price);
        if (g.pistol) useGame.setState({ ammo: g.ammo + WEAPON.ammoPack });
        else {
          useGame.setState({ pistol: true, armed: true, ammo: WEAPON.startAmmo });
          g.toast(TOUCH ? 'Pistol bought — GUN to draw, FIRE to shoot' : 'Pistol bought — X to draw/holster, C or click to shoot', 'good');
        }
      }
    }
    setPrompt({
      kind: 'shop',
      title: g.pistol ? 'AMMO' : 'BUY A PISTOL',
      name: 'Back-alley dealer',
      sub: g.pistol ? `${PRESS} · ${fmt(WEAPON.ammoPrice)} for ${WEAPON.ammoPack} rounds · you have ${g.ammo}` : `${PRESS} · ${fmt(WEAPON.pistolPrice)} · ${WEAPON.startAmmo} rounds included`,
    });
    return pressed;
  }

  // ---- fight: the tough guy swings on you ----
  if (crime.puncher) {
    const p = crime.puncher;
    if (p.state !== 'fight') crime.puncher = null;
    else if (!crime.punchDone && p.t < 0.35) {
      crime.punchDone = true;
      if (Math.hypot(p.x - pl.x, p.z - pl.z) < 2.6) {
        world.player.stun = CRIME.stunTime;
        const dx = pl.x - p.x, dz = pl.z - p.z, l = Math.hypot(dx, dz) || 1;
        world.player.vel.set((dx / l) * 7, 0, (dz / l) * 7);
        g.toast(`${PED_KINDS[p.kind].label} fought back — you got decked!`, 'bad');
        g.setHeat(Math.min(HEAT.max, g.heat + 3));
      }
    }
  }

  // ---- an active mugging ----
  if (crime.victim) {
    const v = crime.victim;
    const d = Math.hypot(v.x - pl.x, v.z - pl.z);
    if (v.state !== 'holdup' || d > CRIME.holdRange) {
      scare(v, pl.x, pl.z);
      crime.victim = null;
      crime.mugProgress = 0;
      g.toast('They got away!', 'info');
    } else {
      const armed = g.armed;
      crime.mugProgress += dt / (armed ? WEAPON.armedMugTime : CRIME.mugTime);
      if (crime.mugProgress >= 1) {
        const amount = v.cash;
        v.cash = 0;
        v.robbedUntil = now + CRIME.robbedCooldown;
        scare(v, pl.x, pl.z);
        crime.victim = null;
        crime.mugProgress = 0;
        payout(amount);
        const w = witnesses(v.x, v.z, v, CRIME.mugHeat + (armed ? WEAPON.armedMugHeat : 0));
        g.toast(
          `Mugged a ${PED_KINDS[v.kind].label.toLowerCase()} for ${fmt(amount)}` +
            (w.copNear ? ' — a cop saw that!' : w.n > 0 ? ` · ${w.n} witness${w.n > 1 ? 'es' : ''}` : ''),
          'money',
        );
      } else {
        setPrompt({ kind: 'mugging', title: armed ? 'AT GUNPOINT' : 'HANDS UP', name: PED_KINDS[v.kind].label, sub: 'Stay close…', progress: crime.mugProgress });
        return false;
      }
    }
  }

  // ---- what can we hit from here? ----
  let job: Job = null;
  let jobName = '';
  for (const s of LAYOUT.heists) {
    if (Math.hypot(pl.x - s.zx, pl.z - s.zz) < ZONE_RADIUS) {
      job = { kind: 'heist', id: s.def.id };
      jobName = s.def.name;
    }
  }
  if (!job) {
    for (const a of STREET.atms) {
      if (Math.hypot(pl.x - (a.x + a.nx * 0.9), pl.z - (a.z + a.nz * 0.9)) < 1.6) {
        job = { kind: 'atm', id: a.id };
        jobName = 'ATM';
      }
    }
  }

  if (job) {
    const def = job.kind === 'heist' ? HEISTS.find((h) => h.id === job!.id)! : null;
    const holdTime = def ? def.holdTime : ATM.holdTime;
    const ready = (crime.readyAt[job.id] ?? 0) <= now;
    if (!crime.job || crime.job.id !== job.id) {
      crime.job = job;
      crime.jobProgress = 0;
      crime.alarmed = false;
    }
    if (!ready) {
      const secs = Math.ceil(crime.readyAt[job.id] - now);
      setPrompt({ kind: 'cooldown', title: def ? 'ALREADY HIT' : 'EMPTY', name: jobName, sub: `Cash restocks in ${secs}s` });
      return false;
    }
    if (held) {
      crime.jobProgress += dt / holdTime;
      if (!crime.alarmed && def) {
        // the clerk hits the silent alarm the moment you pull it
        crime.alarmed = true;
        g.setHeat(Math.min(HEAT.max, g.heat + 10));
        g.toast('Silent alarm tripped — make it quick!', 'bad');
      }
    }
    if (crime.jobProgress >= 1) {
      const [a, b] = def ? def.cash : ATM.cash;
      const amount = rand(a, b);
      crime.readyAt[job.id] = now + (def ? def.cooldown : ATM.cooldown);
      crime.jobProgress = 0;
      crime.alarmed = false;
      payout(amount);
      witnesses(pl.x, pl.z, null, def ? def.heat : ATM.heat);
      g.toast(def ? `Robbed ${def.name} — ${fmt(amount)}!` : `Cracked the ATM — ${fmt(amount)}`, 'money');
      setPrompt(null);
      return false;
    }
    const [a, b] = def ? def.cash : ATM.cash;
    setPrompt({
      kind: job.kind,
      title: def ? (held ? 'ROBBING' : 'HOLD UP THE STORE') : held ? 'CRACKING' : 'CRACK THE ATM',
      name: jobName,
      sub: held ? 'Keep holding…' : `${HOLD} · ${fmt(a)}–${fmt(b)} · +${def ? def.heat : ATM.heat} heat`,
      progress: crime.jobProgress,
    });
    return false;
  }
  crime.job = null;
  crime.jobProgress = 0;
  crime.alarmed = false;

  // ---- mug a pedestrian ----
  const target = findMugTarget(CRIME.mugRange);
  if (!target) {
    setPrompt(null);
    return false;
  }
  const info = PED_KINDS[target.kind];
  if (target.cash <= 0) {
    setPrompt({ kind: 'mug', title: 'BROKE', name: info.label, sub: 'Already robbed — nothing left on them', target: target.id });
    return false;
  }
  if (pressed) {
    // nobody swings at a gun
    if (!g.armed && Math.random() < info.fightChance) {
      target.state = 'fight';
      target.t = 0.7;
      crime.puncher = target;
      crime.punchDone = false;
    } else {
      target.state = 'holdup';
      crime.victim = target;
      crime.mugProgress = 0;
      // bystanders close by freeze up
      for (const p of world.peds) {
        if (p !== target && p.state === 'walk' && Math.hypot(p.x - pl.x, p.z - pl.z) < 7) scare(p, pl.x, pl.z, true);
      }
    }
    setPrompt(null);
    return true;
  }
  const [a, b] = info.cash;
  setPrompt({
    kind: 'mug',
    title: 'MUG',
    name: info.label,
    sub: `${PRESS} · ${fmt(a)}–${fmt(b)}${g.armed ? ' · at gunpoint' : info.fightChance > 0.2 ? ' · might fight back' : ''}`,
    target: target.id,
  });
  return false;
}
