// ===================== Hub 4.0 · Phase 5 — Personal Projects Workspace =====================
// One project system ("hub-projects"), two views that now link both ways: Plan → Projects (list/board) and the JARVIS
// project workspace (directors, milestones, tasks, meetings, decisions, results). This adds, from real records:
//  · Health: Done / Paused / Stalled (no activity 14 days) / At risk (behind the time elapsed, or deadline ≤ 7 d under 80%) / On track.
//  · Time: minutes in time blocks linked to the project's tasks (planned vs done, this week vs all time).
//  · Next action, "Plan time this week" (proposes blocks for open project tasks across the next 7 days, through the Day
//    Planner's approval sheet), capture straight into the project, and templates for common personal projects.
const PW_TPL = [
  ['business', '🚀 Launch a business', 'project', 'Get the first paying customers', ['Validate the idea with 5 people', 'Set pricing', 'Launch page or flyer', 'First paying customer', '10 customers']],
  ['skill', '🏀 Develop a skill', 'basketball', 'Measurable improvement in one skill', ['Baseline test', '4-week program', 'Mid-point check', 'Retest', 'Use it in a game']],
  ['exam', '📚 Prepare for an exam', 'school', 'Walk in prepared', ['Gather materials', 'Study plan', 'First practice test', 'Review weak areas', 'Final practice test']],
  ['app', '💻 Build an app', 'project', 'Ship a version people use', ['Write the spec', 'Prototype', 'Core features', 'Test with 3 users', 'Ship v1']],
  ['content', '🎬 Grow a content channel', 'project', 'Consistent posting with a clear niche', ['Pick niche and format', 'First 5 posts', 'Posting schedule', 'Review what worked', '100 followers']],
];
function pwLast(p) { const T = (tkCore().tasks || []).filter((x) => x.proj === p.id), ts = [p.at || 0, ...T.map((x) => x.doneAt || x.created || 0), ...(p.log || []).map((l) => Date.parse(l.at) || 0), ...(p.milestones || []).map((m) => Date.parse(m.doneAt || '') || 0)]; return Math.max(...ts.filter(Number.isFinite)); }
function pwHealth(p) {
  if (p.status === 'done') return { k: 'done', l: 'Done', why: p.completedAt ? `Completed ${fmtD(p.completedAt.slice(0, 10))}` : 'Completed' };
  if (p.status === 'paused') return { k: 'paused', l: 'Paused', why: 'Paused by you' };
  const g = pjProg(p), t = todayIso(), last = pwLast(p), idle = last ? Math.floor((Date.now() - last) / 864e5) : null;
  if (idle != null && idle >= 14) return { k: 'stalled', l: 'Stalled', why: `No activity in ${idle} days` };
  if (p.deadline) { const dl = daysBetween(t, p.deadline), st = p.start || isoDate(new Date(p.at || Date.now())), span = Math.max(1, daysBetween(st, p.deadline)), el = Math.min(1, Math.max(0, daysBetween(st, t) / span));
    if (dl < 0 && g.pct < 100) return { k: 'risk', l: 'At risk', why: `${-dl} days past the deadline at ${g.pct}%` };
    if (dl <= 7 && g.pct < 80) return { k: 'risk', l: 'At risk', why: `${dl} days left at ${g.pct}%` };
    if (g.n >= 3 && g.pct < el * 100 - 25) return { k: 'risk', l: 'Behind', why: `${Math.round(el * 100)}% of the time used, ${g.pct}% done` }; }
  return { k: 'ok', l: 'On track', why: g.n ? `${g.d}/${g.n} done${idle != null ? ` · active ${idle === 0 ? 'today' : idle + 'd ago'}` : ''}` : 'Add milestones or tasks to measure it' };
}
function pwTime(p) {
  const keys = new Set((tkCore().tasks || []).filter((x) => x.proj === p.id).map((x) => 'gp:' + x.id)), mon = mondayOf(todayIso()); let plan = 0, done = 0, wk = 0;
  for (const k of Object.keys(cache)) { if (!k.startsWith('gp-d-')) continue; const d = k.slice(5); for (const b of cache[k]?.blocks || []) { if (!(keys.has(b.for) || b.proj === p.id)) continue; const m = Number(b.mins) || 0; plan += m; if (b.done) { done += m; if (d >= mon) wk += m; } } }
  return { plan, done, wk };
}
const pwNext = (p) => tkAll().filter((x) => x.proj === p.id && !x.done).sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || (b.pri === 'high') - (a.pri === 'high'))[0] || null;
function pwPlanWeek(p) {
  const t = todayIso(), sched = new Set(); for (let i = -1; i <= 7; i++) for (const b of doc('gp-d-' + shiftIso(t, i))?.blocks || []) if (b.for && !b.done) sched.add(b.for);
  const T = tkAll().filter((x) => x.proj === p.id && !x.done && !sched.has(x.key)).sort((a, b) => (a.due || '9').localeCompare(b.due || '9')), out = [];
  const days = Array.from({ length: 7 }, (_, i) => shiftIso(t, i)), G = {}; for (const d of days) { const I = dpItems(d), B = dpBounds(d); G[d] = dpGaps(I.map((x) => [x.st - 10, x.end + 10]), dpFrom(d), B.end); }
  let di = 0; for (const x of T) { const m = dpEst(x), last = x.due && x.due >= t ? x.due : days[6]; let placed = false;
    for (let k = 0; k < 7 && !placed; k++) { const d = days[(di + k) % 7]; if (d > last) continue; const s = dpPlace(G[d], m); if (s != null) { out.push({ kind: 'add', key: x.key, title: x.title, date: d, to: s, mins: m, why: `${fmtDL(d)}${x.due ? ` · due ${fmtD(x.due)}` : ''}`, on: true }); placed = true; di = (days.indexOf(d) + 1) % 7; } } }
  out.miss = T.length - out.length; return out;
}
const pwBadge = (h) => `<span class="pw-h h-${h.k}" title="${esc(h.why)}">${h.l}</span>`;
// ---------- JARVIS workspace: health strip ----------
{ const _j = HUB.jprojects; HUB.jprojects = (el) => { _j(el); hubSafe(() => {
  const ph = el.querySelector('.j-ph');
  if (ph) { const id = ph.querySelector('[data-j="pedit"]')?.dataset.id, p = (pjDoc().list || []).find((x) => x.id === id); if (!p) return; const h = pwHealth(p), tm = pwTime(p), nx = pwNext(p);
    ph.insertAdjacentHTML('afterend', `<section class="card pw-strip"><div class="pw-s1">${pwBadge(h)}<small>${esc(h.why)}</small></div>
      <div class="pw-s2"><div><small>Next action</small><b>${nx ? esc(nx.title) : 'None: add a task'}</b>${nx?.due ? `<span>due ${fmtD(nx.due)}</span>` : ''}</div><div><small>Time spent</small><b>${fmtDur(tm.done)}</b><span>${fmtDur(tm.wk)} this week · ${fmtDur(tm.plan)} planned</span></div></div>
      <div class="row pw-s3">${p.status !== 'done' ? `<button type="button" class="btn sm primary" data-pw="plan" data-id="${p.id}">🗓 Plan time this week</button><button type="button" class="btn sm" data-pw="cap" data-id="${p.id}">＋ Capture to project</button>` : ''}<button type="button" class="btn sm ghost" data-pw="list" data-id="${p.id}">Open in Plan → Projects</button></div></section>`);
    return; }
  // dashboard: health on cards + templates
  for (const c of el.querySelectorAll('.j-pc')) { const p = (pjDoc().list || []).find((x) => x.id === c.dataset.id); if (p) c.querySelector('.j-pch .dx-chip')?.insertAdjacentHTML('beforebegin', pwBadge(pwHealth(p))); }
  el.querySelector('.j-plan')?.insertAdjacentHTML('afterend', `<section class="card pw-tpl"><h3>Start from a template</h3><div class="chips">${PW_TPL.map(([k, l]) => `<button type="button" class="chip" data-pw="tpl" data-k="${k}">${l}</button>`).join('')}</div><p class="tiny muted">Pre-fills milestones you can edit before creating.</p></section>`);
  const L = (pjDoc().list || []).filter((p) => p.status === 'active'), bad = L.map((p) => [p, pwHealth(p)]).filter(([, h]) => h.k === 'risk' || h.k === 'stalled');
  if (bad.length) el.querySelector('.x-kp')?.insertAdjacentHTML('afterend', `<section class="card pw-warn"><b>Needs attention</b>${bad.map(([p, h]) => `<button type="button" class="li-btn" data-j="popen" data-id="${p.id}"><span>${pwBadge(h)} ${esc(p.name)}</span><small>${esc(h.why)}</small></button>`).join('')}</section>`);
}); }; }
// ---------- Plan → Projects: health + link to workspace ----------
queueMicrotask(() => { const _p = HUB.projects; HUB.projects = (el) => { _p(el); hubSafe(() => {
  for (const b of el.querySelectorAll('.pj-c .pj-h[data-pj="open"]')) { const p = (pjDoc().list || []).find((x) => x.id === b.dataset.id); if (!p) continue; b.querySelector('small')?.insertAdjacentHTML('afterend', pwBadge(pwHealth(p))); const card = b.closest('.pj-c'), acts = card.querySelector('[data-pj="edit"]')?.parentElement; if (acts) acts.insertAdjacentHTML('afterbegin', `<button type="button" class="btn sm primary" data-pw="ws" data-id="${p.id}">Open workspace</button>`); }
  for (const c of el.querySelectorAll('.pb-card')) { const p = (pjDoc().list || []).find((x) => x.id === c.dataset.pbid); if (p) c.querySelector('small')?.insertAdjacentHTML('beforebegin', pwBadge(pwHealth(p))); }
}); }; });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pw]'); if (!b) return; const k = b.dataset.pw, p = (pjDoc().list || []).find((x) => x.id === b.dataset.id);
  if (k === 'ws' && p) return Ecosystem.jprojects?.open(p.id);
  if (k === 'list' && p) { hubSafe(() => { pjMode = 'list'; }); pjOpen = p.id; return go('hub', 'projects'); }
  if (k === 'plan' && p) { const L = pwPlanWeek(p); return dpPropSheet(`Plan time: ${p.name}`, L, 'auto', `Blocks for this project’s open tasks over the next 7 days, in open time and before each due date.${L.miss ? ` ${L.miss} task${L.miss > 1 ? 's' : ''} didn’t fit.` : ''}`); }
  if (k === 'cap' && p) { cqSheet(); return setTimeout(() => { const s = document.getElementById('cp-j'); if (s) { s.value = p.id; s.closest('details')?.setAttribute('open', ''); } }, 60); }
  if (k === 'tpl') { const T = PW_TPL.find((x) => x[0] === b.dataset.k); if (!T) return; const t = todayIso(); Ecosystem.jprojects?.form({ name: T[1].replace(/^\S+\s/, ''), objective: T[3], category: T[2], milestones: T[4].map((title, i) => ({ title, due: shiftIso(t, 7 * (i + 1)) })), target: shiftIso(t, 7 * T[4].length) }); }
});
hubSafe(() => { const s = SUBS.hub.find((x) => x[0] === 'jprojects'); if (s) s[1] = 'Project workspaces'; });
window.Ecosystem = { ...(window.Ecosystem || {}), projects2: { health: pwHealth, time: pwTime, next: pwNext, planWeek: pwPlanWeek } };
