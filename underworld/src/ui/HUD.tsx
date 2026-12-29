import { useEffect, useState } from 'react';
import { BUSINESSES, ECONOMY, GANG, HEAT } from '../game/config';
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
  const income = incomePerTick(owned);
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
  const car = carHint === 'exit' ? 'Get out' : carHint === 'jack' ? 'Carjack' : carHint === 'steal' ? 'Steal car' : null;
  return (
    <div className="hints">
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

function Toasts() {
  const toasts = useGame((s) => s.toasts);
  return (
    <div className="toasts">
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
      <Hints />
      <Toasts />
      <BustedOverlay />
    </div>
  );
}
