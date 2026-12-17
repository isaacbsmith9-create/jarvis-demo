// ===================== Performance visuals: gauges + load, muscle body map, court shot chart =====================
// Upgrades, not new systems:
//  · Body page "Training load" card (h7LoadCard) → speedometer gauges (readiness, last night's sleep vs goal, strain vs
//    target) + the same acute:chronic load (h7Acwr) as a zoned gauge + 28-day daily load bars.
//  · Soreness map (h7MapCard) → muscle-region figure; same data (Recovery Lens rl-body) and same tap-to-cycle (h7Sore).
//  · Game page → the Athlete OS court chart (courtSvg/zoneAgg over aos-shots). Tapping a spot logs makes/attempts as an
//    aos-shots session with spots{} — the exact format Athlete OS court sessions use, so its stats include it.
function pgGauge(v, max, { label, unit = '', bands, fmt = (x) => x, sub = '' }) { const cx = 70, cy = 66, R = 54, a = (f) => Math.PI * (1 - Math.max(0, Math.min(1, f)));
  const P = (f, r) => `${(cx + r * Math.cos(a(f))).toFixed(1)},${(cy - r * Math.sin(a(f))).toFixed(1)}`, arc = (f0, f1, c) => `<path d="M${P(f0, R)} A${R},${R} 0 0 1 ${P(f1, R)}" stroke="${c}" stroke-width="11" fill="none"/>`;
  const f = v == null ? null : v / max, nd = f == null ? '' : `<line x1="${cx}" y1="${cy}" x2="${P(f, R - 16).split(',')[0]}" y2="${P(f, R - 16).split(',')[1]}" class="pg-nd"/><circle cx="${cx}" cy="${cy}" r="5" class="pg-hub"/>`;
  return `<div class="pg-g"><svg viewBox="0 0 140 84" role="img" aria-label="${esc(label)} ${v == null ? 'no data' : fmt(v) + unit}">${arc(0, 1, 'rgba(255,255,255,.07)')}${bands.map(([f0, f1, c]) => arc(f0, f1, c)).join('')}${nd}</svg>
    <b>${v == null ? '—' : fmt(v)}<small>${v == null ? '' : unit}</small></b><span>${esc(label)}</span>${sub ? `<em>${sub}</em>` : ''}</div>`; }
const PG_RYG = [[0, 0.4, '#ef5a5a'], [0.4, 0.66, '#f2b33d'], [0.66, 1, '#4cc26e']];
{ const _old = h7LoadCard; h7LoadCard = function () { return hubSafe(() => {
  const t = todayIso(), rd = hubSafe(() => hpReady(t), null), sl = doc('rl-sleep')?.nights?.[t]?.asleepH ?? null, goal = hubSafe(() => h6Need(t).goal, 9) || 9, st = hubSafe(() => h6Strain(t).strain, null), tg = hubSafe(() => h6Target(t), null), A = h7Acwr();
  const tgN = typeof tg === 'number' ? tg : tg?.hi ?? tg?.target ?? null;
  const g = [pgGauge(rd, 100, { label: 'Readiness', bands: PG_RYG }), pgGauge(sl, goal + 1, { label: 'Sleep', unit: ' h', bands: [[0, (goal - 1.5) / (goal + 1), '#ef5a5a'], [(goal - 1.5) / (goal + 1), (goal - 0.5) / (goal + 1), '#f2b33d'], [(goal - 0.5) / (goal + 1), 1, '#2bb7d9']], sub: `goal ${goal} h` }),
    pgGauge(st, 21, { label: 'Strain', bands: [[0, 0.33, '#6c7cff'], [0.33, 0.66, '#9b7bff'], [0.66, 1, '#e86a92']], sub: tgN ? `target ~${tgN}` : 'of 21' })];
  const L = Array.from({ length: 28 }, (_, i) => hubSafe(() => h6Load(shiftIso(t, i - 27)).load, 0) || 0), mx = Math.max(1, ...L), avg = L.reduce((a, b) => a + b, 0) / 28;
  const bars = `<svg viewBox="0 0 280 70" preserveAspectRatio="none" class="pg-bars" role="img" aria-label="Daily training load, last 28 days">${L.map((v, i) => `<rect x="${i * 10 + 1}" y="${62 - v / mx * 56}" width="8" height="${Math.max(1.5, v / mx * 56)}" rx="2" fill="${i >= 21 ? '#e0b44c' : '#5b8def'}" opacity="${v ? 0.9 : 0.25}"/>`).join('')}<line x1="0" x2="280" y1="${62 - avg / mx * 56}" y2="${62 - avg / mx * 56}" class="pg-avg"/></svg>`;
  const load = A.ok ? pgGauge(A.r, 2, { label: 'Load ratio', unit: '×', fmt: (x) => x.toFixed(2), bands: [[0, 0.4, '#5b8def'], [0.4, 0.65, '#4cc26e'], [0.65, 0.75, '#f2b33d'], [0.75, 1, '#ef5a5a']], sub: A.z[1] })
    : pgGauge(A.days, 8, { label: 'Building baseline', unit: '/8 days', bands: [[0, 1, '#6f7d99']], sub: '3 weeks of training needed' });
  return `<section class="card h7-load pg-card ${A.ok ? A.z[0] : ''}"><div class="row" style="justify-content:space-between"><h3>📊 Readiness &amp; load</h3><span class="tiny muted">today</span></div>
    <div class="pg-row">${g.join('')}${load}</div>
    <div class="pg-load"><div class="pg-lh"><b>Training load · 28 days</b><small><i class="pg-k gold"></i>this week <i class="pg-k blue"></i>before <i class="pg-k line"></i>daily avg</small></div>${bars}
    ${A.ok ? `<p class="small" style="margin:4px 0 0">This week ${A.acute} vs your normal ${A.chronic} per week. ${esc(A.z[2])}</p>` : `<p class="small muted" style="margin:4px 0 0">After ~3 weeks of logged training this warns you when load jumps too fast (injury risk).</p>`}</div></section>`; }, _old()); }; }

// ---------- muscle body map ----------
const PG_BODY = {
  front: [['d', '<circle cx="60" cy="17" r="12"/>'], ['d', '<rect x="54" y="28" width="12" height="9" rx="3"/>'], ['shoulders', '<ellipse cx="37" cy="45" rx="11" ry="8"/><ellipse cx="83" cy="45" rx="11" ry="8"/>'],
    ['d', '<rect x="45" y="39" width="30" height="24" rx="7"/>'], ['d', '<rect x="47" y="65" width="26" height="27" rx="7"/>'], ['d', '<rect x="25" y="54" width="11" height="32" rx="5.5"/><rect x="84" y="54" width="11" height="32" rx="5.5"/><rect x="21" y="88" width="10" height="30" rx="5"/><rect x="89" y="88" width="10" height="30" rx="5"/>'],
    ['hips', '<rect x="42" y="94" width="13" height="16" rx="6"/><rect x="65" y="94" width="13" height="16" rx="6"/>'], ['groin', '<path d="M55 96h10l-2 18h-6z"/>'],
    ['quads', '<rect x="43" y="113" width="15" height="44" rx="7.5"/><rect x="62" y="113" width="15" height="44" rx="7.5"/>'], ['knees', '<ellipse cx="50.5" cy="163" rx="7.5" ry="6.5"/><ellipse cx="69.5" cy="163" rx="7.5" ry="6.5"/>'],
    ['d', '<rect x="44.5" y="171" width="12" height="40" rx="6"/><rect x="63.5" y="171" width="12" height="40" rx="6"/>'], ['ankles', '<ellipse cx="50.5" cy="217" rx="6.5" ry="5.5"/><ellipse cx="69.5" cy="217" rx="6.5" ry="5.5"/>'], ['d', '<ellipse cx="49" cy="229" rx="8.5" ry="4"/><ellipse cx="71" cy="229" rx="8.5" ry="4"/>']],
  back: [['d', '<circle cx="60" cy="17" r="12"/>'], ['d', '<rect x="54" y="28" width="12" height="9" rx="3"/>'], ['shoulders', '<ellipse cx="37" cy="45" rx="11" ry="8"/><ellipse cx="83" cy="45" rx="11" ry="8"/>'],
    ['d', '<rect x="45" y="39" width="30" height="27" rx="7"/>'], ['lower-back', '<rect x="47" y="68" width="26" height="24" rx="7"/>'], ['d', '<rect x="25" y="54" width="11" height="32" rx="5.5"/><rect x="84" y="54" width="11" height="32" rx="5.5"/><rect x="21" y="88" width="10" height="30" rx="5"/><rect x="89" y="88" width="10" height="30" rx="5"/>'],
    ['d', '<rect x="43" y="94" width="34" height="18" rx="8"/>'], ['hamstrings', '<rect x="43" y="115" width="15" height="42" rx="7.5"/><rect x="62" y="115" width="15" height="42" rx="7.5"/>'], ['d', '<ellipse cx="50.5" cy="163" rx="7" ry="6"/><ellipse cx="69.5" cy="163" rx="7" ry="6"/>'],
    ['calves', '<rect x="44" y="171" width="13" height="38" rx="6.5"/><rect x="63" y="171" width="13" height="38" rx="6.5"/>'], ['d', '<ellipse cx="50.5" cy="216" rx="5.5" ry="6"/><ellipse cx="69.5" cy="216" rx="5.5" ry="6"/><ellipse cx="49" cy="229" rx="8.5" ry="4"/><ellipse cx="71" cy="229" rx="8.5" ry="4"/>']] };
const pgSoreCol = (v) => (v >= 4 ? '#ef5a5a' : v >= 3 ? '#f08a3c' : v >= 2 ? '#f2c53d' : null);
function pgFig(side, now) { const lbl = (a) => (RV_AREAS.find((q) => q[0] === a) || [a, a])[1];
  return `<figure class="pg-fig"><svg viewBox="0 0 120 238" role="group" aria-label="${side} of body">${PG_BODY[side].map(([a, s]) => { if (a === 'd') return `<g class="pg-m">${s}</g>`; const v = now[a] || 0, c = pgSoreCol(v);
    return `<g class="pg-m pg-a${c ? ' on' : ''}" style="${c ? `--sc:${c}` : ''}" data-h7s="${a}" role="button" tabindex="0" aria-label="${esc(lbl(a))}: ${v ? ['', '', 'a little sore', 'sore', 'very sore'][v] || 'sore' : 'fine'}. Tap to change">${s}</g>`; }).join('')}</svg><figcaption>${side === 'front' ? 'Front' : 'Back'}</figcaption></figure>`; }
{ const _m = h7MapCard; h7MapCard = function () { const h = _m(); return hubSafe(() => { const now = Object.fromEntries(rvSore(todayIso()) || []);
  return h.replace(/<div class="h7-figs">[\s\S]*?<\/svg><\/div>/, `<div class="h7-figs pg-figs">${pgFig('front', now)}${pgFig('back', now)}</div>`).replace('class="card h7-map"', 'class="card h7-map pg-map"'); }, h); }; }

// ---------- court shot chart on Game ----------
let pgRange = '30'; try { pgRange = localStorage.getItem('pg-r') || '30'; } catch {}
function pgShotCard() { if (typeof courtSvg !== 'function' || typeof zoneAgg !== 'function') return ''; const t = todayIso(), n = pgRange === 'all' ? null : Number(pgRange);
  const ss = (doc('aos-shots')?.sessions || []).filter((s) => !n || daysBetween(s.date, t) < n), agg = zoneAgg(ss), tot = Object.values(agg).reduce((a, v) => ({ m: a.m + v.m, a: a.a + v.a }), { m: 0, a: 0 });
  const best = ZONES.map((z) => [z, agg[z.id]]).filter(([, v]) => v.a >= 10).sort((a, b) => b[1].m / b[1].a - a[1].m / a[1].a);
  return `<section class="card pg-shots"><div class="st-ch"><div><h3>🎯 Shot chart</h3><small>${tot.a ? `${tot.m}/${tot.a} · ${Math.round(tot.m / tot.a * 100)}% by spot` : 'No shots logged by spot yet'} · tap a spot to log it</small></div>
    <div class="st-seg">${[['7', '7D'], ['30', '30D'], ['all', 'All']].map(([k, l]) => `<button type="button" data-pgr="${k}" class="${k === pgRange ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="pg-court">${courtSvg(agg)}</div>
    ${best.length >= 2 ? `<p class="small" style="margin:6px 0 0">🔥 Best: <b>${esc(best[0][0].name)}</b> ${Math.round(best[0][1].m / best[0][1].a * 100)}% · Work on: <b>${esc(best[best.length - 1][0].name)}</b> ${Math.round(best[best.length - 1][1].m / best[best.length - 1][1].a * 100)}%</p>` : ''}
    <p class="tiny muted" style="margin:4px 0 0">Same shot log as Athlete OS (court sessions). Spots with 10+ attempts count for best / work on.</p></section>`; }
function pgLogSheet(zid) { const z = ZONES.find((x) => x.id === zid); if (!z) return;
  openSheet(`Log shots · ${z.name}`, `<p class="small muted" style="margin:0 0 10px">${z.pts === 3 ? '3-pointer' : z.pts === 1 ? 'Free throws' : '2-pointer'} · saved to today’s shooting in Athlete OS.</p>
    <div class="pg-lg"><label>Made<input type="number" id="pg-m" min="0" inputmode="numeric" placeholder="0"></label><span>of</span><label>Attempts<input type="number" id="pg-a" min="1" inputmode="numeric" placeholder="10"></label></div>
    <div class="pg-q">${[[7, 10], [14, 20], [25, 50]].map(([m, a]) => `<button type="button" class="chip" data-pgq="${a}">${a} shots</button>`).join('')}</div>
    <label class="small" style="display:block;margin-top:10px">Date<input type="date" id="pg-d" value="${todayIso()}" max="${todayIso()}"></label>
    <button type="button" class="btn primary" id="pg-save" style="width:100%;margin-top:12px">Save</button>`, (d) => {
    d.addEventListener('click', (e) => { const q = e.target.closest('[data-pgq]'); if (q) { d.querySelector('#pg-a').value = q.dataset.pgq; d.querySelector('#pg-m').focus(); } });
    d.querySelector('#pg-save').addEventListener('click', () => { const m = Number(d.querySelector('#pg-m').value), a = Number(d.querySelector('#pg-a').value), date = d.querySelector('#pg-d').value || todayIso();
      if (!(a > 0)) return toast('Enter your attempts'); if (!(m >= 0 && m <= a)) return toast('Made must be 0 to attempts');
      const S = doc('aos-shots') || (cache['aos-shots'] = { sessions: [] }); S.sessions = [...(S.sessions || []), { id: uid('s'), date, at: Date.now(), style: 'mixed', spots: { [zid]: { m: Math.round(m), a: Math.round(a) } }, cats: {}, source: 'hub-court' }];
      persist('aos-shots'); closeSheet(); toast(`${z.name}: ${m}/${a} saved`); refresh(); }); }); }
document.addEventListener('click', (e) => { const r = e.target.closest('[data-pgr]'); if (r) { pgRange = r.dataset.pgr; try { localStorage.setItem('pg-r', pgRange); } catch {} const c = document.querySelector('.pg-shots'); if (c) c.outerHTML = pgShotCard(); return; }
  const z = e.target.closest('.pg-court [data-zone]'); if (z) { e.stopPropagation(); pgLogSheet(z.dataset.zone); } }, true);
{ const _g = HUB.game; HUB.game = (el) => { _g(el); hubSafe(() => { el.querySelector('.pg-shots')?.remove(); const c = pgShotCard(); if (!c) return; const a = el.querySelector('.h5-sum') || el.querySelector('.hub-head'); a ? a.insertAdjacentHTML('afterend', c) : el.insertAdjacentHTML('beforeend', c); }); }; }
// ---------- Game Day timeline = the fuel plan (meal 4 h before, 2 Reds 2 h before, electrolytes 1 h before) ----------
GD_STEPS.splice(0, GD_STEPS.length, ['meal', 240, '🍽️', 'Pregame meal', 'Lean steak or turkey + rice / bagel, grapes · low fat'], ['rest', 180, '🛋️', 'Feet up', 'Film or rest, no extra shots'],
  ['reds', 120, '🍌', '2 Reds + fill water bottle', 'Banana, pretzels or ~1 oz dried mango'], ['drink', 60, '🧂', 'Electrolytes', '½ LMNT in 12–16 oz water'],
  ['vis', 50, '🧠', 'Visualize 5 min', 'First 3 possessions'], ['arrive', 45, '🚗', 'Arrive + get dressed', ''], ['warm', 20, '🔥', 'Warm-up', 'Dynamic, then form shots']);
{ const _gd = gdCard; gdCard = function () { const h = _gd(); if (!h || !/class="gd-card post"/.test(h)) return h;
  return h.replace(/(<div class="gd-h">[\s\S]*?<\/div>)/, `$1<p class="small gd-fuel">🥛 Recover now: chocolate milk (your Blue) · real meal within about an hour. Sitting varsity? Eat your bench snack.</p>`); }; }
// Arrive step follows the day's planner: a block titled "Arrive…" sets the arrive time for that game.
{ const _gd2 = gdCard; gdCard = function () { const G = gdToday(), b = G && (doc('gp-d-' + G.t)?.blocks || []).find((x) => /^arriv/i.test(x.title || '') && x.start), saved = GD_STEPS.map((s) => [...s]);
  if (b) { const off = G.tip - toMinT(b.start), a = GD_STEPS.find((s) => s[0] === 'arrive'); if (a && off > 0) { a[1] = off; GD_STEPS.sort((x, y) => y[1] - x[1]); } }
  try { return _gd2(); } finally { GD_STEPS.splice(0, GD_STEPS.length, ...saved); } }; }
