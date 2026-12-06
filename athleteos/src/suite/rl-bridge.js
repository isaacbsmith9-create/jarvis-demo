// Recovery Lens bridge: the Hub's Body numbers at the top of Recovery Lens Home, same docs and same math as the Hub
// (src/hub6.js / hub7.js), so both apps always agree. Recovery Lens's own code is not changed; this runs after it.
(function () { try {
  const T = () => todayIso(), K = 190, INT = { light: 0.8, moderate: 1, hard: 1.2 };
  const nowM = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const hhmm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
  const goal = () => Number(doc('rl')?.settings?.sleepGoal) || 9;
  function load(d) {
    const day = dayDoc(d) || {}, ex = day.exercise || []; let L = 0;
    for (const x of ex) L += (Number(x.mins) || 0) * (INT[x.int] ?? 1);
    const p = day.practice, has = ex.some((x) => /practice|game|scrimmage/i.test(`${x.type} ${x.name}`));
    if (p && !has && d <= T()) { const st = toMin(p.start || '15:00'), mins = Number(p.mins) || 120, done = d < T() ? mins : Math.max(0, Math.min(mins, nowM() - st)); if (done > 0) L += done * (p.type === 'game' ? 1.4 : 1.1); }
    return L;
  }
  const strain = (d) => Math.round(21 * (1 - Math.exp(-load(d) / K)) * 10) / 10;
  const ready = (d) => { const s = doc('rl-ready')?.days?.[d]?.score; if (s != null) return s; try { return readinessFor(d)?.score ?? null; } catch { return null; } };
  function pulse() {
    const P = doc('hub-pulse')?.days || {}, t = T(), today = P[t]?.rhr ?? null, prev = Object.keys(P).filter((k) => k < t && k >= shiftIso(t, -30)).sort().slice(-14).map((k) => P[k].rhr).filter((x) => x > 0).sort((a, b) => a - b);
    const base = prev.length >= 4 ? prev[Math.floor(prev.length / 2)] : null; return { today, base, diff: today != null && base != null ? today - base : null };
  }
  function need() {
    const N = doc('rl-sleep')?.nights || {}, t = T(), g = goal(); let debt = 0, n = 0;
    for (let i = 0; i < 7; i++) { const h = N[shiftIso(t, -i)]?.asleepH; if (h > 0) { debt += g - h; n++; } }
    const pay = debt > 1 ? Math.min(45, Math.round(debt * 10 / 15) * 15) : 0, s = strain(t), extra = s >= 17 ? 30 : s >= 14 ? 15 : 0;
    const wake = doc('gp-core')?.routine?.wake || doc('rl')?.settings?.wakeTarget || '07:00';
    return { need: r1(g + (pay + extra) / 60), bed: hhmm(toMin(wake) - g * 60 - pay - extra), pay, extra, g };
  }
  function acwr() {
    const t = T(), L = Array.from({ length: 28 }, (_, i) => load(shiftIso(t, i - 27))), a = L.slice(-7).reduce((x, y) => x + y, 0), c = L.reduce((x, y) => x + y, 0) / 4;
    return L.filter((x) => x > 0).length < 8 || c <= 0 ? null : Math.round(a / c * 100) / 100;
  }
  const ring = (p, c, v, l, s, attr) => `<button class="rlb-d" ${attr}><span class="rlb-r" style="--p:${Math.max(0, Math.min(100, Math.round(p)))};--c:${c}"><b>${v}</b></span><span class="rlb-l">${l}</span><small>${s}</small></button>`;
  function strip() {
    const t = T(), rd = ready(t), s = strain(t), g = goal(), sl = doc('rl-sleep')?.nights?.[t]?.asleepH, P = pulse(), N = need(), A = acwr();
    const tg = rd == null ? [10, 14] : rd >= 75 ? [14, 18] : rd >= 55 ? [10, 14] : [5, 10];
    const rc = rd == null ? '#64748b' : rd >= 75 ? '#2dd4bf' : rd >= 55 ? '#fbbf24' : '#fb7185';
    return `<section class="card rlb"><div class="rlb-h"><b>Today</b><a href="index.html#body" class="rlb-link">Hub Body →</a></div>
      <div class="rlb-ds">${ring(rd ?? 0, rc, rd ?? '—', 'RECOVERY', P.today != null ? `pulse ${P.today}${P.diff >= 5 ? ' ⚠' : ''}` : 'readiness', 'data-go="readiness"')}${ring(s / 21 * 100, '#3b82f6', s.toFixed(1), 'STRAIN', `target ${tg[0]}–${tg[1]}`, 'data-go="load"')}${ring(sl > 0 ? Math.min(100, sl / g * 100) : 0, '#a78bfa', sl > 0 ? Math.round(Math.min(100, sl / g * 100)) + '%' : '—', 'SLEEP', sl > 0 ? `${r1(sl)} of ${g} h` : 'not logged', 'data-go="sleep"')}</div>
      <div class="rlb-row"><div><small>Sleep need tonight</small><b>${N.need} h</b><span>lights out ${fmtClock(N.bed)}${N.extra ? ` · +${N.extra} min for strain` : ''}${N.pay ? ` · +${N.pay} min debt` : ''}</span></div>
        <div><small>Morning pulse</small><b>${P.today ?? '—'}${P.today != null ? ' <em>bpm</em>' : ''}</b><span>${P.today == null ? '<button class="rlb-btn" data-rlb="pulse">Take it · 30 s</button>' : P.base ? `normal ${P.base}${P.diff >= 5 ? ` · ${P.diff} above: go lighter` : ''}` : 'setting your normal'}</span></div>
        <div><small>Training load</small><b>${A != null ? A.toFixed(2) : '—'}</b><span>${A == null ? 'needs ~3 weeks of training logs' : A > 1.5 ? 'Spike: cut extra jumping' : A > 1.3 ? 'Caution: building fast' : A >= 0.8 ? 'Sweet spot' : 'Lighter than usual'}</span></div></div></section>`;
  }
  let tm = null;
  function pulseSheet() {
    openSheet('Morning pulse', `<p class="small" style="margin:0 0 10px;opacity:.75">Before you get up: two fingers on your wrist or neck. Tap Start and count every beat until it stops.</p>
      <div style="text-align:center"><b id="rlb-left" style="font-size:60px;font-weight:700;line-height:1">30</b><div style="opacity:.7">seconds</div></div>
      <div style="display:flex;justify-content:center;margin:10px 0 14px"><button class="btn pri" data-rlb="start">▶ Start 30 s</button></div>
      <label>Beats counted in 30 s <input id="rlb-beats" type="number" inputmode="numeric" placeholder="e.g. 29"></label>
      <label style="margin-top:8px;display:block">Or resting heart rate from a watch <input id="rlb-bpm" type="number" inputmode="numeric" placeholder="bpm"></label>
      <button class="btn pri" data-rlb="save" style="width:100%;margin-top:12px">Save</button>`);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rlb]'); if (!b) return; const k = b.dataset.rlb;
    if (k === 'pulse') return pulseSheet();
    if (k === 'start') { clearInterval(tm); const end = Date.now() + 30000; try { navigator.vibrate?.(30); } catch {} tm = setInterval(() => { const l = Math.max(0, Math.ceil((end - Date.now()) / 1000)), el = document.getElementById('rlb-left'); if (el) el.textContent = l || 'Stop'; if (!l) { clearInterval(tm); try { navigator.vibrate?.([80, 60, 80]); } catch {} document.getElementById('rlb-beats')?.focus(); } }, 200); return; }
    if (k === 'save') {
      clearInterval(tm); const bpm = Math.round(Number(document.getElementById('rlb-bpm')?.value) || Number(document.getElementById('rlb-beats')?.value) * 2);
      if (!(bpm >= 30 && bpm <= 130)) return toast('Enter a pulse between 30 and 130');
      const D = doc('hub-pulse') || (cache['hub-pulse'] = { v: 1, days: {} }); cache['hub-pulse'] = D; D.days = { ...(D.days || {}), [T()]: { rhr: bpm, at: Date.now() } }; persist('hub-pulse');
      closeSheet(); toast(`Pulse ${bpm} saved`); render();
    }
  });
  const _h = RENDER.home; RENDER.home = (el) => { _h(el); try { el.insertAdjacentHTML('afterbegin', strip()); } catch (e) { console.error(e); } };
  const css = document.createElement('style'); css.textContent = `
.rlb{background:radial-gradient(120% 140% at 0% 0%,rgba(124,92,255,.3),transparent 55%),radial-gradient(90% 120% at 100% 0%,rgba(34,211,238,.16),transparent 55%),linear-gradient(180deg,#0f1530,#0a0f20)!important;border:1px solid rgba(140,160,255,.2)!important}
.rlb-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.rlb-h b{font-size:17px}.rlb-link{font-size:13px;font-weight:600;color:#a5b4fc;text-decoration:none}
.rlb-ds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.rlb-d{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 4px 8px;border-radius:18px;border:1px solid rgba(255,255,255,.07);background:rgba(255,255,255,.035);color:inherit;font:inherit;cursor:pointer;min-width:0}
.rlb-r{--s:min(84px,22vw);width:var(--s);height:var(--s);border-radius:50%;display:grid;place-items:center;background:radial-gradient(closest-side,#0e1428 80%,transparent 82% 100%),conic-gradient(var(--c) calc(var(--p)*1%),rgba(140,160,255,.12) 0);box-shadow:0 0 26px -12px var(--c)}
.rlb-r b{font-size:clamp(18px,5.5vw,25px);font-weight:700}.rlb-l{font-size:10.5px;letter-spacing:.14em;font-weight:600;opacity:.8;margin-top:3px}.rlb-d small{font-size:11px;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.rlb-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}@media(max-width:560px){.rlb-row{grid-template-columns:1fr}}
.rlb-row>div{padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.06);min-width:0}
.rlb-row small{display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;opacity:.6}.rlb-row b{display:block;font-size:22px;margin-top:2px}.rlb-row b em{font-style:normal;font-size:12px;opacity:.6}.rlb-row span{display:block;font-size:12px;opacity:.7;margin-top:2px}
.rlb-btn{margin-top:4px;padding:5px 10px;border-radius:99px;border:1px solid rgba(251,113,133,.45);background:rgba(251,113,133,.12);color:#fecdd3;font:600 12px inherit;cursor:pointer}`;
  document.head.appendChild(css);
  if (location.hash.slice(1) === '' || location.hash === '#home') setTimeout(() => { try { render(); } catch {} }, 0);
} catch (e) { console.error('Recovery bridge failed', e); } })();
