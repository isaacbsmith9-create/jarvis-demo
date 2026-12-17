// ===================== Hub 2.0 — Phase 2: Tasks · Projects · Notes =====================
// ONE task system: Gameplan's gp-core.tasks (Gameplan, Top 3, the deadline radar and the work planner already use it).
// Fields Gameplan already has: id, title, due, done, top, u (urgent), i (important), created. Added, optional (Gameplan
// keeps unknown fields): desc, cat (school|basketball|personal|health|project), est (min), recur ('daily'|'weekdays'|
// 'weekly'), proj (project id), doneAt. Priority is stored as Gameplan's own urgent/important: High = u+i, Medium = i,
// Low = neither. Student Lens assignments (life-school) show in the same lists; checking one off hides it in the Hub
// (hub-radar, like Command) and you also tick it in Student Lens, which owns that data.
// Projects: doc "hub-projects" { list: [{ id, name, desc, cat, status, deadline, milestones: [{ id, title, done }], at }] }.
// Notes: doc "hub-notes" { list: [{ id, title, body, cat, proj, goal, pin, at, upd }] }.
SUBS.hub.push(['tasks', 'Tasks'], ['projects', 'Projects'], ['notes', 'Notes']);
Object.assign(H3_I, {
  tasks: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  projects: '<rect x="3.5" y="5" width="7" height="14" rx="2"/><rect x="13.5" y="5" width="7" height="9" rx="2"/>',
  notes: '<path d="M6 3.5h9l4 4V20a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 20z"/><path d="M14.5 3.5V8h4M9 12h6M9 15.5h6"/>',
});
{ const g = H3_GROUPS.find((x) => x[0] === 'Plan'); if (g) g[1].splice(1, 0, 'tasks', 'projects', 'notes'); }
H5_SPACES.plan.kids = ['tasks', 'projects', 'notes', ...H5_SPACES.plan.kids];
Object.assign(H5_PARENT, { tasks: 'plan', projects: 'plan', notes: 'plan' });
hubSafe(() => { const c = AD_CORE.find((x) => x[0] === 'command'); if (c) { c[0] = 'tasks'; c[1] = 'Tasks'; c[2] = 'Every task in one place'; } AD_CORE.push(['projects', 'Projects', 'Bigger things, with milestones'], ['notes', 'Notes', 'Ideas, plans, decisions']); });

const TK_CATS = [['school', 'School', '#22d3ee'], ['basketball', 'Basketball', '#fb923c'], ['health', 'Health', '#14b8a6'], ['project', 'Project', '#8b5cf6'], ['personal', 'Personal', '#6366f1']];
const tkCatOf = (x) => x.cat || (/practice|shoot|workout|lift|game|film|handles|basketball/i.test(x.title) ? 'basketball' : 'personal');
const tkPri = (x) => (x.u && x.i ? 'high' : x.i || x.u ? 'medium' : 'low');
const tkCore = () => doc('gp-core') || (cache['gp-core'] = { tasks: [] });
// ---------- unified list ----------
function tkAll() {
  const t = todayIso(), hide = new Set([...(hubSafe(() => ccRad().done, []) || []), ...(hubSafe(() => ccRad().dismissed, []) || [])]), out = [];
  for (const x of tkCore().tasks || []) out.push({ key: 'gp:' + x.id, src: 'gp', id: x.id, title: x.title, desc: x.desc || '', cat: tkCatOf(x), pri: tkPri(x), due: x.due || null, est: x.est || null, top: x.top === t, recur: x.recur || null, proj: x.proj || null, done: !!x.done || hide.has('gp:' + x.id), doneAt: x.doneAt || null });
  for (const x of doc('life-school')?.items || []) { if (!x.due) continue; const c = hubSafe(() => scClass(x.cls), null); out.push({ key: 'sl:' + x.id, src: 'sl', id: x.id, title: x.title, desc: c?.name || '', cat: 'school', pri: ['exam', 'test'].includes(x.type) ? 'high' : x.type === 'quiz' ? 'medium' : 'low', due: x.due, est: x.mins || null, type: x.type, done: !!x.done || hide.has('sl:' + x.id), doneAt: null, ro: true }); }
  return out;
}
const TK_VIEWS = [['today', 'Today'], ['upcoming', 'Upcoming'], ['overdue', 'Overdue'], ['done', 'Completed'], ['all', 'All']];
let tkView = 'today', tkCat = '', tkP = '';
function tkFilter(L, v) {
  const t = todayIso();
  const f = { today: (x) => !x.done && (x.top || (x.due && x.due <= t) || (x.recur && (!x.due || x.due <= t))), upcoming: (x) => !x.done && x.due && x.due > t, overdue: (x) => !x.done && x.due && x.due < t, done: (x) => x.done, all: (x) => !x.done }[v];
  return L.filter(f).filter((x) => (!tkCat || x.cat === tkCat) && (!tkP || x.pri === tkP)).sort((a, b) => (v === 'done' ? (b.doneAt || 0) - (a.doneAt || 0) : (a.due || '9999').localeCompare(b.due || '9999') || ({ high: 0, medium: 1, low: 2 }[a.pri] - { high: 0, medium: 1, low: 2 }[b.pri])));
}
const tkDueTxt = (x) => { const t = todayIso(); if (!x.due) return x.top ? 'Top 3 today' : 'No date'; const d = daysBetween(t, x.due); return d < 0 ? `${-d} day${d === -1 ? '' : 's'} late` : d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : fmtDL(x.due); };
function tkRow(x) {
  const c = TK_CATS.find((y) => y[0] === x.cat) || TK_CATS[4], P = (doc('hub-projects')?.list || []).find((p) => p.id === x.proj);
  return `<li class="tk-r p-${x.pri}${x.done ? ' done' : ''}${x.due && x.due < todayIso() && !x.done ? ' late' : ''}" style="--cc:${c[2]}"><button type="button" class="hx-ck${x.done ? ' on' : ''}" data-tk="toggle" data-key="${esc(x.key)}" aria-label="${x.done ? 'Not done' : 'Done'}: ${esc(x.title)}"></button>
    <button type="button" class="tk-m" data-tk="${x.ro ? 'ro' : 'edit'}" data-key="${esc(x.key)}"><b>${esc(x.title)}</b><small><span class="tk-c">${c[1]}</span>${x.desc ? `<span class="tk-d">${esc(x.desc)}</span>` : ''}${P ? `<span>📁 ${esc(P.name)}</span>` : ''}${x.recur ? `<span>↻ ${x.recur}</span>` : ''}${x.est ? `<span>~${x.est} min</span>` : ''}</small></button>
    <span class="tk-due">${tkDueTxt(x)}</span><span class="tk-pri">${x.pri[0].toUpperCase() + x.pri.slice(1)}</span></li>`;
}
HUB.tasks = (el) => {
  const L = tkAll(), cnt = Object.fromEntries(TK_VIEWS.map(([k]) => [k, tkFilter(L, k).length])), rows = tkFilter(L, tkView);
  const grp = tkView === 'upcoming' || tkView === 'all' ? rows.reduce((a, x) => { const k = !x.due ? 'No date' : x.due <= shiftIso(todayIso(), 6) ? 'This week' : x.due <= shiftIso(todayIso(), 13) ? 'Next week' : 'Later'; (a[k] = a[k] || []).push(x); return a; }, {}) : { '': rows };
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">🗓️ PLAN</p><h1>Tasks</h1><p class="hub-sum">Gameplan tasks and Student Lens assignments, in one list.</p></section>
    <div class="tk-top"><nav class="tk-views" aria-label="Task views">${TK_VIEWS.map(([k, l]) => `<button type="button" class="${tkView === k ? 'on' : ''}" data-tkv="${k}">${l}${k !== 'done' && cnt[k] ? ` <i>${cnt[k]}</i>` : ''}</button>`).join('')}</nav><button type="button" class="btn primary" data-tk="new">＋ New task</button></div>
    <div class="tk-f">${TK_CATS.map(([k, l, c]) => `<button type="button" class="chip${tkCat === k ? ' on' : ''}" data-tkc="${k}" style="--cc:${c}">${l}</button>`).join('')}<span class="tk-sep"></span>${['high', 'medium', 'low'].map((p) => `<button type="button" class="chip${tkP === p ? ' on' : ''}" data-tkp="${p}">${p[0].toUpperCase() + p.slice(1)}</button>`).join('')}</div>
    <section class="card tk-card">${rows.length ? Object.entries(grp).map(([g, xs]) => `${g ? `<h4 class="tk-g">${g} <small>${xs.length}</small></h4>` : ''}<ul class="tk-l">${xs.map(tkRow).join('')}</ul>`).join('') : `<div class="hx-empty"><b>${{ today: 'Nothing for today', upcoming: 'Nothing upcoming', overdue: 'Nothing overdue', done: 'Nothing completed yet', all: 'No open tasks' }[tkView]}</b><span>${tkView === 'overdue' ? 'You’re caught up.' : 'Add one with ＋ New task, Tell the Hub or Brain dump.'}</span></div>`}</section>`;
};
function tkForm(x) {
  const P = (doc('hub-projects')?.list || []).filter((p) => p.status !== 'done'), pr = x ? tkPri(x) : 'medium', cat = x ? tkCatOf(x) : tkCat || 'personal';
  openSheet(x ? 'Edit task' : 'New task', `<div class="tk-form"><label>Task<input id="tk-t" value="${esc(x?.title || '')}" placeholder="e.g. Bio Unit 2 review sheet" maxlength="90"></label>
    <label>Description<textarea id="tk-desc" rows="2" placeholder="Optional">${esc(x?.desc || '')}</textarea></label>
    <div class="tk-2"><label>Category<select id="tk-cat">${TK_CATS.map(([k, l]) => `<option value="${k}"${cat === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Priority<select id="tk-pri">${[['high', 'High'], ['medium', 'Medium'], ['low', 'Low']].map(([k, l]) => `<option value="${k}"${pr === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="tk-2"><label>Due<input id="tk-due" type="date" value="${x?.due || ''}"></label><label>Minutes<input id="tk-est" type="number" inputmode="numeric" min="5" max="600" step="5" value="${x?.est || ''}" placeholder="30"></label></div>
    <div class="tk-2"><label>Repeat<select id="tk-rec">${[['', 'Never'], ['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Every week']].map(([k, l]) => `<option value="${k}"${(x?.recur || '') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
      <label>Project<select id="tk-proj"><option value="">None</option>${P.map((p) => `<option value="${p.id}"${x?.proj === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
    <label class="r4-auto"><input type="checkbox" id="tk-top"${x?.top === todayIso() ? ' checked' : ''}> <span><b>Top 3 today</b></span></label>
    <div class="row" style="gap:8px;margin-top:12px">${x ? `<button type="button" class="btn" data-tk="del" data-id="${x.id}">Delete</button>` : ''}<button type="button" class="btn primary" data-tk="save" data-id="${x?.id || ''}" style="flex:1">${x ? 'Save' : 'Add task'}</button></div></div>`, () => {});
  setTimeout(() => document.getElementById('tk-t')?.focus(), 60);
}
const tkNext = (due, r) => { let d = shiftIso(due || todayIso(), r === 'weekly' ? 7 : 1); if (r === 'weekdays') while ([0, 6].includes(parseIso(d).getDay())) d = shiftIso(d, 1); return d; };
function tkToggle(key) {
  if (key.startsWith('sl:')) { const R = ccRad(); if ((R.done || []).includes(key)) { R.done = R.done.filter((k) => k !== key); persist('hub-radar'); toast('Back on your list'); return refresh(); } return ccMark(key, 'done'); }
  const C = tkCore(), x = (C.tasks || []).find((y) => 'gp:' + y.id === key); if (!x) return;
  if (x.done) { x.done = false; delete x.doneAt; persist('gp-core'); toast('Back on your list'); return refresh(); }
  x.done = true; x.doneAt = Date.now();
  if (x.recur) { C.tasks.push({ ...x, id: uid('t'), done: false, doneAt: undefined, top: null, due: tkNext(x.due, x.recur), created: Date.now() }); }
  persist('gp-core'); hubSafe(() => saveBrief()); hubSafe(() => navigator.vibrate?.(12)); toast(x.recur ? `Done ✓ Next one: ${fmtDL(tkNext(x.due, x.recur))}` : 'Done ✓'); refresh();
}
function tkSave(id) {
  const v = (k) => document.getElementById(k)?.value ?? '', title = v('tk-t').trim(); if (!title) return toast('Give the task a name');
  const C = tkCore(); C.tasks = C.tasks || []; let x = id ? C.tasks.find((y) => y.id === id) : null;
  if (!x) { x = { id: uid('t'), title, u: false, i: false, due: '', done: false, top: null, created: Date.now() }; C.tasks.push(x); }
  const pr = v('tk-pri'); Object.assign(x, { title, desc: v('tk-desc').trim(), cat: v('tk-cat'), due: v('tk-due'), est: Number(v('tk-est')) || null, recur: v('tk-rec') || null, proj: v('tk-proj') || null, u: pr === 'high', i: pr !== 'low', top: document.getElementById('tk-top')?.checked ? todayIso() : x.top === todayIso() ? null : x.top });
  if (x.recur && !x.due) x.due = todayIso();
  persist('gp-core'); hubSafe(() => saveBrief()); hubSafe(() => closeSheet()); toast(id ? 'Saved' : 'Task added'); refresh();
}
// ---------- projects ----------
const pjDoc = () => doc('hub-projects') || (cache['hub-projects'] = { v: 1, list: [] });
const PJ_ST = [['active', 'Active'], ['paused', 'Paused'], ['done', 'Done']];
function pjProg(p) { const T = (tkCore().tasks || []).filter((x) => x.proj === p.id), M = p.milestones || [], n = T.length + M.length, d = T.filter((x) => x.done).length + M.filter((m) => m.done).length; return { n, d, pct: n ? Math.round(d / n * 100) : p.status === 'done' ? 100 : 0, tasks: T }; }
let pjOpen = null;
HUB.projects = (el) => {
  const L = pjDoc().list || [], c = (k) => TK_CATS.find((y) => y[0] === k)?.[2] || '#6366f1';
  const card = (p) => { const g = pjProg(p), dl = p.deadline ? daysBetween(todayIso(), p.deadline) : null; return `<section class="card pj-c st-${p.status}" style="--pc:${c(p.cat)}"><button type="button" class="pj-h" data-pj="open" data-id="${p.id}"><div><b>${esc(p.name)}</b><small>${esc(TK_CATS.find((y) => y[0] === p.cat)?.[1] || 'Project')} · ${PJ_ST.find((s) => s[0] === p.status)?.[1]}${dl != null ? ` · ${dl < 0 ? `${-dl} days past deadline` : dl === 0 ? 'due today' : `${dl} days left`}` : ''}</small></div><span class="pj-pct">${g.pct}%</span></button>
    <div class="pj-bar"><i style="width:${g.pct}%"></i></div>${p.desc ? `<p class="small muted" style="margin:8px 0 0">${esc(p.desc)}</p>` : ''}
    ${pjOpen === p.id ? `<h4 class="tk-g">Milestones <small>${(p.milestones || []).filter((m) => m.done).length}/${(p.milestones || []).length}</small></h4><ul class="pj-ms">${(p.milestones || []).map((m) => `<li class="${m.done ? 'done' : ''}"><button type="button" class="hx-ck${m.done ? ' on' : ''}" data-pj="ms" data-id="${p.id}" data-m="${m.id}" aria-label="${esc(m.title)}"></button><span>${esc(m.title)}</span><button type="button" class="pj-x" data-pj="msdel" data-id="${p.id}" data-m="${m.id}" aria-label="Remove milestone">✕</button></li>`).join('')}</ul>
      <div class="pj-add"><input id="pj-ms-${p.id}" placeholder="Add a milestone" aria-label="New milestone"><button type="button" class="btn sm" data-pj="msadd" data-id="${p.id}">Add</button></div>
      <h4 class="tk-g">Tasks <small>${g.tasks.filter((x) => x.done).length}/${g.tasks.length}</small></h4>${g.tasks.length ? `<ul class="tk-l">${tkAll().filter((x) => x.proj === p.id).map(tkRow).join('')}</ul>` : '<p class="small muted">No tasks yet.</p>'}
      <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button type="button" class="btn sm" data-pj="task" data-id="${p.id}">＋ Task</button><button type="button" class="btn sm" data-pj="edit" data-id="${p.id}">Edit project</button></div>` : ''}</section>`; };
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">🗓️ PLAN</p><h1>Projects</h1><p class="hub-sum">Bigger things that take weeks: milestones plus the tasks that move them.</p></section>
    <div class="tk-top"><span class="small muted">${L.filter((p) => p.status === 'active').length} active</span><button type="button" class="btn primary" data-pj="new">＋ New project</button></div>
    ${L.length ? `<div class="pj-grid">${[...L].sort((a, b) => PJ_ST.findIndex((s) => s[0] === a.status) - PJ_ST.findIndex((s) => s[0] === b.status)).map(card).join('')}</div>` : '<section class="card"><div class="hx-empty"><b>No projects yet</b><span>Examples: Hub development, vertical jump +3 in, Bio exam prep, window-cleaning business.</span></div></section>'}`;
};
function pjForm(p) {
  openSheet(p ? 'Edit project' : 'New project', `<div class="tk-form"><label>Name<input id="pj-n" value="${esc(p?.name || '')}" maxlength="60"></label><label>Description<textarea id="pj-d" rows="2">${esc(p?.desc || '')}</textarea></label>
    <div class="tk-2"><label>Category<select id="pj-cat">${TK_CATS.map(([k, l]) => `<option value="${k}"${(p?.cat || 'project') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Status<select id="pj-st">${PJ_ST.map(([k, l]) => `<option value="${k}"${(p?.status || 'active') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <label>Deadline<input id="pj-dl" type="date" value="${p?.deadline || ''}"></label>
    ${p ? '' : '<label>First milestones (one per line)<textarea id="pj-ms" rows="3" placeholder="e.g. Finish Tasks screen\nAdd Projects"></textarea></label>'}
    <div class="row" style="gap:8px;margin-top:12px">${p ? `<button type="button" class="btn" data-pj="del" data-id="${p.id}">Delete</button>` : ''}<button type="button" class="btn primary" data-pj="save" data-id="${p?.id || ''}" style="flex:1">${p ? 'Save' : 'Create project'}</button></div></div>`, () => {});
}
// ---------- notes ----------
const ntDoc = () => doc('hub-notes') || (cache['hub-notes'] = { v: 1, list: [] });
const NT_CATS = [['note', 'Note', '📝'], ['idea', 'Idea', '💡'], ['plan', 'Plan', '🗺️'], ['decision', 'Decision', '⚖️'], ['reference', 'Reference', '📌']];
let ntQ = '', ntC = '';
HUB.notes = (el) => {
  const q = ntQ.trim().toLowerCase(), P = pjDoc().list || [], L = (ntDoc().list || []).filter((n) => (!ntC || n.cat === ntC) && (!q || `${n.title} ${n.body}`.toLowerCase().includes(q))).sort((a, b) => (b.pin ? 1 : 0) - (a.pin ? 1 : 0) || (b.upd || b.at) - (a.upd || a.at));
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">🗓️ PLAN</p><h1>Notes</h1><p class="hub-sum">Ideas, plans, decisions and things to remember. Searchable.</p></section>
    <div class="ad-bar"><label class="ad-search">${h3Ico('search')}<input id="nt-q" type="search" placeholder="Search notes" value="${esc(ntQ)}" aria-label="Search notes"></label><button type="button" class="btn primary" data-nt="new">＋ Note</button></div>
    <div class="tk-f">${NT_CATS.map(([k, l, e]) => `<button type="button" class="chip${ntC === k ? ' on' : ''}" data-ntc="${k}">${e} ${l}</button>`).join('')}</div>
    ${L.length ? `<div class="nt-grid">${L.map((n) => { const c = NT_CATS.find((x) => x[0] === n.cat) || NT_CATS[0], p = P.find((x) => x.id === n.proj); return `<button type="button" class="card nt-c" data-nt="open" data-id="${n.id}"><span class="nt-k">${c[2]} ${c[1]}${n.pin ? ' · 📌' : ''}</span><b>${esc(n.title || 'Untitled')}</b><p>${esc((n.body || '').slice(0, 160))}${(n.body || '').length > 160 ? '…' : ''}</p><small>${p ? `📁 ${esc(p.name)} · ` : ''}${n.goal ? `🎯 ${esc(n.goal)} · ` : ''}${fmtD(isoDate(new Date(n.upd || n.at)))}</small></button>`; }).join('')}</div>` : `<section class="card"><div class="hx-empty"><b>${q || ntC ? 'No matching notes' : 'No notes yet'}</b><span>${q || ntC ? 'Try another search.' : 'Save ideas, plans and decisions here so they’re easy to find.'}</span></div></section>`}`;
};
function ntForm(n) {
  const P = pjDoc().list || [];
  openSheet(n ? 'Note' : 'New note', `<div class="tk-form"><label>Title<input id="nt-t" value="${esc(n?.title || '')}" maxlength="80"></label><label>Note<textarea id="nt-b" rows="8">${esc(n?.body || '')}</textarea></label>
    <div class="tk-2"><label>Type<select id="nt-c">${NT_CATS.map(([k, l]) => `<option value="${k}"${(n?.cat || ntC || 'note') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Project<select id="nt-p"><option value="">None</option>${P.map((p) => `<option value="${p.id}"${n?.proj === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label></div>
    <label>Goal it relates to<input id="nt-g" value="${esc(n?.goal || '')}" placeholder="Optional, e.g. Make varsity"></label>
    <label class="r4-auto"><input type="checkbox" id="nt-pin"${n?.pin ? ' checked' : ''}> <span><b>Pin to top</b></span></label>
    <div class="row" style="gap:8px;margin-top:12px">${n ? `<button type="button" class="btn" data-nt="del" data-id="${n.id}">Delete</button>` : ''}<button type="button" class="btn primary" data-nt="save" data-id="${n?.id || ''}" style="flex:1">Save</button></div></div>`, () => {});
}
// ---------- connections ----------
// Calendar: what's due on the day you're looking at.
{ const _c = HUB.calendar; HUB.calendar = (el) => { _c(el); hubSafe(() => { if (typeof hcView === 'undefined' || hcView !== 'day') return; const d = hcD(), L = tkAll().filter((x) => !x.done && x.due === d); if (!L.length) return; el.querySelector('.hub-head')?.insertAdjacentHTML('afterend', `<section class="card tk-card"><h3>Due ${d === todayIso() ? 'today' : fmtDL(d)}</h3><ul class="tk-l">${L.map(tkRow).join('')}</ul></section>`); }); }; }
// Plan week: the week's task load by day.
{ const _w = HUB.weekplan; if (_w) HUB.weekplan = (el) => { _w(el); hubSafe(() => { const sun = parseIso(todayIso()).getDay() === 0, m = sun ? shiftIso(todayIso(), 1) : mondayOf(todayIso()), L = tkAll().filter((x) => !x.done && x.due), days = Array.from({ length: 7 }, (_, i) => shiftIso(m, i)), by = days.map((d) => L.filter((x) => x.due === d)), late = L.filter((x) => x.due < m);
  const h = `<section class="card tk-week"><div class="row" style="justify-content:space-between"><h3>📋 Task load ${sun ? 'next week' : 'this week'}</h3><button type="button" class="btn sm ghost" data-h3go="tasks">Tasks →</button></div>${late.length ? `<p class="small" style="color:#fda4af;margin:6px 0 0">${late.length} overdue from before this week</p>` : ''}
    <div class="tk-wk">${days.map((d, i) => { const mins = by[i].reduce((a, x) => a + (x.est || 30), 0); return `<div class="${d === todayIso() ? 'today' : ''}"><small>${DOW[parseIso(d).getDay()]} ${parseIso(d).getDate()}</small><b>${by[i].length}</b><span>${by[i].length ? '~' + fmtDur(mins) : '—'}</span>${by[i].slice(0, 3).map((x) => `<em>${esc(x.title)}</em>`).join('')}</div>`; }).join('')}</div></section>`;
  (el.querySelector('.hub-head') || el.firstElementChild)?.insertAdjacentHTML('afterend', h); }); }; }
// Goals: projects show next to goals.
{ const _g = HUB.goals; if (_g) HUB.goals = (el) => { _g(el); hubSafe(() => { const L = (pjDoc().list || []).filter((p) => p.status === 'active'); if (!L.length) return; el.querySelector('.hub-head')?.insertAdjacentHTML('afterend', `<section class="card"><div class="row" style="justify-content:space-between"><h3>📁 Active projects</h3><button type="button" class="btn sm ghost" data-h3go="projects">Projects →</button></div>${L.map((p) => { const g = pjProg(p); return `<div class="pj-mini"><span>${esc(p.name)}</span><div class="pj-bar"><i style="width:${g.pct}%"></i></div><b>${g.pct}%</b></div>`; }).join('')}</section>`); }); }; }
// Today: priorities use task categories; finished tasks show in Recent activity.
{ const _c = hxCat; hxCat = (x) => { if (x.key?.startsWith('gp:')) { const t = (tkCore().tasks || []).find((y) => 'gp:' + y.id === x.key); if (t?.cat) return (TK_CATS.find((c) => c[0] === t.cat) || [0, 'Personal'])[1]; } return _c(x); }; }
{ const _a = hxActivity; hxActivity = function () { const h = _a(); const L = (tkCore().tasks || []).filter((x) => x.done && x.doneAt && x.doneAt > Date.now() - 4 * 864e5).sort((a, b) => b.doneAt - a.doneAt).slice(0, 4); if (!L.length) return h; const li = L.map((x) => `<li><span class="hx-ai2">☑️</span><div><b>${esc(x.title)}</b><small>Task done · ${isoDate(new Date(x.doneAt)) === todayIso() ? 'today' : fmtDL(isoDate(new Date(x.doneAt)))}</small></div></li>`).join(''); return h.includes('<ul class="hx-al">') ? h.replace('<ul class="hx-al">', '<ul class="hx-al">' + li) : h.replace(/<p class="small muted"[^]*?<\/p>/, `<ul class="hx-al">${li}</ul>`); }; }
{ const _k = h4KItems; h4KItems = function () { const L = _k(); L.splice(0, 0, { ic: '☑️', t: 'New task', s: 'Tasks', run: () => { go('hub', 'tasks'); setTimeout(() => tkForm(null), 60); } }, { ic: '📝', t: 'New note', s: 'Notes', run: () => { go('hub', 'notes'); setTimeout(() => ntForm(null), 60); } }, { ic: '📁', t: 'New project', s: 'Projects', run: () => { go('hub', 'projects'); setTimeout(() => pjForm(null), 60); } }); return L; }; }
// Completing from Today / Command also stamps doneAt and creates the next repeat.
{ const _m = ccMark; ccMark = function (key, kind) { if (kind === 'done' && key.startsWith('gp:')) { const C = tkCore(), x = (C.tasks || []).find((y) => 'gp:' + y.id === key); if (x && !x.done) { x.doneAt = Date.now(); if (x.recur) C.tasks.push({ ...x, id: uid('t'), done: false, doneAt: undefined, top: null, due: tkNext(x.due, x.recur), created: Date.now() }); } } return _m(key, kind); }; }
// "All tasks →" on Today goes to Tasks now.
{ const _p = hxPrio; hxPrio = function () { return _p().replace('data-h3go="command">All tasks →', 'data-h3go="tasks">All tasks →'); }; }
// ---------- events ----------
document.addEventListener('click', (e) => {
  const v = e.target.closest('[data-tkv]'); if (v) { tkView = v.dataset.tkv; return refresh(); }
  const c = e.target.closest('[data-tkc]'); if (c) { tkCat = tkCat === c.dataset.tkc ? '' : c.dataset.tkc; return refresh(); }
  const p = e.target.closest('[data-tkp]'); if (p) { tkP = tkP === p.dataset.tkp ? '' : p.dataset.tkp; return refresh(); }
  const nc = e.target.closest('[data-ntc]'); if (nc) { ntC = ntC === nc.dataset.ntc ? '' : nc.dataset.ntc; return refresh(); }
  const t = e.target.closest('[data-tk]'); if (t) { const k = t.dataset.tk;
    if (k === 'new') return tkForm(null);
    if (k === 'toggle') return tkToggle(t.dataset.key);
    if (k === 'edit') return tkForm((tkCore().tasks || []).find((y) => 'gp:' + y.id === t.dataset.key));
    if (k === 'ro') return toast('This is a Student Lens assignment. Edit it in Student Lens.');
    if (k === 'save') return tkSave(t.dataset.id);
    if (k === 'del') { const C = tkCore(); C.tasks = (C.tasks || []).filter((y) => y.id !== t.dataset.id); persist('gp-core'); hubSafe(() => closeSheet()); toast('Task deleted'); return refresh(); } }
  const j = e.target.closest('[data-pj]'); if (j) { const k = j.dataset.pj, D = pjDoc(), P = (D.list || []).find((x) => x.id === j.dataset.id);
    if (k === 'new') return pjForm(null);
    if (k === 'open') { pjOpen = pjOpen === j.dataset.id ? null : j.dataset.id; return refresh(); }
    if (k === 'edit') return pjForm(P);
    if (k === 'task') { go('hub', 'projects'); setTimeout(() => { tkForm(null); const s = document.getElementById('tk-proj'); if (s) s.value = P.id; const cs = document.getElementById('tk-cat'); if (cs) cs.value = P.cat || 'project'; }, 40); return; }
    if (k === 'save') { const v = (x) => document.getElementById(x)?.value ?? '', name = v('pj-n').trim(); if (!name) return toast('Name the project'); let p = P; if (!p) { p = { id: uid('pj'), at: Date.now(), milestones: v('pj-ms').split('\n').map((s) => s.trim()).filter(Boolean).map((title) => ({ id: uid('m'), title, done: false })) }; D.list = [...(D.list || []), p]; pjOpen = p.id; } Object.assign(p, { name, desc: v('pj-d').trim(), cat: v('pj-cat'), status: v('pj-st'), deadline: v('pj-dl') || null }); persist('hub-projects'); hubSafe(() => closeSheet()); toast('Project saved'); return refresh(); }
    if (k === 'del') { D.list = (D.list || []).filter((x) => x.id !== j.dataset.id); for (const x of tkCore().tasks || []) if (x.proj === j.dataset.id) x.proj = null; persist('hub-projects'); persist('gp-core'); hubSafe(() => closeSheet()); return refresh(); }
    if (k === 'ms') { const m = P.milestones.find((x) => x.id === j.dataset.m); m.done = !m.done; persist('hub-projects'); return refresh(); }
    if (k === 'msdel') { P.milestones = P.milestones.filter((x) => x.id !== j.dataset.m); persist('hub-projects'); return refresh(); }
    if (k === 'msadd') { const i = document.getElementById('pj-ms-' + P.id), title = i?.value.trim(); if (!title) return; P.milestones = [...(P.milestones || []), { id: uid('m'), title, done: false }]; persist('hub-projects'); return refresh(); } }
  const n = e.target.closest('[data-nt]'); if (n) { const k = n.dataset.nt, D = ntDoc();
    if (k === 'new') return ntForm(null);
    if (k === 'open') return ntForm((D.list || []).find((x) => x.id === n.dataset.id));
    if (k === 'save') { const v = (x) => document.getElementById(x)?.value ?? '', title = v('nt-t').trim(), body = v('nt-b').trim(); if (!title && !body) return toast('Write something first'); let x = (D.list || []).find((y) => y.id === n.dataset.id); if (!x) { x = { id: uid('n'), at: Date.now() }; D.list = [...(D.list || []), x]; } Object.assign(x, { title: title || body.split('\n')[0].slice(0, 60), body, cat: v('nt-c'), proj: v('nt-p') || null, goal: v('nt-g').trim() || null, pin: !!document.getElementById('nt-pin')?.checked, upd: Date.now() }); persist('hub-notes'); hubSafe(() => closeSheet()); toast('Note saved'); return refresh(); }
    if (k === 'del') { D.list = (D.list || []).filter((y) => y.id !== n.dataset.id); persist('hub-notes'); hubSafe(() => closeSheet()); return refresh(); } }
});
document.addEventListener('input', (e) => { if (e.target.id !== 'nt-q') return; ntQ = e.target.value; const p = e.target.selectionStart; refresh(); const i = document.getElementById('nt-q'); if (i) { i.focus(); i.setSelectionRange(p, p); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id?.startsWith('pj-ms-')) { e.preventDefault(); document.querySelector(`[data-pj="msadd"][data-id="${e.target.id.slice(6)}"]`)?.click(); } });
window.Ecosystem = { ...(window.Ecosystem || {}), tasks: { all: tkAll, toggle: tkToggle }, projects: pjDoc, notes: ntDoc };
