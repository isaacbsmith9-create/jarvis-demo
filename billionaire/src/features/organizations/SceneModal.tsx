import { useEffect, useState } from 'react';
import { store, useStore } from '../../app/store';
import { markSceneSeen, playerOrganization, resolveSituation } from '../../simulation/organizations/organizations';
import { optionDetail } from './OrganizationView';
import roomArt from '../../assets/scene-room.jpg';
import roomArtSm from '../../assets/scene-room-sm.jpg';
import warehouseArt from '../../assets/scene-warehouse.jpg';
import warehouseArtSm from '../../assets/scene-warehouse-sm.jpg';

/** Scene art: you holding someone → the warehouse; them holding yours → the back room. */
const ART = {
  hostage_held: { src: warehouseArt, sm: warehouseArtSm, pos: '40% 50%' },
  member_taken: { src: roomArt, sm: roomArtSm, pos: '62% 50%' },
} as const;

/**
 * A short cinematic text scene for story situations (kidnappings).
 * Lines appear one at a time; tap to skip ahead. Then you decide, or decide later.
 */
export function SceneModal() {
  const s = useStore();
  const st = s.state!;
  const id = s.modal?.situationId;
  const sit = playerOrganization(st)?.situations.find((x) => x.id === id);
  const lines = sit?.scene ?? [];
  const [shown, setShown] = useState(1);
  const done = shown >= lines.length;

  useEffect(() => {
    if (sit && !sit.seen) markSceneSeen(st, sit.id);
  }, [sit, st]);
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

  if (!sit) return null;
  const decide = (optId: string) => {
    const r = store.act((x) => resolveSituation(x, sit.id, optId));
    if (r.ok) store.openModal(null);
  };
  const art = ART[sit.kind as keyof typeof ART];
  return (
    <div className={`scene-bg ${art ? 'has-art' : ''}`} role="dialog" aria-label={sit.title} data-testid="scene">
      {art && (
        <div className="scene-art" aria-hidden="true">
          <img src={art.src} srcSet={`${art.sm} 800w, ${art.src} 1376w`} sizes="100vw" alt="" style={{ objectPosition: art.pos }} decoding="async" />
        </div>
      )}
      <div className="scene-bar" />
      <div className="scene-stage" onClick={() => !done && setShown(lines.length)}>
        <div className="scene-eyebrow">Scene</div>
        <h2 className="scene-title">{sit.title}</h2>
        <div className="scene-lines">
          {lines.slice(0, shown).map((l, i) => (
            <p key={i} className="scene-line">
              {l}
            </p>
          ))}
        </div>
        {!done && <div className="scene-hint">Tap to skip</div>}
        {done && (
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
