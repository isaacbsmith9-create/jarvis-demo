// ===================== Hub 4.0 · Phase 4 — Weekly Life Review (extends sub "review") =====================
// The existing Weekly review (hub11: numbers, wins/improve, AI write-up, charts, vs last week, next week) stays.
// This adds, from real records only: major accomplishments across systems, goal progress, unfinished work with carry-over
// actions, planning stats (time blocks, replans, inbox), a saved reflection, choosing next week's focus (written to the
// existing week goals "hub-weekgoals" so it shows on Week/Today), and completing the review with a history.
// Stored in "hub-reviews".weeks[monday]: { reflect: { well, block, learn, change, energy, rating }, done, focus[] }.
const LR_Q = [['well', 'What went well?'], ['block', 'What got in the way?'], ['learn', 'What did I learn?'], ['change', 'What will I do differently next week?']];
const lrIn = (iso, mon, end) => !!iso && iso.slice(0, 10) >= mon && iso.slice(0, 10) <= end;
const lrIso = (v) => (v == null || v === false ? null : typeof v === 'number' ? isoDate(new Date(v)) : String(v).slice(0, 10));
function lrWeek(mon) {
  const end = shiftIso(mon, 6), t = todayIso(), W = wrStats(mon), out = { mon, end, W };
  // accomplishments
  const acc = [], push = (ic, t2, s) => acc.push({ ic, t: t2, s });
  for (const x of W.done.filter((x) => x.u)) push('☑️', x.title, 'High-priority task');
  for (const p of pjDoc().list || []) { for (const m of p.milestones || []) if (m.done && lrIn(lrIso(m.doneAt), mon, end)) push('🏁', m.title, `Milestone · ${p.name}`); if (p.status === 'done' && lrIn(lrIso(p.completedAt), mon, end)) push('📁', p.name, 'Project completed'); }
  for (const g of hubSafe(() => goals(), []) || []) { for (const m of g.milestones || []) if (lrIn(lrIso(m.done), mon, end)) push('🎯', m.title, `Goal step · ${g.title}`); if (lrIn(lrIso(g.doneAt || g.reached), mon, end)) push('🏆', g.title, 'Goal reached'); }
  for (const o of doc('aos-directors')?.objectives || []) if (o.status === 'done' && lrIn(lrIso(o.doneAt), mon, end)) push('◎', o.title, 'Objective reached');
  const R = doc('aos-tests')?.results || []; for (const r of R.filter((r) => lrIn(r.date, mon, end))) { const best = hubSafe(() => prOf(r.test), null); if (best && best.date === r.date && best.value === r.value && R.filter((y) => y.test === r.test).length > 1) push('📈', `New PR: ${hubSafe(() => testById(r.test).name, r.test)} ${r.value}`, fmtD(r.date)); }
  for (const g of W.games) if (g.pts != null) push('🏀', `${g.pts} pts${g.opp ? ` vs ${g.opp}` : ''}`, fmtD(g.date));
  out.acc = acc.slice(0, 12);
  // goals
  out.goals = (hubSafe(() => goals(), []) || []).filter((g) => !(g.done)).slice(0, 8).map((g) => { const s = hubSafe(() => goalState(g), null); return { t: g.title, pct: s ? Math.round(s.pct) : null, sub: g.mode === 'ms' ? `${(g.milestones || []).filter((m) => m.done).length}/${(g.milestones || []).length} steps` : s ? `${hubSafe(() => fmtGoal(g, s.cur), s.cur)} of ${g.target}${g.unit ? ' ' + g.unit : ''}` : '' }; });
  out.objs = (doc('aos-directors')?.objectives || []).filter((o) => o.status === 'active' || lrIn(lrIso(o.doneAt), mon, end)).map((o) => { const h = o.hist || [], a = [...h].reverse().find((x) => x.d < mon) || h.find((x) => x.d >= mon), b = [...h].reverse().find((x) => x.d <= end); return { t: o.title, from: a?.v ?? null, to: b?.v ?? null, target: o.target, done: o.status === 'done' }; });
  // unfinished
  out.unf = tkAll().filter((x) => !x.done && x.due && x.due <= end && x.due >= shiftIso(mon, -14)).sort((a, b) => a.due.localeCompare(b.due));
  // planning
  let bl = 0, bd = 0, auto = 0; for (const d of W.days) for (const b of doc('gp-d-' + d)?.blocks || []) { bl++; if (b.done) bd++; if (b.auto) auto++; }
  const PL = (doc('hub-planner')?.log || []).filter((l) => lrIn(isoDate(new Date(l.at)), mon, end)), CQ = doc('hub-capture')?.items || [];
  out.plan = { blocks: bl, done: bd, auto, replans: PL.filter((l) => l.kind === 'replan').length, moved: PL.reduce((a, l) => a + l.changes.length, 0), captured: CQ.filter((x) => lrIn(isoDate(new Date(x.at)), mon, end)).length, processed: CQ.filter((x) => x.out && lrIn(isoDate(new Date(x.out.at)), mon, end)).length, inbox: CQ.filter((x) => x.status === 'inbox').length };
  return out;
}
let lrFocus = null;
function lrSuggest(mon) {
  const nx = shiftIso(mon, 7), R = wrDoc().weeks?.[mon] || {}, S = [];
  for (const p of R.priorities || []) S.push(p);
  for (const x of tkAll().filter((x) => !x.done && x.due >= nx && x.due <= shiftIso(nx, 6) && x.pri === 'high').slice(0, 3)) S.push(x.title);
  for (const g of (hubSafe(() => goals(), []) || []).filter((g) => !g.done && g.date && g.date <= shiftIso(nx, 30)).slice(0, 2)) S.push(`Move “${g.title}” forward`);
  for (const r of (doc('aos-directors')?.recs || []).filter((r) => (r.status === 'new' || r.status === 'reviewed') && r.pri === 'high').slice(0, 2)) S.push(r.title);
  return [...new Set(S.map((x) => String(x).trim()).filter(Boolean))].slice(0, 8);
}
function lrHtml(mon) {
  const L = lrWeek(mon), R = wrDoc().weeks?.[mon] || {}, F = R.reflect || {}, nx = shiftIso(mon, 7), cur = mon === mondayOf(todayIso()), WG = doc('hub-weekgoals')?.weeks?.[nx] || [];
  if (!lrFocus || lrFocus.mon !== mon) lrFocus = { mon, list: [...(R.focus || WG.map((g) => g.t))] };
  const done = !!R.done, past = Object.entries(wrDoc().weeks || {}).filter(([, v]) => v.done).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 8);
  return `<section class="card lr-status${done ? ' ok' : ''}"><div><b>${done ? `Review completed ${fmtD(isoDate(new Date(R.done)))} ✓` : cur ? 'Finish your weekly review' : 'This week wasn’t reviewed'}</b><small>${done ? 'You can still edit it.' : 'Reflect, carry over what’s unfinished, and pick next week’s focus. About 5 minutes.'}</small></div><button type="button" class="btn sm" data-lr="toref">${done ? 'Edit' : 'Start'}</button></section>
    <div class="h4-rgrid">
      <section class="card"><h3>🏆 Major accomplishments</h3>${L.acc.length ? `<ul class="hx-al">${L.acc.map((a) => `<li><span class="hx-ai2">${a.ic}</span><div><b>${esc(a.t)}</b><small>${esc(a.s)}</small></div></li>`).join('')}</ul>` : '<p class="small muted">Nothing big logged this week: high-priority tasks, milestones, goals reached, PRs and games show up here.</p>'}</section>
      <section class="card"><h3>🎯 Goal progress</h3>${L.goals.length || L.objs.length ? `${L.goals.map((g) => `<div class="x-ob"><span>${esc(g.t)} <small class="muted">· ${esc(g.sub)}</small></span>${xBarLR(g.pct)}<b>${g.pct ?? '—'}${g.pct != null ? '%' : ''}</b></div>`).join('')}${L.objs.map((o) => `<div class="x-ob"><span>◎ ${esc(o.t)}</span><small class="lr-mv${o.from != null && o.to != null && o.to !== o.from ? ' up' : ''}">${o.from ?? '—'} → <b>${o.to ?? '—'}</b>${o.target != null ? ` / ${o.target}` : ''}${o.done ? ' ✓' : ''}</small></div>`).join('')}` : '<p class="small muted">No goals or objectives yet.</p>'}</section>
    </div>
    <section class="card"><div class="card-head"><div><h3>⏳ Unfinished · ${L.unf.length}</h3><span class="sub">Due by ${fmtD(L.end)} and still open. Carry them over, set a date, or let them go.</span></div>${L.unf.some((x) => x.src !== 'sl') ? `<button type="button" class="btn sm" data-lr="carryall">Carry all to next week</button>` : ''}</div>
      ${L.unf.length ? `<ul class="lr-u">${L.unf.map((x) => `<li><div><b>${esc(x.title)}</b><small>${esc(x.cat || '')} · was due ${fmtD(x.due)}</small></div>${x.src === 'sl' ? '<small class="muted">Student Lens: update it there</small>' : `<div class="row"><button type="button" class="btn sm" data-lr="carry" data-key="${esc(x.key)}">→ ${fmtD(nx)}</button><input type="date" data-lrd="${esc(x.key)}" aria-label="New due date"><button type="button" class="btn sm ghost" data-lr="drop" data-key="${esc(x.key)}">Let go</button></div>`}</li>`).join('')}</ul>` : '<p class="small muted">Nothing left over. 🎉</p>'}</section>
    <section class="card"><h3>🗓️ How the week was planned</h3><ul class="h6-parts"><li><span>Time blocks</span><small>${L.plan.done}/${L.plan.blocks} done${L.plan.auto ? ` · ${L.plan.auto} auto-scheduled` : ''}</small></li><li><span>Replans</span><small>${L.plan.replans ? `${L.plan.replans} · ${L.plan.moved} changes` : 'none'}</small></li><li><span>Captured to inbox</span><small>${L.plan.captured} · ${L.plan.processed} processed</small></li><li><span>Inbox now</span><small>${L.plan.inbox ? `${L.plan.inbox} waiting` : 'empty'}</small></li><li><span>Habits</span><small>${L.W.habPct != null ? L.W.habPct + '%' : '—'}</small></li><li><span>Week goals</span><small>${L.W.wg.length ? `${L.W.wg.filter((g) => g.done).length}/${L.W.wg.length}` : 'none set'}</small></li></ul></section>
    <section class="card lr-ref" id="lr-reflect"><h3>✍️ Reflection</h3>${LR_Q.map(([k, q]) => `<label>${q}<textarea data-lrq="${k}" rows="2">${esc(F[k] || '')}</textarea></label>`).join('')}
      <div class="lr-rate">${[['energy', 'Energy'], ['rating', 'Overall week']].map(([k, l]) => `<div><small>${l}</small><div class="lr-dots">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="${F[k] === n ? 'on' : ''}" data-lr="rate" data-k="${k}" data-n="${n}" aria-label="${l} ${n} of 5">${n}</button>`).join('')}</div></div>`).join('')}</div></section>
    <section class="card"><h3>➡️ Next week’s focus <small class="muted">(up to 3)</small></h3><p class="small muted">These become your week goals for ${fmtD(nx)}–${fmtD(shiftIso(nx, 6))} and show on Today and Week.</p>
      <ol class="lr-f">${lrFocus.list.map((x, i) => `<li><span>${esc(x)}</span><button type="button" class="pj-x" data-lr="frm" data-i="${i}" aria-label="Remove">✕</button></li>`).join('') || '<li class="muted">Nothing chosen yet.</li>'}</ol>
      ${lrFocus.list.length < 3 ? `<div class="chips">${lrSuggest(mon).filter((s) => !lrFocus.list.includes(s)).map((s) => `<button type="button" class="chip" data-lr="fadd" data-t="${esc(s)}">＋ ${esc(s)}</button>`).join('')}</div><div class="pj-add"><input id="lr-fin" placeholder="Your own focus for next week"><button type="button" class="btn sm" data-lr="fown">Add</button></div>` : ''}</section>
    <div class="row lr-foot"><button type="button" class="btn primary" data-lr="complete" data-mon="${mon}">${done ? 'Save review' : 'Complete review'}</button></div>
    ${past.length ? `<section class="card"><h3>📚 Past reviews</h3><ul class="lr-h">${past.map(([m, v]) => `<li><button type="button" class="li-btn" data-lr="goweek" data-mon="${m}"><b>${fmtD(m)} – ${fmtD(shiftIso(m, 6))}</b><small>${v.reflect?.rating ? `Week ${v.reflect.rating}/5` : ''}${v.reflect?.energy ? ` · energy ${v.reflect.energy}/5` : ''}${v.focus?.length ? ` · focus: ${esc(v.focus.join(', ')).slice(0, 90)}` : ''}</small></button></li>`).join('')}</ul></section>` : ''}`;
}
const xBarLR = (p) => `<div class="x-bar"><i style="width:${p ?? 0}%"></i></div>`;
{ const _r = HUB.review; HUB.review = (el) => { _r(el); hubSafe(() => { const mon = shiftIso(mondayOf(todayIso()), -7 * wrOff); const h = el.querySelector('.hub-head h1'); if (h) h.textContent = 'Weekly Life Review';
  const ai = el.querySelector('.wr-ai'); (ai || el.querySelector('.hx-metrics'))?.insertAdjacentHTML('afterend', lrHtml(mon)); }); }; }
function lrSave(mon) { const D = wrDoc(); D.weeks = D.weeks || {}; const R = D.weeks[mon] = D.weeks[mon] || {}; R.reflect = R.reflect || {}; document.querySelectorAll('[data-lrq]').forEach((t) => { R.reflect[t.dataset.lrq] = t.value.trim(); }); return R; }
const lrMon = () => shiftIso(mondayOf(todayIso()), -7 * wrOff);
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lr]'); if (!b) return; const k = b.dataset.lr, mon = lrMon(), nx = shiftIso(mon, 7);
  const move = (key, due) => { const x = tkAll().find((y) => y.key === key); if (!x || x.src === 'sl') return false; const c = (tkCore().tasks || []).find((y) => 'gp:' + y.id === key); if (!c) return false; c.due = due; c.carried = (c.carried || 0) + 1; return true; };
  if (k === 'toref') return document.getElementById('lr-reflect')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (k === 'carry') { if (move(b.dataset.key, nx)) { persist('gp-core'); toast(`Moved to ${fmtDL(nx)}`); } return refresh(); }
  if (k === 'drop') { const c = (tkCore().tasks || []).find((y) => 'gp:' + y.id === b.dataset.key); if (c) { c.due = ''; c.letGo = todayIso(); persist('gp-core'); toast('Date removed. It stays on your task list without a deadline.'); } return refresh(); }
  if (k === 'carryall') return confirmSheet(`Move every unfinished task to ${fmtDL(nx)}?`, 'Move them', () => { let n = 0; for (const x of lrWeek(mon).unf) if (move(x.key, nx)) n++; persist('gp-core'); toast(`${n} moved`); refresh(); });
  if (k === 'rate') { const R = lrSave(mon); R.reflect[b.dataset.k] = Number(b.dataset.n); persist('hub-reviews'); return refresh(); }
  if (k === 'fadd' && lrFocus.list.length < 3) { lrSave(mon); lrFocus.list.push(b.dataset.t); return refresh(); }
  if (k === 'fown') { const v = document.getElementById('lr-fin')?.value.trim(); if (!v || lrFocus.list.length >= 3) return; lrSave(mon); lrFocus.list.push(v); return refresh(); }
  if (k === 'frm') { lrSave(mon); lrFocus.list.splice(Number(b.dataset.i), 1); return refresh(); }
  if (k === 'complete') { const R = lrSave(mon); R.focus = [...lrFocus.list]; R.done = R.done || Date.now(); R.upd = Date.now(); persist('hub-reviews');
    if (R.focus.length) { const W = doc('hub-weekgoals') || (cache['hub-weekgoals'] = { v: 1, weeks: {} }); W.weeks = W.weeks || {}; const cur = W.weeks[nx] || []; W.weeks[nx] = [...cur.filter((g) => R.focus.includes(g.t) || g.done), ...R.focus.filter((t) => !cur.some((g) => g.t === t)).map((t) => ({ t, done: false }))].slice(0, 5); persist('hub-weekgoals'); }
    toast('Review saved'); return refresh(); }
  if (k === 'goweek') { wrOff = Math.max(0, Math.round(daysBetween(b.dataset.mon, mondayOf(todayIso())) / 7)); lrFocus = null; return refresh(); }
});
document.addEventListener('change', (e) => { const k = e.target.dataset?.lrd; if (!k || !e.target.value) return; const c = (tkCore().tasks || []).find((y) => 'gp:' + y.id === k); if (c) { c.due = e.target.value; persist('gp-core'); toast(`Moved to ${fmtDL(e.target.value)}`); refresh(); } });
document.addEventListener('focusout', (e) => { if (!e.target.dataset?.lrq) return; lrSave(lrMon()); persist('hub-reviews'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'lr-fin') document.querySelector('[data-lr="fown"]')?.click(); });
hubSafe(() => { const s = SUBS.hub.find((x) => x[0] === 'review'); if (s) s[1] = 'Weekly Life Review'; });
hubSafe(() => { const _k = h4KItems; h4KItems = function () { const L = _k(); L.splice(2, 0, { ic: '📊', t: 'Weekly Life Review', s: 'Review', run: () => go('hub', 'review') }); return L; }; });
window.Ecosystem = { ...(window.Ecosystem || {}), review: { week: lrWeek, suggest: lrSuggest } };
