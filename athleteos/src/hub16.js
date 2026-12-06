// ===================== Hub 3.0 — personalization (Today layouts) + personal history =====================
// Today layouts (doc "hub-dash" { v, layouts: { default|school|practice|game|weekend|exam: { order, hidden, size, pinned, extra } } }):
//  · No doc / untouched default = the designed Today exactly as before. A saved layout renders Today as a module grid
//    (phone: one column; desktop: 2 columns, Half = one column, Full = both). Pinned modules go first.
//  · Context layouts switch on only when you made one for that context AND the context is true today:
//    game day (a game on the calendar), exam period (exam/test within 3 days), practice day, weekend, school day.
//  · Situational cards (launch, game day, end of day…) still appear under the grid; everything else stays in
//    "More for today".
// History (tab "history"): searchable timeline built from real records, plus events recorded going forward
// (doc "hub-history" { items, seen }) for things that don't store a date: milestones done, projects finished, goals reached.
const DZ_MODS = [['hero', 'Greeting & status', 'core'], ['metrics', 'Overview numbers', 'core'], ['brief', 'Daily briefing', 'core'], ['prio', 'Today’s priorities', 'core'], ['up', 'Upcoming', 'core'], ['phys', 'Physical (dials, food, water)', 'core'], ['act', 'Recent activity', 'core'],
  ['tell', 'Tell the Hub', 'core'], ['checks', 'Check-offs', 'core'], ['signals', 'Top signals', 'extra'], ['compare', 'This week vs last', 'extra'], ['goals', 'This week’s goals', 'extra'], ['projects', 'Active projects', 'extra'], ['notes', 'Pinned notes', 'extra'], ['habits', 'Habits', 'extra'], ['due', 'Due this week', 'extra'], ['strain', 'Strain & sleep need', 'extra']];
const DZ_CTX = [['default', 'Default', 'Every day without its own layout'], ['school', 'School day', 'Weekdays with nothing special'], ['practice', 'Practice day', 'Practice on the calendar'], ['game', 'Game day', 'A game on the calendar'], ['weekend', 'Weekend', 'Saturday and Sunday'], ['exam', 'Exam period', 'An exam or test within 3 days']];
const DZ_DEF = () => ({ order: ['hero', 'metrics', 'brief', 'prio', 'up', 'tell', 'checks', 'phys', 'act'], hidden: [], size: { hero: 'full', metrics: 'full' }, pinned: [], extra: [] });
const dzDoc = () => doc('hub-dash');
function dzContext(t = todayIso()) {
  const its = hubSafe(() => tdItems(t), []) || [], wd = parseIso(t).getDay();
  if (hubSafe(() => bdGame(t), null)) return 'game';
  if ((doc('life-school')?.items || []).some((x) => !x.done && ['exam', 'test'].includes(x.type) && x.due >= t && x.due <= shiftIso(t, 3))) return 'exam';
  if (dayDoc(t)?.practice || its.some((x) => /practice/i.test(`${x.type} ${x.title}`))) return 'practice';
  return wd === 0 || wd === 6 ? 'weekend' : 'school';
}
function dzActive() { const D = dzDoc(); if (!D?.layouts) return null; const c = dzContext(); if (D.layouts[c]) return [c, D.layouts[c]]; return D.layouts.default ? ['default', D.layouts.default] : null; }
const dzBox = (cls, h3, body) => `<section class="card dz-x ${cls}">${h3 ? `<h3>${h3}</h3>` : ''}${body}</section>`;
function dzExtra(id) {
  const t = todayIso();
  if (id === 'signals') { const S = hubSafe(() => hxSignals(), []).slice(0, 3); return dzBox('dz-signals', '🧠 Top signals', S.length ? `<ul class="hxs-l">${S.map(hxSig).join('')}</ul>` : '<p class="small muted">Nothing stands out today.</p>'); }
  if (id === 'compare') return hubSafe(() => h4Compare(), '') || dzBox('', '⚖️ This week vs last', '<p class="small muted">Not enough logged yet.</p>');
  if (id === 'goals') return hubSafe(() => swGoalsCard(), '') || dzBox('', '🎯 This week', '<p class="small muted">No week goals. Set them in the Sunday reset.</p>');
  if (id === 'projects') { const L = (pjDoc().list || []).filter((p) => p.status === 'active'); return dzBox('dz-proj', '📁 Active projects', L.length ? L.map((p) => { const g = pjProg(p); return `<div class="pj-mini"><span>${esc(p.name)}</span><div class="pj-bar"><i style="width:${g.pct}%"></i></div><b>${g.pct}%</b></div>`; }).join('') : '<p class="small muted">No active projects.</p>'); }
  if (id === 'notes') { const L = (ntDoc().list || []).filter((n) => n.pin); return dzBox('dz-notes', '📌 Pinned notes', L.length ? L.slice(0, 4).map((n) => `<button type="button" class="dz-note" data-nt="open" data-id="${n.id}"><b>${esc(n.title)}</b><span>${esc((n.body || '').slice(0, 120))}</span></button>`).join('') : '<p class="small muted">Pin a note in Notes to keep it here.</p>'); }
  if (id === 'habits') return hubSafe(() => hbCard(), '') || dzBox('', '✅ Habits', '<p class="small muted">No habits set up.</p>');
  if (id === 'due') { const L = tkAll().filter((x) => !x.done && x.due >= t && x.due <= shiftIso(t, 6)); return dzBox('dz-due', '📅 Due this week', L.length ? `<ul class="tk-l">${L.slice(0, 8).map(tkRow).join('')}</ul>` : '<p class="small muted">Nothing due this week.</p>'); }
  if (id === 'strain') { const S = hubSafe(() => h6Strain(t), null), T = hubSafe(() => h6Target(t), null), N = hubSafe(() => h6Need(t), null); return dzBox('dz-strain', '🔥 Strain & sleep need', `<div class="hx-lst"><div class="hx-ls"><small>Strain</small><b>${S ? S.strain.toFixed(1) : '—'}</b><span>${T ? `target ${T.lo}–${T.hi}` : ''}</span></div><div class="hx-ls"><small>Sleep need</small><b>${N ? N.need + ' h' : '—'}</b><span>${N ? `lights out ${fmtClock(N.bed)}` : ''}</span></div></div>`); }
  return '';
}
function dzApply(el) {
  const A = dzActive(); if (!A || (h4Night() && !h4All)) return; const [ctx, L] = A, head = el.querySelector('.hub-head'); if (!head) return; const host = head.parentElement;
  const find = { hero: '.hx-hero', metrics: '.hx-metrics', brief: '.hx-brief', prio: '.hx-prio', up: '.hx-up', phys: '.hx-phys', act: '.hx-act', tell: '.th-card', checks: '.ck-card' };
  const grid = document.createElement('div'); grid.className = 'dz-grid'; const used = new Set();
  const pinned = (L.pinned || []).filter((x) => L.order.includes(x) && x !== 'hero'), order = [...(L.order.includes('hero') ? ['hero'] : []), ...pinned, ...L.order.filter((x) => x !== 'hero' && !pinned.includes(x))];
  for (const id of order) {
    if ((L.hidden || []).includes(id)) continue; let node = find[id] ? host.querySelector(find[id]) : null;
    if (!node && id === 'up') node = Object.assign(document.createElement('div'), { innerHTML: hubSafe(() => hxUpcoming(), '') }).firstElementChild;
    if (!node && DZ_MODS.find((m) => m[0] === id)?.[2] === 'extra') node = Object.assign(document.createElement('div'), { innerHTML: dzExtra(id) }).firstElementChild;
    if (!node) continue; used.add(node); node.hidden = false; node.classList.remove('h5-off'); node.classList.add('dz-m', (L.size || {})[id] === 'full' || ['hero', 'metrics'].includes(id) && !(L.size || {})[id] ? 'dz-full' : 'dz-half'); if ((L.pinned || []).includes(id)) node.classList.add('dz-pin'); grid.appendChild(node);
  }
  for (const [id, sel] of Object.entries(find)) if (!order.includes(id) || (L.hidden || []).includes(id)) host.querySelectorAll(sel).forEach((n) => { if (!used.has(n)) n.classList.add('h5-off'); });
  const cols = host.querySelector('.h3-cols'); const rest = document.createElement('div'); rest.className = 'dz-rest';
  if (cols) { for (const col of cols.children) for (const c of [...col.children]) if (!used.has(c) && !c.classList.contains('h3-sched') && !c.classList.contains('h3-an') && !c.classList.contains('h4-cmp')) rest.appendChild(c); cols.remove(); }
  head.after(grid); grid.after(rest); for (const c of [...host.children]) if (c !== head && c !== grid && c !== rest && !c.classList.contains('h5-more') && !c.classList.contains('h5-off') && !c.hidden) rest.appendChild(c);
  if (ctx !== 'default') grid.insertAdjacentHTML('beforebegin', `<p class="dz-ctx">${DZ_CTX.find((c) => c[0] === ctx)[1]} layout · <button type="button" class="linkish" data-dz="open">Customize</button></p>`);
}
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => dzApply(el)); }; }
// ---------- editor ----------
let dzEd = null;
function dzOpen(ctx) {
  const D = dzDoc(), c = ctx || dzActive()?.[0] || 'default', L = JSON.parse(JSON.stringify(D?.layouts?.[c] || D?.layouts?.default || DZ_DEF())); dzEd = { ctx: c, L };
  (H3_DESK() ? h13Drawer : openSheet)('Customize Today', dzHtml(), () => {});
}
function dzHtml() {
  const { ctx, L } = dzEd, D = dzDoc(), now = dzContext(), has = (k) => !!D?.layouts?.[k];
  const inList = L.order.filter((x) => DZ_MODS.some((m) => m[0] === x)), extras = DZ_MODS.filter((m) => !inList.includes(m[0]));
  return `<div class="dz-ed">${hubSafe(() => h4Swatches(), '')}
    <p class="dz-lbl">Layout</p><div class="dz-ctxs">${DZ_CTX.map(([k, l, s]) => `<button type="button" class="${ctx === k ? 'on' : ''}" data-dz="ctx" data-c="${k}" title="${esc(s)}">${l}${has(k) ? ' ●' : ''}${now === k ? ' <small>today</small>' : ''}</button>`).join('')}</div>
    <p class="small muted" style="margin:6px 0 10px">${ctx === 'default' ? 'Used every day that has no layout of its own.' : `${DZ_CTX.find((c) => c[0] === ctx)[2]}. ${has(ctx) ? 'This layout is on.' : 'Not set up: saving creates it from your default layout.'}`}</p>
    <ul class="dz-list">${inList.map((id, i) => { const m = DZ_MODS.find((x) => x[0] === id), hid = L.hidden.includes(id), pin = (L.pinned || []).includes(id), sz = (L.size || {})[id] || (['hero', 'metrics'].includes(id) ? 'full' : 'half');
      return `<li class="${hid ? 'off' : ''}"><label><input type="checkbox" data-dz="show" data-id="${id}"${hid ? '' : ' checked'}> ${esc(m[1])}</label><span class="dz-ctl"><button type="button" data-dz="pin" data-id="${id}" class="${pin ? 'on' : ''}" aria-label="Pin ${esc(m[1])} to the top">📌</button><button type="button" data-dz="size" data-id="${id}" class="dz-sz" title="Width on a laptop">${sz === 'full' ? 'Full' : 'Half'}</button><button type="button" data-dz="mv" data-id="${id}" data-d="-1"${i ? '' : ' disabled'} aria-label="Move up">↑</button><button type="button" data-dz="mv" data-id="${id}" data-d="1"${i < inList.length - 1 ? '' : ' disabled'} aria-label="Move down">↓</button>${m[2] === 'extra' ? `<button type="button" data-dz="rm" data-id="${id}" aria-label="Remove">✕</button>` : ''}</span></li>`; }).join('')}</ul>
    ${extras.length ? `<p class="dz-lbl">Add a module</p><div class="dz-add">${extras.map(([k, l]) => `<button type="button" class="chip" data-dz="add" data-id="${k}">＋ ${esc(l)}</button>`).join('')}</div>` : ''}
    <div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap">${has(ctx) ? `<button type="button" class="btn sm" data-dz="reset">${ctx === 'default' ? 'Back to the designed Today' : 'Remove this layout'}</button>` : ''}<button type="button" class="btn primary" data-dz="save" style="flex:1">Save ${DZ_CTX.find((c) => c[0] === ctx)[1].toLowerCase()} layout</button></div>
    <details class="dz-old"><summary>Older options (card order, Simple view)</summary><button type="button" class="btn sm" data-dz="legacy">Open the classic Customize</button></details></div>`;
}
const dzRedraw = () => { const box = document.querySelector('.dz-ed'); if (box) box.outerHTML = dzHtml(); };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-dz]'); if (!b) return; const k = b.dataset.dz;
  if (k === 'open') return dzOpen();
  if (!dzEd) return; const L = dzEd.L, id = b.dataset.id;
  if (k === 'ctx') { const D = dzDoc(); dzEd = { ctx: b.dataset.c, L: JSON.parse(JSON.stringify(D?.layouts?.[b.dataset.c] || D?.layouts?.default || DZ_DEF())) }; return dzRedraw(); }
  if (k === 'pin') { L.pinned = (L.pinned || []).includes(id) ? L.pinned.filter((x) => x !== id) : [...(L.pinned || []), id]; return dzRedraw(); }
  if (k === 'size') { L.size = { ...(L.size || {}) }; const cur = L.size[id] || (['hero', 'metrics'].includes(id) ? 'full' : 'half'); L.size[id] = cur === 'full' ? 'half' : 'full'; return dzRedraw(); }
  if (k === 'mv') { const i = L.order.indexOf(id), j = i + Number(b.dataset.d); if (j < 0 || j >= L.order.length) return; [L.order[i], L.order[j]] = [L.order[j], L.order[i]]; return dzRedraw(); }
  if (k === 'add') { L.order.push(id); return dzRedraw(); }
  if (k === 'rm') { L.order = L.order.filter((x) => x !== id); return dzRedraw(); }
  if (k === 'save') { const D = dzDoc() || (cache['hub-dash'] = { v: 1, layouts: {} }); D.layouts = { ...(D.layouts || {}), [dzEd.ctx]: L }; if (dzEd.ctx !== 'default' && !D.layouts.default) D.layouts.default = DZ_DEF(); cache['hub-dash'] = D; persist('hub-dash'); hubSafe(() => closeSheet()); h13Close(); toast(`${DZ_CTX.find((c) => c[0] === dzEd.ctx)[1]} layout saved`); dzEd = null; return refresh(); }
  if (k === 'reset') { const D = dzDoc(); if (D?.layouts) { delete D.layouts[dzEd.ctx]; if (dzEd.ctx === 'default') D.layouts = {}; persist('hub-dash'); } hubSafe(() => closeSheet()); h13Close(); toast(dzEd.ctx === 'default' ? 'Back to the designed Today' : 'Layout removed'); dzEd = null; return refresh(); }
  if (k === 'legacy') { h13Close(); hubSafe(() => closeSheet()); setTimeout(() => r4Open(), 50); }
});
document.addEventListener('change', (e) => { const c = e.target.closest?.('[data-dz="show"]'); if (!c || !dzEd) return; const L = dzEd.L; L.hidden = c.checked ? L.hidden.filter((x) => x !== c.dataset.id) : [...L.hidden, c.dataset.id]; dzRedraw(); });
// the ⚙︎ Customize button on Today opens the new editor (classic one stays reachable inside it)
document.addEventListener('click', (e) => { if (e.target.closest('#r4-btn') && window.APP_MODE === 'hub') { e.stopImmediatePropagation(); e.preventDefault(); dzOpen(); } }, true);
{ const _k = h4KItems; h4KItems = function () { const L = _k(); L.splice(3, 0, { ic: '🧩', t: 'Customize Today layout', s: 'Today', run: () => { go('hub', 'today'); setTimeout(() => dzOpen(), 60); } }, { ic: '🕘', t: 'Open history', s: 'Insights', run: () => go('hub', 'history') }); return L; }; }

// ---------- personal history ----------
SUBS.hub.push(['history', 'History']); H3_I.history = '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>';
{ const g = H3_GROUPS.find((x) => x[0] === 'Insights'); if (g) g[1].push('history'); } H5_PARENT.history = 'insights'; H5_SPACES.insights.kids.push('history');
const hsDoc = () => doc('hub-history') || (cache['hub-history'] = { v: 1, items: [], seen: null });
function hsScan() { // record dated events for things that don't store a date, the first time we see them change
  const D = hsDoc(), cur = { ms: {}, pj: {}, gl: {} };
  for (const p of pjDoc().list || []) { cur.pj[p.id] = p.status; for (const m of p.milestones || []) if (m.done) cur.ms[m.id] = `${p.name}: ${m.title}`; }
  for (const g of hubSafe(() => goals(), []) || []) if (hubSafe(() => goalState(g).reached, false)) cur.gl[g.id || g.title] = g.title;
  if (!D.seen) { D.seen = cur; persist('hub-history'); return; }
  const add = (kind, title, sub) => D.items.push({ id: uid('hs'), at: Date.now(), kind, title, sub }); let ch = false;
  for (const [id, t] of Object.entries(cur.ms)) if (!D.seen.ms?.[id]) { add('milestone', 'Milestone done', t); ch = true; }
  for (const [id, st] of Object.entries(cur.pj)) if (st === 'done' && D.seen.pj?.[id] !== 'done') { add('project', 'Project finished', (pjDoc().list || []).find((p) => p.id === id)?.name || ''); ch = true; }
  for (const [id, t] of Object.entries(cur.gl)) if (!D.seen.gl?.[id]) { add('goal', 'Goal reached', t); ch = true; }
  if (ch || JSON.stringify(D.seen) !== JSON.stringify(cur)) { D.seen = cur; D.items = D.items.slice(-500); persist('hub-history'); }
}
const HS_CAT = [['tasks', '☑️ Tasks'], ['projects', '📁 Projects & goals'], ['training', '🏀 Training'], ['academic', '📚 Academic'], ['decisions', '⚖️ Decisions'], ['reviews', '📊 Reviews & wins']];
function hsAll() {
  const out = [], ms = (d) => new Date(d + 'T12:00:00').getTime(), push = (at, cat, ic, title, sub) => out.push({ at, cat, ic, title, sub: sub || '' });
  for (const x of tkCore().tasks || []) if (x.done && x.doneAt) push(x.doneAt, 'tasks', '☑️', `Finished “${x.title}”`, TK_CATS.find((c) => c[0] === tkCatOf(x))?.[1]);
  for (const p of pjDoc().list || []) if (p.at) push(p.at, 'projects', '📁', `Started project “${p.name}”`, p.desc);
  for (const h of hsDoc().items || []) push(h.at, h.kind === 'milestone' || h.kind === 'project' || h.kind === 'goal' ? 'projects' : 'tasks', { milestone: '🏁', project: '🎉', goal: '🎯' }[h.kind] || '•', h.title, h.sub);
  for (const n of ntDoc().list || []) if (n.cat === 'decision') push(n.at, 'decisions', '⚖️', `Decision: ${n.title}`, (n.body || '').slice(0, 140));
  const best = {}; for (const r of [...(doc('aos-tests')?.results || [])].sort((a, b) => a.date.localeCompare(b.date))) { const t = hubSafe(() => testById(r.test), null); if (!t) continue; const prev = best[r.test]; const isPR = prev == null || (t.better === 'lower' ? r.value < prev : r.value > prev); if (isPR) { best[r.test] = r.value; push(ms(r.date), 'training', '🏆', `${prev == null ? 'First' : 'New record'}: ${t.name} ${hubSafe(() => fmtVal(t, r.value), r.value)}`, prev == null ? '' : `previous ${hubSafe(() => fmtVal(t, prev), prev)}`); } }
  for (const g of doc('aos-games')?.games || []) push(ms(g.date), 'training', '🏀', `Game ${g.opp ? 'vs ' + g.opp : ''}`, [g.pts != null ? `${g.pts} pts` : '', g.ast != null ? `${g.ast} ast` : '', g.reb != null ? `${g.reb} reb` : ''].filter(Boolean).join(' · '));
  const big = []; for (const k of hubSafe(() => allDayKeys(), []) || []) for (const w of dayDoc(k)?.exercise || []) if (w.btc && (w.btc.makes || 0) >= 200) big.push([k, w]); for (const [k, w] of big) push(ms(k), 'training', '🎯', `${w.btc.makes} makes in one session`, `${w.name || 'Training Center'} · ${w.btc.attempts ? Math.round(w.btc.makes / w.btc.attempts * 100) + '%' : ''}`);
  const S = doc('life-school'); for (const g of S?.grades || []) if (g.max && g.score / g.max >= 0.9 && g.date) push(ms(g.date), 'academic', '📚', `${Math.round(g.score / g.max * 100)}% on ${g.title}`, hubSafe(() => scClass(g.cls)?.name, ''));
  for (const [mon, R] of Object.entries(doc('hub-reviews')?.weeks || {})) push(R.at || ms(mon), 'reviews', '📊', `Weekly review · week of ${fmtD(mon)}`, R.summary || '');
  for (const w of hubSafe(() => h2Wins(), []) || []) push(ms(w.week), 'reviews', '🏆', `Win: ${w.text}`, `week of ${fmtD(w.week)}`);
  return out.filter((x) => x.at).sort((a, b) => b.at - a.at);
}
let hsQ = '', hsC = '', hsR = 90;
HUB.history = (el) => {
  hubSafe(() => hsScan()); const q = hsQ.trim().toLowerCase(), since = hsR ? Date.now() - hsR * 864e5 : 0;
  const L = hsAll().filter((x) => x.at >= since && (!hsC || x.cat === hsC) && (!q || `${x.title} ${x.sub}`.toLowerCase().includes(q))), by = {};
  for (const x of L) { const d = new Date(x.at), k = `${MON[d.getMonth()]} ${d.getFullYear()}`; (by[k] = by[k] || []).push(x); }
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">📊 INSIGHTS</p><h1>History</h1><p class="hub-sum">Your milestones, records, decisions and reviews over time.</p></section>
    <div class="ad-bar"><label class="ad-search">${h3Ico('search')}<input id="hs-q" type="search" placeholder="Search your history" value="${esc(hsQ)}" aria-label="Search history"></label><div class="tk-views">${[[30, '30 d'], [90, '90 d'], [365, '1 yr'], [0, 'All']].map(([n, l]) => `<button type="button" class="${hsR === n ? 'on' : ''}" data-hsr="${n}">${l}</button>`).join('')}</div></div>
    <div class="tk-f">${HS_CAT.map(([k, l]) => `<button type="button" class="chip${hsC === k ? ' on' : ''}" data-hsc="${k}">${l}</button>`).join('')}</div>
    ${L.length ? Object.entries(by).map(([m, xs]) => `<section class="card hs-m"><h3>${m} <small>${xs.length}</small></h3><ol class="hs-l">${xs.map((x) => `<li class="c-${x.cat}"><span class="hs-ic">${x.ic}</span><div><b>${esc(x.title)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</div><time>${fmtD(isoDate(new Date(x.at)))}</time></li>`).join('')}</ol></section>`).join('') : `<section class="card"><div class="hx-empty"><b>${q || hsC ? 'Nothing matches' : 'No history in this range yet'}</b><span>Finished tasks, records, games, decisions (Notes → Decision), reviews and wins appear here.</span></div></section>`}
    <p class="tiny muted" style="margin:8px 2px 16px">Milestones, finished projects and reached goals are recorded from today on, when the Hub sees them change.</p>`;
};
document.addEventListener('click', (e) => { const c = e.target.closest('[data-hsc]'); if (c) { hsC = hsC === c.dataset.hsc ? '' : c.dataset.hsc; return refresh(); } const r = e.target.closest('[data-hsr]'); if (r) { hsR = Number(r.dataset.hsr); return refresh(); } });
document.addEventListener('input', (e) => { if (e.target.id !== 'hs-q') return; hsQ = e.target.value; const p = e.target.selectionStart; refresh(); const i = document.getElementById('hs-q'); if (i) { i.focus(); i.setSelectionRange(p, p); } });
{ const _r = render; render = function () { _r(); if (window.APP_MODE === 'hub' && (typeof dbReady === 'undefined' || dbReady || !window.claude?.use)) hubSafe(() => hsScan()); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), layout: { context: dzContext, active: dzActive, open: dzOpen }, history: { all: hsAll } };
