// ===================== Round: game-day fuel reminders · protein ring · plan next week · load warning · lift log =====================

// ---------- 9 · game-day fuel: during + after steps, and Right now reminders at each step's time ----------
// Pregame steps live in GD_STEPS (minutes before tip). These come after tip: halftime Yellows, Blues at the buzzer, recovery meal.
function gdAfter(G) { const half = Math.round(G.tip + (G.end - G.tip) / 2); return [['yellow', half, '🟡', 'Halftime: Yellows', 'Gatorade / BodyArmor + a few gummies'], ['blue', G.end, '🔵', 'Blues: chocolate milk', 'Within 30 min of the final buzzer'], ['recov', G.end + 120, '🍽️', 'Recovery meal', 'Protein + carbs + fluids, then bed']]; }
function gdDue() { const G = hubSafe(() => gdToday(), null); if (!G) return []; const n = nowM(), done = dayDoc(G.t)?.gd?.done || {};
  const pre = GD_STEPS.map(([k, off, ic, l, s]) => [k, G.tip - off, ic, l, s]);
  return [...pre, ...gdAfter(G)].filter(([k, at]) => !done[k] && n >= at - 10 && n <= at + 45 && !/arrive|warm|vis/.test(k)).map(([k, at, ic, l, s]) => ({ k, at, ic, l, s })); }
{ const _n = nwList; nwList = function (...a) { const L = _n.apply(this, a) || []; hubSafe(() => { for (const x of gdDue().slice(0, 1)) { const id = 'gdf:' + x.k; if (nwDone(id)) continue;
    L.unshift({ id, c: '#ef5a5a', ic: x.ic, t: `${x.l} · ${tdClock(x.at)}`, s: x.s, a: [['✓ Done', 'gdfdone:' + x.k], ['Later', 'skip']] }); } }); return L; }; hubSafe(() => { if (window.Ecosystem?.now) Ecosystem.now.list = nwList; }); }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-nw^="gdfdone:"]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); const k = b.dataset.nw.slice(8), t = todayIso(), d = dayDoc(t, true);
  d.gd = d.gd || { done: {} }; d.gd.done[k] = true; persist('day-' + t); hubSafe(() => nwMark('gdf:' + k)); toast('Checked off'); refresh(); }, true);
// postgame card: the after-game fuel as a tick list (uses the game card's own data-gdk toggle)
{ const _g = gdCard; gdCard = function () { const h = _g(); if (!h || !h.includes('gd-card post')) return h; const G = gdToday(); if (!G) return h; const done = dayDoc(G.t)?.gd?.done || {};
  const list = `<ul class="gd-fuel">${gdAfter(G).map(([k, at, ic, l, s]) => `<li><button type="button" data-gdk="${k}" class="${done[k] ? 'on' : ''}">${done[k] ? '✓' : ''}</button><span>${ic} <b>${esc(l)}</b><small>${tdClock(at)} · ${esc(s)}</small></span></li>`).join('')}</ul>`;
  const i = h.lastIndexOf('</section>'); return i > 0 ? h.slice(0, i) + list + h.slice(i) : h; }; }

// ---------- 10 · protein ring on Home ----------
function prRing() { const t = todayIso(), P = hubSafe(() => targets(t).protein, 0) || 0, got = Math.round(hubSafe(() => totalsOf(t).protein, 0) || 0); if (!P) return '';
  const p = Math.min(1, got / P), C = 2 * Math.PI * 30, h = new Date().getHours(), pace = Math.round(P * Math.min(1, Math.max(0, (h - 7) / 14))), behind = got < pace - 15;
  return `<button type="button" class="pr-ring card" data-h3go="fuel"><svg viewBox="0 0 76 76"><circle cx="38" cy="38" r="30" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="9"/><circle cx="38" cy="38" r="30" fill="none" stroke="${p >= 1 ? '#3fd69b' : '#e9b949'}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 38 38)"/></svg>
    <span><small>PROTEIN TODAY</small><b>${got}<em> / ${P} g</em></b><i>${p >= 1 ? 'Goal hit ✓' : behind ? `Behind pace: aim for ~${pace} g by now` : `${P - got} g to go`}</i></span></button>`; }
{ const _h = hmHtml; hmHtml = function () { const s = _h(); return s.replace('<div class="hm-grid">', (hubSafe(prRing, '') || '') + '<div class="hm-grid">'); }; }

// ---------- 5 · plan next week (Fri–Sun): same engine, next Mon–Sun, around next week's games ----------
const nwkMon = () => shiftIso(mondayOf(todayIso()), 7);
{ const _c = weCard; weCard = function () { const h = _c(); const wd = parseIso(todayIso()).getDay(); if (!weT() || !(wd === 5 || wd === 6 || wd === 0)) return h;
  return h.replace('<button type="button" class="btn sm primary" data-we="plan">⚡ Plan my week</button>', '<button type="button" class="btn sm primary" data-we="plan">⚡ Plan my week</button><button type="button" class="btn sm" data-we2="next">📅 Plan next week</button>'); }; }
document.addEventListener('click', (e) => { if (e.target.closest('[data-we2]')) wePlanSheet(nwkMon()); if (e.target.closest('[data-nw="weplannext"]')) { e.preventDefault(); e.stopImmediatePropagation(); hubSafe(() => nwMark('wnext:' + nwkMon())); wePlanSheet(nwkMon()); } }, true);
{ const _n = nwList; nwList = function (...a) { const L = _n.apply(this, a) || []; hubSafe(() => { const wd = parseIso(todayIso()).getDay(), id = 'wnext:' + nwkMon(); if (wd !== 0 || !weT() || nwDone(id) || nowM() < 16 * 60) return;
    if (wePlanned(nwkMon()) && Object.keys(wePlanned(nwkMon())).length) return; L.push({ id, c: '#3fd69b', ic: '📅', t: 'Plan next week', s: 'Fill Mon–Sun with your targets around games', a: [['Plan it', 'weplannext'], ['Later', 'skip']] }); }); return L; }; hubSafe(() => { if (window.Ecosystem?.now) Ecosystem.now.list = nwList; }); }

// ---------- 8 · load warning before games ----------
const LW_HARD = /^(lift|speed|conditioning|live5|livest)$/;
function lwHard(d) { const ex = (exList(d) || []).filter((x) => LW_HARD.test(x.type || '') || (x.type === 'practice' && (+x.mins || 0) >= 120)).length;
  const pl = (doc('gp-d-' + d)?.blocks || []).filter((b) => !b.done && LW_HARD.test(b.ty || hubSafe(() => wlGuess(b.title), '') || '')).length; return { ex, pl, any: ex + pl > 0 }; }
function lwWarnings() { const t = todayIso(), out = []; for (let i = 0; i <= 2; i++) { const g = shiftIso(t, i); if (hubSafe(() => weGame(g), null) == null) continue; const eve = shiftIso(g, -1), E = lwHard(eve);
    if (eve >= t && E.pl) out.push(`Hard work is planned ${eve === t ? 'today' : 'tomorrow'}, the day before your game. Keep it short and light, or move it.`);
    const streak = [0, 1, 2].map((k) => lwHard(shiftIso(g, -1 - k)).any).filter(Boolean).length; if (streak === 3) out.push(`3 hard days in a row going into ${g === t ? 'today’s' : fmtD(g) + '’s'} game. Make the next session recovery: mobility, easy form shooting.`); break; }
  return out; }
{ const _c = weCard; weCard = function () { const h = _c(), W = hubSafe(lwWarnings, []) || []; return W.length ? h.replace('<ul class="we-rows">', `<div class="tr-rest lw">⚠️ ${W.map(esc).join(' ')}</div><ul class="we-rows">`) : h; }; }
{ const _r = trRings; trRings = function () { const h = _r(), W = hubSafe(lwWarnings, []) || []; return W.length && h ? h.replace('</section>', `<p class="lw-mini">⚠️ ${esc(W[0])}</p></section>`) : h; }; }

// ---------- 6 · lift log: sets × reps × weight on lift entries, estimated 1RM, PRs ----------
const LL_EX = ['Bench press', 'Back squat', 'Front squat', 'Trap bar deadlift', 'RDL', 'Power clean', 'Barbell row', 'Split squat', 'KB press', 'DB bench', 'Pull-up', 'Hammer curl', 'Hip thrust', 'Step-up'];
const e1rm = (w, r) => (w > 0 && r > 0 ? Math.round(w * (1 + Math.min(r, 12) / 30)) : 0);
function llAll() { const out = []; for (let i = 0; i < 180; i++) { const d = shiftIso(todayIso(), -i); for (const x of exList(d) || []) if (x.type === 'lift' && Array.isArray(x.sets)) for (const s of x.sets) out.push({ d, ...s }); } return out; }
function llBest(ex, before) { let b = 0; for (const s of llAll()) if (s.ex === ex && (!before || s.d < before)) b = Math.max(b, e1rm(+s.wt, +s.reps)); return b; }
function llSheet(date = todayIso(), entryId = null) { const d0 = dayDoc(date), cur = entryId ? (d0?.exercise || []).find((x) => x.id === entryId) : null; let rows = cur?.sets?.length ? cur.sets.map((s) => ({ ...s })) : [{ ex: 'Bench press', sets: 3, reps: 5, wt: '' }];
  const rowH = (r, i) => `<div class="ll-r" data-i="${i}"><input list="ll-ex" data-llf="ex" value="${esc(r.ex)}" aria-label="Exercise"><input type="number" data-llf="sets" min="1" max="10" value="${r.sets}" aria-label="Sets"><span>×</span><input type="number" data-llf="reps" min="1" max="30" value="${r.reps}" aria-label="Reps"><span>@</span><input type="number" data-llf="wt" min="0" max="900" inputmode="decimal" value="${r.wt}" placeholder="lb" aria-label="Weight"><button type="button" data-lldel aria-label="Remove">✕</button></div>`;
  openSheet(cur ? '🏋️ Lift details' : '🏋️ Log a lift', `<datalist id="ll-ex">${LL_EX.map((x) => `<option value="${x}">`).join('')}</datalist>
    ${cur ? '' : `<div class="fields"><label>Date<input type="date" id="ll-d" value="${date}"></label><label>Minutes<input type="number" id="ll-m" min="5" max="180" value="30"></label></div>`}
    <div id="ll-rows" style="margin-top:8px">${rows.map(rowH).join('')}</div><button type="button" class="btn sm" id="ll-add" style="margin-top:6px">+ Exercise</button>
    <button type="button" class="btn primary" id="ll-go" style="width:100%;margin-top:12px">Save lift</button>`, (s) => {
    const read = () => { rows = [...s.querySelectorAll('.ll-r')].map((r) => ({ ex: r.querySelector('[data-llf="ex"]').value.trim().slice(0, 30), sets: +r.querySelector('[data-llf="sets"]').value || 1, reps: +r.querySelector('[data-llf="reps"]').value || 1, wt: r.querySelector('[data-llf="wt"]').value === '' ? '' : +r.querySelector('[data-llf="wt"]').value })); };
    s.querySelector('#ll-add').onclick = () => { read(); rows.push({ ex: '', sets: 3, reps: 5, wt: '' }); s.querySelector('#ll-rows').innerHTML = rows.map(rowH).join(''); };
    s.querySelector('#ll-rows').onclick = (e) => { if (!e.target.closest('[data-lldel]')) return; read(); rows.splice(+e.target.closest('.ll-r').dataset.i, 1); s.querySelector('#ll-rows').innerHTML = rows.map(rowH).join(''); };
    s.querySelector('#ll-go').onclick = () => { read(); const sets = rows.filter((r) => r.ex); if (!sets.length) return toast('Add an exercise'); const dt = cur ? date : s.querySelector('#ll-d').value || todayIso();
      const prs = sets.filter((r) => r.wt > 0 && e1rm(r.wt, r.reps) > llBest(r.ex, dt) && llBest(r.ex, dt) > 0).map((r) => r.ex);
      if (cur) { cur.sets = sets; persist('day-' + date); } else { const D = dayDoc(dt, true); D.exercise = [...(D.exercise || []), { id: 'll' + Date.now().toString(36), type: 'lift', name: 'Lift', mins: +s.querySelector('#ll-m').value || 30, int: 'moderate', source: 'hub', addedAt: Date.now(), sets }]; persist('day-' + dt); }
      closeSheet(); toast(prs.length ? `🏆 New PR: ${prs.join(', ')}` : 'Lift saved'); refresh(); }; }); }
function llCard() { const A = llAll(), ex = [...new Set(A.map((s) => s.ex))]; const lifts = (() => { const L = []; for (let i = 0; i < 30; i++) { const d = shiftIso(todayIso(), -i); for (const x of exList(d) || []) if (x.type === 'lift') L.push({ d, x }); } return L; })();
  const rows = ex.map((e) => { const S = A.filter((s) => s.ex === e && +s.wt > 0), best = Math.max(0, ...S.map((s) => e1rm(+s.wt, +s.reps))), last = S[0]; return { e, best, last, n: S.length }; }).filter((r) => r.best).sort((a, b) => b.best - a.best).slice(0, 8);
  const missing = lifts.filter((l) => !l.x.sets).slice(0, 2);
  return `<section class="card ll-card"><div class="st-ch"><div><h3>🏋️ Strength</h3><small>${rows.length ? 'Best estimated 1-rep max per lift (from your sets)' : 'Log sets × reps × weight to track strength and PRs'}</small></div><button type="button" class="btn sm primary" data-ll="new">+ Log lift</button></div>
    ${rows.length ? `<div class="ss-tbl"><table><thead><tr><th>Lift</th><th>Last</th><th>Est. 1RM</th></tr></thead><tbody>${rows.map((r) => `<tr><td style="text-align:left">${esc(r.e)}</td><td>${r.last ? `${r.last.sets}×${r.last.reps} @ ${r.last.wt}` : '–'}</td><td><b>${r.best}</b> lb</td></tr>`).join('')}</tbody></table></div>` : ''}
    ${missing.map((l) => `<p class="small" style="margin:8px 0 0">📝 ${fmtD(l.d)} lift has no sets yet · <button type="button" class="linkish" data-ll="${l.d}|${esc(l.x.id)}">add them</button></p>`).join('')}</section>`; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-ll]'); if (!b) return; const v = b.dataset.ll; if (v === 'new') return llSheet(); const [d, id] = v.split('|'); llSheet(d, id); });
{ const _w = wbPage; wbPage = function () { return _w().replace('<section class="card mk-card">', llCard() + '<section class="card mk-card">'); }; }
hubSafe(() => { MI_PLUS.splice(1, 0, ['🏋️', 'Log lift (sets)', 'data-ll="new"']); });
