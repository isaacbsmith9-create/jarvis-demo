// ===== hub86: inside each group, the boxes ARE the original apps (sub-apps), each in its own colour; BDC is its own app =====
const gs_sub = (P, groups) => { const used = new Set(), out = groups.map(([id, n, ic, L]) => { const k = L.filter((p) => P.includes(p)); k.forEach((p) => used.add(p)); return { id, n, ic, k }; }).filter((x) => x.k.length); return [...out, ...P.filter((p) => !used.has(p))]; };
const PART_SUB = {
  life: (P) => gs_sub(P, [['today', 'Today', 'today', ['today', 'nightly', 'routines', 'life']], ['sched', 'Schedule', 'calendar', ['planner', 'calendar', 'weekplan', 'week']], ['todo', 'Tasks', 'tasks', ['tasks', 'inbox', 'command', 'decide']]]),
  intel: (P) => gs_sub(P, [['wk', 'Weekly & monthly', 'review', ['scorecard', 'review', 'report']], ['pat', 'Patterns', 'intel', ['lifeint', 'xapp', 'insights', 'lifeintel', 'graphs']], ['hist', 'History', 'calendar', ['history', 'timeline', 'lifeline']]]),
  recovery: (P) => gs_sub(P, [['sleep', 'Sleep', 'recovery', ['rsleep', 'rplan']]]),
};
const PART_STAT = {
  btc: (D) => `${D.big} ${D.unit} this week`, iq: (D) => `${D.tiles[2][1]} IQ reps this week`,
  recovery: (D) => (D.big === '—' ? 'Check in to see recovery' : `${D.big} recovery today`), athlete: (D) => `${D.tiles[3][1]} training days this week`, macro: (D) => (D.tiles[2][1] === '—' ? 'Log a meal' : `${D.tiles[2][1]} kcal left today`),
  student: () => 'Classes, grades, assignments', learn: (D) => `${D.tiles[1][1]} lessons in 30 days`, brain: () => { const n = hubSafe(() => (doc('hub-brain')?.items || []).length, 0) + hubSafe(() => (ntDoc().list || []).length, 0); return n ? `${n} notes saved` : 'Capture your first note'; },
  life: () => { const T = hubSafe(() => thrDay(todayIso()), []) || []; return T.length ? `${T.filter((x) => x.done).length}/${T.length} of your 3 things` : 'Planner, tasks, check-in'; }, time: () => { const A = hubSafe(() => tmBy(tmDay(todayIso())), {}) || {}, m = Object.values(A).reduce((a, b) => a + b, 0); return m ? `${Math.floor(m / 60)}h ${m % 60}m tracked today` : 'Start a timer'; },
  mind: () => 'Focus, mindset, reflection', y365: () => 'Your year, one day at a time',
  growth: (D) => `${D.big} habits today`, mc: () => { const A = (hubSafe(() => mcDoc2().missions, []) || []).filter((m) => m.status === 'active').length; return `${A} active mission${A === 1 ? '' : 's'} · ${hubSafe(() => mcRank(mcLvl(mcXP())), 'Rookie')}`; }, intel: (D) => (D.tiles[3][1] === '—' ? 'Scorecard, insights, patterns' : `Scorecard ${D.tiles[3][1]} last week`),
  money: (D) => (D.big === '—' ? 'Income, spending, goals' : `${D.big} ${D.unit}`), projects: (D) => `${D.tiles[2][1]} active projects`,
};
hubSafe(() => {
  // Basketball Development Center stands on its own
  const b = HubApps.get('bdc'), gbb = GR_DEF.find((x) => x.id === 'gbb'), G = HubApps.get('gbb');
  if (b) { Object.assign(b, { kind: 'app', pages: b.__pages || ['bdc'], tabs: ['bdc'], home: 'bdc', group: undefined, name: 'Basketball Development Center', color: '#e0b44c', icon: 'goals' }); AP_SHORT.bdc = 'Development'; }
  if (gbb) { gbb.parts = gbb.parts.filter((p) => p !== 'bdc'); gbb.tabs = gbb.tabs.filter((p) => p !== 'bdc'); gbb.desc = 'Training Center (shooting, games, Game Day, season) and the Basketball IQ Lab.'; }
  if (G) { G.pages = G.pages.filter((p) => p !== 'bdc'); G.tabs = G.tabs.filter((p) => p !== 'bdc'); G.desc = gbb?.desc || G.desc; }
  // the boxes are the sub-apps
  for (const g of GR_DEF) GR_TREE[g.id] = g.parts.map((id) => { const a = HubApps.get(id); if (!a) return null; const P = a.__pages || []; return { id, n: a.name, ic: a.icon, c: a.color, k: PART_SUB[id] ? PART_SUB[id](P) : P, s: PART_STAT[id] }; }).filter(Boolean);
  HubApps.list.sort((a, c) => (a.kind === 'system' ? 0 : a.kind === 'app' ? 1 : 2) - (c.kind === 'system' ? 0 : c.kind === 'app' ? 1 : 2)); hubSyncApps(); });
// boxes and their sections use the sub-app's own colour
const gs_c = (gid, id) => GR_TREE[gid]?.find((n) => n.id === id)?.c;
gr_dash = function (el, g, D) { const T = gt_tree(g.id);
  el.innerHTML = `<section class="gr-hero" style="--c:${g.color}">${gr_ring(D.pct, g.color, D.big, D.unit)}<div class="gr-hx"><small>${esc(D.kicker)}</small><h2>${esc(D.title)}</h2><p>${esc(D.line)}</p>${D.cta ? `<button type="button" class="btn gr-cta" style="background:var(--c)!important;color:#141210!important;border:0!important" data-h3go="${D.cta[1]}">${esc(D.cta[0])}</button>` : ''}</div></section>
  <p class="gs-lbl">Inside ${esc(g.name)}</p>
  <section class="gt-grid${T.length === 3 ? ' three' : ''}">${T.map((n) => { const st = hubSafe(() => n.s?.(D), '') || '', N = gt_pages(n).length; return `<button type="button" class="gt-box" style="--c:${n.c || g.color}" data-gtgo="${g.id}|${n.id}"><span class="gt-ic">${gt_nic(n)}</span><b>${esc(n.n)}</b><i class="gt-why">${esc(GT_WHY[n.id] || '')}</i><small>${esc(String(st).replace(/^—\s*/, ''))}</small><em>Open · ${N} section${N > 1 ? 's' : ''} →</em></button>`; }).join('')}</section>
  ${D.next ? `<button type="button" class="gr-next" style="--c:${g.color}" data-h3go="${D.next[2]}"><small>Next</small><b>${esc(D.next[0])}</b><span>${esc(D.next[1])}</span><em>→</em></button>` : ''}`; };
{ const _c = gt_cat; gt_cat = function (el, g) { _c(el, g); hubSafe(() => { const c = gs_c(g.id, gt_path.path[0]); if (c) el.querySelectorAll('.gt-crumb, .gt-head, .gt-item').forEach((x) => x.style.setProperty('--c', c)); }); }; }
// Home: show every app (the 6 groups + the Development Center)
{ const _h = HUB.home; HUB.home = (el) => { _h(el); hubSafe(() => { const g = el.querySelector('.gr-hg'), b = HubApps.get('bdc'); if (!g || !b || !hubAppOn('bdc') || g.querySelector('[data-app-open="bdc"]')) return;
  g.insertAdjacentHTML('beforeend', `<button type="button" class="gr-hb gs-wide" style="--c:${b.color}" data-app-open="bdc"><span class="gr-ai">${apIco(b.icon)}</span><b>Development Center</b><small>Programs, drills, workout builder</small></button>`); }); }; }
