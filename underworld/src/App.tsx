import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Player } from './scene/Player';
import { City } from './scene/City';
import { Businesses } from './scene/Businesses';
import { Police } from './scene/Police';
import { Atmosphere } from './scene/Atmosphere';
import { Street } from './scene/Street';
import { Peds } from './scene/Peds';
import { Heists } from './scene/Heists';
import { Combat } from './scene/Combat';
import { Garage } from './scene/Garage';
import { GameLoop, loop } from './game/GameLoop';
import { HUD } from './ui/HUD';
import { Minimap } from './ui/Minimap';
import { TouchControls } from './ui/TouchControls';
import { bindKeyboard, input, press } from './game/input';
import { world } from './game/world';
import { buildColliders, SPAWN } from './game/city';
import { BUSINESSES, CITY, ECONOMY } from './game/config';
import { territoryPct, useGame } from './game/store';
import { applySave, clearSave, loadGame, saveGame, startAutosave } from './game/save';
import { initPolice } from './game/police';
import { exitCar } from './game/vehicle';
import { resetRaids } from './game/raids';
import { resetGarage } from './game/garage';

// ---- one-time world init: colliders, spawn, saved progress ----
world.colliders = buildColliders();
world.player.pos.set(SPAWN.x, 0, SPAWN.z);
world.player.heading = Math.PI; // face up the street, away from the camera
const existingSave = loadGame();
const IS_TOUCH = typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);
if (existingSave) applySave(existingSave);

function ActionButton() {
  const owned = useGame((s) => (s.zoneId ? !!s.owned[s.zoneId] : false));
  return <TouchControls actionLabel={owned ? 'UPGRD' : 'ACT'} />;
}

function newGame() {
  clearSave();
  if (world.vehicle) exitCar(true);
  useGame.getState().reset();
  world.peds = []; // crews back on every block; the loop respawns everyone
  world.parked = [];
  world.player.hp = 100;
  resetRaids();
  resetGarage();
  world.player.pos.set(SPAWN.x, 0, SPAWN.z);
  world.player.vel.set(0, 0, 0);
  world.camYaw = 0;
  world.player.heading = Math.PI;
  world.bustedCooldown = 0;
  loop.captureId = null;
  loop.captureProgress = 0;
  loop.payoutTimer = ECONOMY.payoutInterval;
  loop.heatAcc = 0;
  initPolice();
  saveGame();
}

function TitleScreen({ onStart }: { onStart: () => void }) {
  const [hasSave] = useState(() => !!existingSave && (Object.keys(existingSave.owned).length > 0 || existingSave.cash !== ECONOMY.startCash));
  const owned = useGame((s) => s.owned);
  const cash = useGame((s) => s.cash);
  const [confirmWipe, setConfirmWipe] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') onStart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div className="title" onPointerDown={(e) => e.stopPropagation()}>
      <div className="title-card">
        <div className="title-kicker">{CITY.name.toUpperCase()} · {CITY.district.toUpperCase()}</div>
        <h1 className="title-logo">UNDERWORLD</h1>
        <p className="title-tag">Take the block. Then take the city.</p>
        <ul className="title-goals">
          <li>Stand in a <b className="gold">gold zone</b> to take over a business.</li>
          <li>Owned businesses pay <b className="money">cash</b> every {ECONOMY.payoutInterval}s. Upgrade them for more.</li>
          <li>Takeovers raise <b className="hot">heat</b>. Above 2 stars, patrols chase on sight. Get caught and you pay.</li>
        </ul>
        <div className="title-controls">
          <div><span className="kbd">WASD</span>/<span className="kbd">↑↓←→</span> move · <span className="kbd">Shift</span> sprint</div>
          <div><span className="kbd">F</span>/<span className="kbd">Space</span> upgrade · <span className="kbd">Q</span>/<span className="kbd">E</span> or drag to turn camera</div>
          <div className="touch-hint">Phone: left stick to move (push to edge to run), right button to act, drag to look.</div>
        </div>
        <div className="title-actions">
          {hasSave ? (
            <>
              <button className="btn primary" onClick={onStart}>
                Continue · ${cash.toLocaleString()} · {territoryPct(owned)}% territory
              </button>
              {/* in-page two-step confirm: embedded viewers block window.confirm() */}
              <button
                className={confirmWipe ? 'btn danger' : 'btn'}
                onClick={() => {
                  if (!confirmWipe) {
                    setConfirmWipe(true);
                    return;
                  }
                  newGame();
                  onStart();
                }}
              >
                {confirmWipe ? 'Tap again to wipe your empire' : 'New Game'}
              </button>
            </>
          ) : (
            <button
              className="btn primary"
              onClick={() => {
                newGame();
                onStart();
              }}
            >
              Start
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Menu({ onPause }: { onPause: () => void }) {
  const owned = useGame((s) => s.owned);
  const done = Object.keys(owned).length === BUSINESSES.length;
  const [saved, setSaved] = useState(false);
  return (
    <div className="menu">
      <button
        className="menu-btn"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => {
          setSaved(saveGame());
          setTimeout(() => setSaved(false), 1200);
        }}
      >
        {saved ? 'Saved ✓' : 'Save'}
      </button>
      <button className="menu-btn" onPointerDown={(e) => e.stopPropagation()} onClick={onPause}>
        Menu
      </button>
      {done && <div className="menu-win">The Narrows is yours.</div>}
    </div>
  );
}

export function App() {
  const drag = useRef<{ id: number; x: number; moved: number } | null>(null);
  const paused = useGame((s) => s.paused);

  useEffect(() => {
    bindKeyboard();
    startAutosave();
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') useGame.setState((s) => ({ paused: !s.paused }));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div
      className="game-root"
      onPointerDown={(e) => {
        drag.current = { id: e.pointerId, x: e.clientX, moved: 0 };
      }}
      onPointerMove={(e) => {
        if (!drag.current || drag.current.id !== e.pointerId) return;
        input.camYawDelta -= (e.clientX - drag.current.x) * 0.006;
        drag.current.moved += Math.abs(e.clientX - drag.current.x);
        drag.current.x = e.clientX;
      }}
      onPointerUp={(e) => {
        // a mouse click that wasn't a camera drag fires the gun
        if (e.pointerType === 'mouse' && drag.current && drag.current.moved < 6 && e.button === 0) press('fire');
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
    >
      <Canvas
        shadows="soft"
        dpr={[1, IS_TOUCH ? 1.5 : 2]}
        gl={{ antialias: true, toneMappingExposure: 0.95 }}
        camera={{ fov: 58, near: 0.1, far: 1400, position: [SPAWN.x, 3, SPAWN.z + 7] }}
        onCreated={({ gl }) => {
          if (import.meta.env.DEV) (window as unknown as { __gl: unknown }).__gl = gl; // perf checks
        }}
      >
        <Atmosphere shadowSize={IS_TOUCH ? 1024 : 2048} />
        <City />
        <Street />
        <Peds />
        <Businesses />
        <Heists />
        <Combat />
        <Garage />
        <Police />
        <Player />
        <GameLoop />
      </Canvas>
      {!paused && (
        <>
          <HUD>
            <div className="hud-top-right">
              <Minimap />
              <Menu onPause={() => useGame.setState({ paused: true })} />
            </div>
          </HUD>
          <ActionButton />
        </>
      )}
      {paused && <TitleScreen onStart={() => useGame.setState({ paused: false })} />}
    </div>
  );
}
