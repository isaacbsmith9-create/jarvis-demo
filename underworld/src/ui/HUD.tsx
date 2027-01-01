import { useEffect, useRef, useState } from 'react';
import { BUSINESSES, ECONOMY, GANG, GARAGE, HEAT } from '../game/config';
import { repaint, sellCar, storeCar, takeOut } from '../game/garage';
import { PAINT } from '../scene/carModel';
import { incomePerTick, territoryPct, useGame, wantedStars } from '../game/store';
import { Speedo } from './Speedo';

const fmt = (n: number) => '$' + Math.round(n).toLocaleString();

function CashPanel() {
  const cash = useGame((s) => s.cash);
  const owned = useGame((s) => s.owned);
  const payoutIn = useGame((s) => s.payoutIn);
  const last = useGame((s) => s.lastPayout);
  const [flash, setFlash] = useState<number | null>(null);
  useEffect(() => {
    if (!last) return;
    setFlash(last.amount);
    const t = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(t);
  }, [last]);
  const raidId = useGame((s) => s.raid?.id);
  const paying = { ...owned };
  if (raidId) delete paying[raidId];
  const income = incomePerTick(paying);
  const hp = useGame((s) => s.hp);
  return (
    <div className="panel cash-panel">
      <div className="cash">{fmt(cash)}</div>
      <div className="hp-bar" title="Health">
        <div className={`hp-fill ${hp < 35 ? 'low' : ''}`} style={{ width: `${hp}%` }} />
      </div>
      {flash !== null && <div className="cash-flash">+{fmt(flash)}</div>}
      <div className="sub">
        {income > 0 ? (
          <>
            <span className="money">+{fmt(income)}</span> / {ECONOMY.payoutInterval}s · next in {payoutIn}s
          </>
        ) : (
          'No income yet — take over a business'
        )}
      </div>
    </div>
  );
}

function TerritoryPanel() {
  const owned = useGame((s) => s.owned);
  const pct = territoryPct(owned);
  return (
    <div className="panel territory-panel">
      <div className="label">TERRITORY</div>
      <div className="bar">
        <div className="bar-fill territory" style={{ width: `${pct}%` }} />
      </div>
      <div className="sub">
        {pct}% · {Object.keys(owned).length}/{BUSINESSES.length} businesses
      </div>
    </div>
  );
}

function HeatPanel() {
  const heat = useGame((s) => s.heat);
  const chased = useGame((s) => s.chased);
  const stars = wantedStars(heat);
  return (
    <div className={`panel heat-panel ${chased ? 'chased' : ''}`}>
      <div className="row">
        <div className="label">HEAT</div>
        <div className="stars">
          {HEAT.wanted.map((_, i) => (
            <span key={i} className={i < stars ? 'star on' : 'star'}>★</span>
          ))}
        </div>
      </div>
      <div className="bar">
        <div className="bar-fill heat" style={{ width: `${heat}%` }} />
        <div className="bar-mark" style={{ left: `${HEAT.chaseThreshold}%` }} />
      </div>
      <div className="sub">
        {chased ? <span className="hot">POLICE PURSUIT — break line of sight</span> : heat >= HEAT.chaseThreshold ? 'Patrols will chase on sight' : heat > 0 ? 'Cooling off…' : 'Clean'}
      </div>
    </div>
  );
}

function BustedOverlay() {
  const busted = useGame((s) => s.busted);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!busted) return;
    setShow(true);
    const t = setTimeout(() => setShow(false), 2600);
    return () => clearTimeout(t);
  }, [busted]);
  if (!show || !busted) return null;
  return (
    <div className="busted">
      <div className="busted-title">{busted.title ?? 'BUSTED'}</div>
      <div className="busted-sub">{busted.sub ?? `Lawyer fees and bribes: −${fmt(busted.penalty)}`}</div>
    </div>
  );
}

function ChaseVignette() {
  const chased = useGame((s) => s.chased);
  return <div className={`chase-vignette ${chased ? 'on' : ''}`} />;
}

function ZonePrompt() {
  const zoneId = useGame((s) => s.zoneId);
  const capture = useGame((s) => s.capture);
  const level = useGame((s) => (s.zoneId ? s.owned[s.zoneId] ?? 0 : 0));
  const cash = useGame((s) => s.cash);
  const upgrade = useGame((s) => s.upgrade);

  const guarded = useGame((s) => s.guarded);
  if (zoneId && guarded > 0 && !level) {
    const def = BUSINESSES.find((b) => b.id === zoneId)!;
    return (
      <div className="panel prompt crime heist">
        <div className="prompt-title hot">GUARDED · {GANG.name.toUpperCase()}</div>
        <div className="prompt-name">{def.name}</div>
        <div className="sub">Take out the crew first — {guarded} still standing</div>
      </div>
    );
  }
  const capDef = capture ? BUSINESSES.find((b) => b.id === capture.id) : null;
  if (capDef && capture && !level) {
    return (
      <div className="panel prompt">
        <div className="prompt-title">TAKING OVER</div>
        <div className="prompt-name">{capDef.name}</div>
        <div className="bar big">
          <div className="bar-fill capture" style={{ width: `${Math.max(0, capture.progress) * 100}%` }} />
        </div>
        <div className="sub">
          {zoneId === capture.id ? 'Hold the zone…' : 'Get back in the zone!'} · +{fmt(capDef.baseIncome)}/tick · +{capDef.heatGain} heat
        </div>
      </div>
    );
  }
  if (!zoneId || !level) return null;
  const def = BUSINESSES.find((b) => b.id === zoneId)!;
  const maxed = level >= ECONOMY.maxLevel;
  const cost = ECONOMY.upgradeCost(def.baseIncome, level);
  const now = def.baseIncome * ECONOMY.levelMultiplier[level];
  const next = maxed ? now : def.baseIncome * ECONOMY.levelMultiplier[level + 1];
  return (
    <div className="panel prompt">
      <div className="prompt-title owned">YOUR BUSINESS · LV {level}</div>
      <div className="prompt-name">{def.name}</div>
      <div className="sub">
        Pays {fmt(now)}/tick{!maxed && <> → {fmt(next)} at Lv {level + 1}</>}
      </div>
      {maxed ? (
        <div className="sub gold">Fully upgraded</div>
      ) : (
        <button
          className="upgrade-btn"
          disabled={cash < cost}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => upgrade(def.id)}
        >
          Upgrade · {fmt(cost)} <span className="key">F / Space</span>
        </button>
      )}
    </div>
  );
}

function CrimePrompt() {
  const prompt = useGame((s) => s.prompt);
  if (!prompt) return null;
  const hot = prompt.kind === 'mugging' || prompt.kind === 'heist' || prompt.kind === 'atm';
  return (
    <div className={`panel prompt crime ${prompt.kind}`}>
      <div className={`prompt-title ${hot ? 'hot' : prompt.kind === 'cooldown' ? '' : 'crime'}`}>{prompt.title}</div>
      <div className="prompt-name">{prompt.name}</div>
      {prompt.progress !== undefined && (prompt.progress > 0 || prompt.kind === 'mugging') && (
        <div className="bar big">
          <div className="bar-fill robbing" style={{ width: `${prompt.progress * 100}%` }} />
        </div>
      )}
      <div className="sub">{prompt.sub}</div>
    </div>
  );
}

const TOUCH = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

/** Small pills above the prompt: car hint and the gun. */
function Hints() {
  const carHint = useGame((s) => s.carHint);
  const pistol = useGame((s) => s.pistol);
  const armed = useGame((s) => s.armed);
  const ammo = useGame((s) => s.ammo);
  const driving = useGame((s) => s.driving);
  const atGarage = useGame((s) => s.atGarage);
  const car = carHint === 'exit' ? 'Get out' : carHint === 'jack' ? 'Carjack' : carHint === 'steal' ? 'Steal car' : null;
  return (
    <div className={`hints ${atGarage ? 'raised' : ''}`}>
      {car && (
        <div className="hint">
          {!TOUCH && <span className="key">G</span>} {car}
          {driving && !TOUCH && <span className="hint-dim"> · Space handbrake</span>}
        </div>
      )}
      {pistol && !driving && (
        <div className={`hint ${armed ? 'armed' : ''}`}>
          {!TOUCH && <span className="key">X</span>} Pistol · {ammo}
          {armed && !TOUCH && <span className="hint-dim"> · C / click to fire</span>}
        </div>
      )}
    </div>
  );
}

function RaidBanner() {
  const raid = useGame((s) => s.raid);
  if (!raid) return null;
  const def = BUSINESSES.find((b) => b.id === raid.id)!;
  const m = Math.floor(raid.secs / 60);
  const sec = String(raid.secs % 60).padStart(2, '0');
  return (
    <div className={`raid-banner ${raid.secs <= 15 ? 'urgent' : ''}`}>
      <div className="raid-title">RAID · {def.name}</div>
      <div className="raid-sub">
        {m}:{sec} to drop them · {raid.left} {GANG.name.replace(/s$/, '')}
        {raid.left === 1 ? '' : 's'} left · no income till it's over
      </div>
    </div>
  );
}

/** Red edge flash whenever you take a hit. */
function HurtFlash() {
  const hp = useGame((s) => s.hp);
  const prev = useRef(hp);
  const [flash, setFlash] = useState(0);
  useEffect(() => {
    if (hp < prev.current - 0.5) setFlash((f) => f + 1);
    prev.current = hp;
  }, [hp]);
  return flash > 0 ? <div key={flash} className="hurt-flash" /> : null;
}

function GaragePanel() {
  const at = useGame((s) => s.atGarage);
  const garage = useGame((s) => s.garage);
  const sellIn = useGame((s) => s.sellIn);
  const cash = useGame((s) => s.cash);
  const heat = useGame((s) => s.heat);
  if (!at) return null;
  const key = (k: string) => (TOUCH ? null : <span className="key">{k}</span>);
  return (
    <div className="panel prompt garage" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div className="prompt-title">GARAGE</div>
      <div className="prompt-name">{GARAGE.name}</div>
      {at === 'car' ? (
        <div className="garage-actions">
          <button className="btn" disabled={cash < GARAGE.repaintCost} onClick={repaint}>
            <span>{key('R')} Respray {fmt(GARAGE.repaintCost)}</span>
            <small>{heat > 0 ? `−${GARAGE.repaintHeat} heat, cops lose you` : 'new colour'}</small>
          </button>
          <button className="btn" disabled={garage.length >= GARAGE.slots} onClick={storeCar}>
            <span>{key('T')} Keep it</span>
            <small>{garage.length}/{GARAGE.slots} spaces</small>
          </button>
          <button className="btn" disabled={sellIn > 0} onClick={sellCar}>
            <span>{key('V')} Sell for parts</span>
            <small>{sellIn > 0 ? `buyer back in ${sellIn}s` : `${fmt(GARAGE.sellPrice[0])}–${fmt(GARAGE.sellPrice[1])}`}</small>
          </button>
        </div>
      ) : garage.length === 0 ? (
        <div className="sub">Drive a car into the bay to respray, keep or sell it</div>
      ) : (
        <div className="garage-actions">
          {garage.map((paint, i) => (
            <button key={i} className="btn" onClick={() => takeOut(i)}>
              <span>
                {i === 0 && key('Y')} <span className="swatch" style={{ background: PAINT[paint % PAINT.length] }} /> Take it out
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Toasts() {
  const toasts = useGame((s) => s.toasts);
  return (
    <div className="toasts">
      <RaidBanner />
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function HUD({ children }: { children?: React.ReactNode }) {
  return (
    <div className="hud">
      <ChaseVignette />
      <div className="hud-top-left">
        <CashPanel />
        <HeatPanel />
        <TerritoryPanel />
      </div>
      {children}
      <Speedo />
      <ZonePrompt />
      <CrimePrompt />
      <GaragePanel />
      <Hints />
      <HurtFlash />
      <Toasts />
      <BustedOverlay />
    </div>
  );
}
