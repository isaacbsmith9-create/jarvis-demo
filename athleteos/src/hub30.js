// ===================== Hub 4.0 · Phase 6 — Routines 2.0 (sub "routines", Habits section) =====================
// Reuses what exists instead of a second system: Athlete OS's routine builder (aos-plan.routines: steps with minutes,
// schedules for weekdays / game days / training days, per-day step log in aos-plan.rlog, run player with a timer ring)
// and Gameplan's night routine (gp-core.routine, checked per night in gp-d-<date>.night.done — the same checklist as the
// Night shutdown card). Adds: one page for all of them, one-tap templates, run mode for the night routine (step minutes
// in "hub-routines".nightMins), streaks, light-day hint (game day or readiness < 55), and a Right-now prompt at start time.
const RT_SUG = [['morning', 'Morning', 'days', [1, 2, 3, 4, 5], '07:50'], ['pregame', 'Pregame', 'game', null, null], ['postgame', 'Postgame', 'game', null, null], ['post', 'Post-practice', 'training', null, null], ['recovery', 'Recovery day', 'days', [0], '10:00']];
const rtDoc = () => doc('hub-routines') || (cache['hub-routines'] = { v: 1, nightMins: {} });
const rtNightMins = (s) => Number(rtDoc().nightMins?.[s.id]) || (/yoga/i.test(s.label) ? 20 : /stretch/i.test(s.label) ? (s.label.match(/(\d+)\s*min/)?.[1] | 0) || 5 : /shower/i.test(s.label) ? 10 : 3);
function rtNight() { const nd = hubSafe(() => r3NightDate(), todayIso()), C = doc('gp-core'), steps = C?.routine?.steps || [], N = doc('gp-d-' + nd)?.night?.done || {}; return { nd, steps, done: steps.filter((s) => N[s.id]).length, N }; }
function rtNightStreak() { let n = 0; for (let i = 1; i < 60; i++) { const d = shiftIso(todayIso(), -i); if (doc('gp-d-' + d)?.night?.completedAt) n++; else break; } return n; }
HUB.routines = (el) => {
  const t = todayIso(), all = hubSafe(() => routines(), []) || [], today = hubSafe(() => routinesOn(t), []) || [], N = rtNight(), rd = hubSafe(() => hpReady(t), null), game = hubSafe(() => bdGame(t), null), light = !!game || (rd != null && rd < 55);
  const have = new Set(all.map((r) => r.cat)), sug = RT_SUG.filter(([c]) => !have.has(c));
  const card = (r) => { const n = hubSafe(() => stepsDone(t, r), 0), S = hubSafe(() => routineStats(r), {}) || {}, c = rcat(r.cat)[2], on = today.includes(r);
    return `<article class="card rt2" style="--rc:${c}"><div class="rt2-h"><div><span class="rt2-k">${esc(rcat(r.cat)[1])}${r.start ? ` · ${fmtClock(r.start)}` : ''} · ${hubSafe(() => routineMins(r), 0)} min</span><b>${esc(r.name)}</b><small>${r.when === 'game' ? 'Game days' : r.when === 'training' ? 'Training days' : (r.days || []).map((d) => 'SMTWTFS'[d]).join(' ')}${S.streak ? ` · 🔥 ${S.streak}` : ''}${S.pct != null ? ` · ${Math.round(S.pct * 100)}% last 4 wks` : ''}</small></div>
      ${on ? `<div class="rt2-p"><b>${n}/${r.steps.length}</b></div>` : '<span class="tag">Not today</span>'}</div>
      ${on ? `<div class="rt2-bar"><i style="width:${r.steps.length ? n / r.steps.length * 100 : 0}%"></i></div>` : ''}
      <div class="row rt2-a">${on ? `<button type="button" class="btn primary sm" data-act="run-routine" data-id="${r.id}" data-date="${t}">▶ ${n ? 'Continue' : 'Start'}</button>` : ''}<button type="button" class="btn sm" data-act="routine" data-id="${r.id}">Edit</button></div></article>`; };
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">✅ HABITS</p><h1>Routines</h1><p class="hub-sum">Step-by-step routines with a timer. Run one and the Hub checks each step off for you.</p></section>
    ${light ? `<section class="card rt2-light"><b>${game ? `🏀 Game day${game.opp ? ` vs ${esc(game.opp)}` : ''}` : `🔋 Readiness ${rd}`}</b><small>${game ? 'Your Pregame and Postgame routines show up today automatically.' : 'Go lighter today: a recovery routine beats extra conditioning.'}</small></section>` : ''}
    <article class="card rt2" style="--rc:#8b5cf6"><div class="rt2-h"><div><span class="rt2-k">Night · Gameplan · bed ${fmtClock(doc('gp-core')?.routine?.bed || '22:30')}</span><b>Night routine</b><small>${N.steps.length} steps · ${N.steps.reduce((a, s) => a + rtNightMins(s), 0)} min${rtNightStreak() ? ` · 🔥 ${rtNightStreak()}` : ''} · same checklist as Night shutdown</small></div><div class="rt2-p"><b>${N.done}/${N.steps.length}</b></div></div>
      <div class="rt2-bar"><i style="width:${N.steps.length ? N.done / N.steps.length * 100 : 0}%"></i></div><div class="row rt2-a"><button type="button" class="btn primary sm" data-rt2="night"${N.steps.length ? '' : ' disabled'}>▶ ${N.done ? 'Continue' : 'Start'}</button><a class="btn sm" href="gameplan.html" data-ml>Edit in Gameplan</a></div></article>
    ${all.map(card).join('')}
    ${sug.length ? `<section class="card"><h3>Add a routine</h3><p class="small muted">Starts from a proven template you can edit. Pregame and Postgame only show on game days.</p><div class="rt2-sug">${sug.map(([c, l, when]) => `<button type="button" class="rt2-s" style="--rc:${rcat(c)[2]}" data-rt2="add" data-c="${c}"><b>${l}</b><small>${(ROUTINE_TEMPLATES[c] || []).length} steps · ${(ROUTINE_TEMPLATES[c] || []).reduce((a, s) => a + s[1], 0)} min · ${when === 'game' ? 'game days' : when === 'training' ? 'training days' : 'scheduled'}</small></button>`).join('')}</div></section>` : ''}`;
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-rt2]'); if (!b) return; const k = b.dataset.rt2;
  if (k === 'add') { const S = RT_SUG.find((x) => x[0] === b.dataset.c), P = doc('aos-plan'); if (!S || !P) return; P.routines = [...(P.routines || []), { id: uid('rt'), name: `${S[1]} routine`, cat: S[0], when: S[2], days: S[3] || [], start: S[4], steps: (ROUTINE_TEMPLATES[S[0]] || []).map(([title, mins, desc]) => ({ title, mins, desc })), created: Date.now() }]; persist('aos-plan'); toast(`${S[1]} routine added. Edit the steps anytime.`); return refresh(); }
  if (k === 'night') { const N = rtNight(); if (!N.steps.length) return; const first = N.steps.findIndex((s) => !N.N[s.id]);
    hubSafe(() => runPlayer(N.steps.map((s) => ({ title: s.label, mins: rtNightMins(s), desc: '' })), { title: 'Night routine', sub: 'Gameplan', color: '#8b5cf6', startAt: first < 0 ? 0 : first, onStep: (i, ok) => hubSafe(() => r3Step(N.steps[i].id, ok)), onFinish: () => { refresh(); } })); }
});
// Right now: a routine whose start time just passed
hubSafe(() => { const _l = nwList; nwList = function () { const L = _l(), t = todayIso(), n = nowM();
  for (const r of (hubSafe(() => routinesOn(t), []) || []).filter((r) => r.start && n >= toMinT(r.start) && n < toMinT(r.start) + 60 && !hubSafe(() => routineComplete(t, r.id), true))) if (!nwDone('rt:' + r.id)) L.unshift({ id: 'rt:' + r.id, c: rcat(r.cat)[2], ic: '▶️', t: `Time for your ${r.name}`, s: `${r.steps.length} steps · ${hubSafe(() => routineMins(r), 0)} min`, a: [['▶ Start', 'rt:' + r.id], ['Skip today', 'skip']] });
  return L; }; });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-nw^="rt:"]'); if (!b) return; e.stopImmediatePropagation(); hubSafe(() => ACTIONS['run-routine']({ dataset: { id: b.dataset.nw.slice(3), date: todayIso() } })); }, true);
// routines live in the Habits section
SUBS.hub.push(['routines', 'Routines']); hubSafe(() => { H3_I.routines = '<path d="M5 6h10M5 12h14M5 18h8"/><path d="M18 4l2 2-2 2"/>'; const H = NV_SEC.find((s) => s[0] === 'habits'); if (H && !H[3].includes('routines')) H[3].push('routines'); });
hubSafe(() => { const _h = HUB.habits; HUB.habits = (el) => { _h(el); hubSafe(() => { const N = rtNight(), td = (hubSafe(() => routinesOn(todayIso()), []) || []); el.querySelector('.hb-sum')?.insertAdjacentHTML('afterend', `<button type="button" class="card rt2-link" data-h3go="routines"><b>▶ Routines</b><small>${td.length ? `${td.length} today · ` : ''}Night routine ${N.done}/${N.steps.length}</small><span>›</span></button>`); }); }; });
// ---------- pinned checklists at the top of Today: morning (4 AM–noon) and night (8 PM–2 AM) ----------
function rtPinHtml() {
  const n = nowM(), t = todayIso(), out = [];
  if (n >= 240 && n < 720) for (const r of (hubSafe(() => routinesOn(t), []) || []).filter((r) => r.cat === 'morning')) { const D = hubSafe(() => routineState(t, r.id)?.done, []) || [], k = r.steps.filter((_, i) => D[i]).length;
    out.push({ c: rcat(r.cat)[2], ic: '☀️', name: r.name, k, n: r.steps.length, run: `<button type="button" class="btn sm" data-act="run-routine" data-id="${r.id}" data-date="${t}">▶ Run</button>`, steps: r.steps.map((s, i) => [`m|${r.id}|${i}`, s.title, !!D[i]]) }); }
  if (n >= 1200 || n < 120) { const N = rtNight(); if (N.steps.length) out.push({ c: '#8b5cf6', ic: '🌙', name: 'Night routine', k: N.done, n: N.steps.length, run: '<button type="button" class="btn sm" data-rt2="night">▶ Run</button>', steps: N.steps.map((s) => [`n|${s.id}`, s.label, !!N.N[s.id]]) }); }
  return out.map((p) => `<section class="rt-pin${p.k === p.n ? ' done' : ''}" style="--rc:${p.c}"><div class="rt-pin-h"><span>${p.ic}</span><b>${esc(p.name)}</b><em>${p.k === p.n ? '✓ Done' : `${p.k}/${p.n}`}</em>${p.k === p.n ? '' : p.run}</div>
    <ul>${p.steps.map(([id, l, on]) => `<li><button type="button" class="rt-ck${on ? ' on' : ''}" data-rtp="${id}" aria-pressed="${on}"><i>${on ? '✓' : ''}</i><span>${esc(l)}</span></button></li>`).join('')}</ul></section>`).join('');
}
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub' || h3Active() !== 'today') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb) return; vb.querySelectorAll(':scope > .rt-pin').forEach((x) => x.remove()); const h = rtPinHtml(); if (!h) return; const a = vb.querySelector(':scope > .nv'); if (a) a.insertAdjacentHTML('afterend', h); else vb.insertAdjacentHTML('afterbegin', h); }); }; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-rtp]'); if (!b) return; const p = b.dataset.rtp.split('|');
  if (p[0] === 'm') { const t = todayIso(), cur = !!(hubSafe(() => routineState(t, p[1])?.done, []) || [])[Number(p[2])]; hubSafe(() => setStep(t, p[1], Number(p[2]), !cur)); persist('aos-plan'); }
  else { const N = rtNight(); hubSafe(() => r3Step(p[1], !N.N[p[1]])); }
  refresh(); });
