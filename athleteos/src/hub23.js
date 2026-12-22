// ===================== Hub navigation: one tree, two taps to anything =====================
// Sections → pages. The same tree drives: the section bar at the top of every Hub page (tap a section to open its
// pages as buttons, each with a live status line), the row of sibling pages under it, the desktop sidebar, the phone
// bottom bar and the More sheet. Any Hub page not listed in a section is added to "More" automatically, so nothing
// gets lost when new pages are added.
const NV_SEC = [
  ['today', 'Today', '☀️', ['today', 'activity']],
  ['life', 'Life', '🧭', ['life', 'body', 'game', 'season', 'records']],
  ['plan', 'Plan', '🗓️', ['planner', 'tasks', 'weekplan', 'calendar', 'week', 'command', 'projects', 'notes', 'goals', 'inbox']],
  ['habits', 'Habits', '✅', ['habits']],
  ['jarvis', 'Directors', '🧠', ['directors', 'jbrief', 'jrecs', 'dxassign', 'jprojects', 'meetings', 'decisions', 'jintel', 'jactivity', 'jdirs', 'create']],
  ['insights', 'Insights', '📊', ['insights', 'review', 'graphs', 'report', 'timeline', 'history', 'ecosystem', 'ask']],
  ['more', 'More', '⋯', ['automations', 'apps', 'widget']],
];
const NV_LBL = { today: 'Today', life: 'Life overview', insights: 'Insights overview', planner: 'Day Planner', plan: 'Plan space', weekplan: 'Plan week', week: 'Week', command: 'Deadlines', directors: 'Command center', jbrief: 'Daily briefing', jdirs: 'Director team', create: 'New director', ask: 'Ask & intelligence', ecosystem: 'Cross-app' };
let nvOpen = null;
const NV_TAB = { planner: 'Plan', directors: 'Directors', habits: 'Habits', today: 'Today' };
function nvTree() { const keys = SUBS.hub.map((s) => s[0]), have = new Set(keys), used = new Set(NV_SEC.flatMap((s) => s[3])); return NV_SEC.map(([k, l, ic, ps]) => [k, l, ic, [...ps.filter((p) => have.has(p)), ...(k === 'more' ? keys.filter((p) => !used.has(p)) : [])]]).filter((s) => s[3].length); }
const nvSecOf = (p) => (nvTree().find((s) => s[3].includes(p)) || [null])[0];
const nvLbl = (p) => NV_LBL[p] || h3Label(p);
const nvN = (v, s) => (v ? `${v} ${s}` : '');
function nvInfo(p) {
  const t = todayIso(), A = doc('aos-directors') || {}, recs = (A.recs || []).filter((r) => r.status === 'new' || r.status === 'reviewed');
  const f = {
    today: () => fmtDL(t), activity: () => nvN(hubSafe(() => acUnread(), 0), 'new'), inbox: () => { const n = (doc('hub-capture')?.items || []).filter((x) => x.status === 'inbox').length; return n ? `${n} to sort` : 'Empty'; },
    body: () => { const r = hpReady(t); return r != null ? `Readiness ${r}` : 'No check-in yet'; }, game: () => { for (let i = 0; i < 14; i++) { const g = bdGame(shiftIso(t, i)); if (g) return `${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DOW[parseIso(shiftIso(t, i)).getDay()]}${g.opp ? ' vs ' + g.opp : ''}`; } return 'No game soon'; },
    planner: () => { const i = Ecosystem.planner?.issues(t), n = i ? i.missed.length + i.conflicts.length : 0; return n ? `${n} to replan` : `${(doc('gp-d-' + t)?.blocks || []).length} blocks today`; },
    tasks: () => { const L = tkAll().filter((x) => !x.done && x.due && x.due <= t); return L.length ? `${L.length} due or late` : 'Nothing due'; },
    weekplan: () => 'Lay out the week', calendar: () => nvN((hubSafe(() => itemsOn(t), []) || []).length, 'today') || 'Free day',
    week: () => { const G = doc('hub-weekgoals')?.weeks?.[mondayOf(t)] || []; return G.length ? `${G.filter((g) => g.done).length}/${G.length} week goals` : 'No week goals'; },
    projects: () => { const L = (pjDoc().list || []).filter((p) => p.status === 'active'), r = L.filter((p) => ['risk', 'stalled'].includes(hubSafe(() => pwHealth(p).k, ''))).length; return L.length ? `${L.length} active${r ? ` · ${r} need attention` : ''}` : 'None yet'; },
    notes: () => nvN((ntDoc().list || []).length, 'notes'), goals: () => nvN((doc('aos-goals')?.goals || []).filter((g) => !g.done).length, 'active'),
    habits: () => { const H = doc('hub-habits'), L = (H?.list || []).filter((h) => !h.auto); return L.length ? `${L.filter((h) => H.log?.[t]?.[h.id]).length}/${L.length} today` : 'Set up habits'; },
    directors: () => recs.length ? `${recs.length} insights waiting` : 'All caught up', jbrief: () => A.briefs?.[t]?.reviewed ? 'Reviewed ✓' : 'Ready', jrecs: () => nvN(recs.length, 'open'),
    dxassign: () => nvN((A.proposals || []).filter((p) => p.state === 'new').length, 'to approve'), decisions: () => nvN((A.approvals || []).filter((a) => a.status === 'pending').length, 'pending'),
    jprojects: () => nvN((pjDoc().list || []).filter((p) => p.status === 'active').length, 'active'),
    review: () => (doc('hub-reviews')?.weeks?.[mondayOf(t)]?.done ? 'Done this week ✓' : 'Not done yet'),
  }[p]; return f ? hubSafe(f, '') || '' : '';
}
function nvBar() {
  const a = h3Active(), cur = nvSecOf(a), T = nvTree(), S = T.find((s) => s[0] === cur), P = nvOpen && T.find((s) => s[0] === nvOpen);
  const dot = (k) => { if (k === 'habits') { const i = nvInfo('habits'), m = i.match(/^(\d+)\/(\d+)/); return m && m[1] !== m[2] ? `<i>${m[2] - m[1]}</i>` : ''; } if (k === 'jarvis') { const n = ((doc('aos-directors')?.recs) || []).filter((r) => r.status === 'new').length; return n ? `<i>${n}</i>` : ''; } if (k === 'plan') { const n = (doc('hub-capture')?.items || []).filter((x) => x.status === 'inbox').length; return n ? `<i>${n}</i>` : ''; } return ''; };
  return `<div class="nv" data-nvsec="${cur || ''}"><nav class="nv-sec" aria-label="Sections">${T.map(([k, l, ic, ps]) => `<button type="button" class="${cur === k ? 'cur' : ''}${nvOpen === k ? ' open' : ''}" data-nv="${ps.length > 1 && k !== 'habits' ? 'sec' : 'go'}" data-k="${k}" data-p="${ps[0]}" aria-expanded="${nvOpen === k}"><span aria-hidden="true">${ic}</span>${esc(l)}${dot(k)}</button>`).join('')}</nav>
    ${P ? `<div class="nv-panel"><div class="nv-ph"><b>${P[2]} ${esc(P[1])}</b><button type="button" class="nv-x" data-nv="close" aria-label="Close">✕</button></div><div class="nv-tiles">${P[3].map((p) => `<button type="button" class="nv-t${a === p ? ' on' : ''}" data-h3go="${p}">${h3Ico(p)}<span><b>${esc(nvLbl(p))}</b><small>${esc(nvInfo(p))}</small></span></button>`).join('')}</div></div>` : ''}
    ${S && S[3].length > 1 && !P ? `<nav class="nv-sub" aria-label="${esc(S[1])} pages">${S[3].map((p) => `<button type="button" class="${a === p ? 'on' : ''}" data-h3go="${p}">${esc(nvLbl(p))}</button>`).join('')}</nav>` : ''}</div>`;
}
function nvMount() {
  // The Hub 2.0 shell has its own app header + rail; the old section bar would be built and then removed, so skip it.
  if (typeof happOn !== 'undefined' && happOn && window.APP_MODE === 'hub') return;
  if (window.APP_MODE !== 'hub' || state.view !== 'hub') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb) return;
  vb.querySelector(':scope > .nv')?.remove(); vb.insertAdjacentHTML('afterbegin', nvBar());
  vb.querySelectorAll('.h5-crumb').forEach((x) => x.remove()); const act = h3Active(); document.querySelectorAll('.h3-side .h3-nv.in, .h3-side .h3-nv.on').forEach((x) => { if (x.dataset.h3go !== act) x.classList.remove('on', 'in'); });
  const sub = vb.querySelector('.nv-sub .on'); if (sub && nvMount.__last !== act) { nvMount.__last = act; const n = sub.parentElement; n.scrollLeft = sub.offsetLeft - (n.clientWidth - sub.offsetWidth) / 2; } // center the active tab only when the page changes (no forced layout every render)
  const cur = nvSecOf(h3Active()); document.querySelectorAll('.h3-tab [data-h3go]').forEach((b) => b.classList.toggle('on', nvSecOf(b.dataset.h3go) === cur && cur !== 'more'));
  document.querySelectorAll('.h3-tab [data-h3go]').forEach((b) => { const sp = b.querySelector('span'); if (sp && NV_TAB[b.dataset.h3go]) sp.textContent = NV_TAB[b.dataset.h3go]; });
  const mb = document.querySelector('.h3-tab [data-h3="more"]'); if (mb) mb.classList.toggle('on', !['today', 'plan', 'habits', 'jarvis'].includes(cur));
}
{ const _r = render; render = function () { _r(); hubSafe(() => nvMount()); }; }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nv]'); if (b) { const k = b.dataset.nv;
    if (k === 'close') { nvOpen = null; return hubSafe(() => nvMount()); }
    if (k === 'go') { nvOpen = null; return go('hub', b.dataset.p); }
    if (k === 'sec') { nvOpen = nvOpen === b.dataset.k ? null : b.dataset.k; return hubSafe(() => nvMount()); } }
  const g = e.target.closest('[data-h3go]'); if (g) { nvOpen = null; if (nvSecOf(g.dataset.h3go) === 'jarvis') hubSafe(() => Ecosystem.jprojects?.reset()); }
}, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nvOpen) { nvOpen = null; hubSafe(() => nvMount()); } });
// one tree for the sidebar, bottom bar and More sheet (after every module has registered its pages)
queueMicrotask(() => hubSafe(() => {
  const T = nvTree(); H3_GROUPS.length = 0; for (const [, l, , ps] of T) H3_GROUPS.push([l, ps]);
  H3_MOBILE.length = 0; H3_MOBILE.push('today', 'planner', 'habits', 'directors');
  for (const [p, l] of Object.entries(NV_LBL)) { const s = SUBS.hub.find((x) => x[0] === p); if (s && p !== 'today') s[1] = l; }
  h3More = function () { const T2 = nvTree(), apps = (typeof AP_LIST !== 'undefined' ? AP_LIST : []).filter((x) => /\.html/.test(x.href));
    openSheet('Everything', `<button type="button" class="h4-kbtn wide" data-h4="k" data-close>${h3Ico('search')}<span>Search or do anything…</span></button>
      ${T2.map(([, l, ic, ps]) => `<p class="h3-sec">${ic} ${esc(l)}</p><div class="nv-tiles">${ps.map((p) => `<button type="button" class="nv-t" data-h3go="${p}" data-close>${h3Ico(p)}<span><b>${esc(nvLbl(p))}</b><small>${esc(nvInfo(p))}</small></span></button>`).join('')}</div>`).join('')}
      <p class="h3-sec">Apps</p><div class="h3-more">${apps.map((x) => `<a href="${x.href}" data-ml><span class="h3-em">${x.emoji}</span><span>${esc(EV_APPS[x.id]?.name || x.short)}</span></a>`).join('')}</div>`, () => {}); };
}));
window.Ecosystem = { ...(window.Ecosystem || {}), nav: { tree: nvTree, sectionOf: nvSecOf, info: nvInfo } };
