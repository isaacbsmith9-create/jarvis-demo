// ===================== The Hub — v6: Body v1 (recovery · strain · sleep) =====================
// Built only from what is logged; nothing is measured by a sensor, and the cards say so.
//  · Strain 0–21 for a day: training load (logged workouts: minutes × intensity, light .8 / moderate 1 / hard 1.2) plus
//    practice or game from the calendar (practice ×1.1, game ×1.4, counted as it happens; skipped when a practice or game
//    workout is already logged that day). Strain = 21 × (1 − e^(−load / 190)), so it climbs fast at first then flattens.
//  · Strain target from readiness: 75+ → 14–18, 55–74 → 10–14, under 55 → 5–10, no check-in → 10–14.
//  · Morning pulse (doc "hub-pulse" { days: { date: { rhr, at } } }): 30-second count × 2, or type it in. Baseline = median
//    of up to 14 earlier mornings (needs 4). +5 bpm or more = warning (fatigue or getting sick); +3 = watch.
//  · Sleep need tonight = sleep goal + strain extra (strain 14+ → +15 min, 17+ → +30 min) + sleep-debt payback (as before,
//    up to 45 min). h2Debt's bedtime includes it, so the hero, the brief and Body all show the same bedtime.
//  · Today's hero: three dials (Recovery = readiness, Strain with target, Sleep = last night vs goal) replace the single
//    readiness ring. Body space gets Strain, Morning pulse and Sleep need cards.
const H6_K = 190;
const h6PDoc = () => doc('hub-pulse') || (cache['hub-pulse'] = { v: 1, days: {} });
function h6Load(d) {
  const ex = dayDoc(d)?.exercise || [], t = todayIso(), n = nowM(); let load = 0; const parts = [];
  for (const x of ex) { const m = Number(x.mins) || 0, f = EX_INT[x.int] ?? 1; if (!m) continue; load += m * f; parts.push([x.name || x.type || 'Workout', Math.round(m * f), m]); }
  const p = dayDoc(d)?.practice, has = ex.some((x) => /practice|game|scrimmage/i.test(`${x.type} ${x.name}`));
  if (p && !has && d <= t) {
    const st = toMinT(p.start || '15:00'), mins = Number(p.mins) || 120, done = d < t ? mins : Math.max(0, Math.min(mins, n - st));
    if (done > 0) { const f = p.type === 'game' ? 1.4 : 1.1; load += done * f; parts.push([p.type === 'game' ? 'Game' : 'Practice', Math.round(done * f), done]); }
  }
  return { load, parts };
}
const h6Strain = (d = todayIso()) => { const L = h6Load(d); return { ...L, strain: Math.round(21 * (1 - Math.exp(-L.load / H6_K)) * 10) / 10 }; };
function h6Target(d = todayIso()) {
  const rd = hubSafe(() => hpReady(d), null);
  if (rd == null) return { lo: 10, hi: 14, why: 'normal day (no check-in yet)' };
  return rd >= 75 ? { lo: 14, hi: 18, why: `readiness ${rd}: you can push` } : rd >= 55 ? { lo: 10, hi: 14, why: `readiness ${rd}: train as planned` } : { lo: 5, hi: 10, why: `readiness ${rd}: keep it light` };
}
// ---------- pulse ----------
function h6Pulse(d = todayIso()) {
  const P = h6PDoc().days || {}, today = P[d]?.rhr ?? null;
  const prev = Object.keys(P).filter((k) => k < d && k >= shiftIso(d, -30)).sort().slice(-14).map((k) => P[k].rhr).filter((x) => x > 0).sort((a, b) => a - b);
  const base = prev.length >= 4 ? prev[Math.floor(prev.length / 2)] : null, diff = today != null && base != null ? today - base : null;
  return { today, base, diff, n: prev.length, flag: diff == null ? null : diff >= 5 ? 'high' : diff >= 3 ? 'watch' : diff <= -3 ? 'low' : 'ok' };
}
function h6SavePulse(bpm) {
  bpm = Math.round(Number(bpm)); if (!(bpm >= 30 && bpm <= 130)) return toast('Enter a pulse between 30 and 130');
  const D = h6PDoc(); D.days = { ...(D.days || {}), [todayIso()]: { rhr: bpm, at: Date.now() } };
  for (const k of Object.keys(D.days)) if (k < shiftIso(todayIso(), -180)) delete D.days[k];
  persist('hub-pulse'); const P = h6Pulse(); hubSafe(() => closeSheet());
  toast(P.flag === 'high' ? `Pulse ${bpm}: ${P.diff} above your normal. Take it easier today.` : `Pulse ${bpm} saved${P.base ? ` (normal ${P.base})` : ''}`); refresh();
}
let h6Tm = null;
function h6PulseSheet() {
  clearInterval(h6Tm);
  openSheet('Morning pulse', `<p class="small muted" style="margin:0 0 10px">Before you get up: two fingers on your wrist or neck. Tap Start, count every beat until it stops.</p>
    <div class="h6-tm"><b id="h6-left">30</b><small>seconds</small></div>
    <div class="row" style="gap:8px;justify-content:center;margin:10px 0 14px"><button type="button" class="btn primary" data-h6="start">▶ Start 30 s</button></div>
    <label class="small">Beats counted in 30 s <input id="h6-beats" type="number" inputmode="numeric" min="15" max="65" placeholder="e.g. 29"></label>
    <p class="tiny muted" style="margin:6px 0 10px">Or type your resting heart rate from a watch: <input id="h6-bpm" type="number" inputmode="numeric" min="30" max="130" placeholder="bpm" style="width:90px"></p>
    <button type="button" class="btn primary" data-h6="save" style="width:100%">Save</button>`, () => {});
}
function h6Timer() {
  clearInterval(h6Tm); const end = Date.now() + 30000, el = () => document.getElementById('h6-left');
  hubSafe(() => navigator.vibrate?.(30));
  h6Tm = setInterval(() => { const l = Math.max(0, Math.ceil((end - Date.now()) / 1000)); if (el()) el().textContent = l; if (!l) { clearInterval(h6Tm); hubSafe(() => navigator.vibrate?.([80, 60, 80])); if (el()) el().textContent = 'Stop'; document.getElementById('h6-beats')?.focus(); } }, 200);
}
// ---------- sleep need ----------
function h6Extra(d = todayIso()) { const s = h6Strain(d).strain; return s >= 17 ? 30 : s >= 14 ? 15 : 0; }
{ const _d = h2Debt; h2Debt = function (t = todayIso()) { const D = _d(t), x = hubSafe(() => h6Extra(t), 0) || 0; return x ? { ...D, bed: ccHHMM(((toMinT(D.bed) - x) % 1440 + 1440) % 1440), extra: x } : { ...D, extra: 0 }; }; }
function h6Need(t = todayIso()) { const D = h2Debt(t), goal = D.goal || hubSafe(() => rvGoal(), 9) || 9; return { goal, strainX: D.extra || 0, pay: D.pay || 0, need: r1(goal + ((D.extra || 0) + (D.pay || 0)) / 60), bed: D.bed }; }
function h6SleepPerf(t = todayIso()) { const h = doc('rl-sleep')?.nights?.[t]?.asleepH, g = hubSafe(() => rvGoal(), 9) || 9; return h > 0 ? { h, g, pct: Math.round(Math.min(100, h / g * 100)) } : null; }

// ---------- dials (Today hero) ----------
const h6Dial = (cls, p, c, val, lbl, sub, attrs) => `<button type="button" class="h6-dial ${cls}" ${attrs}><div class="h2-ring h6-r" style="--p:${Math.max(0, Math.min(100, Math.round(p)))};--c:${c}"><b>${val}</b></div><span class="h6-dl">${lbl}</span><small>${sub}</small></button>`;
function h6Dials() {
  const t = todayIso(), rd = hubSafe(() => hpReady(t), null), S = h6Strain(t), T = h6Target(t), SP = h6SleepPerf(t), P = h6Pulse(t);
  const rc = rd == null ? '#64748b' : rd >= 75 ? '#2dd4bf' : rd >= 55 ? '#fbbf24' : '#fb7185', sc = S.strain > T.hi ? '#fb7185' : S.strain >= T.lo ? '#3b82f6' : '#60a5fa';
  const rsub = P.today != null ? `pulse ${P.today}${P.flag === 'high' ? ' ⚠' : ''}` : rdDone(t) ? 'ready' : 'check in';
  return `<div class="h6-dials">
    ${h6Dial('rec', rd ?? 0, rc, rd ?? '—', 'RECOVERY', esc(rsub), 'data-ml2="open" aria-label="Recovery: open check-in"')}
    ${h6Dial('str', S.strain / 21 * 100, sc, S.strain.toFixed(1), 'STRAIN', `target ${T.lo}–${T.hi}`, 'data-h3go="body" aria-label="Strain: open Body"')}
    ${h6Dial('slp', SP ? SP.pct : 0, '#a78bfa', SP ? SP.pct + '%' : '—', 'SLEEP', SP ? `${r1(SP.h)} of ${SP.g} h` : 'log in check-in', 'data-h3go="body" aria-label="Sleep: open Body"')}
  </div>${P.today == null && nowM() < 12 * 60 ? '<button type="button" class="h6-pchip" data-h6="pulse">❤️ 30-second morning pulse</button>' : ''}`;
}

// ---------- Body cards ----------
function h6StrainCard() {
  const t = todayIso(), S = h6Strain(t), T = h6Target(t), days = Array.from({ length: 7 }, (_, i) => shiftIso(t, i - 6)), vals = days.map((d) => h6Strain(d).strain);
  const avg = r1(vals.slice(0, 6).reduce((a, b) => a + b, 0) / 6), msg = S.strain > T.hi ? 'Over today’s target. Recovery matters tonight.' : S.strain >= T.lo ? 'In the target range.' : T.hi - S.strain > 4 && nowM() < 18 * 60 ? `Room for about ${r1(T.lo - S.strain)}+ more today.` : 'Under target.';
  return `<section class="card h6-card"><div class="row" style="justify-content:space-between"><h3>🔥 Strain</h3><span class="tiny muted">0–21 · from logged training</span></div>
    <div class="h6-big"><b>${S.strain.toFixed(1)}</b><div><span class="h6-band"><i style="left:${T.lo / 21 * 100}%;width:${(T.hi - T.lo) / 21 * 100}%"></i><em style="left:${Math.min(100, S.strain / 21 * 100)}%"></em></span><small>Target ${T.lo}–${T.hi} · ${esc(T.why)}</small></div></div>
    <p class="small" style="margin:6px 0 0">${msg}</p>
    ${S.parts.length ? `<ul class="h6-parts">${S.parts.map(([n, l, m]) => `<li><span>${esc(n)}</span><small>${fmtDur(m)}</small></li>`).join('')}</ul>` : '<p class="small muted" style="margin:6px 0 0">Nothing logged yet today. Practice from your calendar counts as it happens.</p>'}
    <h4 class="cc-h" style="margin-top:12px">Last 7 days · avg ${avg}</h4>${h3BarsSvg(vals, { labels: days.map((d) => DOW[parseIso(d).getDay()].slice(0, 2)), fmt: (v) => r1(v), c1: '#60a5fa', c2: '#7c5cff', title: 'Strain, last 7 days', h: 130 })}</section>`;
}
function h6PulseCard() {
  const P = h6Pulse(), D = h6PDoc().days || {}, days = Array.from({ length: 14 }, (_, i) => shiftIso(todayIso(), i - 13)), pts = days.map((d) => D[d]?.rhr ?? null);
  const note = P.today == null ? 'Not taken yet today. Best right after you wake up, before getting out of bed.' : P.base == null ? `Saved. ${4 - P.n > 0 ? `${4 - P.n} more morning${4 - P.n > 1 ? 's' : ''} until your normal is set.` : ''}` : P.flag === 'high' ? `⚠️ ${P.diff} bpm above your normal (${P.base}). Often a sign of fatigue, poor sleep or getting sick. Go lighter and hydrate.` : P.flag === 'watch' ? `A little high: +${P.diff} vs your normal (${P.base}). Watch it.` : P.flag === 'low' ? `Below your normal (${P.base}). Well recovered.` : `Right at your normal (${P.base}).`;
  return `<section class="card h6-card"><div class="row" style="justify-content:space-between"><h3>❤️ Morning pulse</h3><button type="button" class="btn sm${P.today == null ? ' primary' : ''}" data-h6="pulse">${P.today == null ? 'Take it (30 s)' : 'Redo'}</button></div>
    <div class="h6-big"><b>${P.today ?? '—'}</b><div><small>bpm resting${P.base ? ` · normal ${P.base}` : ''}</small></div></div>
    <p class="small ${P.flag === 'high' ? 'h6-warn' : ''}" style="margin:6px 0 0">${note}</p>
    ${pts.filter((x) => x != null).length >= 2 ? h3LineSvg([{ pts, color: '#fb7185', name: 'Pulse' }], { labels: days.map((d) => `${parseIso(d).getMonth() + 1}/${parseIso(d).getDate()}`), target: P.base, targetLabel: 'Normal', fmt: (v) => Math.round(v), title: 'Morning pulse, 14 days', h: 140 }) : ''}</section>`;
}
function h6SleepCard() {
  const N = h6Need(), SP = h6SleepPerf();
  return `<section class="card h6-card"><div class="row" style="justify-content:space-between"><h3>😴 Sleep need tonight</h3><span class="tiny muted">${SP ? `last night ${r1(SP.h)} h · ${SP.pct}%` : 'last night not logged'}</span></div>
    <div class="h6-big"><b>${N.need} h</b><div><small>lights out by <b>${fmtClock(N.bed)}</b></small></div></div>
    <ul class="h6-parts"><li><span>Base goal</span><small>${N.goal} h</small></li>${N.strainX ? `<li><span>Today’s strain</span><small>+${N.strainX} min</small></li>` : ''}${N.pay ? `<li><span>Sleep debt payback</span><small>+${N.pay} min</small></li>` : ''}</ul></section>`;
}

// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => { const hero = el.querySelector('.h2-hero'); if (!hero) return; hero.querySelector('.h2-rb')?.remove(); hero.querySelector('.h2-top')?.insertAdjacentHTML('afterend', h6Dials()); }); }; }
{ const _b = HUB.body; HUB.body = (el) => { _b(el); hubSafe(() => el.querySelector('.h5-sum')?.insertAdjacentHTML('afterend', h6StrainCard() + h6PulseCard() + h6SleepCard())); }; }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-h6]'); if (!b) return; const k = b.dataset.h6;
  if (k === 'pulse') return h6PulseSheet();
  if (k === 'start') return h6Timer();
  if (k === 'save') { const beats = Number(document.getElementById('h6-beats')?.value), bpm = Number(document.getElementById('h6-bpm')?.value); clearInterval(h6Tm); return h6SavePulse(bpm || beats * 2); }
});
RC_SC.pulse = ['❤️', 'Morning pulse', () => h6PulseSheet()];
window.Ecosystem = { ...(window.Ecosystem || {}), body: { strain: h6Strain, target: h6Target, pulse: h6Pulse, need: h6Need } };
{ const _k = h4KItems; h4KItems = function () { const L = _k(); L.splice(1, 0, { ic: '❤️', t: 'Morning pulse (30 s)', s: 'Body', run: () => h6PulseSheet() }); return L; }; }
