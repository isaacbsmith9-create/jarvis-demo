// ===================== The Hub — v5: four spaces + a focused Today =====================
// Structure only: every card, tab and doc stays. Loads after directors.js so it can regroup every tab.
//  · Spaces: 💪 Body · 🗓️ Plan · 🏀 Game · 📊 Insights. Each is a short home page (3–4 live cards from real data) with
//    tiles into its tabs. Tabs inside a space get a "‹ Space" back chip.
//  · Navigation: phone bottom bar Today · Body · Plan · Game · More (More = Insights first, then the rest, grouped);
//    desktop sidebar grouped by space. The bottom-bar button of the current space stays lit inside its tabs.
//  · Today (phone and desktop): hero, For you (do now), Tell the Hub, check-offs, plus cards that only appear when they
//    matter (morning launch, busy day, game day, after practice, end of day, Sunday reset, sleep mode). Everything else
//    is behind "More for today". Simple view off (⚙︎ Customize) still shows everything. Desktop keeps the
//    Performance column, week comparison and schedule rail.
SUBS.hub.push(['body', 'Body'], ['plan', 'Plan'], ['game', 'Game'], ['insights', 'Insights']);
SUBS.hub = SUBS.hub.map((s) => (s[0] === 'graphs' ? ['graphs', 'Charts'] : s));
const H5_SPACES = {
  body: { ic: '💪', name: 'Body', sub: 'Recovery, sleep, training load and fuel', kids: ['records'], apps: ['rl', 'btc', 'ml'] },
  plan: { ic: '🗓️', name: 'Plan', sub: 'Your schedule, deadlines, habits and goals', kids: ['calendar', 'command', 'week', 'weekplan', 'habits', 'goals'], apps: ['gp', 'school'] },
  game: { ic: '🏀', name: 'Game', sub: 'Season, shooting and film', kids: ['season', 'records'], apps: ['btc', 'aos'] },
  insights: { ic: '📊', name: 'Insights', sub: 'Charts, reports and what moves your numbers', kids: ['graphs', 'report', 'timeline', 'ask'], apps: [] },
};
const H5_PARENT = { calendar: 'plan', command: 'plan', week: 'plan', weekplan: 'plan', habits: 'plan', goals: 'plan', season: 'game', records: 'game', graphs: 'insights', report: 'insights', timeline: 'insights', ask: 'insights' };
Object.assign(H3_I, {
  body: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M5.5 12h3l1.5-3 2.5 6 1.5-3h4.5"/>',
  plan: H3_I.calendar,
  game: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c2.5 2 2.5 10 0 12M18 6c-2.5 2-2.5 10 0 12"/>',
  insights: H3_I.graphs,
});
H3_GROUPS.length = 0;
H3_GROUPS.push(['Spaces', ['today', 'body', 'plan', 'game', 'insights']], ['Plan', ['calendar', 'command', 'week', 'weekplan', 'habits', 'goals']], ['Game', ['season', 'records']], ['Insights', ['graphs', 'report', 'timeline']], ['Assist', ['ask', 'directors', 'meetings', 'decisions', 'apps', 'widget']]);
H3_MOBILE.length = 0; H3_MOBILE.push('today', 'body', 'plan', 'game');

// ---------- space pages ----------
const h5App = (id) => (typeof AP_LIST !== 'undefined' ? AP_LIST : []).find((a) => a.id === id && /\.html/.test(a.href));
function h5Tiles(sp) {
  const S = H5_SPACES[sp], keys = new Set(SUBS.hub.map((s) => s[0]));
  const tabs = S.kids.filter((k) => keys.has(k)).map((k) => `<button type="button" class="h5-tile" data-h3go="${k}">${h3Ico(k)}<span>${esc(h3Label(k))}</span></button>`);
  const apps = S.apps.map(h5App).filter(Boolean).map((a) => `<a class="h5-tile app" href="${a.href}" data-ml><span class="h3-em">${a.emoji}</span><span>${esc(EV_APPS?.[a.id]?.name || a.short)}</span></a>`);
  return `<div class="h5-tiles">${[...tabs, ...apps].join('')}</div>`;
}
const h5Head = (sp) => { const S = H5_SPACES[sp]; return `<section class="hub-head h5-head"><p class="h5-kick">${S.ic} SPACE</p><h1>${S.name}</h1><p class="hub-sum">${S.sub}</p></section>`; };
const h5Stat = (l, v, s, c) => `<div class="h5-st"${c ? ` style="--c:${c}"` : ''}><small>${l}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
HUB.body = (el) => {
  const t = todayIso(), rd = hubSafe(() => hpReady(t), null), D = hubSafe(() => h2Debt(t), { n: 0 }), m = mondayOf(t);
  const W = hubSafe(() => h4Stats(Array.from({ length: daysBetween(m, t) + 1 }, (_, i) => shiftIso(m, i))), null), T = hubSafe(() => totalsOf(t), {}) || {}, G = hubSafe(() => targets(t), {}) || {};
  const sore = hubSafe(() => rvSore(t), []) || [];
  el.innerHTML = h5Head('body') + `<section class="card h5-sum"><div class="h5-sts">
      ${h5Stat('Readiness', rd ?? '—', rd == null ? 'check in to score' : rd >= 75 ? 'fresh' : rd >= 55 ? 'normal' : 'low', rd == null ? null : rd >= 75 ? '#2dd4bf' : rd >= 55 ? '#fbbf24' : '#fb7185')}
      ${h5Stat('Sleep debt', D.n ? (D.debt > 0 ? D.debt + ' h' : 'none') : '—', D.n ? `bed ${fmtClock(D.bed)} tonight` : 'log sleep in check-in')}
      ${h5Stat('Training this week', W ? fmtDur(W.train) : '—', W ? `${W.sessions} sessions` : '')}
      ${h5Stat('Protein today', Math.round(T.protein || 0) + ' g', G.protein ? `of ${G.protein} g` : '')}
    </div>${sore.length ? `<p class="small" style="margin:10px 0 0">Sore today: <b>${sore.map(([a]) => esc((RV_AREAS.find((x) => x[0] === a) || [a, a])[1])).join(', ')}</b></p>` : ''}</section>
    ${hubSafe(() => rvCard(), '') || ''}
    ${h5Tiles('body')}`;
};
HUB.plan = (el) => {
  const R = (hubSafe(() => ccRadar(), []) || []).filter((x) => x.bucket !== 'later').slice(0, 5);
  el.innerHTML = h5Head('plan') + `${hubSafe(() => h3Sched(), '') || ''}
    <section class="card"><div class="row" style="justify-content:space-between"><h3>⏰ Due soon</h3><button type="button" class="btn sm ghost" data-h3go="command">Command →</button></div>${R.length ? `<ul class="h5-due">${R.map((x) => `<li class="${x.due < todayIso() ? 'late' : x.due === todayIso() ? 'today' : ''}"><b>${esc(x.title)}</b><small>${x.due < todayIso() ? `${-x.days} days late` : x.due === todayIso() ? 'today' : fmtDL(x.due)}</small></li>`).join('')}</ul>` : '<p class="small muted" style="margin:6px 0 0">Nothing due soon.</p>'}</section>
    ${hubSafe(() => swGoalsCard(), '') || ''}${hubSafe(() => h4TplCard(), '') || ''}
    ${h5Tiles('plan')}`;
};
HUB.game = (el) => {
  const nx = (hubSafe(() => snNext(), []) || []).filter((s) => s.kind !== 'scout').slice(0, 3), D = hubSafe(() => h3Data(), null), wk = D ? D.shots[D.shots.length - 1] : [0, 0], goal = doc('hub-shots')?.goal || 1000;
  const real = hubSafe(() => snReal(), []) || [];
  el.innerHTML = h5Head('game') + `<section class="card h5-sum"><div class="h5-sts">
      ${h5Stat('Makes this week', wk[0].toLocaleString(), `of ${goal.toLocaleString()} goal${wk[1] ? ` · ${Math.round(wk[0] / wk[1] * 100)}%` : ''}`, H3_C.cyan)}
      ${h5Stat('Games logged', real.length, 'this season')}
    </div><div class="h3-bar1" style="margin-top:10px"><i style="width:${Math.min(100, wk[0] / goal * 100)}%"></i></div></section>
    <section class="card"><div class="row" style="justify-content:space-between"><h3>🏟️ Next up</h3><button type="button" class="btn sm ghost" data-h3go="season">Season →</button></div>${nx.length ? `<ul class="h5-due">${nx.map((g) => `<li><b>${g.home === 'away' ? '@' : 'vs'} ${esc(g.opp)}</b><small>${fmtDL(g.date)}${g.time ? ' · ' + fmtClock(g.time) : ''} · ${daysBetween(todayIso(), g.date) === 0 ? 'today' : `in ${daysBetween(todayIso(), g.date)} days`}</small></li>`).join('')}</ul>` : '<p class="small muted" style="margin:6px 0 0">No games on the schedule.</p>'}</section>
    ${D && D.shots.some((s) => s[1] > 0) ? `<section class="card"><h3>🎯 Makes by week</h3>${h3BarsSvg(D.shots.map((s) => s[0]), { labels: D.wl, target: goal, fmt: (v) => Math.round(v).toLocaleString(), c1: H3_C.cyan, c2: H3_C.teal, title: 'Makes by week', h: 150 })}</section>` : ''}
    ${h5Tiles('game')}`;
};
HUB.insights = (el) => {
  el.innerHTML = h5Head('insights') + (hubSafe(() => h4Compare(), '') || '') + (hubSafe(() => h3Analytics(false), '') || '').replace('<h3>This week</h3>', '<h3>📈 This week</h3>') + `<section class="card"><h3>🗓️ Consistency</h3>${hubSafe(() => h3Heat(12), '')}</section>` + h5Tiles('insights');
};

// ---------- navigation ----------
h3More = function () {
  const mob = new Set(H3_MOBILE), keys = new Set(SUBS.hub.map((s) => s[0])), apps = (typeof AP_LIST !== 'undefined' ? AP_LIST : []).filter((x) => /\.html/.test(x.href));
  const grp = H3_GROUPS.map(([g, ks]) => [g, ks.filter((k) => keys.has(k) && !mob.has(k))]).filter(([, ks]) => ks.length);
  openSheet('More', `<button type="button" class="h4-kbtn wide" data-h4="k" data-close>${h3Ico('search')}<span>Search or do anything…</span></button>
    ${grp.map(([g, ks]) => `<p class="h3-sec">${g === 'Spaces' ? 'Spaces' : g}</p><div class="h3-more">${ks.map((k) => `<button type="button" data-h3go="${k}" data-close>${h3Ico(k)}<span>${esc(h3Label(k))}</span></button>`).join('')}</div>`).join('')}
    <p class="h3-sec">Apps</p><div class="h3-more">${apps.map((x) => `<a href="${x.href}" data-ml><span class="h3-em">${x.emoji}</span><span>${esc(EV_APPS[x.id]?.name || x.short)}</span></a>`).join('')}</div>`, () => {});
};
function h5Nav() {
  const a = h3Active(); if (!a) return; const sp = H5_PARENT[a];
  if (sp) {
    document.querySelectorAll(`.h3-tab [data-h3go="${sp}"], .h3-side [data-h3go="${sp}"]`).forEach((b) => b.classList.add('on', 'in'));
    if (H3_MOBILE.includes(sp)) document.querySelector('.h3-tab [data-h3="more"]')?.classList.remove('on');
    const vb = document.querySelector('#view-hub #vbody'); if (vb && !vb.querySelector('.h5-crumb')) vb.insertAdjacentHTML('afterbegin', `<button type="button" class="h5-crumb" data-h3go="${sp}">‹ ${H5_SPACES[sp].ic} ${H5_SPACES[sp].name}</button>`);
  }
}

// ---------- focused Today ----------
const H5_KEEP = ['hub-head', 'h2-hero', 'ml-launch', 'ib-card', 'th-card', 'ck-card', 'bd-card', 'sn-today', 'ap-card', 'eod-card', 'sw-card', 'h4-night', 'r3-night', 'h5-more'];
const H5_DESK_KEEP = ['h3-an', 'h4-cmp', 'h3-sched'];
function h5Focus(el) {
  const head = el.querySelector('.hub-head'); if (!head) return; const host = head.parentElement;
  host.querySelectorAll('.sm-more, .h5-more').forEach((x) => x.remove());
  if (!smOn()) return;
  if (smAll) { host.insertAdjacentHTML('beforeend', '<div class="h5-more"><button type="button" class="btn sm" data-sm="less">Show less</button></div>'); return; }
  const keep = (c) => H5_KEEP.some((k) => c.classList.contains(k)) || (c.closest('.h3-cols') && H5_DESK_KEEP.some((k) => c.classList.contains(k)));
  const items = []; for (const c of [...host.children]) { if (c.classList.contains('h3-cols')) { for (const col of c.children) items.push(...col.children); } else items.push(c); }
  let n = 0; for (const c of items) { if (keep(c) || c.hidden || c.classList.contains('h4-hide')) continue; c.hidden = true; c.classList.add('h5-off'); n++; }
  if (n && !(h4Night() && !h4All)) host.insertAdjacentHTML('beforeend', `<div class="h5-more"><button type="button" class="btn sm" data-sm="more">More for today · ${n}</button></div>`);
}

// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => h5Focus(el)); }; }
{ const _r = render; render = function () { _r(); if (window.APP_MODE === 'hub') hubSafe(() => h5Nav()); }; }
{ const _s = r4SheetHtml; r4SheetHtml = function () { return _s().replace('Only updates, Tell the Hub, at a glance and check-offs. The rest is one tap away.', 'Today shows only what matters now: hero, For you, Tell the Hub, check-offs. The rest is under More for today.'); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), h5: { spaces: H5_SPACES, focus: h5Focus } };
