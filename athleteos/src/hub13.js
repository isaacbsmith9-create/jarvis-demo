// ===================== Hub 2.0 — Phase 5: desktop command center =====================
// Laptop/desktop (≥1100 px) only; the phone keeps its layouts. Same data and functions as everywhere else.
//  · Side panel: task, project and note editors open in a right-hand panel instead of a bottom sheet, so the list
//    stays visible. Priorities on Today open their task there too.
//  · Tasks: List / Board toggle. Board columns Overdue · Today · This week · Later · No date · Done; drag a Gameplan
//    task to reschedule it (Today = today, This week = tomorrow, Later = in 8 days, No date = clears it) or to Done.
//  · Projects: List / Board (Active · Paused · Done); drag to change status; click a card to open it.
//  · Calendar week view: "Due this week" strip under it. Insights: charts get hover values; 3 charts per row on wide
//    screens.
let h13Route = false, tkMode = 'list', pjMode = 'board';
// ---------- side panel ----------
function h13Drawer(title, html, mount) {
  let d = document.querySelector('.h13-drawer'); if (!d) { d = document.createElement('aside'); d.className = 'h13-drawer'; d.setAttribute('aria-label', 'Details'); document.body.appendChild(d); }
  d.innerHTML = `<div class="h13-dh"><h3>${esc(title)}</h3><button type="button" class="icon-btn" data-h13="close" aria-label="Close panel">✕</button></div><div class="h13-db">${html}</div>`;
  document.documentElement.classList.add('h13-open'); hubSafe(() => mount?.(d));
}
function h13Close() { document.querySelector('.h13-drawer')?.remove(); document.documentElement.classList.remove('h13-open'); }
{ const _o = openSheet; openSheet = function (title, html, mount) { if (h13Route) return h13Drawer(title, html, mount); return _o.apply(this, arguments); }; }
const h13Side = (fn) => function (...a) { if (!H3_DESK()) return fn.apply(this, a); h13Route = true; try { return fn.apply(this, a); } finally { h13Route = false; } };
tkForm = h13Side(tkForm); pjForm = h13Side(pjForm); ntForm = h13Side(ntForm);
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-h13="close"]')) return h13Close();
  const b = e.target.closest('.h13-drawer [data-tk="save"], .h13-drawer [data-tk="del"], .h13-drawer [data-pj="save"], .h13-drawer [data-pj="del"], .h13-drawer [data-nt="save"], .h13-drawer [data-nt="del"]');
  if (b) setTimeout(() => { const need = document.querySelector('.h13-drawer #tk-t, .h13-drawer #pj-n'); if (!need || need.value.trim() || /del/.test(b.dataset.tk || b.dataset.pj || b.dataset.nt)) h13Close(); }, 0);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.querySelector('.h13-drawer') && !document.querySelector('.h4-k')) h13Close(); });
window.addEventListener('resize', () => { if (!H3_DESK()) h13Close(); });
// Today: click a priority to open the task in the side panel (Gameplan tasks).
{ const _p = hxPrio; hxPrio = function () { return _p().replace(/<div class="hx-pm"><b>/g, '<div class="hx-pm"><b class="hx-open">'); }; }
document.addEventListener('click', (e) => {
  const t = e.target.closest('.hx-prio .hx-pm'); if (!t) return; const key = t.closest('li')?.querySelector('[data-hxdone]')?.dataset.hxdone || '';
  if (key.startsWith('gp:')) { const x = (tkCore().tasks || []).find((y) => 'gp:' + y.id === key); if (x) tkForm(x); } else if (key.startsWith('sl:')) toast('Student Lens assignment: edit it in Student Lens');
});
// ---------- Tasks board ----------
const TB_COLS = [['overdue', 'Overdue', '#fb7185'], ['today', 'Today', '#fbbf24'], ['week', 'This week', '#4f7dff'], ['later', 'Later', '#8b5cf6'], ['nodate', 'No date', '#8993b2'], ['done', 'Done', '#14b8a6']];
function tbCol(x) { const t = todayIso(); if (x.done) return 'done'; if (!x.due) return x.top ? 'today' : 'nodate'; if (x.due < t) return 'overdue'; if (x.due === t || x.top) return 'today'; return x.due <= shiftIso(t, 7) ? 'week' : 'later'; }
function tbHtml() {
  const L = tkAll().filter((x) => (!tkCat || x.cat === tkCat) && (!tkP || x.pri === tkP)), wk = Date.now() - 7 * 864e5;
  return `<div class="tb">${TB_COLS.map(([k, l, c]) => { const xs = L.filter((x) => tbCol(x) === k && (k !== 'done' || (x.doneAt || 0) > wk)).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
    return `<section class="tb-col" data-tbcol="${k}" style="--tc:${c}"><h4><i></i>${l}<small>${xs.length}</small></h4><div class="tb-list">${xs.map((x) => { const cc = TK_CATS.find((y) => y[0] === x.cat) || TK_CATS[4]; return `<article class="tb-card p-${x.pri}" ${x.ro ? '' : `draggable="true" data-tbkey="${esc(x.key)}"`} style="--cc:${cc[2]}"><button type="button" class="tb-open" data-tk="${x.ro ? 'ro' : 'edit'}" data-key="${esc(x.key)}"><b>${esc(x.title)}</b><small><span class="tk-c">${cc[1]}</span>${x.due ? ` · ${tkDueTxt(x)}` : ''}${x.est ? ` · ~${x.est}m` : ''}${x.ro ? ' · Student Lens' : ''}</small></button><button type="button" class="hx-ck${x.done ? ' on' : ''}" data-tk="toggle" data-key="${esc(x.key)}" aria-label="Toggle done"></button></article>`; }).join('') || '<p class="tb-empty">Drop here</p>'}</div></section>`; }).join('')}</div>`;
}
function tbDrop(key, col) {
  if (!key.startsWith('gp:')) return; const C = tkCore(), x = (C.tasks || []).find((y) => 'gp:' + y.id === key); if (!x) return; const t = todayIso();
  if (col === 'done') { if (!x.done) return tkToggle(key); return; }
  if (x.done) { x.done = false; delete x.doneAt; }
  if (col === 'today') x.due = t; else if (col === 'week') x.due = shiftIso(t, 1); else if (col === 'later') x.due = shiftIso(t, 8); else if (col === 'nodate') { x.due = ''; if (x.top === t) x.top = null; } else return;
  persist('gp-core'); hubSafe(() => saveBrief()); toast(col === 'nodate' ? 'Date cleared' : `Moved to ${fmtDL(x.due)}`); refresh();
}
{ const _t = HUB.tasks; HUB.tasks = (el) => { _t(el); hubSafe(() => {
  const top = el.querySelector('.tk-top'); if (!top || !H3_DESK()) return;
  top.querySelector('[data-tk="new"]')?.insertAdjacentHTML('beforebegin', `<div class="tk-views tb-mode"><button type="button" class="${tkMode === 'list' ? 'on' : ''}" data-tbm="list">List</button><button type="button" class="${tkMode === 'board' ? 'on' : ''}" data-tbm="board">Board</button></div>`);
  if (tkMode === 'board') { top.querySelector('.tk-views:not(.tb-mode)')?.remove(); el.querySelector('.tk-card')?.replaceWith(Object.assign(document.createElement('div'), { innerHTML: tbHtml() }).firstElementChild); }
}); }; }
// ---------- Projects board ----------
function pbHtml() {
  const L = pjDoc().list || [];
  return `<div class="tb pb">${PJ_ST.map(([k, l]) => { const xs = L.filter((p) => (p.status || 'active') === k), c = { active: '#4f7dff', paused: '#fbbf24', done: '#14b8a6' }[k];
    return `<section class="tb-col" data-pbcol="${k}" style="--tc:${c}"><h4><i></i>${l}<small>${xs.length}</small></h4><div class="tb-list">${xs.map((p) => { const g = pjProg(p), dl = p.deadline ? daysBetween(todayIso(), p.deadline) : null, cc = TK_CATS.find((y) => y[0] === p.cat)?.[2] || '#6366f1';
      return `<article class="tb-card pb-card" draggable="true" data-pbid="${p.id}" style="--cc:${cc};--pc:${cc}"><button type="button" class="tb-open" data-pj="openlist" data-id="${p.id}"><b>${esc(p.name)}</b><small>${(p.milestones || []).filter((m) => m.done).length}/${(p.milestones || []).length} milestones · ${g.tasks.length} tasks${dl != null ? ` · ${dl < 0 ? `${-dl}d late` : `${dl}d left`}` : ''}</small><div class="pj-bar"><i style="width:${g.pct}%"></i></div></button><span class="pb-pct">${g.pct}%</span></article>`; }).join('') || '<p class="tb-empty">Drop here</p>'}</div></section>`; }).join('')}</div>`;
}
{ const _p = HUB.projects; HUB.projects = (el) => { _p(el); hubSafe(() => {
  const top = el.querySelector('.tk-top'); if (!top || !H3_DESK() || !(pjDoc().list || []).length) return;
  top.querySelector('[data-pj="new"]')?.insertAdjacentHTML('beforebegin', `<div class="tk-views tb-mode"><button type="button" class="${pjMode === 'list' ? 'on' : ''}" data-pbm="list">List</button><button type="button" class="${pjMode === 'board' ? 'on' : ''}" data-pbm="board">Board</button></div>`);
  if (pjMode === 'board') el.querySelector('.pj-grid')?.replaceWith(Object.assign(document.createElement('div'), { innerHTML: pbHtml() }).firstElementChild);
}); }; }
// ---------- drag & drop (shared) ----------
let h13Drag = null;
document.addEventListener('dragstart', (e) => { const c = e.target.closest?.('[data-tbkey], [data-pbid]'); if (!c) return; h13Drag = c.dataset.tbkey ? { k: 'task', id: c.dataset.tbkey } : { k: 'proj', id: c.dataset.pbid }; c.classList.add('dragging'); try { e.dataTransfer.setData('text/plain', h13Drag.id); e.dataTransfer.effectAllowed = 'move'; } catch {} });
document.addEventListener('dragend', (e) => { e.target.closest?.('.tb-card')?.classList.remove('dragging'); document.querySelectorAll('.tb-col.over').forEach((x) => x.classList.remove('over')); });
document.addEventListener('dragover', (e) => { const col = e.target.closest?.('[data-tbcol], [data-pbcol]'); if (!col || !h13Drag) return; if (col.dataset.tbcol === 'overdue') return; e.preventDefault(); document.querySelectorAll('.tb-col.over').forEach((x) => x !== col && x.classList.remove('over')); col.classList.add('over'); });
document.addEventListener('drop', (e) => {
  const col = e.target.closest?.('[data-tbcol], [data-pbcol]'); if (!col || !h13Drag) return; e.preventDefault(); const D = h13Drag; h13Drag = null; col.classList.remove('over');
  if (D.k === 'task' && col.dataset.tbcol) return tbDrop(D.id, col.dataset.tbcol);
  if (D.k === 'proj' && col.dataset.pbcol) { const p = (pjDoc().list || []).find((x) => x.id === D.id); if (p && p.status !== col.dataset.pbcol) { p.status = col.dataset.pbcol; persist('hub-projects'); toast(`${p.name}: ${PJ_ST.find((s) => s[0] === p.status)[1]}`); refresh(); } }
});
document.addEventListener('click', (e) => {
  const m = e.target.closest('[data-tbm]'); if (m) { tkMode = m.dataset.tbm; return refresh(); }
  const pm = e.target.closest('[data-pbm]'); if (pm) { pjMode = pm.dataset.pbm; return refresh(); }
  const o = e.target.closest('[data-pj="openlist"]'); if (o) { pjMode = 'list'; pjOpen = o.dataset.id; refresh(); setTimeout(() => document.querySelector(`[data-pj="open"][data-id="${o.dataset.id}"]`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); }
});
// ---------- Calendar week view: what's due ----------
{ const _c = HUB.calendar; HUB.calendar = (el) => { _c(el); hubSafe(() => {
  if (typeof hcView === 'undefined' || hcView !== 'week') return; const m = mondayOf(hcD()), days = Array.from({ length: 7 }, (_, i) => shiftIso(m, i)), L = tkAll().filter((x) => !x.done && x.due >= m && x.due <= days[6]);
  if (!L.length) return; (el.querySelector('#vbody') || el).insertAdjacentHTML('beforeend', `<section class="card h13-due"><div class="row" style="justify-content:space-between"><h3>Due this week</h3><button type="button" class="btn sm ghost" data-h3go="tasks">Tasks →</button></div><div class="h13-dw">${days.map((d) => { const xs = L.filter((x) => x.due === d); return `<div class="${d === todayIso() ? 'today' : ''}"><small>${DOW[parseIso(d).getDay()]} ${parseIso(d).getDate()}</small>${xs.map((x) => `<button type="button" class="h13-dt p-${x.pri}" data-tk="${x.ro ? 'ro' : 'edit'}" data-key="${esc(x.key)}">${esc(x.title)}</button>`).join('') || '<span>—</span>'}</div>`; }).join('')}</div></section>`); }); }; }
// ---------- Insights: hover values on every panel chart ----------
{ const _ip = inPanel; inPanel = function (title, sub, body, cls) { return _ip(title, sub, `<div class="chart">${body}</div>`, cls); }; }
// Entrance animation only when you open a screen, never on a refresh after a tap (no flicker).
let hxEnter = true;
{ const _g = go; go = function (...a) { hxEnter = true; return _g.apply(this, a); }; }
window.addEventListener('hashchange', () => { hxEnter = true; }, true);
{ const _r = render; render = function () { _r(); const vb = document.querySelector('#view-hub #vbody'); if (vb && hxEnter) vb.classList.add('hx-enter'); hxEnter = false; }; }
// A project you just created opens expanded in the list (milestones visible); the board is one tap away.
document.addEventListener('click', (e) => { const b = e.target.closest('[data-pj="save"]'); if (b && !b.dataset.id) pjMode = 'list'; }, true);
