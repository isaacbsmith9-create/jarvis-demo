// ===================== Hub 2.0: new home + smart features =====================
// Hero (top of Hub Today): date, greeting, readiness ring, 4 widget tiles (calories, protein, water with the hydration
// plan's next checkpoint and +16, sleep debt) and a swipeable "rest of today" timeline. Plus:
//  · Morning launch v2 (replaces the 3-step morning card): one screen — sleep, feel, soreness (+ areas), today's 3 → Launch.
//  · Smart swap: sore (area ≥ 3/5 or overall ≥ 4) + a lift / plyo / jump / sprint session still ahead today → offer to swap it
//    for 20 min of mobility for those areas (doc "hub-swap" { dismissed: { date: [id] } }).
//  · Sleep debt: last 7 nights vs your sleep goal; tonight's earlier lights-out to pay some back.
//  · Hydration plan: water checkpoints through the day (heavier before practice); next one on the water tile.
//  · Free-time pick: in 📬 For you, when nothing is scheduled for the next 10–90 min, the best task that fits (▶ Focus).
//  · Patterns: things you did on this weekday 2+ of the last 3 weeks that aren't on today yet → one tap to add.
//  · Wins: Sunday reset asks for your win of the week (doc "hub-wins" { list: [{ week, text }] }), shown on Season and
//    on game days.
//  · Day recap: any past day's food, training, blocks, sleep and check-in (Calendar day view "📋 Recap", or ask Tell the
//    Hub "what did I do Tuesday").
//  · School week (Command tab): next 7 days of deadlines + planned work per day.
//  · Focus streaks: sessions finished without stopping count as clean; daily streak + best on Study time.
(function () { try { if (!document.querySelector('link[data-h2font]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.h2font = '1'; l.href = 'https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&display=swap'; document.head.appendChild(l); } } catch {} })();
const H2_SORE_FIX = { hips: 'hip', groin: 'groin', hamstrings: 'hamstring', quads: 'quad', calves: 'calf', ankles: 'ankle', knees: 'knee', 'lower-back': 'lower-back', shoulders: 'shoulder' };
const h2Ring = (pct, color, big, label, sub) => `<div class="h2-ring${big ? ' big' : ''}" style="--p:${Math.max(0, Math.min(100, Math.round(pct || 0)))};--c:${color}"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
// ---------- sleep debt ----------
function h2Debt(t = todayIso()) {
  const N = doc('rl-sleep')?.nights || {}, goal = hubSafe(() => rvGoal(), 9); let debt = 0, n = 0;
  for (let i = 0; i < 7; i++) { const h = N[shiftIso(t, -i)]?.asleepH; if (h > 0) { debt += goal - h; n++; } }
  const bed = hubSafe(() => rvBed(t), '22:30'), pay = debt > 1 ? Math.min(45, Math.round(debt * 10 / 15) * 15) : 0;
  return { debt: r1(debt), n, goal, bed: pay ? ccHHMM(toMinT(bed) - pay) : bed, pay };
}
// ---------- hydration ----------
function h2Hydro(t = todayIso()) {
  const G = Number(hubSafe(() => targets(t)?.water, null)) || 97, have = Number(dayDoc(t)?.water) || 0, n = nowM();
  const wake = toMinT(doc('gp-core')?.routine?.wake || '07:30'), bed = toMinT(hubSafe(() => rvBed(t), '22:30')) + (toMinT(hubSafe(() => rvBed(t), '22:30')) < 600 ? 1440 : 0), p = dayDoc(t)?.practice;
  let cps = p ? [[wake + 120, .2], [12 * 60, .4], [toMinT(p.start) - 60, .65], [toMinT(p.start) + (p.mins || 120), .85], [bed - 90, 1]] : [[wake + 120, .2], [12 * 60, .4], [16 * 60, .65], [19 * 60, .85], [bed - 90, 1]];
  cps = cps.map(([m, f]) => [m, Math.round(G * f)]).sort((a, b) => a[0] - b[0]);
  const next = cps.find(([m, oz]) => oz > have && m >= n - 30) || cps.find(([, oz]) => oz > have);
  const due = cps.filter(([m]) => m <= n).pop(), behind = due && have < due[1] - 8 ? due[1] - have : 0;
  return { G, have, next, behind };
}
// ---------- hero ----------
function h2Hero() {
  const t = todayIso(), n = nowM(), h = Math.floor(n / 60), dt = parseIso(t);
  const greet = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const rd = hubSafe(() => hpReady(t), null), T = hubSafe(() => totalsOf(t), {}) || {}, G = hubSafe(() => targets(t), {}) || {}, W = h2Hydro(t), D = h2Debt(t);
  const its = [...(hubSafe(() => tdItems(t), []) || [])].filter((x) => x.type !== 'sleep' && x.st + (x.mins || 30) > n && !x.done).slice(0, 8);
  const left = its.length, p = dayDoc(t)?.practice, game = hubSafe(() => bdGame(t), null);
  const sub = [game ? `${game.home === 'away' ? '@' : 'vs'} ${game.opp} ${game.time ? fmtClock(game.time) : ''}` : p ? `${p.type === 'game' ? 'Game' : 'Practice'} ${fmtClock(p.start)}` : 'No practice today', left ? `${left} thing${left > 1 ? 's' : ''} left today` : 'Day’s clear'].join(' · ');
  const calP = G.calories ? (T.calories || 0) / G.calories * 100 : 0, proP = G.protein ? (T.protein || 0) / G.protein * 100 : 0;
  const tile = (cls, ring, top, bottom, extra = '') => `<div class="h2-tile ${cls}">${ring}<div class="h2-tt"><b>${top}</b><small>${bottom}</small>${extra}</div></div>`;
  return `<section class="h2-hero">
    <div class="h2-top"><div class="h2-hi"><small>${DOW[dt.getDay()].toUpperCase()} · ${MON[dt.getMonth()].toUpperCase()} ${dt.getDate()}</small><h1>${greet}</h1><p>${esc(sub)}</p></div>
      <button type="button" class="h2-rb" data-ml2="open" aria-label="Readiness ${rd ?? 'not set'}: open check-in">${h2Ring(rd ?? 0, rd == null ? '#64748b' : rd >= 75 ? '#22e3a0' : rd >= 55 ? '#ffb020' : '#ff4d5e', true, rd ?? '—', rdDone(t) ? 'READY' : 'CHECK IN')}</button></div>
    <div class="h2-tiles">
      ${tile('cal', h2Ring(calP, '#ff7a2f', false, Math.round(calP) + '%'), `${Math.round(T.calories || 0).toLocaleString()}<em>/${(G.calories || 0).toLocaleString()}</em>`, 'calories')}
      ${tile('pro', h2Ring(proP, '#ff3d7f', false, Math.round(proP) + '%'), `${Math.round(T.protein || 0)}<em>/${G.protein || 0} g</em>`, 'protein')}
      ${tile('wat', h2Ring(W.have / W.G * 100, '#38c6ff', false, Math.round(W.have / W.G * 100) + '%'), `${W.have}<em>/${W.G} oz</em>`, W.behind ? `<span class="h2-warn">${W.behind} oz behind</span>` : W.next ? `next ${W.next[1]} oz by ${tdClock(W.next[0])}` : 'goal hit ✓', '<button type="button" class="h2-plus" data-h2="water" aria-label="Add 16 oz water">+16</button>')}
      ${tile('slp', h2Ring(D.n ? Math.max(0, 100 - Math.max(0, D.debt) / (D.goal * 7) * 400) : 0, D.debt > 3 ? '#a78bfa' : '#7dd3fc', false, D.n ? (D.debt > 0 ? '−' + D.debt : '+' + Math.abs(D.debt)) + 'h' : '—'), 'Sleep', D.n ? `${D.debt > 0 ? 'debt this week' : 'ahead this week'} · bed ${fmtClock(D.bed)}` : 'log sleep in check-in')}
    </div>
    ${its.length ? `<div class="h2-line" role="list" aria-label="Rest of today">${its.map((x) => { const now = x.st <= n; return `<div class="h2-it${now ? ' now' : ''}" role="listitem" style="--c:${x.color || '#94a3b8'}"><small>${now ? 'NOW' : tdClock(x.st)}</small><b>${esc(hubSafe(() => hcShort(x.title), x.title))}</b></div>`; }).join('')}</div>` : ''}
  </section>`;
}
// ---------- morning launch v2 ----------
let mlOpen = false; const mlD = { sleep: null, feel: null, sore: null, tops: null };
const ML_FEEL = [['😩', 1], ['😕', 2], ['😐', 3], ['🙂', 4], ['🔥', 5]], ML_SORE = [['None', 1], ['A little', 2], ['Sore', 4], ['Very', 5]];
function mlCard() {
  const t = todayIso(), done = rdDone(t), h = new Date().getHours();
  if (!mlOpen && (done || h >= 12)) return done && h < 12 ? `<section class="card ml-launch mini"><span>🚀 Day launched · readiness <b>${hubSafe(() => hpReady(t), null) ?? '—'}</b></span><button type="button" class="btn sm ghost" data-ml2="open">Edit</button></section>` : '';
  const C = doc('gp-core'), open = (C?.tasks || []).filter((x) => !x.done);
  if (!mlD.tops) { const pre = open.filter((x) => x.top === t).map((x) => x.id); const due = (hubSafe(() => ccRadar(), []) || []).filter((x) => x.src === 'gp').map((x) => x.key.slice(3)); mlD.tops = pre.length ? pre : [...new Set(due)].slice(0, 3); }
  const sl = mlD.sleep ?? hubSafe(() => hpSleepNight(t), null), soreAreas = (mlD.sore || 0) >= 4;
  const tasks = [...open.filter((x) => mlD.tops.includes(x.id)), ...open.filter((x) => !mlD.tops.includes(x.id))].slice(0, 6);
  return `<section class="card ml-launch"><div class="row" style="justify-content:space-between"><h3>🚀 Launch your day</h3><span class="tiny muted">30 sec</span></div>
    <p class="ml-q">Sleep last night</p><div class="ml-chips">${[6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10].map((v) => `<button type="button" class="${Number(sl) === v ? 'on' : ''}" data-mlsl="${v}">${v}</button>`).join('')}</div>
    <p class="ml-q">How do you feel?</p><div class="ml-feel">${ML_FEEL.map(([e, v]) => `<button type="button" class="${mlD.feel === v ? 'on' : ''}" data-mlfeel="${v}" aria-label="Feel ${v} of 5">${e}</button>`).join('')}</div>
    <p class="ml-q">Sore?</p><div class="ml-chips">${ML_SORE.map(([l, v]) => `<button type="button" class="${mlD.sore === v ? 'on' : ''}" data-mlsore="${v}">${l}</button>`).join('')}</div>
    ${soreAreas || (mlD.sore || 0) >= 2 ? `<div class="hab-add rv-areas" style="margin-top:6px">${RV_AREAS.map(([k, l]) => `<button type="button" class="chip${rvAreas.includes(k) ? ' on' : ''}" data-rvarea="${k}">${l}</button>`).join('')}</div>` : ''}
    <p class="ml-q">Today’s 3 <small>(tap to pick)</small></p><ul class="ml-tops">${tasks.map((x) => `<li><button type="button" class="${mlD.tops.includes(x.id) ? 'on' : ''}" data-mltop="${x.id}">${mlD.tops.includes(x.id) ? '★' : '☆'} ${esc(x.title)}</button></li>`).join('') || '<li class="muted small">No open tasks. Nice.</li>'}</ul>
    <button type="button" class="btn primary ml-go" data-ml2="go">🚀 Launch day</button></section>`;
}
function mlSave() {
  const t = todayIso(); if (!(mlD.sleep ?? hubSafe(() => hpSleepNight(t), null)) || !mlD.feel || !mlD.sore) return toast('Pick sleep, feel and soreness');
  const sl = Number(mlD.sleep ?? hpSleepNight(t));
  const C = doc('rl-check') || (cache['rl-check'] = { days: {} }); C.days = C.days || {}; C.days[t] = { ...(C.days[t] || {}), energy: mlD.feel, mood: mlD.feel, sore: mlD.sore, at: Date.now(), createdAt: C.days[t]?.createdAt || Date.now(), source: 'hub' }; persist('rl-check');
  const S = doc('rl-sleep') || (cache['rl-sleep'] = { nights: {} }); S.nights = S.nights || {}; S.nights[t] = { ...(S.nights[t] || {}), asleepH: sl, source: S.nights[t]?.source || 'Hub' }; persist('rl-sleep');
  const d = dayDoc(t, true); d.feel = { ...(d.feel || {}), sleepH: sl, energy: mlD.feel, sore: mlD.sore }; persist('day-' + t);
  if (mlD.sore >= 2 && rvAreas.length) { const B = doc('rl-body') || (cache['rl-body'] = { records: [] }); B.records = (B.records || []).filter((r) => !(r.date === t && r.source === 'hub')); for (const a of rvAreas) for (const side of ['L', 'R']) B.records.push({ id: uid('bh'), area: a, side, key: `${a}:${side}`, kind: 'soreness', soreness: Math.min(5, Math.max(2, mlD.sore === 4 ? 3 : mlD.sore)), tightness: 0, discomfort: 0, mobility: null, notes: '', date: t, at: Date.now(), createdAt: Date.now(), updatedAt: Date.now(), source: 'hub' }); persist('rl-body'); rvAreas = []; }
  const G = r3Core(); for (const x of G.tasks || []) { if (mlD.tops.includes(x.id)) x.top = t; else if (x.top === t) x.top = null; } persist('gp-core');
  mlOpen = false; mlD.tops = null; hubSafe(() => saveBrief()); toast('Day launched 🚀'); refresh();
}
// ---------- smart swap ----------
function h2Swap(t = todayIso()) {
  const sore = hubSafe(() => rvSore(t), []).filter(([, v]) => v >= 3), ov = doc('rl-check')?.days?.[t]?.sore || 0; if (!sore.length && ov < 4) return null;
  const dis = new Set(doc('hub-swap')?.dismissed?.[t] || []), n = nowM(), hard = /lift|plyo|jump|sprint|squat|conditioning|speed/i;
  const ev = (hubSafe(() => itemsOn(t), []) || []).find((x) => x.ev && x.time && toMinT(x.time) > n - 15 && (['lift', 'conditioning'].includes(x.type) || hard.test(x.title)) && !dis.has('e:' + x.ev.id));
  const bl0 = (hubSafe(() => gpBlocks(t), []) || []).find((b) => !b.done && b.st > n - 15 && b.type === 'train' && hard.test(b.title) && !dis.has('b:' + b.id));
  const bl = bl0 && (!ev || bl0.st < toMinT(ev.time)) ? bl0 : null;
  const it = ev && !bl ? { k: 'e:' + ev.ev.id, title: ev.title, time: ev.time, mins: ev.mins || 30 } : bl ? { k: 'b:' + bl.id, title: bl.title, time: bl.start, mins: bl.mins } : null; if (!it) return null;
  const areas = sore.length ? sore.slice(0, 2).map(([a]) => H2_SORE_FIX[a] || a) : ['full-body'];
  return { ...it, areas, label: sore.length ? sore.slice(0, 2).map(([a, v]) => `${(RV_AREAS.find((r) => r[0] === a) || [a, a])[1]} ${v}/5`).join(' · ') : `soreness ${ov}/5` };
}
function h2SwapCard() {
  const s = h2Swap(); if (!s) return '';
  return `<section class="card h2-swap"><h3>🔁 Smart swap</h3><p class="small" style="margin:4px 0 8px">You’re sore (${esc(s.label)}). Swap <b>${esc(s.title)}</b> at ${fmtClock(s.time)} for <b>20 min of ${esc(s.areas.join(' + '))} mobility</b> so you’re fresh for practice?</p>
    <div class="row" style="gap:8px"><button type="button" class="btn sm primary" data-h2swap="${esc(s.k)}">Swap it</button><button type="button" class="btn sm ghost" data-h2keep="${esc(s.k)}">Keep the workout</button></div></section>`;
}
function h2DoSwap(k) {
  const t = todayIso(), s = h2Swap(t); if (!s || s.k !== k) return; const title = `Mobility: ${s.areas.join(' + ')} (instead of ${s.title})`;
  if (k.startsWith('e:')) { const P = doc('aos-plan'), e = P.events.find((x) => x.id === k.slice(2)); if (!e) return; if (e.recur) { e.skip = [...new Set([...(e.skip || []), t])]; P.events.push({ id: uid('e'), title, type: 'recovery', date: t, start: s.time, end: addMin(s.time, 20), mins: 20, notes: 'Smart swap', recur: null, skip: [], remind: 0 }); } else Object.assign(e, { title, type: 'recovery', end: addMin(s.time, 20), mins: 20, notes: 'Smart swap' }); persist('aos-plan'); }
  else { const D = doc('gp-d-' + t), b = D?.blocks?.find((x) => x.id === k.slice(2)); if (!b) return; Object.assign(b, { title, mins: 20 }); persist('gp-d-' + t); }
  toast('Swapped for mobility. Smart.'); refresh();
}
// ---------- free time pick ----------
function h2Free(t = todayIso()) {
  const n = nowM(), its = (hubSafe(() => tdItems(t), []) || []).filter((x) => x.type !== 'sleep');
  const cur = its.find((x) => !x.done && x.st <= n && n < x.st + (x.mins || 30) && !/advisory|lunch|free|study hall|home \+/i.test(x.title || ''));
  if (cur) return null;
  const nx = its.filter((x) => x.st > n).sort((a, b) => a.st - b.st)[0], gap = Math.min(90, (nx ? nx.st : 22 * 60) - n);
  if (gap < 10) return null;
  const pick = (hubSafe(() => cfSuggest(Math.min(60, gap)), []) || []).find((x) => x.key); if (!pick) return null;
  return { gap, until: nx?.title || null, pick };
}
// ---------- patterns ----------
function h2Patterns(t = todayIso()) {
  const norm = (s) => String(s || '').toLowerCase().replace(/\(.*?\)|[^a-z ]/g, '').replace(/\s+/g, ' ').trim(), seen = {};
  for (let w = 1; w <= 3; w++) {
    const d = shiftIso(t, -7 * w), got = new Map();
    for (const b of doc('gp-d-' + d)?.blocks || []) if (b.title && !['school', 'sleep', 'meal'].includes(b.type)) got.set(norm(b.title), { title: b.title, start: b.start, mins: b.mins, type: b.type });
    for (const e of (hubSafe(() => itemsOn(d), []) || []).filter((x) => x.ev && !x.recur && x.time && !/school/i.test(x.title))) got.set(norm(e.title), { title: e.title, start: e.time, mins: e.mins || 60, type: 'train' });
    for (const [k, v] of got) (seen[k] = seen[k] || []).push(v);
  }
  const today = new Set([...(hubSafe(() => tdItems(t), []) || []).map((x) => norm(x.title))]);
  return Object.entries(seen).filter(([k, v]) => v.length >= 2 && k.length > 2 && !today.has(k)).map(([, v]) => v[0]).slice(0, 2);
}
function h2PatAdd(i) {
  const p = h2Patterns()[i]; if (!p) return; const t = todayIso(), k = 'gp-d-' + t, D = doc(k) || (cache[k] = { blocks: [], entries: [], night: { done: {}, completedAt: null } });
  D.blocks = [...(D.blocks || []), { id: uid('b'), title: p.title, start: p.start, mins: p.mins || 60, type: p.type || 'train', done: false, src: 'Pattern' }]; persist(k); toast(`Added ${p.title} at ${fmtClock(p.start)}`); refresh();
}
// ---------- wins ----------
const h2Wins = () => doc('hub-wins')?.list || [];
// ---------- day recap ----------
function h2Recap(d) {
  const D = dayDoc(d) || {}, T = hubSafe(() => totalsOf(d), {}) || {}, G = hubSafe(() => targets(d), {}) || {};
  const ex = D.exercise || [], bl = (hubSafe(() => gpBlocks(d), []) || []).filter((b) => b.type !== 'sleep'), ck = doc('rl-check')?.days?.[d], sl = doc('rl-sleep')?.nights?.[d]?.asleepH, sc = doc('hub-score')?.days?.[d]?.score;
  const meals = ['breakfast', 'lunch', 'dinner', 'snacks'].map((m) => [m, (D[m] || []).map((f) => f.name)]).filter(([, v]) => v.length);
  const shots = ex.filter((w) => w.btc).reduce((a, w) => [a[0] + (w.btc.makes || 0), a[1] + (w.btc.attempts || w.btc.shots || 0)], [0, 0]);
  return `<div class="h2-recap"><div class="sw-grid">${[['Score', sc ?? '—'], ['Calories', Math.round(T.calories || 0).toLocaleString()], ['Protein', Math.round(T.protein || 0) + ' g'], ['Water', (D.water || 0) + ' oz'], ['Sleep', sl ? sl + ' h' : '—'], ['Blocks', `${bl.filter((b) => b.done).length}/${bl.length}`]].map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>
    <h4 class="cc-h">🏋️ Training</h4>${ex.length ? `<ul class="sn-sc">${ex.map((w) => `<li>${esc(w.name)} · ${w.mins} min${w.btc ? ` · ${w.btc.makes}/${w.btc.attempts || w.btc.shots}` : ''}</li>`).join('')}</ul>` : '<p class="small muted">Nothing logged</p>'}${shots[1] ? `<p class="small">🏀 ${shots[0]}/${shots[1]} (${Math.round(shots[0] / shots[1] * 100)}%)</p>` : ''}
    <h4 class="cc-h">🍗 Food${G.protein ? ` · ${Math.round(T.protein || 0)}/${G.protein} g protein` : ''}</h4>${meals.length ? `<ul class="sn-sc">${meals.map(([m, v]) => `<li><b>${m}</b>: ${v.map(esc).join(', ')}</li>`).join('')}</ul>` : '<p class="small muted">Nothing logged</p>'}
    ${ck ? `<h4 class="cc-h">☀️ Check-in</h4><p class="small">Energy ${ck.energy ?? '—'}/5 · soreness ${ck.sore ?? '—'}/5${ck.mood ? ` · mood ${ck.mood}/5` : ''}</p>` : ''}
    ${bl.length ? `<h4 class="cc-h">🗓 Blocks</h4><ul class="sn-sc">${bl.map((b) => `<li>${b.done ? '✅' : '⬜️'} ${tdClock(b.st)} ${esc(b.title)}</li>`).join('')}</ul>` : ''}</div>`;
}
function h2OpenRecap(d) { openSheet(`${d === todayIso() ? 'Today' : `${DOW[parseIso(d).getDay()]} ${fmtD(d)}`} recap`, h2Recap(d) + '<div class="row" style="justify-content:flex-end;margin-top:12px"><button type="button" class="btn sm primary" data-close>Done</button></div>', () => {}); }
function h2AskDate(text) {
  const s = String(text).toLowerCase(); if (!/^(what did i|how did i|what happened|recap|show me)/.test(s.trim())) return null;
  const t = todayIso(); if (/yesterday/.test(s)) return shiftIso(t, -1); if (/today/.test(s)) return t;
  const m = s.match(/\b(\d{1,2})\/(\d{1,2})\b/); if (m) return `${t.slice(0, 4)}-${String(m[1]).padStart(2, '0')}-${String(m[2]).padStart(2, '0')}`;
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'], i = days.findIndex((d) => s.includes(d) || s.includes(d.slice(0, 3) + ' '));
  if (i >= 0) { let back = (parseIso(t).getDay() - i + 7) % 7 || 7; if (/last/.test(s) && back < 7) back += 0; return shiftIso(t, -back); }
  return shiftIso(t, -1);
}
// ---------- school week ----------
function h2SchoolWeek() {
  const t = todayIso(), R = hubSafe(() => ccRadar(), []) || [];
  const days = Array.from({ length: 7 }, (_, i) => shiftIso(t, i)).map((d) => ({ d, due: R.filter((x) => x.due === d), work: (doc('gp-d-' + d)?.blocks || []).filter((b) => b.type === 'focus' && !b.done), game: hubSafe(() => bdGame(d), null) }));
  const od = R.filter((x) => x.bucket === 'overdue');
  return `<section class="card h2-week"><div class="row" style="justify-content:space-between"><h3>🗓 School week</h3><button type="button" class="btn sm" data-cp="plan">Plan my work</button></div>
    ${od.length ? `<p class="small" style="color:#ff6b6b;margin:6px 0">🚨 Overdue: ${od.slice(0, 3).map((x) => esc(x.title)).join(' · ')}</p>` : ''}
    <div class="h2-wk">${days.map((x) => `<div class="h2-wd${x.d === t ? ' on' : ''}"><div class="h2-wdh"><b>${x.d === t ? 'Today' : DOW[parseIso(x.d).getDay()]}</b><small>${parseIso(x.d).getDate()}${x.game ? ' · 🏀' : ''}</small></div>
      ${x.due.map((y) => `<p class="due">📌 ${esc(y.title)}</p>`).join('')}${x.work.map((b) => `<p class="wk">✏️ ${fmtClock(b.start)} ${esc(b.title)}</p>`).join('')}${!x.due.length && !x.work.length ? '<p class="muted">—</p>' : ''}</div>`).join('')}</div></section>`;
}
// ---------- focus streaks ----------
function h2FocusStreak() {
  const L = (doc('hub-focus')?.log || []).filter((l) => l.clean), days = new Set(L.map((l) => l.date)), t = todayIso();
  let cur = 0, d = days.has(t) ? t : shiftIso(t, -1); while (days.has(d)) { cur++; d = shiftIso(d, -1); }
  let best = 0, run = 0, prev = null; for (const x of [...days].sort()) { run = prev && shiftIso(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; }
  return { cur, best, total: L.length };
}
{ const _l = cfLog; cfLog = function (done) { const R = cfDoc().running; if (R) { const full = cfLeft(R) <= 0 || (done && (R.mins * 60000 - cfLeft(R)) >= R.mins * 60000 * 0.9); R.__clean = full && !(R.pausedMs > 0); } const clean = R?.__clean; const before = (cfDoc().log || []).length; _l(done); if (clean) { const L = cfDoc().log || []; if (L.length > before) { L[L.length - 1].clean = true; persist('hub-focus'); } } }; }
{ const _s = cfStudyHtml; cfStudyHtml = function () { const S = h2FocusStreak(), h = _s(); return S.total ? h.replace('<ul class="cf-bars">', `<p class="small" style="margin:0 0 8px">🔥 <b>${S.cur}-day</b> phone-free focus streak · best ${S.best} · ${S.total} clean session${S.total > 1 ? 's' : ''}</p><ul class="cf-bars">`) : h; }; }
// ---------- wiring ----------
rdCard = function () { return ''; };
RC_SC.checkin = ['🚀', 'Launch day', () => { mlOpen = true; go('hub', 'today'); setTimeout(() => document.querySelector('.ml-launch')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); }];
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => {
  const head = el.querySelector('.hub-head'); if (!head) return; head.classList.add('h2-oldhead');
  const ib = el.querySelector('.ib-card'); (ib || head).insertAdjacentHTML(ib ? 'beforebegin' : 'afterend', h2Hero());
  el.querySelector('.h2-hero')?.insertAdjacentHTML('afterend', mlCard() + h2SwapCard());
}); }; }
{ const _c = ibCard; ibCard = function () { let h = _c(); if (!h) return h; try {
  const F = h2Free(), P = h2Patterns(), add = (F ? `<div class="ib-free"><span>⏱ <b>${F.gap} min free</b>${F.until ? ` until ${esc(hubSafe(() => hcShort(F.until), F.until))}` : ''} → ${esc(F.pick.title)}</span><button type="button" class="btn sm primary" data-cffoc="${esc(F.pick.key)}">▶ ${Math.min(60, F.gap)} min</button></div>` : '')
    + (P.length ? `<div class="ib-pat"><small>💡 USUALLY ON ${['SUNDAYS', 'MONDAYS', 'TUESDAYS', 'WEDNESDAYS', 'THURSDAYS', 'FRIDAYS', 'SATURDAYS'][parseIso(todayIso()).getDay()]}</small>${P.map((p, i) => `<button type="button" class="chip" data-h2pat="${i}">＋ ${esc(p.title)} ${p.start ? fmtClock(p.start) : ''}</button>`).join('')}</div>` : '');
  if (add) { const i = h.indexOf('</div>', h.indexOf('ib-now')); h = i > 0 && h.includes('ib-now') ? h.slice(0, i + 6) + add + h.slice(i + 6) : h.replace('</h3>', '</h3>' + add); }
} catch {} return h; }; }
{ const _c = HUB.command; HUB.command = (el) => { _c(el); hubSafe(() => el.querySelector('.cc-dump')?.insertAdjacentHTML('beforebegin', h2SchoolWeek())); }; }
{ const _s = HUB.season; HUB.season = (el) => { _s(el); hubSafe(() => { const W = h2Wins(); if (W.length) el.querySelector('.fl-card')?.insertAdjacentHTML('beforebegin', `<section class="card"><h3>🏆 Wins</h3><ul class="sn-sc" style="margin-top:6px">${[...W].reverse().slice(0, 8).map((w) => `<li><b>${fmtD(w.week)}</b> · ${esc(w.text)}</li>`).join('')}</ul></section>`); }); }; }
{ const _g = snTodayCard; snTodayCard = function () { const h = _g(), W = h2Wins(); return h && W.length ? h.replace('</h3>', `</h3><p class="small" style="margin:2px 0 6px">🏆 Remember: ${esc(W[W.length - 1].text)}</p>`) : h; }; }
{ const _w = swCard; swCard = function () { const h = _w(); if (!h || !/Goals/.test(h) || !/sw-g/.test(h)) return h; const w = h2Wins().find((x) => x.week === mondayOf(todayIso())); return h.replace(/(<input class="sw-g"[^>]*data-swg="2"[^>]*>)/, `$1<p class="ml-q" style="margin-top:10px">🏆 Win of the week</p><input class="sw-g" id="sw-win" maxlength="100" placeholder="e.g. 18 pts vs Winton, or 4 defense sessions" value="${esc(w?.text || '')}">`); }; }
document.addEventListener('click', (e) => { if (e.target.closest('[data-sw="finish"]')) { const v = ($('#sw-win')?.value || '').trim(); if (v) { const W = doc('hub-wins') || (cache['hub-wins'] = { v: 1, list: [] }), wk = mondayOf(todayIso()); W.list = [...(W.list || []).filter((x) => x.week !== wk), { week: wk, text: v.slice(0, 100), at: Date.now() }].slice(-60); persist('hub-wins'); } } }, true);
{ const _c = HUB.calendar; HUB.calendar = (el) => { _c(el); hubSafe(() => { if (hcView !== 'day' || hcD() > todayIso()) return; el.querySelector('[data-hcadd]')?.insertAdjacentHTML('beforebegin', `<button type="button" class="btn sm" data-h2recap="${hcD()}">📋 Recap</button>`); }); }; }
{ const _go = thGo; thGo = async function () { const raw = ($('#th-in')?.value || thText || '').trim(), d = h2AskDate(raw); if (d) { thText = ''; const i = $('#th-in'); if (i) i.value = ''; return h2OpenRecap(d); } return _go(); }; }
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-h2="water"]')) return hubSafe(() => wtAdd(16));
  const sw = e.target.closest('[data-h2swap]'); if (sw) return h2DoSwap(sw.dataset.h2swap);
  const kp = e.target.closest('[data-h2keep]'); if (kp) { const S = doc('hub-swap') || (cache['hub-swap'] = { v: 1, dismissed: {} }), t = todayIso(); S.dismissed = { [t]: [...(S.dismissed?.[t] || []), kp.dataset.h2keep] }; persist('hub-swap'); return refresh(); }
  const pt = e.target.closest('[data-h2pat]'); if (pt) return h2PatAdd(+pt.dataset.h2pat);
  const rc = e.target.closest('[data-h2recap]'); if (rc) return h2OpenRecap(rc.dataset.h2recap);
  const sl = e.target.closest('[data-mlsl]'); if (sl) { mlD.sleep = +sl.dataset.mlsl; mlOpen = true; return refresh(); }
  const fe = e.target.closest('[data-mlfeel]'); if (fe) { mlD.feel = +fe.dataset.mlfeel; mlOpen = true; return refresh(); }
  const so = e.target.closest('[data-mlsore]'); if (so) { mlD.sore = +so.dataset.mlsore; mlOpen = true; return refresh(); }
  const tp = e.target.closest('[data-mltop]'); if (tp) { const id = tp.dataset.mltop; mlD.tops = mlD.tops.includes(id) ? mlD.tops.filter((x) => x !== id) : mlD.tops.length >= 3 ? (toast('3 max'), mlD.tops) : [...mlD.tops, id]; mlOpen = true; return refresh(); }
  const m = e.target.closest('[data-ml2]'); if (m) { if (m.dataset.ml2 === 'go') return mlSave(); if (m.dataset.ml2 === 'open') { mlOpen = true; return refresh(); } }
});
{ const _rv = rvCard; rvCard = function () { return _rv().replace('data-rv="check"', 'data-rv="check" data-ml2="open"'); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), hub2: { debt: h2Debt, hydro: h2Hydro, swap: h2Swap, free: h2Free, patterns: h2Patterns, recap: h2Recap, askDate: h2AskDate, focusStreak: h2FocusStreak } };
