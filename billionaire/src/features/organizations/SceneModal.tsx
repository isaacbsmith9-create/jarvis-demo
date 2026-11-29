import { useEffect, useState } from 'react';
import { store, useStore } from '../../app/store';
import { markSceneSeen, playerOrganization, resolveSituation } from '../../simulation/organizations/organizations';
import type { Situation } from '../../types/core';
import { optionDetail } from './OrganizationView';
import roomArt from '../../assets/scene-room.jpg';
import roomArtSm from '../../assets/scene-room-sm.jpg';
import warehouseArt from '../../assets/scene-warehouse.jpg';
import warehouseArtSm from '../../assets/scene-warehouse-sm.jpg';
import faceArt from '../../assets/scene-face.jpg';
import faceArtSm from '../../assets/scene-face-sm.jpg';
import womanArt from '../../assets/scene-woman.jpg';
import womanArtSm from '../../assets/scene-woman-sm.jpg';
import { isFemaleName } from '../../data/employees/names';
import ceoArt from '../../assets/scene-ceo.jpg';
import ceoArtSm from '../../assets/scene-ceo-sm.jpg';
import bossArt from '../../assets/scene-boss.jpg';
import bossArtSm from '../../assets/scene-boss-sm.jpg';
import swapArt from '../../assets/scene-swap.jpg';
import swapArtSm from '../../assets/scene-swap-sm.jpg';
import garageArt from '../../assets/scene-garage.jpg';
import garageArtSm from '../../assets/scene-garage-sm.jpg';

const ART = {
  warehouse: { src: warehouseArt, sm: warehouseArtSm, pos: '40% 50%' },
  room: { src: roomArt, sm: roomArtSm, pos: '62% 50%' },
  face: { src: faceArt, sm: faceArtSm, pos: '60% 50%' },
  woman: { src: womanArt, sm: womanArtSm, pos: '70% 50%' },
  ceo: { src: ceoArt, sm: ceoArtSm, pos: '62% 40%' },
  boss: { src: bossArt, sm: bossArtSm, pos: '80% 40%' },
  swap: { src: swapArt, sm: swapArtSm, pos: '55% 60%' },
  garage: { src: garageArt, sm: garageArtSm, pos: '85% 60%' },
} as const;

function artFor(sit: Pick<Situation, 'kind' | 'art'>): keyof typeof ART | null {
  if (sit.art) return sit.art in ART ? (sit.art as keyof typeof ART) : 'room';
  if (sit.kind === 'member_taken') return 'room';
  if (sit.kind === 'hostage_held') return 'warehouse';
  return null;
}

/**
 * A short cinematic text scene for story situations (kidnappings, questioning).
 * Lines appear one at a time; tap to skip ahead. Then you decide, or decide later.
 * Questioning a captive plays the next scene right away in the same player.
 */
export function SceneModal() {
  const s = useStore();
  const st = s.state!;
  const id = s.modal?.situationId;
  const live = playerOrganization(st)?.situations.find((x) => x.id === id);
  // When a scene ends the situation (an escape), keep showing its last lines.
  const [ending, setEnding] = useState<{ title: string; lines: string[] } | null>(null);
  const [round, setRound] = useState(0);
  const lines = ending?.lines ?? live?.scene ?? [];
  const [shown, setShown] = useState(1);
  const done = shown >= lines.length;

  useEffect(() => {
    if (live && !live.seen) markSceneSeen(st, live.id);
  }, [live, st, round]);
  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setShown((n) => n + 1), 1900);
    return () => clearTimeout(t);
  }, [shown, done]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') store.openModal(null);
      else if ((e.code === 'Space' || e.key === 'Enter') && !done) {
        e.preventDefault();
        setShown(lines.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [done, lines.length]);

  if (!live && !ending) return null;
  const sit = live;
  const decide = (optId: string) => {
    if (!sit) return;
    const title = sit.title;
    const r = store.act((x) => resolveSituation(x, sit.id, optId));
    if (!r.ok) return;
    if (r.id === 'continue') {
      // Next round: replay with the new lines.
      setRound((n) => n + 1);
      setShown(1);
    } else if (r.id === 'ended') {
      setEnding({ title, lines: sit.scene ?? [] });
      setShown(1);
    } else store.openModal(null);
  };
  // Captives you hold: the capture starts in the warehouse, then the chair once they're tied up (line 4).
  // Women captives get their own picture; men lose the hood once questioning starts.
  let artKey: keyof typeof ART | null = sit ? artFor(sit) : 'room';
  if (sit && sit.kind === 'hostage_held') {
    const female = !!sit.captive && isFemaleName(sit.captive.name);
    const questioned = (sit.rounds ?? 0) > 0 || !!ending;
    if (questioned) artKey = female ? 'woman' : 'face';
    else if (shown >= 4) artKey = female ? 'woman' : 'room';
    else artKey = 'warehouse';
  } else if (sit && (sit.kind === 'member_taken' || sit.kind === 'ceo_held' || sit.kind === 'boss_held') && sit.captive && isFemaleName(sit.captive.name)) artKey = 'woman';
  const art = artKey ? ART[artKey] : null;
  return (
    <div className={`scene-bg ${art ? 'has-art' : ''}`} role="dialog" aria-label={ending?.title ?? sit?.title} data-testid="scene">
      {art && (
        <div className="scene-art" aria-hidden="true" key={artKey}>
          <img src={art.src} srcSet={`${art.sm} 800w, ${art.src} 1376w`} sizes="100vw" alt="" style={{ objectPosition: art.pos }} decoding="async" />
        </div>
      )}
      <div className="scene-bar" />
      <div className="scene-stage" key={round} onClick={() => !done && setShown(lines.length)}>
        <div className="scene-eyebrow">Scene</div>
        <h2 className="scene-title">{ending?.title ?? sit?.title}</h2>
        <div className="scene-lines">
          {lines.slice(0, shown).map((l, i) => (
            <p key={i} className="scene-line">
              {l}
            </p>
          ))}
        </div>
        {!done && <div className="scene-hint">Tap to skip</div>}
        {done && ending && (
          <div className="scene-options">
            <button className="btn primary sm" onClick={() => store.openModal(null)} data-testid="scene-close">
              Close
            </button>
          </div>
        )}
        {done && !ending && sit && (
          <div className="scene-options">
            {sit.options.map((o) => (
              <button key={o.id} className="scene-opt" onClick={() => decide(o.id)} data-testid={`scene-${o.id}`}>
                <strong>{o.label}</strong>
                <span>{optionDetail(st, sit, o)}</span>
              </button>
            ))}
            <button className="btn ghost sm" onClick={() => store.openModal(null)} data-testid="scene-later">
              Decide later (in Underworld)
            </button>
          </div>
        )}
      </div>
      <div className="scene-bar" />
    </div>
  );
}
