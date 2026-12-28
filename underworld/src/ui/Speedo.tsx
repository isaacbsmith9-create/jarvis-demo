import { useEffect, useRef } from 'react';
import { world } from '../game/world';

const MPH = 2.23694; // m/s -> mph

export function formatClock(min: number) {
  const h24 = Math.floor(min / 60) % 24;
  const m = Math.floor(min % 60);
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'am' : 'pm'}`;
}

/** Big on-screen clock and speed, written to the DOM directly each frame. */
export function Speedo() {
  const clock = useRef<HTMLDivElement>(null);
  const speed = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    let lastClock = '';
    let lastSpeed = -1;
    let shown = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const c = formatClock(world.clockMin);
      if (c !== lastClock && clock.current) clock.current.textContent = lastClock = c;
      // ease the number so it doesn't flicker on every footstep
      shown += (world.player.speed * MPH - shown) * 0.15;
      const mph = Math.round(shown);
      if (mph !== lastSpeed && speed.current) speed.current.textContent = `${(lastSpeed = mph)} mph`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="speedo">
      <div ref={clock} className="speedo-clock">7:41 am</div>
      <div ref={speed} className="speedo-speed">0 mph</div>
    </div>
  );
}
