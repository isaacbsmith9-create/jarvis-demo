// ===== hub95: MOVE OF THE DAY — one go-to move at a time, lots of quality reps, and what to play off it =====
// Doc hub-moves: { moves: [{id, name, steps[], counters[], added}], cur, log: {date: [{move, reps, makes, mins, at}]} }.
// A session with minutes also goes into the day's exercise list (type skill), so load, makes and the Training Center see it.
const MV_SEED = { id: 'mvjab1', name: 'Catch → jab → shot fake → long jab → shoot', added: '2026-12-14',
  steps: ['Catch on the wing, feet already set', 'Immediate jab with the right foot: sell the drive', 'Shot fake: eyes and ball up', 'Longer jab to the right: make them open their hips', 'Recover and shoot'],
  counters: ['They bite on the jab: rip through and drive right', 'They bite on the shot fake: one hard dribble right into a pull-up', 'They sag off: shoot right off the first jab', 'They close hard on the long jab: cross back left and attack'], sugg: true };
const mvDoc = () => { const D = doc('hub-moves') || (cache['hub-moves'] = { moves: [MV_SEED], cur: MV_SEED.id, log: {} }); D.moves = D.moves || []; D.log = D.log || {}; return D; };
const mvCur = () => { const D = mvDoc(); return D.moves.find((m) => m.id === D.cur) || D.moves[0] || null; };
const mvDay = (d, id) => (mvDoc().log[d] || []).filter((x) => !id || x.move === id);
const mvSum = (L, k) => L.reduce((a, x) => a + (+x[k] || 0), 0);
const mvStreak = (id) => { let n = 0, d = todayIso(); if (!mvDay(d, id).length) d = shiftIso(d, -1); while (mvDay(d, id).length && n < 999) { n++; d = shiftIso(d, -1); } return n; };
const mvWeek = (id) => { const t = todayIso(); let r = 0; for (let d = mondayOf(t); d <= t; d = shiftIso(d, 1)) r += mvSum(mvDay(d, id), 'reps'); return r; };
let mv_goal = null, mv_edit = null, mv_ideas = null;
function mvLog(reps, makes, mins) { const D = mvDoc(), m = mvCur(); if (!m || !(reps > 0)) return; const t = todayIso(); (D.log[t] = D.log[t] || []).push({ move: m.id, reps, makes: makes || 0, mins: mins || 0, at: Date.now() });
  if (mins > 0) { const X = dayDoc(t, true); X.exercise = X.exercise || []; X.exercise.push({ id: uid('ex'), type: 'skill', name: 'Move of the Day: ' + m.name.slice(0, 40), mins, made: makes || 0, intensity: 'moderate', rpe: 5, note: `${reps} reps`, source: 'move-of-day' }); persist('day-' + t); }
  persist('hub-moves'); toast(`+${reps} reps on your move`); refresh(); }
HUB.mod = (el) => { const D = mvDoc(), m = mvCur(), t = todayIso();
  if (!m) { el.innerHTML = '<section class="card"><p class="small muted">No move yet.</p><button type="button" class="btn" data-mvnew>Add a move</button></section>'; return; }
  const L = mvDay(t, m.id), reps = mvSum(L, 'reps'), makes = mvSum(L, 'makes'), goal = mv_goal || (reps >= 100 ? 150 : 50), focus = goal >= 150;
  el.innerHTML = `<section class="mv-hero"><small>Move of the Day</small><h2>${esc(m.name)}</h2><div class="mv-steps">${m.steps.map((s, i) => `<div class="mv-st"><b>${i + 1}</b><span>${esc(s)}</span></div>`).join('')}</div></section>
  <section class="card"><div class="dy-h"><h3>Today's reps</h3><span class="sp-num mv-n">${reps}<small> / ${goal}</small></span></div><div class="mv-bar"><i style="width:${Math.min(100, Math.round(reps / goal * 100))}%"></i></div>
    <div class="chips"><button type="button" class="chip${focus ? '' : ' on'}" data-mvgoal="50">Short day · 50</button><button type="button" class="chip${focus ? ' on' : ''}" data-mvgoal="150">Focus day · 150</button></div>
    <div class="mv-q">${[10, 25, 50].map((n) => `<button type="button" class="ql-b go" data-mvrep="${n}">+${n} reps</button>`).join('')}</div>
    <form class="mv-f" data-mvform><label>Reps<input name="r" inputmode="numeric" placeholder="40"></label><label>Makes<input name="k" inputmode="numeric" placeholder="0"></label><label>Minutes<input name="m" inputmode="numeric" placeholder="0"></label><button class="btn sm">Log</button></form>
    <p class="tiny muted">${makes ? `${makes} makes today · ` : ''}${mvWeek(m.id)} reps this week · ${mvStreak(m.id)} day${mvStreak(m.id) === 1 ? '' : 's'} in a row. Minutes count as a skill workout.</p></section>
  <section class="card"><h3>Play off it</h3>${m.counters.map((c) => `<div class="mv-c"><span>${esc(c)}</span></div>`).join('') || '<p class="small muted">Add what you do when they take the move away.</p>'}${m.sugg ? '<p class="tiny muted">Suggested reads. Edit them to match what you actually run.</p>' : ''}
    ${mv_ideas ? `<div class="mv-ideas">${mv_ideas.map((c, i) => `<button type="button" class="ql-b" data-mvidea="${i}">+ ${esc(c)}</button>`).join('')}</div>` : ''}
    <div class="cm-aa"><button type="button" class="btn sm ghost" data-mvedit="${m.id}">Edit move</button>${window.claude?.use ? '<button type="button" class="btn sm ghost" data-mvask>Ask JARVIS for counters</button>' : ''}</div></section>
  <section class="card"><div class="dy-h"><h3>Your moves</h3><button type="button" class="linkish tiny" data-mvnew>Add a move</button></div>${D.moves.map((x) => `<div class="cm-it"><span class="cm-ty">${x.id === m.id ? 'Now' : ''}</span><span class="cm-tx"><b>${esc(x.name)}</b><small>${Object.values(D.log).flat().filter((y) => y.move === x.id).reduce((a, y) => a + (+y.reps || 0), 0)} reps total</small></span>${x.id === m.id ? '' : `<button type="button" class="ql-b" data-mvcur="${x.id}">Make it today's</button>`}</div>`).join('')}</section>`;
  el.querySelector('[data-mvform]').onsubmit = (e) => { e.preventDefault(); const f = e.target; mvLog(Math.round(+f.r.value || 0), Math.round(+f.k.value || 0), Math.round(+f.m.value || 0)); }; };
function mvEditor(m) { openSheet(m ? 'Edit move' : 'New move', `<form class="mv-ed" data-mvsave="${m ? m.id : ''}"><label>Name<input name="n" value="${esc(m?.name || '')}" placeholder="e.g. Rip through → long step → finish"></label><label>Steps, one per line<textarea name="s" rows="5">${esc((m?.steps || []).join('\n'))}</textarea></label><label>Play off it, one per line<textarea name="c" rows="4">${esc((m?.counters || []).join('\n'))}</textarea></label><button class="btn">Save</button></form>`); }
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-mvsave]'); if (!f) return; e.preventDefault(); const D = mvDoc(), id = f.dataset.mvsave, lines = (v) => v.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 12), name = f.n.value.trim(); if (!name) return toast('Give the move a name');
  let m = D.moves.find((x) => x.id === id); if (!m) { m = { id: uid('mv'), added: todayIso() }; D.moves.push(m); D.cur = m.id; } Object.assign(m, { name: name.slice(0, 80), steps: lines(f.s.value), counters: lines(f.c.value), sugg: false }); persist('hub-moves'); closeSheet(); refresh(); });
document.addEventListener('click', async (e) => { const q = (s) => e.target.closest(s);
  if (q('[data-mvrep]')) return mvLog(+q('[data-mvrep]').dataset.mvrep, 0, 0);
  if (q('[data-mvgoal]')) { mv_goal = +q('[data-mvgoal]').dataset.mvgoal; return refresh(); }
  if (q('[data-mvnew]')) return mvEditor(null);
  if (q('[data-mvedit]')) return mvEditor(mvDoc().moves.find((x) => x.id === q('[data-mvedit]').dataset.mvedit));
  if (q('[data-mvcur]')) { mvDoc().cur = q('[data-mvcur]').dataset.mvcur; mv_ideas = null; persist('hub-moves'); return refresh(); }
  if (q('[data-mvidea]')) { const m = mvCur(), c = mv_ideas?.[+q('[data-mvidea]').dataset.mvidea]; if (m && c) { m.counters.push(c); mv_ideas = mv_ideas.filter((x) => x !== c); persist('hub-moves'); refresh(); } return; }
  if (q('[data-mvask]')) { const m = mvCur(), b = q('[data-mvask]'); b.disabled = true; b.textContent = 'Thinking…';
    try { const R = await askAI(`You are a basketball skills coach for a 16-year-old JV guard. His go-to move: "${m.name}". Steps: ${m.steps.join(' / ')}. Counters he already has: ${m.counters.join(' / ') || 'none'}. Give 3 more short counters (what to do when the defender takes the move away), each under 12 words, realistic for high school, no repeats. JSON: {"counters": [string]}`, true); mv_ideas = (R?.counters || []).map(String).slice(0, 4); if (!mv_ideas.length) toast('No ideas came back'); } catch (err) { toast(hubSafe(() => aiError(err), '') || 'JARVIS couldn’t answer right now'); }
    return refresh(); } });
// page + Basketball box
SUBS.hub.push(['mod', 'Move of the Day']); H3_I.mod = APIC.shooting || APIC.btc; HAPP_LBL.mod = 'Move of the Day';
hubSafe(() => { const g = HubApps.get('gbb'); if (g && !g.pages.includes('mod')) { g.pages.push('mod'); g.tabs.splice(1, 0, 'mod'); } const P = HubApps.get('btc'); if (P) P.__pages = [...new Set([...(P.__pages || []), 'mod'])];
  GR_TREE.gbb = [{ id: 'mod', n: 'Move of the Day', ic: 'shooting', c: '#ff8a3d', k: ['mod'], s: () => { const m = mvCur(), r = m ? mvSum(mvDay(todayIso(), m.id), 'reps') : 0; return m ? (r ? `${r} reps today` : 'No reps yet today') : 'Pick a move'; } }, ...(GR_TREE.gbb || []).filter((n) => n.id !== 'mod')]; hubSyncApps(); });
// JARVIS + Command Inbox can log reps on it
hubSafe(() => { CM_ACT.log_move_reps = { app: 'Basketball · Move of the Day', label: (a) => `Log ${a.reps} reps on your move${a.mins ? ` (${a.mins} min)` : ''}`, run: (a) => { const t = todayIso(), n = mvSum(mvDay(t), 'reps'); mvLog(+a.reps, +a.makes || 0, +a.mins || 0); return () => mvSum(mvDay(t), 'reps') === n + +a.reps; } }; });
hubSafe(() => { const _c = cchCtx; cchCtx = function () { const o = _c(); hubSafe(() => { const m = mvCur(); if (m) o.moveOfDay = { move: m.name, steps: m.steps, counters: m.counters, repsToday: mvSum(mvDay(todayIso(), m.id), 'reps'), repsThisWeek: mvWeek(m.id), daysInARow: mvStreak(m.id) }; }); return o; }; });
