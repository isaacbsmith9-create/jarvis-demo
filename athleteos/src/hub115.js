// ===================== Sleep Coach (page "sleep") =====================
// Builds on what exists instead of a second sleep system:
//   · settings live in the Sleep plan (hub-body.plan): hours goal, wake per day type (school / weekend / game), wind-down, blocks on/off
//   · nights live where one-tap sleep and Recovery Lens put them: hub-body.days[wake day] {bed, wake, hours, lat, awake} + day.feel.sleepH
//     and now also {q (quality 1–5), rested (1–5), woke (bool), note} from the 10-second morning check-in
//   · spTonight / rb_slNeed / rb_slPerf are upgraded, so the Tonight card, dy_bed (AP Bio plan), Home's Sleep ring and readiness all use it
//   · Planning gets "Wind-down" and "Lights out" blocks each night (gp-d-<date>, ids scw/scl<date>), toggleable
// Tips only, no medical claims. Doc "hub-body".coach holds the AI chat.
const scB = () => rb_bdDoc();
function sc_set() { const P = spPlan(); if (!P.v2) { if (!P.wake || P.wake.wk === '08:00') P.wake = { ...(P.wake || {}), wk: '07:30' }; P.v2 = 1; } P.wake = { wk: '07:30', we: '09:00', gd: '07:30', ...(P.wake || {}) }; if (P.hours == null) P.hours = 9; if (P.wind == null) P.wind = 45; if (P.blocks == null) P.blocks = true; if (P.cafCut == null) P.cafCut = '14:00'; return P; }
const sc_m = (s) => { if (s == null || s === '') return null; const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
const sc_hm = (m) => `${String(Math.floor(((m % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(Math.round(((m % 1440) + 1440) % 1440) % 60).padStart(2, '0')}`;
const sc_clk = (m) => hubSafe(() => tdClock(((Math.round(m) % 1440) + 1440) % 1440), sc_hm(m));
const sc_dur = (h) => (h == null ? '—' : `${Math.floor(h)}h ${String(Math.round((h % 1) * 60)).padStart(2, '0')}m`);
const sc_isGame = (d) => (hubSafe(() => itemsOn(d), []) || []).some((x) => x.type === 'game') || !!hubSafe(() => bdGame(d), null);
function sc_type(d) { if (sc_isGame(d)) return 'gd'; const w = parseIso(d).getDay(); return w === 0 || w === 6 || hubSafe(() => wpHoliday(d), null) ? 'we' : 'wk'; }
const SC_TL = { wk: 'School day', we: 'Weekend', gd: 'Game day' };
const sc_exam = (d) => (typeof AB_EXAM === 'string' && AB_EXAM === d) || (hubSafe(() => tkAll(), []) || []).some((x) => !x.done && x.due === d && /exam|test|quiz|final/i.test(x.title)) || (hubSafe(() => itemsOn(d), []) || []).some((x) => /exam|test/i.test(x.title));
const sc_hours = (d) => { const s = hubSafe(() => rb_slOf(d), null); return s != null ? s : null; };
function sc_debt(t = todayIso(), n = 7) { const P = sc_set(); let debt = 0, nights = 0; for (let i = 0; i < n; i++) { const h = sc_hours(shiftIso(t, -i)); if (h == null) continue; nights++; debt += Math.max(0, P.hours - h - (rb_bdDay(shiftIso(t, -i)).nap || 0) / 60); } return { debt: Math.round(debt * 10) / 10, nights }; }
/** Tonight's plan for the night of t (you wake on t+1). */
function sc_tonight(t = todayIso()) { const P = sc_set(), tm = shiftIso(t, 1), type = sc_type(tm), wake = sc_m(P.wake[type]) ?? 450, lat = 15, why = [];
  let need = P.hours; const strain = hubSafe(() => rb_strainOf(t), 0) || 0, D = sc_debt(t);
  if (strain >= 14) { need += 0.25; why.push(`Big training load today (strain ${strain}): 15 min earlier`); }
  if (D.debt > 5) { const step = D.debt > 8 ? 0.5 : 0.25; need += step; why.push(`${D.debt} h sleep debt this week: ${step * 60} min earlier (small steps beat weekend binge sleep)`); }
  need = Math.min(P.hours + 0.75, need); const lights = wake - need * 60 - lat, wind = lights - P.wind;
  const late = (hubSafe(() => itemsOn(t), []) || []).filter((x) => x.time && !/^watch/i.test(x.title)).map((x) => sc_m(x.time) + (x.mins || 60)).filter((m) => m > 17 * 60).sort((a, b) => b - a)[0] || null;
  return { t, tm, type, wake, need, lat, lights: ((lights % 1440) + 1440) % 1440, wind: ((wind % 1440) + 1440) % 1440, late, why, exam: sc_exam(tm), game: sc_isGame(t), gameTm: sc_isGame(tm), strain }; }
// everything that asked for tonight's bedtime now gets lights-out
spTonight = function (t = todayIso()) { const T = sc_tonight(t); return { tm: T.tm, need: T.need, wake: T.wake, peak: T.lights, perform: T.lights, getby: T.lights, late: T.late }; };
rb_slNeed = function (d) { const P = sc_set(), y = hubSafe(() => rb_strainOf(shiftIso(d, -1)), 0) || 0; return Math.round((P.hours + (y >= 14 ? 0.25 : 0)) * 12) / 12; };
HUB.rplan = (el) => HUB.sleep(el);

// ---------- scores ----------
function sc_cons(t = todayIso(), n = 7) { const B = [], W = [], we = [], wk = []; for (let i = 0; i < n; i++) { const d = shiftIso(t, -i), x = rb_bdDay(d), b = sc_m(x.bed), w = sc_m(x.wake); if (b == null || w == null) continue; const bb = b < 720 ? b + 1440 : b; B.push(bb); W.push(w); let mid = (bb + (w + 1440)) / 2; (sc_type(d) === 'we' ? we : wk).push(mid); }
  if (B.length < 2) return { score: null, bedSd: null, wakeSd: null, jet: null };
  const sd = (L) => { const m = L.reduce((a, x) => a + x, 0) / L.length; return Math.sqrt(L.reduce((a, x) => a + (x - m) ** 2, 0) / L.length); }, avg = (L) => L.reduce((a, x) => a + x, 0) / L.length;
  const bs = sd(B), ws = sd(W), jet = we.length && wk.length ? Math.abs(avg(we) - avg(wk)) : null;
  return { score: Math.max(0, Math.round(100 - (bs + ws) / 2 * (100 / 90) - (jet ? Math.max(0, jet - 30) / 3 : 0))), bedSd: Math.round(bs), wakeSd: Math.round(ws), jet: jet == null ? null : Math.round(jet) }; }
function sc_score(d) { const h = sc_hours(d); if (h == null) return null; const P = sc_set(), x = rb_bdDay(d), dur = Math.min(100, Math.round(h / P.hours * 100)), c = sc_cons(d, 4).score, q = x.q ? Math.round((x.q - 1) / 4 * 100) : null;
  const parts = [[dur, 0.6], [c, 0.25], [q, 0.15]].filter(([v]) => v != null), w = parts.reduce((a, [, k]) => a + k, 0); return { score: Math.round(parts.reduce((a, [v, k]) => a + v * k, 0) / w), dur, c, q, hours: h, need: P.hours }; }
rb_slPerf = function (d) { const S = sc_score(d); if (!S) return null; return { score: S.score, hv: S.dur, c: S.c, e: hubSafe(() => rb_slEff(d), null), need: S.need, hours: S.hours }; };
hubSafe(() => { const _r = recoveryScore; recoveryScore = function (date) { const R = _r(date); const q = rb_bdDay(date)?.q; if (!R || !q) return R; const parts = [...R.parts, ['Sleep quality', (q - 1) / 4, 0.6]], w = parts.reduce((a, p) => a + p[2], 0); return { ...R, parts, score: Math.round(parts.reduce((a, p) => a + p[1] * p[2], 0) / w * 100) }; }; });

// ---------- Planning blocks ----------
function sc_blocks(t = todayIso()) { const P = sc_set(), k = 'gp-d-' + t, D = doc(k) || (cache[k] = { blocks: [] }); D.blocks = D.blocks || []; const T = sc_tonight(t), had = D.blocks.filter((b) => b.id === 'scw' + t || b.id === 'scl' + t);
  if (!P.blocks) { if (had.length) { D.blocks = D.blocks.filter((b) => !had.includes(b)); persist(k); } return; }
  if (T.lights < 18 * 60) return; // after-midnight lights-out: skip writing into today's page
  const want = [{ id: 'scw' + t, title: 'Wind-down: screens down, room cool & dark', start: sc_hm(T.wind), mins: P.wind, type: 'life', fixed: true, done: false, src: 'Sleep coach' }, { id: 'scl' + t, title: 'Lights out', start: sc_hm(T.lights), mins: 15, type: 'life', fixed: true, done: false, src: 'Sleep coach' }];
  let ch = false; for (const w of want) { const b = D.blocks.find((x) => x.id === w.id); if (!b) { D.blocks.push(w); ch = true; } else if (b.start !== w.start || b.mins !== w.mins) { Object.assign(b, { start: w.start, mins: w.mins }); ch = true; } }
  if (ch) { D.blocks.sort((a, z) => a.start.localeCompare(z.start)); persist(k); } }

// ---------- morning check-in (attached to "I'm up") + fix a night ----------
function sc_checkSheet(d = todayIso()) { const x = rb_bdDay(d);
  openSheet('Morning check-in · 10 seconds', `<div class="sc-ck" data-scd="${d}"><p class="small muted">${x.hours != null || sc_hours(d) != null ? `${sc_dur(sc_hours(d))} logged` : 'No sleep logged yet'}${x.bed ? ` · ${esc(sc_clk(sc_m(x.bed)))} → ${esc(sc_clk(sc_m(x.wake)))}` : ''}</p>
    <label>Sleep quality</label><div class="sc-5" data-k="q">${[1, 2, 3, 4, 5].map((v) => `<button type="button" class="${x.q === v ? 'on' : ''}" data-scv="${v}">${v}</button>`).join('')}</div><div class="sc-lab"><span>Awful</span><span>Great</span></div>
    <label>How rested do you feel?</label><div class="sc-5" data-k="rested">${[1, 2, 3, 4, 5].map((v) => `<button type="button" class="${x.rested === v ? 'on' : ''}" data-scv="${v}">${v}</button>`).join('')}</div><div class="sc-lab"><span>Wiped</span><span>Fresh</span></div>
    <label>Woke up during the night?</label><div class="sc-yn" data-k="woke"><button type="button" class="${x.woke === false ? 'on' : ''}" data-scv="0">No</button><button type="button" class="${x.woke === true ? 'on' : ''}" data-scv="1">Yes</button></div>
    <details${x.bed ? '' : ' open'}><summary>Fix bed / wake time</summary><div class="p8-2"><label>Went to bed<input type="time" id="sc-bed" value="${esc(x.bed || '22:30')}"></label><label>Woke up<input type="time" id="sc-wake" value="${esc(x.wake || '07:30')}"></label></div></details>
    <input id="sc-note" maxlength="120" placeholder="Note (optional): late game, phone in bed, loud…" value="${esc(x.note || '')}">
    <button type="button" class="btn primary" data-scsave style="width:100%">Save</button></div>`); }
function sc_saveCheck(d) { const B = scB(), x = { ...rb_bdDay(d) }, s = document.querySelector('.sc-ck'); if (!s) return;
  for (const g of s.querySelectorAll('[data-k]')) { const on = g.querySelector('.on'); if (on) x[g.dataset.k] = g.dataset.k === 'woke' ? on.dataset.scv === '1' : +on.dataset.scv; }
  const bed = document.getElementById('sc-bed')?.value, wake = document.getElementById('sc-wake')?.value; x.note = document.getElementById('sc-note')?.value.trim() || undefined;
  if (bed && wake && (bed !== x.bed || wake !== x.wake || x.hours == null)) { x.bed = bed; x.wake = wake; x.lat = x.lat ?? 15; x.awake = x.awake ?? (x.woke ? 15 : 0); let m = sc_m(wake) - sc_m(bed); if (m <= 0) m += 1440; const h = Math.round((m - x.lat - x.awake) / 6) / 10; x.hours = h; const dd = dayDoc(d, true); dd.feel = { ...(dd.feel || {}), sleepH: h }; persist('day-' + d); }
  B.days = B.days || {}; B.days[d] = x; persist('hub-body'); closeSheet(); toast('Sleep check-in saved'); refresh(); }
hubSafe(() => { const _u = sb_up; sb_up = function () { _u(); setTimeout(() => sc_checkSheet(todayIso()), 350); }; });
document.addEventListener('click', (e) => { const v = e.target.closest('.sc-ck [data-scv]'); if (v) { v.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === v)); return; }
  if (e.target.closest('[data-scsave]')) return sc_saveCheck(document.querySelector('.sc-ck').dataset.scd);
  const c = e.target.closest('[data-scck]'); if (c) return sc_checkSheet(c.dataset.scck || todayIso()); });

// ---------- tonight coaching ----------
const SC_CAF = /coffee|espresso|latte|cold brew|caffeine|energy drink|monster|red ?bull|celsius|bang|c4|pre-?workout|ghost energy|prime energy|mountain dew|coke|cola|pepsi|dr\.? ?pepper|iced tea|sweet tea|matcha/i;
function sc_caf(t = todayIso()) { const cut = sc_m(sc_set().cafCut) ?? 840, out = []; for (const e of hubSafe(() => entriesOf(t), []) || []) { if (!SC_CAF.test(e.name || '')) continue; const at = e.addedAt ? new Date(e.addedAt) : null, m = at ? at.getHours() * 60 + at.getMinutes() : null; if (m != null && m >= cut) out.push({ name: e.name, m }); } return out; }
function sc_lateMeal(t = todayIso()) { const T = sc_tonight(t), L = []; for (const e of hubSafe(() => entriesOf(t), []) || []) { if (!e.addedAt) continue; const a = new Date(e.addedAt), m = a.getHours() * 60 + a.getMinutes(); if (m > T.lights - 120 && m < T.lights && (+e.calories || 0) * (+e.servings || 1) >= 400) L.push(e.name); } return L; }
function sc_tips(t = todayIso()) { const T = sc_tonight(t), L = [];
  if (T.exam) L.push(['📚', 'Test tomorrow', 'Stop studying at wind-down. Sleep is when your brain locks in what you learned tonight, so an all-nighter costs more than it gains. Do a 10–15 min flashcard review in the morning instead.']);
  if (T.game) L.push(['🏀', 'Late game tonight', 'Adrenaline keeps you wired for an hour or more. After the game: shower, eat something light, dim lights, no highlights on your phone in bed. If you can’t sleep after 20 min, get up and read something boring in dim light.']);
  if (T.gameTm) L.push(['🏀', 'Game tomorrow', 'Tonight is the sleep that matters most for tomorrow’s legs. If you nap before the game, keep it 20–30 min and at least ~6 h before bedtime.']);
  if (T.strain >= 14) L.push(['🔥', 'Heavy training day', 'Muscles rebuild during deep sleep. Aim for the earlier end of your window tonight.']);
  const D = sc_debt(t); if (D.debt > 5) L.push(['⏪', `${D.debt} h sleep debt`, 'Pay it back with 15–30 min earlier bedtimes over a few nights, not a 12-hour weekend sleep (that throws off your body clock).']);
  const c = sc_caf(t); if (c.length) L.push(['☕', 'Caffeine after the cutoff', `${c.map((x) => x.name).join(', ')} at ${sc_clk(c[0].m)}. Caffeine can stay in your system for 5–6+ hours. Expect to feel less sleepy; keep screens off to compensate.`]);
  const lm = sc_lateMeal(t); if (lm.length) L.push(['🍽️', 'Big meal close to bed', 'A heavy meal within 2 hours of lights-out can make sleep lighter. Next time eat earlier or keep it small.']);
  return L; }
function sc_wdDoc(t) { const B = scB(); B.wd = B.wd || {}; B.wd[t] = B.wd[t] || {}; return B.wd[t]; }
const SC_WD = [['screens', 'Screens down (phone charging away from bed)'], ['room', 'Room cool & dark'], ['bag', 'Tomorrow’s bag packed'], ['dump', 'Brain dump: tomorrow’s list written']];
function sc_card(t = todayIso()) { const n = nowM(), T = sc_tonight(t), P = sc_set(), lo = T.lights < 12 * 60 ? T.lights + 1440 : T.lights, nn = n < 12 * 60 ? n + 1440 : n, left = lo - nn; if (left > 150 || left < -90) return '';
  const W = sc_wdDoc(t), done = SC_WD.filter(([k]) => W[k]).length, tips = sc_tips(t).slice(0, 2);
  return `<article class="rn-c sc-rn" style="--c:#8b7bff"><div class="rn-top"><span class="rn-ic">${hubSafe(() => apIco('sleep'), '🌙')}</span><div><b>${left > 0 ? `${left >= 60 ? `${Math.floor(left / 60)}h ${left % 60}m` : `${left} min`} to lights out` : 'Past lights-out'}</b><small>Lights out ${esc(sc_clk(T.lights))} · wind-down ${esc(sc_clk(T.wind))} · up ${esc(sc_clk(T.wake))}</small></div></div>
    <div class="sc-wd">${SC_WD.map(([k, l]) => `<button type="button" class="${W[k] ? 'on' : ''}" data-scwd="${k}"><i>${W[k] ? '✓' : ''}</i>${esc(l)}</button>`).join('')}</div>
    ${W.dump || nn >= T.wind - 15 ? `<form class="sc-dump" data-scdump><textarea name="d" rows="2" maxlength="400" placeholder="Brain dump: anything on your mind for tomorrow">${esc(W.text || '')}</textarea><button type="submit" class="ql-b">Save</button></form>` : ''}
    ${tips.map(([ic, h, s]) => `<p class="sc-tip"><b>${ic} ${esc(h)}</b> ${esc(s)}</p>`).join('')}
    <div class="rn-ch"><button type="button" class="ql-b go" data-sbbed>Going to bed</button><button type="button" class="ql-b" data-h3go="sleep">Sleep coach</button></div><small class="tiny muted">${done}/4 wind-down steps</small></article>`; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-scwd]'); if (!b) return; const W = sc_wdDoc(todayIso()); W[b.dataset.scwd] = !W[b.dataset.scwd]; persist('hub-body'); refresh(); });
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-scdump]'); if (!f) return; e.preventDefault(); const W = sc_wdDoc(todayIso()); W.text = f.d.value.trim(); W.dump = !!W.text; persist('hub-body'); toast('Out of your head, onto the page'); refresh(); });

// ---------- charts ----------
function sc_bars(n) { const P = sc_set(), t = todayIso(), days = Array.from({ length: n }, (_, i) => shiftIso(t, i - n + 1)), W = 320, H = 120, bw = W / n, max = 11, y = (h) => H - 14 - h / max * (H - 24);
  return `<svg viewBox="0 0 ${W} ${H}" class="sc-ch">${days.map((d, i) => { const h = sc_hours(d); return h == null ? `<rect x="${i * bw + bw * 0.2}" y="${H - 16}" width="${bw * 0.6}" height="2" rx="1" fill="rgba(255,255,255,.12)"/>` : `<rect x="${i * bw + bw * 0.2}" y="${y(Math.min(h, max))}" width="${bw * 0.6}" height="${H - 14 - y(Math.min(h, max))}" rx="${Math.min(4, bw * 0.25)}" fill="${h >= P.hours ? '#3fd69b' : h >= P.hours - 1 ? '#8b7bff' : '#ff8a3d'}"><title>${fmtD(d)}: ${h} h</title></rect>`; }).join('')}
    <line x1="0" x2="${W}" y1="${y(P.hours)}" y2="${y(P.hours)}" stroke="#f2b33d" stroke-dasharray="4 4"/><text x="${W - 2}" y="${y(P.hours) - 4}" text-anchor="end" style="fill:#f2b33d;font-size:10px">goal ${P.hours} h</text>
    ${n <= 7 ? days.map((d, i) => `<text x="${i * bw + bw / 2}" y="${H - 2}" text-anchor="middle" style="fill:currentColor;font-size:10px;opacity:.7">${DOW[parseIso(d).getDay()].slice(0, 2)}</text>`).join('') : ''}</svg>`; }
function sc_scatter(n) { const t = todayIso(), days = Array.from({ length: n }, (_, i) => shiftIso(t, i - n + 1)), W = 320, H = 130, x0 = 20 * 60, x1 = 34 * 60, X = (m) => 8 + (m - x0) / (x1 - x0) * (W - 16), rowH = (H - 24) / n;
  const pts = days.map((d, i) => { const x = rb_bdDay(d), b = sc_m(x.bed), w = sc_m(x.wake); if (b == null || w == null) return ''; const bb = b < 720 ? b + 1440 : b, ww = w + 1440, yy = 6 + i * rowH + rowH / 2; return `<line x1="${X(bb)}" x2="${X(ww)}" y1="${yy}" y2="${yy}" stroke="${sc_type(d) === 'we' ? '#f2b33d' : '#8b7bff'}" stroke-width="${Math.max(2, rowH * 0.55)}" stroke-linecap="round" opacity=".85"><title>${fmtD(d)}: ${sc_clk(b)} → ${sc_clk(w)}</title></line>`; }).join('');
  const T = sc_tonight(t), lo = T.lights < 720 ? T.lights + 1440 : T.lights;
  return `<svg viewBox="0 0 ${W} ${H}" class="sc-ch">${[20, 22, 24, 26, 28, 30, 32, 34].map((h) => `<line x1="${X(h * 60)}" x2="${X(h * 60)}" y1="0" y2="${H - 16}" stroke="rgba(255,255,255,.06)"/><text x="${X(h * 60)}" y="${H - 3}" text-anchor="middle" style="fill:currentColor;font-size:9.5px;opacity:.65">${((h % 24) % 12) || 12}${h % 24 < 12 ? 'a' : 'p'}</text>`).join('')}<line x1="${X(lo)}" x2="${X(lo)}" y1="0" y2="${H - 16}" stroke="#3fd69b" stroke-dasharray="3 3"/>${pts}</svg>`; }

// ---------- weekly review ----------
function sc_week(t = todayIso()) { const days = Array.from({ length: 7 }, (_, i) => shiftIso(t, -i)).filter((d) => sc_hours(d) != null), S = days.map((d) => ({ d, h: sc_hours(d), s: sc_score(d)?.score, x: rb_bdDay(d), bed: sc_m(rb_bdDay(d).bed) }));
  if (!S.length) return null; const avg = (L) => (L.length ? L.reduce((a, x) => a + x, 0) / L.length : null), best = [...S].sort((a, b) => b.h - a.h)[0], worst = [...S].sort((a, b) => a.h - b.h)[0];
  const good = S.filter((x) => x.s >= 75), bad = S.filter((x) => x.s != null && x.s < 75), find = [];
  const bedOf = (L) => avg(L.map((x) => x.bed).filter((v) => v != null).map((v) => (v < 720 ? v + 1440 : v))); const gb = bedOf(good), bb = bedOf(bad); if (gb && bb && bb - gb >= 15) find.push(`Good nights started about ${Math.round(bb - gb)} min earlier.`);
  const scr = (L) => L.filter((x) => scB().wd?.[shiftIso(x.d, -1)]?.screens).length; if (good.length && bad.length && scr(good) / good.length > scr(bad) / bad.length + 0.2) find.push('Screens-down nights were better nights.');
  const caf = (L) => L.filter((x) => sc_caf(shiftIso(x.d, -1)).length).length; if (bad.length && caf(bad) && !caf(good)) find.push('Late caffeine showed up only before worse nights.');
  const lg = (L) => L.filter((x) => sc_isGame(shiftIso(x.d, -1))).length; if (bad.length && lg(bad) > lg(good)) find.push('Nights after games were shorter. Protect the post-game wind-down.');
  const ld = (L) => avg(L.map((x) => hubSafe(() => rb_strainOf(shiftIso(x.d, -1)), 0) || 0)); if (good.length && bad.length && ld(bad) - ld(good) >= 4) find.push('Harder training days were followed by worse sleep. Go earlier on big days.');
  const C = sc_cons(t), P = sc_set(), D = sc_debt(t), tg = [];
  if (avg(S.map((x) => x.h)) < P.hours - 0.5) tg.push(`Move lights-out 15 min earlier on school nights (target ${sc_clk(sc_tonight(t).lights - 15)}).`);
  if (C.bedSd != null && C.bedSd > 45) tg.push('Keep bedtime within a 30-minute window every night, weekends included.');
  if (C.jet != null && C.jet > 90) tg.push(`Weekend sleep is ~${Math.round(C.jet / 60 * 10) / 10} h shifted from weekdays. Get up within an hour of your school wake time on weekends.`);
  if (!tg.length) tg.push('Keep doing what you’re doing: same lights-out, screens down.');
  return { n: S.length, avgH: Math.round(avg(S.map((x) => x.h)) * 10) / 10, avgS: Math.round(avg(S.map((x) => x.s).filter((v) => v != null)) || 0), best, worst, find, targets: tg.slice(0, 2), debt: D.debt, cons: C }; }
function sc_weekHtml() { const W = sc_week(); if (!W) return '<section class="card sc-c"><h3>Weekly sleep review</h3><p class="small muted">Log a few nights (tap “Going to bed” and “I’m up”) and this fills in.</p></section>';
  return `<section class="card sc-c"><div class="ab-h"><div><small>Last 7 days · ${W.n} nights logged</small><h3>Weekly sleep review</h3></div></div>
    <div class="sc-kp">${[['Avg', sc_dur(W.avgH)], ['Score', W.avgS || '—'], ['Debt', `${W.debt} h`], ['Rhythm', W.cons.score ?? '—']].map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>
    <p class="small">Best: <b>${esc(fmtD(W.best.d))}</b> ${sc_dur(W.best.h)} · Worst: <b>${esc(fmtD(W.worst.d))}</b> ${sc_dur(W.worst.h)}</p>
    ${W.find.length ? `<h4 class="sc-h4">What went with good nights</h4><ul class="sc-ul">${W.find.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="tiny muted">Not enough nights yet to see patterns.</p>'}
    <h4 class="sc-h4">Targets for next week</h4><ol class="sc-ul">${W.targets.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>`; }
hubSafe(() => { const _w = HUB.lsw; if (_w) HUB.lsw = (el) => { _w(el); hubSafe(() => (el.querySelector('#vbody') || el).insertAdjacentHTML('beforeend', sc_weekHtml())); }; });

// ---------- safety ----------
function sc_flag() { const L = Array.from({ length: 14 }, (_, i) => rb_bdDay(shiftIso(todayIso(), -i))).filter((x) => x.q || x.woke != null), poor = L.filter((x) => x.q && x.q <= 2).length, wakes = L.filter((x) => x.woke).length, tired = L.filter((x) => x.rested && x.rested <= 2).length;
  return L.length >= 7 && (poor >= 7 || wakes >= 9 || tired >= 8) ? 'Your check-ins show a rough stretch of sleep for two weeks. That’s worth talking about with a parent or your doctor, especially if there’s snoring, gasping, or you’re very sleepy during the day.' : null; }

// ---------- AI coach ----------
let sc_busy = false;
function sc_ctx() { const t = todayIso(), P = sc_set(), T = sc_tonight(t); return { today: t, now: sc_clk(nowM()), settings: { goalHours: P.hours, wake: { school: P.wake.wk, weekend: P.wake.we, gameDay: P.wake.gd }, windDownMin: P.wind, caffeineCutoff: P.cafCut },
  tonight: { wakeTomorrow: sc_clk(T.wake), dayTypeTomorrow: SC_TL[T.type], lightsOut: sc_clk(T.lights), windDown: sc_clk(T.wind), reasons: T.why, testTomorrow: T.exam, gameToday: T.game, gameTomorrow: T.gameTm, lastEventEnds: T.late ? sc_clk(T.late) : null },
  last14: Array.from({ length: 14 }, (_, i) => { const d = shiftIso(t, -i), x = rb_bdDay(d), h = sc_hours(d); return h == null && !x.bed ? null : { wakeDay: d, bed: x.bed || null, wake: x.wake || null, hours: h, quality: x.q || null, rested: x.rested || null, wokeAtNight: x.woke ?? null, note: x.note || null, score: sc_score(d)?.score ?? null, gameNightBefore: sc_isGame(shiftIso(d, -1)), strainDayBefore: hubSafe(() => rb_strainOf(shiftIso(d, -1)), null) }; }).filter(Boolean),
  upcoming: Array.from({ length: 3 }, (_, i) => { const d = shiftIso(t, i); return { d, items: (hubSafe(() => itemsOn(d), []) || []).filter((x) => x.time).map((x) => `${x.time} ${x.title}`).slice(0, 8) }; }), debt7: sc_debt(t).debt, consistency: sc_cons(t) }; }
async function sc_ask(q) { q = String(q || '').trim(); if (!q || sc_busy) return; const B = scB(); B.coach = [...(B.coach || []), { r: 'u', t: q.slice(0, 800), at: Date.now() }].slice(-30); sc_busy = true; refresh();
  try { const hist = B.coach.slice(-10, -1).map((m) => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t }));
    const r = await askAI([{ role: 'user', content: `You are a sleep coach inside a 16-year-old basketball guard's Hub app (games often Tue/Fri, AP classes). Be direct and practical: give exact times from his data, short bullets, no fluff. Teen sleep guideline is 8–10 h; his goal is in settings. Explain the why in one line (recovery, reaction time, memory). Tips only: never diagnose; if he describes weeks of trouble sleeping, snoring/gasping, or extreme daytime sleepiness, suggest talking with a parent or doctor. Never recommend medication or supplements.\nDATA: ${JSON.stringify(sc_ctx()).slice(0, 12000)}` }, { role: 'assistant', content: 'Got it.' }, ...hist, { role: 'user', content: q }], false, { onText: ({ text }) => { const p = document.getElementById('sc-pend'); if (p) p.innerHTML = cchFmt(text); } });
    B.coach.push({ r: 'c', t: String(r?.text || r || '').slice(0, 5000), at: Date.now() }); } catch (e) { B.coach.push({ r: 'c', t: hubSafe(() => aiError(e), 'The coach could not answer.'), at: Date.now() }); }
  sc_busy = false; persist('hub-body'); refresh(); }

// ---------- page ----------
HUB.sleep = (el) => { const t = todayIso(), P = sc_set(), T = sc_tonight(t), S = sc_score(t), D = sc_debt(t), C = sc_cons(t), x = rb_bdDay(t), tips = sc_tips(t), fl = sc_flag(), Cn = 2 * Math.PI * 34, B = scB();
  hubSafe(() => sc_blocks(t));
  el.innerHTML = `<section class="sc-hero"><div><small>Tonight · wake ${esc(sc_clk(T.wake))} (${SC_TL[T.type]})${T.exam ? ' · test tomorrow' : ''}</small><h1>Lights out ${esc(sc_clk(T.lights))}</h1><p>Wind-down ${esc(sc_clk(T.wind))} · ${sc_dur(T.need)} goal${T.why.length ? ` · ${esc(T.why[0])}` : ''}</p></div>
      <div class="sc-ring"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="34"/><circle class="v" cx="40" cy="40" r="34" stroke-dasharray="${Cn.toFixed(1)}" stroke-dashoffset="${(Cn * (1 - (S?.score || 0) / 100)).toFixed(1)}"/></svg><b>${S ? S.score : '—'}<i>sleep score</i></b></div></section>
    <div class="sc-kp">${[['Last night', sc_dur(sc_hours(t))], ['Debt 7d', `${D.debt} h`], ['Rhythm', C.score ?? '—'], ['Wknd shift', C.jet == null ? '—' : `${Math.round(C.jet / 6) / 10} h`]].map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>
    ${x.q ? '' : `<button type="button" class="card sc-cta" data-scck="${t}"><b>☀️ Morning check-in</b><small>10 seconds: quality, how rested, woke up at night? Fix times if you forgot to tap.</small><span>›</span></button>`}
    ${fl ? `<section class="card sc-flag"><b>Worth a conversation</b><p class="small">${esc(fl)}</p></section>` : ''}
    ${tips.length ? `<section class="card sc-c"><h3>Tonight’s coaching</h3>${tips.map(([ic, h, s]) => `<p class="sc-tip"><b>${ic} ${esc(h)}</b> ${esc(s)}</p>`).join('')}</section>` : ''}
    <section class="card sc-c"><div class="ab-h"><div><small>Last 7 nights</small><h3>Hours vs goal</h3></div></div>${sc_bars(7)}<div class="ab-h" style="margin-top:12px"><div><small>Last 30 nights</small><h3>Trend</h3></div></div>${sc_bars(30)}
      <div class="ab-h" style="margin-top:12px"><div><small>Bedtime → wake · 14 nights</small><h3>Consistency</h3></div></div>${sc_scatter(14)}<p class="tiny muted">Purple = school nights, gold = weekends, green dashed = tonight’s lights-out.${C.bedSd != null ? ` Bedtime varies ±${C.bedSd} min, wake ±${C.wakeSd} min.` : ''}</p></section>
    ${sc_weekHtml()}
    <section class="card sc-c sc-coach"><div class="ab-h"><div><small>AI sleep coach</small><h3>Ask about tonight, games, tests</h3></div>${(B.coach || []).length ? '<button type="button" class="linkish tiny" data-scclr>Clear</button>' : ''}</div>
      <div class="ab-chat">${(B.coach || []).map((m) => `<div class="ab-m ${m.r}">${m.r === 'u' ? esc(m.t) : cchFmt(m.t)}</div>`).join('')}${sc_busy ? '<div class="ab-m c" id="sc-pend">Thinking…</div>' : ''}</div>
      <div class="ab-qs">${['When should I go to bed tonight?', 'I have a game at 7 and a test tomorrow. Plan my night.', 'How did I sleep this week?', 'Should I nap before my game?'].map((q) => `<button type="button" class="chip sm" data-scq="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <form class="ab-in" data-scask><textarea name="q" rows="2" maxlength="800" placeholder="Ask the sleep coach…"></textarea><button type="submit" class="btn primary"${sc_busy ? ' disabled' : ''}>Ask</button></form></section>
    <section class="card sc-c"><h3>Your sleep settings</h3><div class="sc-set"><label>Sleep goal<select id="sc-h">${[8, 8.5, 9, 9.5, 10].map((h) => `<option value="${h}"${P.hours === h ? ' selected' : ''}>${h} h</option>`).join('')}</select></label>
      <label>Wake · school<input type="time" id="sc-wk" value="${esc(P.wake.wk)}"></label><label>Wake · weekend<input type="time" id="sc-we" value="${esc(P.wake.we)}"></label><label>Wake · game day<input type="time" id="sc-gd" value="${esc(P.wake.gd)}"></label>
      <label>Wind-down<select id="sc-wind">${[30, 45, 60].map((m) => `<option value="${m}"${P.wind === m ? ' selected' : ''}>${m} min</option>`).join('')}</select></label><label>Caffeine cutoff<input type="time" id="sc-caf" value="${esc(P.cafCut)}"></label></div>
      <label class="j-ck"><input type="checkbox" id="sc-blk"${P.blocks ? ' checked' : ''}> Put Wind-down and Lights out on my Planning every night</label><button type="button" class="btn primary" data-scset>Save settings</button>
      <p class="tiny muted">Teen guideline: 8–10 h. Tips here are general, not medical advice.</p></section>`; };
document.addEventListener('click', (e) => { if (e.target.closest('[data-scset]')) { const P = sc_set(), v = (id) => document.getElementById(id)?.value; P.hours = +v('sc-h') || 9; P.wake = { wk: v('sc-wk') || '07:30', we: v('sc-we') || '09:00', gd: v('sc-gd') || '07:30' }; P.wind = +v('sc-wind') || 45; P.cafCut = v('sc-caf') || '14:00'; P.blocks = !!document.getElementById('sc-blk')?.checked; persist('hub-body'); hubSafe(() => sc_blocks(todayIso())); toast('Sleep settings saved'); return refresh(); }
  const q = e.target.closest('[data-scq]'); if (q) return sc_ask(q.dataset.scq); if (e.target.closest('[data-scclr]')) { scB().coach = []; persist('hub-body'); refresh(); } });
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-scask]'); if (!f) return; e.preventDefault(); const q = f.q.value; f.q.value = ''; sc_ask(q); });

// ---------- Home: coaching card in Right now + blocks; JARVIS ----------
hubSafe(() => { const _h = HUB.home; HUB.home = (el) => { _h(el); hubSafe(() => { const t = todayIso(); sc_blocks(t); const c = sc_card(t); const n = nowM(); const ck = !rb_bdDay(t).q && sc_hours(t) != null && n >= 300 && n < 720 ? `<article class="rn-c" style="--c:#f2b33d"><div class="rn-top"><span class="rn-ic">${hubSafe(() => apIco('sleep'), '☀️')}</span><div><b>${sc_dur(sc_hours(t))} last night</b><small>10-second sleep check-in</small></div></div><div class="rn-ch"><button type="button" class="ql-b go" data-scck="${t}">Check in</button></div></article>` : '';
  if (!c && !ck) return; const rn = el.querySelector('.rn'); if (rn) { const first = rn.querySelector('.rn-c'); first ? first.insertAdjacentHTML('beforebegin', c + ck) : rn.insertAdjacentHTML('beforeend', c + ck); } else (el.querySelector('.aph-h') || el.firstElementChild)?.insertAdjacentHTML('afterend', `<section class="rn">${c}${ck}</section>`); }); }; });
function sc_say(q, a) { const D = cchDoc(); D.msgs = [...(D.msgs || []), { r: 'u', t: q, at: Date.now() }, { r: 'c', t: a, at: Date.now() }].slice(-40); persist('hub-coach'); hubSafe(() => jv_talk(a)); refresh(); }
function sc_route(q) { const s = String(q || '').toLowerCase(); const T = sc_tonight();
  if (/^(i'?m |i am )?(going to bed|heading to bed|going to sleep|good ?night)\b/.test(s)) { sb_bed(); sc_say(q, `Good night. Bedtime saved at ${sc_clk(nowM())}. Lights out target was ${sc_clk(T.lights)}. Tap “I’m up” in the morning.`); return true; }
  if (/^(i'?m up|i am up|good morning|just woke up)\b/.test(s)) { sb_up(); return true; }
  if (/how (did|have) i (sleep|been sleeping)|my sleep (last night|this week)/.test(s)) { const S = sc_score(todayIso()), W = sc_week(); sc_say(q, `${S ? `Last night: ${sc_dur(S.hours)} (score ${S.score}).` : 'Last night isn’t logged yet.'}${W ? ` Past 7 days: avg ${sc_dur(W.avgH)}, debt ${W.debt} h. ${W.targets[0]}` : ''}`); return true; }
  if (/when should i (go to bed|sleep)|what time.*(bed|lights out)|bedtime tonight/.test(s)) { sc_say(q, `Lights out ${sc_clk(T.lights)} (wake ${sc_clk(T.wake)}, ${SC_TL[T.type].toLowerCase()} tomorrow). Start winding down at ${sc_clk(T.wind)}: screens down, room cool and dark.${T.exam ? ' Test tomorrow: stop studying at wind-down; a short flashcard review in the morning works better than staying up.' : ''}`); return true; }
  return false; }
hubSafe(() => { const _a = cchAsk; cchAsk = async function (q, ...r) { if (hubSafe(() => sc_route(q), false)) return; return _a(q, ...r); }; });
hubSafe(() => { const _c = cchCtx; cchCtx = function () { const o = _c(); hubSafe(() => { const T = sc_tonight(); o.sleepCoach = { lightsOutTonight: sc_clk(T.lights), windDown: sc_clk(T.wind), wakeTomorrow: sc_clk(T.wake), debt7: sc_debt().debt, lastNightScore: sc_score(todayIso())?.score ?? null }; }); return o; }; });
// AP Bio plan ends at wind-down, not just before bed
hubSafe(() => { if (typeof ab_plan !== 'function') return; const _p = ab_plan; ab_plan = function () { const R = _p(), T = sc_tonight(); const end = T.wind; R.out = R.out.filter((b) => b.st + b.mins <= end || b.st >= 12 * 60 + 1440); R.total = R.out.reduce((a, b) => a + b.mins, 0); R.bed = T.lights; return R; }; });

SUBS.hub.push(['sleep', 'Sleep coach']); H3_I.sleep = APIC.sleep || APIC.checkin; HAPP_LBL.sleep = 'Sleep coach';
hubSafe(() => { const g = HubApps.get('gbody'); if (g && !g.pages.includes('sleep')) { g.pages.push('sleep'); g.tabs.splice(1, 0, 'sleep'); } const R = HubApps.get('recovery'); if (R) R.__pages = [...new Set([...(R.__pages || []), 'sleep'])];
  GR_TREE.gbody = [{ id: 'sleep', n: 'Sleep coach', ic: 'sleep', c: '#8b7bff', k: ['sleep', 'rplan', 'rsleep'], s: () => { const T = sc_tonight(), S = sc_score(todayIso()); return `Lights out ${sc_clk(T.lights)}${S ? ` · last night ${S.score}` : ''}`; } }, ...(GR_TREE.gbody || []).filter((n) => n.id !== 'sleep')]; hubSyncApps(); });
