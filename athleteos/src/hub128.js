// ===== hub128: the new Home (preview). A separate page next to the current home, reading the same data.
// Nothing here writes data. The current home stays exactly as it is; this is for looking at first.
// Phase 1: four metric cards and Today's Focus. Quotes: only ones already in the Hub; none are invented.
const H2 = { seen: false };
const h2Css = () => { if (document.getElementById('h2-css')) return; const s = document.createElement('style'); s.id = 'h2-css'; s.textContent = `
.h2{display:grid;gap:12px;max-width:760px;margin:0 auto;padding:4px 0 120px;color:var(--fg);box-sizing:border-box;width:100%}
.h2 *{box-sizing:border-box}
.h2-top{display:flex;justify-content:space-between;align-items:flex-end;gap:8px;padding:6px 2px 0}
.h2-top h1{margin:0;font-size:26px;font-weight:700;letter-spacing:-.01em}
.h2-top small{color:var(--muted);font-size:13px}
.h2-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.h2-m{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:4px;min-width:0;min-height:96px}
.h2-m .k{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:600}
.h2-m .v{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.1}
.h2-m .v small{font-size:13px;color:var(--muted);font-weight:500}
.h2-m .s{font-size:12px;color:var(--muted);line-height:1.3}
.h2-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:14px;display:grid;gap:8px;min-width:0}
.h2-card h2{margin:0;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);font-weight:600}
.h2-pri{font-size:17px;font-weight:600;line-height:1.3}
.h2-p{margin:0;color:var(--muted);font-size:13px;line-height:1.4}
.h2-b{align-self:flex-start;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);border-radius:10px;padding:8px 12px;font:inherit;font-size:13px;cursor:pointer;min-height:34px}
.h2-empty{color:var(--muted);font-size:13px;margin:0}
.h2-pg{display:grid;gap:8px;min-width:0}
.h2-track{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch;min-width:0;overscroll-behavior-x:contain}
.h2-track::-webkit-scrollbar{display:none}
.h2-page{flex:0 0 100%;min-width:0;scroll-snap-align:start;max-height:200px;overflow-y:auto;padding-right:2px}
.h2-dots{display:flex;gap:6px;justify-content:center;align-items:center}
.h2-dots span{display:block;width:7px;height:7px;border-radius:50%;background:var(--line2,#34405a);cursor:pointer;padding:6px;background-clip:content-box}
.h2-dots span.on{background-color:var(--fg);width:16px;border-radius:4px}
.h2-tabs{display:flex;gap:6px;flex-wrap:wrap}
.h2-tabs button{border:1px solid var(--line);background:transparent;color:var(--muted);border-radius:99px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer}
.h2-tabs button.on{color:var(--fg);border-color:var(--fg)}
.h2-li{display:grid;grid-template-columns:62px minmax(0,1fr) auto;gap:8px;align-items:baseline;font-size:14px;padding:5px 0;border-top:1px solid var(--line)}
.h2-li:first-child{border-top:0}
.h2-li span{color:var(--muted);font-variant-numeric:tabular-nums;font-size:12px}
.h2-li b{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.h2-li.dn b{color:var(--muted);text-decoration:line-through}
.h2-now{color:var(--fg);font-weight:600}
.h2-dev{display:flex;background:var(--surface);border:1px solid var(--line);border-radius:11px;padding:3px;align-self:center}
.h2-dev button{background:none;border:0;color:var(--muted);padding:6px 12px;border-radius:8px;cursor:pointer;font:inherit;font-weight:600;font-size:13px;min-height:30px}
.h2-dev button.on{background:var(--surface-2);color:var(--fg)}
/* iPhone: the whole home fits one screen, nothing scrolls */
.h2.phone{height:auto;min-height:0;max-width:430px;grid-template-rows:auto auto 1fr;overflow:hidden;padding-bottom:calc(120px + env(safe-area-inset-bottom,0px))}
.h2.phone .h2-top{display:none}
.h2.phone .h2-m{min-height:0;padding:10px}
.h2.phone .h2-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
.h2.phone .h2-m{min-height:0;padding:9px 8px;gap:2px}
.h2.phone .h2-m .k{font-size:9px;letter-spacing:.04em}
.h2.phone .h2-m .v{font-size:19px}
.h2.phone .h2-m .v small{font-size:10px}
.h2.phone .h2-m .s{display:none}
.h2.phone .h2-m .v{font-size:22px}
.h2.phone .h2-metrics{gap:6px}
.h2.phone .h2-row{min-height:0}
.h2.phone .h2-card{overflow:auto;min-height:0;-webkit-overflow-scrolling:touch}
/* Computer: wide layout, metrics in one row, focus beside them */
.h2.computer{max-width:1100px;padding-bottom:24px}
.h2.computer .h2-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}
.h2.computer .h2-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}

`; document.head.appendChild(s); h2LookCss(); };

const h2Num = (v, unit = '') => (v == null || v === '' || Number.isNaN(+v) ? '—' : `${Math.round(+v * 10) / 10}${unit}`);

function h2Metrics(t) {
  const ready = hubSafe(() => hpReady(t), null);
  const strain = hubSafe(() => rb_strainOf(t), null);
  const sleep = hubSafe(() => rb_slOf(t), null);
  const days7 = Array.from({ length: 7 }, (_, i) => shiftIso(t, -6 + i));
  const load7 = hubSafe(() => days7.reduce((a, d) => a + (loadOf(d) || 0), 0), null);
  const logged7 = hubSafe(() => days7.filter((d) => (exList(d) || []).length).length, 0);
  return [
    ['Readiness', `<div class="v">${h2Num(ready)}</div>`, ready == null ? 'No check-in yet today' : 'From today’s check-in'],
    ['Recovery', `<div class="v">${sleep == null ? '—' : h2Num(sleep, ' h')}</div>`, sleep == null ? 'Sleep not logged' : 'Last night’s sleep'],
    ['Strain', `<div class="v">${h2Num(strain)} <small>/ 21</small></div>`, strain == null || strain === 0 ? 'Nothing logged today' : 'From today’s logged training'],
    ['Training load', `<div class="v">${load7 == null || !logged7 ? '—' : Math.round(load7)} <small>load</small></div>`, logged7 ? `Last 7 days · ${logged7} day${logged7 === 1 ? '' : 's'} logged` : 'Nothing logged in 7 days'],
  ].map(([k, v, s]) => `<article class="h2-m"><span class="k">${k}</span>${v}<span class="s">${s}</span></article>`).join('');
}

// Today’s priority: the first thing on today’s plan that is not done yet (from the same plan the Week board uses).
function h2Focus(t) {
  const items = hubSafe(() => dpItems(t), []) || [];
  const next = items.find((x) => !x.done);
  if (!items.length) return { line: 'Nothing planned yet. Add the first thing you want to do today.', sub: 'Open the Week calendar to plan the day.' };
  if (!next) return { line: 'Everything planned for today is done.', sub: 'Rest, or pick the next thing.' };
  return { line: next.title || 'Next item', sub: next.time ? `${wcHm(next.st)}${next.end ? ' – ' + wcHm(next.end) : ''}` : '' };
}
// Use only quotes that are already in the Hub. If there are none, the slot says so.
function h2Quote() {
  const q = hubSafe(() => (typeof DAILY_QUOTES !== 'undefined' ? DAILY_QUOTES : null), null);
  return Array.isArray(q) && q.length ? q[0] : null;
}
function h2Schedule(t) {
  const row = (x) => `<div class="h2-li ${x.done ? 'dn' : ''}"><span>${x.st != null ? wcHm(x.st) : ''}</span><b>${esc(x.title || 'Untitled')}</b><span>${x.en && x.st != null ? wcDur(x.en - x.st) : ''}</span></div>`;
  const dayItems = (d) => (hubSafe(() => wcEvents(d), []) || []).map((x) => ({ st: x.st, en: x.en, title: x.ev.title, type: x.ev.type, done: x.done }));
  const today = dayItems(t), tomorrow = dayItems(shiftIso(t, 1));
  const nowM = nowM_() ;
  const nextIdx = today.findIndex((x) => x.st >= nowM && !x.done);
  const todayHtml = today.length ? today.map((x, i) => (i === nextIdx ? row(x).replace('class="h2-li', 'class="h2-li h2-now') : row(x))).join('') : '<p class="h2-empty">Nothing planned today.</p>';
  const tomorrowHtml = tomorrow.length ? tomorrow.map(row).join('') : '<p class="h2-empty">Nothing planned tomorrow yet.</p>';
  const week = Array.from({ length: 7 }, (_, i) => { const d = shiftIso(t, i), n = (hubSafe(() => wcEvents(d), []) || []).length; return `<div class="h2-li"><span>${parseIso(d).toLocaleDateString(undefined, { weekday: 'short' })}</span><b>${n ? n + ' planned' : 'Light day'}</b><span>${n >= 5 ? 'busy' : n ? '' : ''}</span></div>`; }).join('');
  const up = [];
  for (let i = 0; i < 30 && up.length < 8; i++) { const d = shiftIso(t, i); for (const x of dayItems(d)) up.push({ ...x, d }); }
  const upHtml = up.length ? up.slice(0, 8).map((x) => `<div class="h2-li"><span>${parseIso(x.d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><b>${esc(x.title || 'Untitled')}</b><span>${x.st != null ? wcHm(x.st) : ''}</span></div>`).join('') : '<p class="h2-empty">Nothing coming up in the next 30 days.</p>';
  return [['Today', todayHtml], ['Tomorrow', tomorrowHtml], ['This week', week], ['Upcoming', upHtml]];
}
const nowM_ = () => new Date().getHours() * 60 + new Date().getMinutes();
function h2Pager(id, pages) {
  return `<div class="h2-pg" data-pg="${id}"><div class="h2-track" tabindex="0" aria-label="${id} pages">${pages.map(([n, html]) => `<section class="h2-page" aria-label="${n}">${html}</section>`).join('')}</div>
    <div class="h2-dots" role="tablist">${pages.map(([n], i) => `<span role="tab" tabindex="0" aria-label="${n}" data-h2dot="${i}" class="${i === 0 ? 'on' : ''}"></span>`).join('')}</div></div>`;
}
function h2Bind(el) {
  el.querySelectorAll('.h2-pg').forEach((pg) => {
    const tr = pg.querySelector('.h2-track'), dots = [...pg.querySelectorAll('[data-h2dot]')];
    dots.forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); tr.scrollLeft = (+b.dataset.h2dot) * tr.clientWidth; }));
    tr.addEventListener('scroll', () => { const i = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)); dots.forEach((d, k) => d.classList.toggle('on', k === i)); }, { passive: true });
  });
}

// ---- first page: the life dashboard (real data only; a missing value shows "not logged") ----
const h2Pts = (arr) => { const v = arr.map((x) => (x == null ? null : +x)); const ok = v.filter((x) => x != null); if (ok.length < 2) return null; const lo = Math.min(...ok), hi = Math.max(...ok), span = hi - lo || 1; const W = 100, H = 30; return v.map((x, i) => (x == null ? null : `${(i / (v.length - 1)) * W},${H - ((x - lo) / span) * (H - 4) - 2}`)).filter(Boolean).join(' '); };
const h2Spark = (arr, col) => { const pts = h2Pts(arr); return pts ? `<svg viewBox="0 0 100 30" preserveAspectRatio="none" class="h2-sp"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>` : `<div class="h2-sp-none">not logged</div>`; };
// 24-hour ring for the day: each hour lights in the color of the calendar block that covers it; untracked hours stay dark.
function h2TimeRing(t) {
  const lit = Array(24).fill(null), byTitle = {};
  for (const x of hubSafe(() => wcEvents(t), []) || []) {
    const c = wcCatOfEv(x.ev);
    for (let m = x.st; m < x.en; m += 60) { const h = Math.floor(m / 60); if (h >= 0 && h < 24) lit[h] = c[3]; }
    const k = x.ev.title || c[1]; byTitle[k] = { mins: (byTitle[k]?.mins || 0) + (x.en - x.st), c: c[3] };
  }
  const litN = lit.filter(Boolean).length, NS = 'http://www.w3.org/2000/svg', cx = 46, cy = 46, r0 = 30, r1 = 42;
  const segs = lit.map((col, h) => {
    const a0 = (h / 24) * 2 * Math.PI - Math.PI / 2 + 0.03, a1 = ((h + 1) / 24) * 2 * Math.PI - Math.PI / 2 - 0.03;
    const p = (r, a) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
    return `<path d="M${p(r1, a0)} A${r1} ${r1} 0 0 1 ${p(r1, a1)} L${p(r0, a1)} A${r0} ${r0} 0 0 0 ${p(r0, a0)} Z" fill="${col || 'rgba(255,255,255,.08)'}"/>`;
  }).join('');
  return `<button type="button" class="h2-tr" data-h2time="1" aria-label="Time today: ${litN} hours tracked, open the hour map">
    <svg viewBox="0 0 92 92" width="64" height="64" aria-hidden="true">${segs}</svg>
    <span class="h2-trt"><b>${litN}h</b> tracked today<small>${24 - litN}h left unlogged</small></span>
  </button>`;
}
function h2Dash(t) {
  const days = Array.from({ length: 7 }, (_, i) => shiftIso(t, -6 + i));
  const sleep = days.map((d) => hubSafe(() => rb_slOf(d), null));
  const ready = days.map((d) => hubSafe(() => hpReady(d), null));
  const minsOn = (d) => (exList(d) || []).reduce((a, x) => a + (+x.mins || 0), 0);
  const train = days.map((d) => { const m = minsOn(d); return m ? m : null; });
  const H = hbDoc().list || [];
  const habitPct = days.map((d) => (H.length ? Math.round(H.filter((h) => deDone(h, d)).length / H.length * 100) : null));
  const planned = days.map((d) => hubSafe(() => wcPlanned(d), 0) || 0), pdone = days.map((d) => hubSafe(() => wcDone(d), 0) || 0);
  const planPct = days.map((d, i) => (planned[i] ? Math.round(pdone[i] / planned[i] * 100) : null));
  const i7 = 6;
  const kcalNow = hubSafe(() => (hasFood(t) ? totalsOf(t).calories : null), null), kcalGoalNow = hubSafe(() => targets(t).calories, 0) || 0;
  const comp = [['Sleep', sleep[i7] == null ? null : Math.min(100, Math.round(sleep[i7] / 8 * 100)), '#a78bfa'], ['Recovery', ready[i7], '#34d399'], ['Training', train[i7] == null ? null : Math.min(100, Math.round(train[i7] / 60 * 100)), '#60a5fa'], ['Nutrition', kcalNow != null && kcalGoalNow ? Math.min(100, Math.round(kcalNow / kcalGoalNow * 100)) : null, '#f59e0b'], ['Habits', habitPct[i7], '#f5b301'], ['Plan done', planPct[i7], '#f472b6']];
  const have = comp.filter(([, v]) => v != null);
  const score = have.length ? Math.round(have.reduce((a, [, v]) => a + v, 0) / have.length) : null;
  const R = 34, C = 2 * Math.PI * R, dash = score == null ? 0 : C * score / 100;
  const ring = `<svg viewBox="0 0 84 84" class="h2-ring" aria-label="Life score"><circle cx="42" cy="42" r="${R}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="7"/>${score == null ? '' : `<circle cx="42" cy="42" r="${R}" fill="none" stroke="#8b7bff" stroke-width="7" stroke-linecap="round" stroke-dasharray="${dash} ${C}" transform="rotate(-90 42 42)"/>`}</svg>`;
  const bars = comp.map(([k, v, c]) => `<div class="h2-bar"><span>${k}</span><i><b style="width:${v == null ? 0 : v}%;background:${c}"></b></i><em>${v == null ? '—' : v}</em></div>`).join('');
  // Each tile is a circle rating: the ring fills to the day's value, with no trend line.
  const kcal = hubSafe(() => (hasFood(t) ? totalsOf(t).calories : null), null), kcalGoal = hubSafe(() => targets(t).calories, 0) || 0;
  const nutPct = kcal != null && kcalGoal ? Math.min(100, Math.round(kcal / kcalGoal * 100)) : null;
  const tile = (k, val, sub, pct, col) => {
    const R = 16, C = 2 * Math.PI * R, dash = pct == null ? 0 : C * pct / 100;
    const ring = `<svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true"><circle cx="22" cy="22" r="${R}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="5"/>${pct == null ? '' : `<circle cx="22" cy="22" r="${R}" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 22 22)"/>`}</svg>`;
    return `<article class="h2-tile h2-ring-tile">${ring}<div class="h2-rt"><span>${k}</span><b>${val}</b><small>${sub}</small></div></article>`;
  };
  const sleepTxt = sleep[i7] == null ? '—' : `${Math.round(sleep[i7] * 10) / 10} h`;
  const tiles = [
    tile('Sleep', sleepTxt, sleep[i7] == null ? 'not logged' : 'goal 8 h', sleep[i7] == null ? null : Math.min(100, Math.round(sleep[i7] / 8 * 100)), '#a78bfa'),
    tile('Recovery', ready[i7] == null ? '—' : Math.round(ready[i7]), ready[i7] == null ? 'no check-in' : 'readiness', ready[i7], '#34d399'),
    tile('Training', train[i7] == null ? '—' : `${train[i7]} min`, train[i7] == null ? 'nothing today' : 'today', train[i7] == null ? null : Math.min(100, Math.round(train[i7] / 60 * 100)), '#60a5fa'),
    tile('Nutrition', kcal == null ? '—' : `${Math.round(kcal)}`, kcal == null ? 'not logged' : `of ${kcalGoal} kcal`, nutPct, '#f59e0b'),
    tile('Habits', habitPct[i7] == null ? '—' : `${habitPct[i7]}%`, H.length ? `${H.length} habits` : 'no habits yet', habitPct[i7], '#f5b301'),
  ].join('');
  const quick = `<div class="h2-quick"><button type="button" class="h2-b" data-h2log="fuel">Log food</button><button type="button" class="h2-b" data-h2log="hours">Log hour</button></div>`;
  const hrows = H.slice(0, 8).map((h) => `<div class="h2-hr"><span>${esc(h.name || h.title || 'Habit')}</span><div class="h2-dots">${days.map((d) => `<i class="${deDone(h, d) ? 'on' : ''}"></i>`).join('')}</div></div>`).join('') || '<p class="h2-empty">No habits yet. Add them on the Habits page.</p>';
  return `<section class="h2-life" aria-label="Life dashboard">
    <div class="h2-lifetop">${ring}<div class="h2-scoretxt"><b>${score == null ? '—' : score}</b><small>${score == null ? 'Log sleep, training or habits to see a score' : 'Average of: ' + have.map(([k]) => k.toLowerCase()).join(', ')}</small></div><div class="h2-bars">${bars}</div></div>
    <div class="h2-tiles">${tiles}</div>
    ${h2TimeRing(t)}
    ${quick}
    <div class="h2-hbox"><h2>Habits · last 7 days</h2>${hrows}</div>
  </section>`;
}
// ---- Habits widget: Today (check off, saved through the existing habit store) and Progress (last 7 days) ----
function h2HabCss() {
  if (document.getElementById('h2-hab-css')) return;
  const st = document.createElement('style'); st.id = 'h2-hab-css';
  st.textContent = `.h2-hab{display:flex;flex-direction:column;gap:8px}
.h2-hab-row{display:flex;align-items:center;gap:10px;min-height:44px;width:100%;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:8px 10px;box-sizing:border-box;color:#ecebff;font:inherit;text-align:left}
.h2-hab-row .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.h2-hab-row .ck{width:24px;height:24px;border-radius:8px;border:1.5px solid rgba(139,123,255,.6);display:flex;align-items:center;justify-content:center;flex:0 0 auto;font-size:14px;color:#fff}
.h2-hab-row.on .ck{background:linear-gradient(135deg,#8b7bff,#5aa9ff);border-color:transparent}
.h2-hab-row.on .nm{color:#a7a4c4;text-decoration:line-through}
.h2-hab-row.auto{cursor:default}
.h2-hab-row .tag{font-size:10px;color:#8d8aa8;text-transform:uppercase;letter-spacing:.06em}
.h2-hab-pr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;align-items:center;font-size:13px;color:#d7d5f2}
.h2-hab-pr .d{display:flex;gap:3px}
.h2-hab-pr .d i{width:10px;height:10px;border-radius:3px;background:rgba(255,255,255,.08)}
.h2-hab-pr .d i.on{background:linear-gradient(135deg,#8b7bff,#5aa9ff)}
.h2-hab-pr .d i.t{box-shadow:0 0 0 1px #8b7bff}
.h2-hab-sum{font-size:12px;color:#a7a4c4}
.h2-tr{all:unset;cursor:pointer;display:flex;align-items:center;gap:12px;background:rgba(255,255,255,.03);border:1px solid rgba(139,123,255,.2);border-radius:16px;padding:10px 12px;box-sizing:border-box;width:100%}
.h2-trt{display:flex;flex-direction:column;font-size:13px;color:#d7d5f2}
.h2-trt b{font-size:18px;color:#f4f3ff;font-variant-numeric:tabular-nums}
.h2-trt small{font-size:11px;color:#8d8aa8}
.h2-tiles .h2-ring-tile{display:flex!important;flex-direction:row!important;align-items:center!important;gap:8px;padding:8px 9px}
.h2-tiles .h2-ring-tile>svg{flex:0 0 44px;width:44px!important;height:44px!important}
.h2-rt{display:flex;flex-direction:column;min-width:0}
.h2-rt span{font-size:9px;letter-spacing:.06em;text-transform:uppercase;color:#a7a4c4}
.h2-rt b{font-size:15px;color:#f4f3ff;font-variant-numeric:tabular-nums}
.h2-rt small{font-size:10px;color:#8d8aa8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.h2-quick{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.h2-quick .h2-b{padding:8px 10px;font-size:12px;min-height:36px}`;
  document.head.appendChild(st);
}
function h2Habits(t) {
  const H = (hubSafe(() => hbDoc().list, []) || []);
  if (!H.length) return h2Pager('habits', [
    ['Today', `<p class="h2-p" style="margin:0">No habits yet. Pick 3–5 daily habits on the Habits page.</p><button type="button" class="h2-b" data-h2habgo="1">Pick habits</button>`],
    ['Progress', `<p class="h2-p" style="margin:0">Your last 7 days show here once you have habits.</p>`]]);
  const done = H.filter((h) => hubSafe(() => hbDone(h, t), false)).length;
  const today = H.map((h) => {
    const on = !!hubSafe(() => hbDone(h, t), false), auto = !!h.auto;
    return `<button type="button" class="h2-hab-row ${on ? 'on' : ''} ${auto ? 'auto' : ''}" ${auto ? 'disabled' : `data-h2hab="${esc(h.id)}"`} aria-pressed="${on}"><span class="ck">${on ? '✓' : ''}</span><span class="nm">${esc(h.name || 'Habit')}</span>${auto ? '<span class="tag">auto</span>' : ''}</button>`;
  }).join('');
  const days = Array.from({ length: 7 }, (_, i) => shiftIso(t, -6 + i));
  const rows = H.map((h) => {
    const cells = days.map((d) => (hubSafe(() => deDone(h, d), false) ? 1 : 0));
    const n = cells.filter(Boolean).length;
    return `<div class="h2-hab-pr"><span>${esc(h.name || 'Habit')}</span><b style="font-variant-numeric:tabular-nums">${n}/7</b><div class="d" style="grid-column:1/3">${cells.map((c, i) => `<i class="${c ? 'on' : ''} ${i === 6 ? 't' : ''}"></i>`).join('')}</div></div>`;
  }).join('');
  const weekPct = Math.round(H.reduce((a, h) => a + days.filter((d) => hubSafe(() => deDone(h, d), false)).length, 0) / (H.length * 7) * 100);
  return h2Pager('habits', [
    ['Today', `<div class="h2-hab">${today}</div><div class="h2-hab-sum">${done}/${H.length} done today</div>`],
    ['Progress', `<div class="h2-hab">${rows}</div><div class="h2-hab-sum">Last 7 days: ${weekPct}% of check-offs</div>`],
  ]);
}

function h2Render(el) {
  h2Css();
  h2HabCss();
  const t = todayIso(), F = h2Focus(t), Q = h2Quote(), dev = f27Device();
  el.innerHTML = `<div class="h2 ${dev}">
    <div class="h2-dev" role="group" aria-label="Layout" style="align-self:stretch;justify-content:space-between;align-items:center;display:flex"><small style="color:var(--muted);font-size:12px;padding:0 8px">${parseIso(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</small>${['phone', 'computer'].map((d) => `<button type="button" class="${d === dev ? 'on' : ''}" data-h2dev="${d}" aria-pressed="${d === dev}">${d === 'phone' ? 'iPhone' : 'Computer'}</button>`).join('')}</div>
    <header class="h2-top"><div><h1>Home</h1><small>${parseIso(t).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</small></div>
      <button type="button" class="h2-b" data-h2back="1">Current home</button></header>
    ${h2Dash(t)}
    <div class="h2-row"><section class="h2-card" aria-label="Today’s focus"><h2>Today’s focus</h2>
      <div class="h2-pri">${esc(F.line)}</div>${F.sub ? `<p class="h2-p">${esc(F.sub)}</p>` : ''}
      ${Q ? `<h2 style="margin-top:6px">Inspiration</h2><blockquote class="h2-p" style="margin:0">“${esc(Q.text)}”</blockquote><p class="h2-p" style="margin:0">— ${esc(Q.by || '')}</p>` : ''}
    </section></div>
    <section class="h2-card" aria-label="Schedule"><h2>Schedule</h2>${h2Pager('schedule', h2Schedule(t))}
      <button type="button" class="h2-b" data-h2planner="1">View planner</button></section>
    <section class="h2-card" aria-label="Habits"><h2>Habits</h2>${h2Habits(t)}</section>
  </div>`;
  h2Bind(el);
  el.querySelectorAll('[data-h2hab]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); hubSafe(() => hbToggle(b.dataset.h2hab, t)); });
  el.querySelectorAll('[data-h2habgo]').forEach((b) => b.onclick = () => go('hub', 'habits'));
  el.querySelectorAll('[data-h2time]').forEach((b) => b.onclick = () => go('hub', 'hours'));
  el.querySelectorAll('[data-h2log]').forEach((b) => b.onclick = () => go('hub', b.dataset.h2log));
  el.querySelectorAll('[data-h2planner]').forEach((b) => b.onclick = () => go('hub', 'wcal'));
  el.querySelectorAll('[data-h2back]').forEach((b) => b.onclick = () => HUB.home(el));
  el.querySelectorAll('[data-h2dev]').forEach((b) => b.onclick = () => { try { localStorage.setItem('hub-device', b.dataset.h2dev); } catch {} h2Render(el); });
}
HUB.home2 = (el) => h2Render(el);
SUBS.hub.push(['home2', 'New home (preview)']);
H3_I.home2 = APIC.today || APIC.home;

// Look for the new home: deep charcoal, refined purple and blue accents, soft borders, even spacing.
function h2LookCss() {
  if (document.getElementById('h2-look-css')) return;
  const st = document.createElement('style'); st.id = 'h2-look-css';
  st.textContent = `
.h2{--h2-bg:#0c0b12;--h2-card:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.02));--h2-line:rgba(139,123,255,.20);--h2-acc:#8b7bff;--h2-acc2:#5aa9ff;--h2-mute:#a7a4c4;gap:14px;padding:6px 0 120px}
body:has(.h2) , .h2-wrap{background:var(--h2-bg)}
.h2-top h1{font-size:28px;font-weight:700;color:#f4f3ff}
.h2-top small{color:var(--h2-mute);font-size:13px}
.h2-dev{background:rgba(255,255,255,.03);border-color:var(--h2-line)}
.h2-dev button.on{background:linear-gradient(135deg,rgba(139,123,255,.35),rgba(90,169,255,.18));color:#fff}
.h2-metrics{gap:10px}
.h2-m{background:var(--h2-card);border:1px solid var(--h2-line);border-radius:18px;padding:14px;min-height:104px;gap:6px}
.h2-m .k{color:var(--h2-mute);letter-spacing:.08em}
.h2-m .v{color:#f4f3ff;font-size:28px}
.h2-m .v small{color:var(--h2-mute)}
.h2-m .s{color:var(--h2-mute)}
.h2-card{background:var(--h2-card);border:1px solid var(--h2-line);border-radius:18px;padding:16px;gap:10px}
.h2-card h2{color:var(--h2-acc);letter-spacing:.08em}
.h2-pri{color:#f4f3ff;font-size:19px}
.h2-p{color:var(--h2-mute)}
.h2-b{background:linear-gradient(135deg,rgba(139,123,255,.28),rgba(90,169,255,.16));border-color:var(--h2-line);color:#f4f3ff;border-radius:12px}
.h2-empty{color:var(--h2-mute)}
.h2-tabs button.on{color:#f4f3ff;background:var(--h2-acc)}
.h2-dots span{background:rgba(255,255,255,.18)}
.h2-dots span.on{background:var(--h2-acc)}
.h2-li{padding:8px 0;border-top:1px solid rgba(255,255,255,.07);gap:10px}
.h2-li span{color:var(--h2-mute)}
.h2-li b{color:#ecebff;font-weight:500}
.h2-now b{color:#fff}
.h2-now{color:#fff}

.h2-life{width:100%;box-sizing:border-box;writing-mode:horizontal-tb;background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid rgba(139,123,255,.2);border-radius:18px;padding:14px;display:grid;gap:12px}
.h2-lifetop{display:grid;grid-template-columns:84px minmax(0,1fr);gap:12px;align-items:center}
.h2-ring{width:84px;height:84px}
.h2-scoretxt{position:absolute;display:none}
.h2-lifetop{position:relative}
.h2-bars{display:grid;gap:5px;min-width:0}
.h2-bar{display:grid;grid-template-columns:70px 1fr 26px;gap:6px;align-items:center;font-size:11px;color:#a7a4c4}
.h2-bar i{display:block;height:6px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden}
.h2-bar b{display:block;height:100%;border-radius:99px}
.h2-bar em{font-style:normal;text-align:right;color:#ecebff;font-variant-numeric:tabular-nums}
.h2-tiles{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;width:100%}
.h2-tile{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:4px;min-width:0;width:100%;box-sizing:border-box;writing-mode:horizontal-tb}
.h2-tile>*{width:100%;max-width:100%;margin:0;writing-mode:horizontal-tb;white-space:normal}
.h2-tile small{display:block}
.h2-th{display:flex;justify-content:space-between;align-items:baseline;gap:6px}
.h2-th span{font-size:10px;letter-spacing:.06em;text-transform:uppercase;color:#a7a4c4}
.h2-th b{font-size:17px;color:#f4f3ff;font-variant-numeric:tabular-nums}
.h2-tile small{font-size:11px;color:#8d8aa8}
.h2-sp{width:100%;height:30px;display:block}
.h2-sp-none{font-size:10px;color:#6c6a86;height:30px;display:flex;align-items:center}
.h2-chips{display:flex;gap:6px;flex-wrap:wrap}
.h2-chip{font-size:11px;color:#a7a4c4;border:1px solid rgba(139,123,255,.25);border-radius:99px;padding:4px 9px}
.h2-chip b{color:#f4f3ff}
.h2-hbox h2{margin:0 0 6px;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#8b7bff}
.h2-hr{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;padding:4px 0;border-top:1px solid rgba(255,255,255,.06);font-size:12px;color:#d7d5f2}
.h2-hr span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.h2-dots{display:flex;gap:4px}
.h2-dots i{width:9px;height:9px;border-radius:3px;background:rgba(255,255,255,.1);display:block}
.h2-dots i.on{background:#5aa9ff}
.h2.phone{display:flex;flex-direction:column;gap:10px;grid-template-rows:none}
.h2.phone>.h2-metrics,.h2.phone>.h2-dev,.h2.phone>.h2-top{flex:0 0 auto}
.h2.phone .h2-row{display:flex;flex-direction:column;gap:10px;flex:0 0 auto;flex-shrink:0;min-height:auto}
.h2.phone .h2-row>.h2-card{flex:0 0 auto;flex-shrink:0;min-height:auto;overflow:visible}
.h2.phone>.h2-card{flex:1 1 0;min-height:140px;overflow:auto}
.h2.phone .h2-row>.h2-card:last-child{flex:1 1 0}
.h2-li.h2-now{background:linear-gradient(90deg,rgba(139,123,255,.16),transparent);border-radius:10px;padding-left:8px}
`;
  document.head.appendChild(st);
}
