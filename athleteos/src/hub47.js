// ===================== Workout engine · Phase 3: weekly targets + auto-schedule =====================
// hub-wlib.targets { type: minutes per week } (you set them; suggestions prefilled). Progress = logged this week
// (tmWeek) + planned (open workout blocks this week). "Plan my week" proposes sessions into free planner time
// (dpBounds + dpItems gaps), using your library workout for each type, with game rules:
//   game day → only light shooting or mobility (≤ 20 min) and nothing within 3 h of tip;
//   day before a game → no lift, no plyos; max 2 engine sessions a day; hard types not on back-to-back days.
// Nothing is added until you tap Add. Engine blocks carry eng:true, so "Remove planned" clears only those.
const WE_DEF = { handles: 90, finishing: 60, shooting: 120, speed: 50, lift: 90, recovery: 60 };
const WE_HARD = new Set(['speed', 'lift', 'conditioning']);
const weT = () => wbDoc().targets || null;
// Targets can be minutes or sessions per week (hub-wlib.tUnit 'n'). Sessions: any logged entry counts, however short.
// 'micro' target groups ball handling + finishing + skill sessions unless those have their own target.
const WE_DEF_N = { shooting: 5, speed: 5, lift: 4, micro: 7 };
const WE_GRP = { micro: ['handles', 'finishing', 'skill', 'micro'], live: ['live1', 'live2', 'live3', 'live5', 'livest'] };
const weN = () => wbDoc().tUnit === 'n';
const weU = (v) => (weN() ? `${v} session${v === 1 ? '' : 's'}` : `${v} min`);
const weKey = (ty) => { const T = weT() || {}; if (T[ty] != null) return ty; for (const [g, L] of Object.entries(WE_GRP)) if (L.includes(ty) && T[g] != null) return g; return ty; };
function weBy(mon, upto = 7) { const t = todayIso(), n = weN(), by = {}; for (let i = 0; i < upto; i++) { const d = shiftIso(mon, i); if (d > t) break; for (const x of exList(d)) { if (/practice|game/.test(x.type || '')) continue; const k = weKey(x.type || 'other'); by[k] = (by[k] || 0) + (n ? 1 : (+x.mins || 0)); } } return by; }
function wePlanned(mon) { const t = todayIso(), n = nowM(), by = {}; for (let i = 0; i < 7; i++) { const d = shiftIso(mon, i); if (d < t) continue;
  for (const b of doc('gp-d-' + d)?.blocks || []) { if (b.done) continue; const st = toMinT(b.start || '00:00'); if (d === t && st + (+b.mins || 0) <= n) continue; const ty = b.ty || (b.wb ? wbGet(b.wb)?.type : hubSafe(() => wlGuess(b.title), null)); if (ty) { const k = weKey(ty); by[k] = (by[k] || 0) + (weN() ? 1 : (+b.mins || 0)); } } } return by; }
function weGame(d) { const g = hubSafe(() => bdGame(d), null); return g ? (g.time ? toMinT(g.time) : 19 * 60) : null; }
function weTpl(type) { const G = WE_GRP[type] || [type], L = wbDoc().list.filter((w) => G.includes(w.type)); return L.sort((a, b) => (wbDoc().stats?.[b.id]?.n || 0) - (wbDoc().stats?.[a.id]?.n || 0))[0] || null; }
function wePropose(monArg) { const T = weT() || {}, N = weN(), th = N ? 1 : 10, mon = monArg || mondayOf(todayIso()), t = todayIso(), done = monArg && monArg > t ? {} : weBy(mon), plan = wePlanned(mon), need = {};
  for (const [k, v] of Object.entries(T)) { const left = v - (done[k] || 0) - (plan[k] || 0); if (left >= th) need[k] = left; }
  const out = [], hardOn = {}, perDay = {}, tDay = {};
  for (let i = 0; i < 7; i++) { const d = shiftIso(mon, i); if (d < t) continue; const gp = weGame(d), gNext = weGame(shiftIso(d, 1)), B = dpBounds(d), busy = (hubSafe(() => dpItems(d), []) || []).map((x) => [x.st, x.end]);
    let from = d === t ? Math.max(B.start, Math.ceil((nowM() + 20) / 15) * 15) : B.start, to = B.end; if (gp != null) to = Math.min(to, gp - 180);
    const gaps = hubSafe(() => dpGaps(busy, from, to, 20), []) || [];
    const order = Object.keys(need).sort((a, b) => need[b] - need[a]);
    for (const ty of order) { if ((perDay[d] || 0) >= (N ? 3 : 2) || need[ty] < th || tDay[d + ty]) continue;
      if (gp != null && !/shooting|recovery|micro/.test(ty)) continue; if (gNext != null && /lift|speed/.test(ty)) continue;
      if (!N && WE_HARD.has(ty) && (hardOn[shiftIso(d, -1)] || hardOn[d])) continue;
      const W = weTpl(ty), base = W ? wbMins(W) : ({ lift: 45, speed: 25, conditioning: 20, recovery: 20, skill: 30, micro: 15 }[ty] || 20), mins = N ? Math.min(base, gp != null || ty === 'micro' ? 20 : 999) : Math.max(10, Math.min(gp != null ? 20 : base, need[ty] + 5)), st = hubSafe(() => dpPlace(gaps, mins, 15), null); if (st == null) continue;
      out.push({ d, st, mins, type: W ? W.type : (WE_GRP[ty] ? 'micro' : ty), name: W ? W.name : wlLbl(ty), wb: W?.id || null, why: gp != null ? 'game day: light' : gNext != null ? 'day before a game' : '' });
      need[ty] -= N ? 1 : mins; tDay[d + ty] = 1; perDay[d] = (perDay[d] || 0) + 1; if (WE_HARD.has(ty)) hardOn[d] = true; } }
  return { out, short: Object.entries(need).filter(([, v]) => v >= th) }; }
function weCard() { const T = weT(), mon = mondayOf(todayIso());
  if (!T) return `<section class="card we-card"><div class="st-ch"><div><h3>🎯 Weekly targets</h3><small>Set minutes or sessions per week for each type and the engine fills your planner around games.</small></div><button type="button" class="btn sm primary" data-we="targets">Set targets</button></div></section>`;
  const done = weBy(mon), plan = wePlanned(mon), rows = Object.entries(T).filter(([, v]) => v > 0);
  const tot = rows.reduce((a, [, v]) => a + v, 0), got = rows.reduce((a, [k, v]) => a + Math.min(v, done[k] || 0), 0);
  return `<section class="card we-card"><div class="st-ch"><div><h3>🎯 This week’s targets</h3><small>${got} of ${weU(tot)} done · Mon–Sun</small></div><div class="mo-acts sm"><button type="button" class="btn sm" data-we="targets">Edit</button><button type="button" class="btn sm primary" data-we="plan">⚡ Plan my week</button></div></div>
    <ul class="we-rows">${rows.map(([k, v]) => { const dn = done[k] || 0, pl = plan[k] || 0, c = (WB_SEED.find((s) => s.type === k) || {}).c || tmTypeC(k); return `<li style="--c:${c}"><span class="we-l">${wbIc(k)} ${esc(wlLbl(k))}</span><span class="we-b"><i style="width:${Math.min(100, dn / v * 100)}%"></i><u style="left:${Math.min(100, dn / v * 100)}%;width:${Math.max(0, Math.min(100 - dn / v * 100, pl / v * 100))}%"></u></span><b>${dn}<small>/${v}</small></b>${dn >= v ? '<em class="up">✓</em>' : pl ? `<em>+${pl} planned</em>` : '<em></em>'}</li>`; }).join('')}</ul>
    <p class="tiny muted" style="margin:6px 0 0">Solid = logged · striped = planned · <button type="button" class="linkish" data-we="clear">Remove engine-planned sessions</button></p></section>`; }
function weTargets(unit) { const N = unit ? unit === 'n' : weN(), T = (N === weN() && weT()) || (N ? WE_DEF_N : WE_DEF);
  openSheet('🎯 Weekly targets', `<div class="mo-acts sm" style="margin:0 0 10px"><button type="button" class="btn sm${N ? '' : ' primary'}" data-weu="min">Minutes / week</button><button type="button" class="btn sm${N ? ' primary' : ''}" data-weu="n">Sessions / week</button></div>
    <p class="small muted" style="margin:0 0 10px">${N ? 'Sessions per week for each type. Every logged session counts, however short (an at-school microdose counts as a lift). 🧩 Micro skill counts ball handling, finishing and skill sessions unless you give those their own number.' : 'Minutes per week for each type.'} Practices and games don’t count. Leave a box empty to skip that type.</p>
    <div class="fields">${[...WL_TYPES.filter(([k]) => !/practice|game|other|^live/.test(k)), ['live', '🤼', 'Live play (1v1–5v5, structured)']].map(([k, ic, l]) => `<label>${ic} ${l}<input type="number" min="0" step="${N ? 1 : 5}" inputmode="numeric" data-wet="${k}" value="${T[k] ?? ''}"></label>`).join('')}</div>
    <button type="button" class="btn primary" id="we-go" style="width:100%">Save targets</button>`, (d) => { d.querySelectorAll('[data-weu]').forEach((b) => b.addEventListener('click', () => { if ((b.dataset.weu === 'n') === N) return; closeSheet(); setTimeout(() => weTargets(b.dataset.weu), 60); }));
    d.querySelector('#we-go').addEventListener('click', () => { const o = {}; d.querySelectorAll('[data-wet]').forEach((i) => { if (+i.value > 0) o[i.dataset.wet] = +i.value; }); if (!Object.keys(o).length) return toast('Set at least one'); const D = wbDoc(); if (N !== weN()) D.targetsAt = todayIso(); D.tUnit = N ? 'n' : 'min'; D.targets = o; if (!D.targetsAt) D.targetsAt = todayIso(); wbSave(); closeSheet(); toast('Targets saved'); refresh(); }); }); }
function wePlanSheet(monArg) { const P = wePropose(monArg), byD = {}; for (const x of P.out) (byD[x.d] = byD[x.d] || []).push(x);
  openSheet(monArg ? '⚡ Plan next week' : '⚡ Plan my week', P.out.length ? `<p class="small muted" style="margin:0 0 10px">Fits into open time after school, around your calendar, with game rules. Untick anything you don’t want.</p>
    ${Object.entries(byD).map(([d, L]) => `<div class="we-day"><b>${d === todayIso() ? 'Today' : fmtDL(d)}${weGame(d) != null ? ' · 🏀 game' : weGame(shiftIso(d, 1)) != null ? ' · game tomorrow' : ''}</b>${L.map((x) => `<label class="we-p"><input type="checkbox" checked data-wep="${P.out.indexOf(x)}"><span>${tdClock(x.st)} · <b>${esc(x.name)}</b> · ${x.mins} min${x.why ? ` <em>${x.why}</em>` : ''}</span></label>`).join('')}</div>`).join('')}
    ${P.short.length ? `<p class="small" style="color:#f2b33d">Not enough open time for: ${P.short.map(([k, v]) => `${wlLbl(k)} (${weU(Math.round(v))})`).join(', ')}.</p>` : ''}
    <button type="button" class="btn primary" id="wep-go" style="width:100%">Add to planner</button>` : `<p>${weT() ? 'You’re covered: logged plus planned already meets your targets this week, or there’s no open time left.' : 'Set your weekly targets first.'}</p>`, (d) => d.querySelector('#wep-go')?.addEventListener('click', () => { let n = 0;
    d.querySelectorAll('[data-wep]').forEach((c) => { if (!c.checked) return; const x = P.out[+c.dataset.wep], k = 'gp-d-' + x.d, D = doc(k) || (cache[k] = { blocks: [] }); D.blocks = [...(D.blocks || []), { id: uid('we'), title: x.name, start: `${String(Math.floor(x.st / 60)).padStart(2, '0')}:${String(x.st % 60).padStart(2, '0')}`, mins: x.mins, type: 'train', done: false, wb: x.wb, ty: x.type, eng: true }]; persist(k); n++; });
    closeSheet(); toast(n ? `Added ${n} session${n > 1 ? 's' : ''} to your planner` : 'Nothing added'); refresh(); })); }
function weClear() { const t = todayIso(); let n = 0; for (let i = 0; i < 8; i++) { const k = 'gp-d-' + shiftIso(t, i), D = doc(k); if (!D?.blocks) continue; const L = D.blocks.filter((b) => !(b.eng && !b.done)); if (L.length !== D.blocks.length) { n += D.blocks.length - L.length; D.blocks = L; persist(k); } } toast(n ? `Removed ${n} planned session${n > 1 ? 's' : ''}` : 'No engine sessions to remove'); refresh(); }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-we]'); if (!b) return; const k = b.dataset.we; if (k === 'targets') return weTargets(); if (k === 'plan') return wePlanSheet(); if (k === 'clear') return weClear(); });
{ const _w = wbPage; wbPage = function () { return _w().replace('<div class="wb-grid">', weCard() + '<div class="wb-grid">'); }; }
{ const _b = HUB.body; HUB.body = (el) => { _b(el); hubSafe(() => { el.querySelector('.we-card')?.remove(); el.querySelector('.tm-card')?.insertAdjacentHTML('beforebegin', weCard()); }); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), workoutEngine: { propose: wePropose, planned: wePlanned } };
