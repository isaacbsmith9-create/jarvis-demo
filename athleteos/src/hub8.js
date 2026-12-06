// ===================== Hub 2.0 — Phase 1: navigation, Today, Life =====================
// Presentation and organization only. Every number comes from existing docs and functions; nothing is invented.
//  · Navigation: Today · Life · Plan · Insights · More (phone bottom bar; desktop sidebar in the same groups).
//    Life = overview of Physical / Academic / Basketball / Personal / Long-term, with Body and Game as its detail pages.
//    "Ask AI" is now Hub Intelligence (same Claude connection).
//  · Today, top to bottom: hero (greeting, status, next commitments) → Daily Briefing (morning brief lines from briefFor,
//    the free-time pick, other messages) → overview metrics → Today's Priorities (ccRadar deadlines + Top 3, ranked by
//    urgency, check off in place via ccMark) → Upcoming → situational cards (Tell the Hub, check-offs, launch, game day…)
//    → Physical (the Body dials, calories/protein/water/sleep tiles, usual foods) → Recent activity (collapsible).
//    Desktop: hero + metrics across the top, then actions · physical/analytics · schedule/activity columns.
SUBS.hub.push(['life', 'Life']);
SUBS.hub = SUBS.hub.map((s) => (s[0] === 'ask' ? ['ask', 'Hub Intelligence'] : s));
H5_SPACES.life = { ic: '🧭', name: 'Life', sub: 'How every part of your life is going', kids: [], apps: [] };
Object.assign(H5_PARENT, { body: 'life', game: 'life', season: 'game' });
H3_I.life = '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>';
H3_GROUPS.length = 0;
H3_GROUPS.push(['Today', ['today']], ['Life', ['life', 'body', 'game', 'season']], ['Plan', ['plan', 'calendar', 'command', 'week', 'weekplan', 'habits', 'goals']], ['Insights', ['insights', 'graphs', 'report', 'timeline']], ['More', ['ask', 'directors', 'meetings', 'decisions', 'records', 'apps', 'widget']]);
H3_MOBILE.length = 0; H3_MOBILE.push('today', 'life', 'plan', 'insights');

// ---------- shared helpers ----------
const hxGreet = () => { const h = new Date().getHours(); return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const hxLeft = (t = todayIso()) => { const n = nowM(); return (hubSafe(() => tdItems(t), []) || []).filter((x) => x.type !== 'sleep' && !x.done && x.st + (x.mins || 30) > n); };
const hxCat = (x) => (x.src === 'school' ? 'School' : /practice|game|shoot|workout|lift|basketball|film|scout/i.test(x.title) ? 'Basketball' : 'Personal');
function hxPriorities() {
  const t = todayIso(), R = (hubSafe(() => ccRadar(), []) || []).filter((x) => x.bucket !== 'later'), C = doc('gp-core')?.tasks || [], tops = new Set(C.filter((x) => x.top === t).map((x) => 'gp:' + x.id));
  const L = R.map((x) => { let s = x.bucket === 'today' ? 100 : x.bucket === 'overdue' ? 95 - Math.min(25, -x.days) : x.bucket === 'soon' ? 75 - x.days * 5 : 45 - x.days * 2; if (tops.has(x.key)) s += 15; if (['exam', 'test', 'quiz'].includes(x.type)) s += 10; if (x.late === 'none') s += 8; return { ...x, s, top: tops.has(x.key) }; });
  for (const x of C.filter((y) => y.top === t && !y.done && !L.some((z) => z.key === 'gp:' + y.id))) L.push({ key: 'gp:' + x.id, src: 'gp', title: x.title, due: null, bucket: 'top', days: 0, s: 80, top: true });
  return L.map((x) => ({ ...x, cat: hxCat(x), pri: x.s >= 85 ? 'High' : x.s >= 55 ? 'Medium' : 'Low' })).sort((a, b) => b.s - a.s);
}
// ---------- Today sections ----------
function hxHero() {
  const t = todayIso(), dt = parseIso(t), left = hxLeft(t), P = hxPriorities(), dueT = P.filter((x) => x.bucket === 'today').length, over = P.filter((x) => x.bucket === 'overdue').length;
  const game = hubSafe(() => bdGame(t), null), prac = dayDoc(t)?.practice;
  const st = [game ? `Game ${game.home === 'away' ? '@' : 'vs'} ${game.opp}${game.time ? ' at ' + fmtClock(game.time) : ''}.` : prac ? `${prac.type === 'game' ? 'Game' : 'Practice'} at ${fmtClock(prac.start)}.` : left.length ? '' : 'Your schedule is clear today.',
    dueT ? `${dueT} thing${dueT > 1 ? 's' : ''} due today.` : '', over ? `${over} overdue.` : '', !dueT && !over && P.length ? `${Math.min(3, P.length)} priorities to move forward.` : ''].filter(Boolean).join(' ') || 'Nothing urgent. Good day to get ahead.';
  const next = left.slice(0, 3), tm = (hubSafe(() => tdItems(shiftIso(t, 1)), []) || []).filter((x) => x.type !== 'sleep' && !/^school/i.test(x.title))[0];
  return `<section class="hx-hero"><div class="hx-glow" aria-hidden="true"></div>
    <p class="hx-date">${DOW[dt.getDay()]}, ${MON[dt.getMonth()]} ${dt.getDate()}</p><h1>${hxGreet()}.</h1><p class="hx-status">${esc(st)}</p>
    <div class="hx-next">${next.map((x, i) => `<span class="${i ? '' : 'first'}" style="--c:${x.color || '#5b6cff'}"><small>${x.st <= nowM() ? 'NOW' : tdClock(x.st)}</small>${esc(hubSafe(() => hcShort(x.title), x.title))}</span>`).join('')}${tm ? `<span class="tm"><small>TOMORROW</small>${esc(hubSafe(() => hcShort(tm.title), tm.title))} ${tdClock(tm.st)}</span>` : ''}</div></section>`;
}
function hxBrief(freeHtml) {
  const t = todayIso(), B = hubSafe(() => briefFor(t), null), lines = (B?.lines || []).slice(1), M = (hubSafe(() => ibMsgs(t), []) || []).filter((m) => m.id !== 'brief');
  return `<section class="card hx-brief"><div class="hx-bh"><span class="hx-ai" aria-hidden="true">✦</span><div><h3>Daily briefing</h3><small>From your schedule, deadlines and logs · updated ${tdClock(nowM())}</small></div></div>
    ${lines.length ? `<div class="hx-bl">${lines.map((l) => `<p class="h3-brief-line">${esc(l)}</p>`).join('')}</div>` : '<p class="small muted">No briefing yet. It fills in from your calendar, Gameplan and Student Lens.</p>'}
    ${freeHtml || ''}
    ${M.length ? `<div class="hx-msgs">${M.map((m) => `<details><summary><span>${m.icon}</span><b>${esc(m.title)}</b></summary><p>${esc(m.text).replace(/\n/g, '<br>')}</p></details>`).join('')}</div>` : ''}
    <div class="hx-bact"><button type="button" class="btn sm" data-h3go="ask">✦ Ask Hub Intelligence</button><button type="button" class="btn sm ghost" data-h3go="command">Plan my work</button></div></section>`;
}
function hxMetrics() {
  const t = todayIso(), all = (hubSafe(() => tdItems(t), []) || []).filter((x) => x.type !== 'sleep'), left = hxLeft(t), P = hxPriorities(), hi = P.filter((x) => x.pri === 'High').length;
  const C = doc('gp-core')?.tasks || [], top = C.filter((x) => x.top === t), topD = top.filter((x) => x.done).length;
  const G = doc('hub-weekgoals')?.weeks?.[mondayOf(t)] || [], gd = G.filter((g) => g.done).length, rd = hubSafe(() => hpReady(t), null);
  const m = (cls, l, v, s, c) => `<div class="hx-m ${cls}"${c ? ` style="--c:${c}"` : ''}><small>${l}</small><b>${v}</b><span>${s}</span></div>`;
  return `<section class="hx-metrics">
    ${m('lead', 'Still today', left.length, `${all.length ? `of ${all.length} on the schedule` : 'nothing scheduled'}${left[0] ? ` · next ${tdClock(left[0].st)}` : ''}`, '#5b8cff')}
    ${m('', 'Priorities', hi || P.length, hi ? `high · ${P.length} open` : P.length ? 'open, none urgent' : 'all clear', hi ? '#fb7185' : '#2dd4bf')}
    ${m('', 'Top 3', top.length ? `${topD}/${top.length}` : '—', top.length ? 'done today' : 'not picked', '#8b5cf6')}
    ${m('', 'Week goals', G.length ? `${gd}/${G.length}` : '—', G.length ? 'done this week' : 'set in Sunday reset', '#22d3ee')}
    ${m('', 'Readiness', rd ?? '—', rd == null ? 'check in' : rd >= 75 ? 'ready to push' : rd >= 55 ? 'normal day' : 'take it easy', rd == null ? '#64748b' : rd >= 75 ? '#2dd4bf' : rd >= 55 ? '#fbbf24' : '#fb7185')}</section>`;
}
let hxAll = false;
function hxPrio() {
  const P = hxPriorities(), show = hxAll ? P.slice(0, 15) : P.slice(0, 5);
  const due = (x) => (x.bucket === 'top' ? 'Top 3' : x.bucket === 'overdue' ? `${-x.days} day${x.days === -1 ? '' : 's'} late` : x.bucket === 'today' ? 'Due today' : `Due ${ccDayLbl(x.due)}`);
  return `<section class="card hx-prio"><div class="row" style="justify-content:space-between"><h3>Today’s priorities</h3><button type="button" class="btn sm ghost" data-h3go="command">All tasks →</button></div>
    ${show.length ? `<ul class="hx-pl">${show.map((x) => `<li class="p-${x.pri.toLowerCase()} b-${x.bucket}"><button type="button" class="hx-ck" data-hxdone="${esc(x.key)}" aria-label="Mark ${esc(x.title)} done"></button><div class="hx-pm"><b>${esc(x.title)}</b><small><span class="hx-cat c-${x.cat.toLowerCase()}">${x.cat}</span>${x.cls ? esc(x.cls) + ' · ' : ''}<span class="hx-due">${due(x)}</span>${x.est ? ` · ~${x.est} min` : ''}</small></div><span class="hx-pri">${x.pri}</span></li>`).join('')}</ul>${P.length > 5 ? `<button type="button" class="hx-more" data-hx="all">${hxAll ? 'Show less' : `Show ${Math.min(15, P.length) - 5} more`}</button>` : ''}`
      : '<div class="hx-empty"><b>All clear</b><span>No deadlines in the next week and no Top 3 picked. Add tasks with Tell the Hub or Brain dump.</span></div>'}</section>`;
}
function hxUpcoming() {
  const t = todayIso(), out = [...hxLeft(t).map((x) => [t, x])]; for (let i = 1; i <= 3 && out.length < 6; i++) { const d = shiftIso(t, i); for (const x of (hubSafe(() => tdItems(d), []) || []).filter((y) => y.type !== 'sleep' && !/^school\b/i.test(y.title))) out.push([d, x]); }
  const rows = out.slice(0, 6);
  return `<section class="card hx-up"><div class="row" style="justify-content:space-between"><h3>Upcoming</h3><button type="button" class="btn sm ghost" data-h3go="calendar">Calendar →</button></div>
    ${rows.length ? `<ol class="hx-ul">${rows.map(([d, x]) => `<li style="--c:${x.color || '#5b8cff'}"><time><b>${tdClock(x.st)}</b><small>${d === t ? 'Today' : d === shiftIso(t, 1) ? 'Tomorrow' : DOW[parseIso(d).getDay()]}</small></time><div><b>${esc(hubSafe(() => hcShort(x.title), x.title))}</b><small>${fmtDur(x.mins || 30)}${x.src ? ' · ' + esc(x.src) : ''}</small></div></li>`).join('')}</ol>` : '<div class="hx-empty"><b>Nothing coming up</b><span>Add events in Calendar or Tell the Hub.</span></div>'}</section>`;
}
function hxActivity() {
  const t = todayIso(), out = [], since = shiftIso(t, -4);
  for (let i = 0; i < 5; i++) { const d = shiftIso(t, -i);
    for (const w of dayDoc(d)?.exercise || []) out.push([d, 3, '💪', `${w.name || w.type || 'Workout'}${w.mins ? ` · ${fmtDur(w.mins)}` : ''}${w.btc ? ` · ${w.btc.makes || 0} makes` : ''}`, 'Training']);
    for (const b of (doc('gp-d-' + d)?.blocks || []).filter((x) => x.done)) out.push([d, 2, '✅', b.title, 'Completed']);
    if (doc('rl-check')?.days?.[d]) out.push([d, 1, '🌅', 'Morning check-in', 'Recovery']);
    if (doc('hub-pulse')?.days?.[d]) out.push([d, 1, '❤️', `Morning pulse ${doc('hub-pulse').days[d].rhr} bpm`, 'Recovery']); }
  for (const r of (doc('aos-tests')?.results || []).filter((x) => x.date >= since)) { const tt = hubSafe(() => testById(r.test), null); out.push([r.date, 4, '📏', `${tt?.name || r.test}: ${hubSafe(() => fmtVal(tt, r.value), r.value)}`, 'Test']); }
  for (const l of (doc('hub-focus')?.log || []).filter((x) => x.date >= since)) out.push([l.date, 2, '🎯', `Focus: ${l.title} · ${l.mins} min`, 'Study']);
  for (const g of (doc('aos-games')?.games || []).filter((x) => x.date >= since)) out.push([g.date, 5, '🏀', `Game ${g.opp ? 'vs ' + g.opp : ''}${g.pts != null ? ` · ${g.pts} pts` : ''}`, 'Basketball']);
  const L = out.sort((a, b) => b[0].localeCompare(a[0]) || b[1] - a[1]).slice(0, 10), open = (() => { try { return localStorage.getItem('hx-act') !== '0'; } catch { return true; } })();
  return `<details class="card hx-act"${open ? ' open' : ''}><summary><h3>Recent activity</h3><small>${L.length ? `last ${L.length}` : 'nothing yet'}</small></summary>
    ${L.length ? `<ul class="hx-al">${L.map(([d, , ic, txt, cat]) => `<li><span class="hx-ai2">${ic}</span><div><b>${esc(txt)}</b><small>${cat} · ${d === t ? 'today' : d === shiftIso(t, -1) ? 'yesterday' : fmtDL(d)}</small></div></li>`).join('')}</ul>` : '<p class="small muted" style="margin:8px 0 0">Workouts, finished blocks, tests and check-ins show up here.</p>'}</details>`;
}
function hxPhysical(hero) {
  const sec = document.createElement('section'); sec.className = 'card hx-phys';
  sec.innerHTML = '<div class="row" style="justify-content:space-between"><h3>Physical</h3><button type="button" class="btn sm ghost" data-h3go="body">Body →</button></div>';
  if (hero) { hero.querySelector('.h2-top')?.remove(); hero.querySelector('.h2-line')?.remove(); hero.classList.add('hx-inphys'); sec.appendChild(hero); }
  return sec;
}
// ---------- Life ----------
HUB.life = (el) => {
  const t = todayIso(), m = mondayOf(t), wk = Array.from({ length: daysBetween(m, t) + 1 }, (_, i) => shiftIso(m, i));
  const rd = hubSafe(() => hpReady(t), null), sl = doc('rl-sleep')?.nights?.[t]?.asleepH, st = hubSafe(() => h6Strain(t).strain, null), T = hubSafe(() => totalsOf(t), {}) || {}, G = hubSafe(() => targets(t), {}) || {}, W = hubSafe(() => h2Hydro(t), null);
  const S = doc('life-school'), items = (S?.items || []).filter((x) => !x.done && x.due), dueWk = items.filter((x) => x.due >= t && x.due <= shiftIso(t, 7)).length, over = items.filter((x) => x.due < t).length;
  const exams = items.filter((x) => ['exam', 'test'].includes(x.type) && x.due >= t).sort((a, b) => a.due.localeCompare(b.due));
  const sh = hubSafe(() => h4Stats(wk), null), D = hubSafe(() => h3Data(), null), mk = D ? D.shots[D.shots.length - 1][0] : 0, goal = doc('hub-shots')?.goal || 1000, ng = (hubSafe(() => snNext(), []) || []).find((s) => s.kind !== 'scout'), SS = hubSafe(() => snStats(), null);
  const HB = doc('hub-habits')?.list || [], hd = HB.filter((h) => hubSafe(() => hbDone(h, t), false)).length, best = Math.max(0, ...HB.map((h) => hubSafe(() => hbStreak(h), 0) || 0));
  const goals = (doc('aos-goals')?.goals || []).filter((g) => !g.done && !g.archived), WG = doc('hub-weekgoals')?.weeks?.[m] || [];
  const st2 = (l, v, s) => `<div class="hx-ls"><small>${l}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
  const app = (id, l) => { const a = h5App(id); return a ? `<a class="btn sm" href="${a.href}" data-ml>${l}</a>` : ''; };
  const card = (cls, ic, title, sub, stats, links) => `<section class="card hx-life ${cls}"><div class="hx-lh"><span class="hx-li">${ic}</span><div><h3>${title}</h3><small>${sub}</small></div></div><div class="hx-lst">${stats}</div><div class="hx-ll">${links}</div></section>`;
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">🧭 LIFE</p><h1>Life</h1><p class="hub-sum">How every part of your life is going, from what you’ve logged.</p></section><div class="hx-lgrid">
    ${card('phys', '💪', 'Physical', 'Training, recovery, sleep, fuel', st2('Readiness', rd ?? '—', rd == null ? 'no check-in' : '') + st2('Sleep', sl > 0 ? r1(sl) + ' h' : '—', 'last night') + st2('Strain', st != null ? st.toFixed(1) : '—', 'today') + st2('Protein', Math.round(T.protein || 0) + ' g', G.protein ? `of ${G.protein}` : '') + st2('Water', W ? W.have + ' oz' : '—', W ? `of ${W.G}` : ''), `<button type="button" class="btn sm primary" data-h3go="body">Body</button>${app('rl', 'Recovery Lens')}${app('ml', 'MacroLens')}`)}
    ${card('acad', '📚', 'Academic', 'Assignments, exams, studying', st2('Due this week', dueWk, '') + st2('Overdue', over, over ? 'catch up' : 'none') + st2('Next exam', exams[0] ? `${daysBetween(t, exams[0].due)} d` : '—', exams[0] ? esc(exams[0].title) : 'none scheduled') + st2('Study', fmtDur(sh?.focus || 0), 'focus this week'), `${app('school', 'Student Lens')}<button type="button" class="btn sm" data-h3go="command">Command</button>`)}
    ${card('ball', '🏀', 'Basketball', 'Training, shooting, games', st2('Makes', mk.toLocaleString(), `of ${goal.toLocaleString()} this week`) + st2('Training', sh ? fmtDur(sh.train) : '—', 'this week') + st2('Next game', ng ? `${ng.home === 'away' ? '@' : 'vs'} ${esc(ng.opp)}` : '—', ng ? fmtDL(ng.date) : 'none scheduled') + st2('Season', SS && SS.n ? `${SS.ppg ?? '—'} ppg` : '—', SS && SS.n ? `${SS.n} games` : 'no games logged'), `<button type="button" class="btn sm primary" data-h3go="game">Game</button>${app('aos', 'Athlete OS')}${app('btc', 'Training Center')}`)}
    ${card('pers', '🌱', 'Personal', 'Habits and routines', st2('Habits today', HB.length ? `${hd}/${HB.length}` : '—', HB.length ? '' : 'none set up') + st2('Best streak', best ? `${best} d` : '—', '') + st2('Week goals', WG.length ? `${WG.filter((g) => g.done).length}/${WG.length}` : '—', ''), `<button type="button" class="btn sm" data-h3go="habits">Habits</button>${app('gp', 'Gameplan')}`)}
    ${card('long', '🏔️', 'Long-term', 'Goals and progress over time', st2('Active goals', goals.length || '—', goals[0] ? esc(goals[0].title || goals[0].name || '') : 'none set') + st2('This month', hubSafe(() => h4Stats(h4Month(0).days).active, 0) + ' d', 'active days'), `<button type="button" class="btn sm" data-h3go="goals">Goals</button><button type="button" class="btn sm" data-h3go="report">Monthly report</button>`)}
  </div>`;
};
// ---------- wire Today ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => {
  if (h4Night() && !h4All) return; // sleep mode keeps its own calm layout
  const head = el.querySelector('.hub-head'); if (!head) return; const host = head.parentElement, desk = H3_DESK();
  const ib = host.querySelector('.ib-card'), free = ib?.querySelector('.ib-free')?.outerHTML || ''; if (ib) ib.classList.add('h5-off');
  const hero = host.querySelector('.h2-hero'), phys = hxPhysical(hero);
  head.insertAdjacentHTML('afterend', hxHero() + hxMetrics());
  const anchor = host.querySelector('.hx-metrics');
  if (desk) {
    const cols = host.querySelector('.h3-cols'); if (!cols) return; anchor.after(cols);
    const c1 = cols.querySelector('.h3-c1'), c2 = cols.querySelector('.h3-c2'), c3 = cols.querySelector('.h3-c3');
    c1.insertAdjacentHTML('afterbegin', hxBrief(free) + hxPrio()); c2.prepend(phys); c3.insertAdjacentHTML('beforeend', hxActivity());
  } else {
    anchor.insertAdjacentHTML('afterend', hxBrief(free) + hxPrio() + hxUpcoming());
    const more = host.querySelector('.h5-more'); (more || host.lastElementChild).before(phys); phys.insertAdjacentHTML('afterend', hxActivity());
  }
}); }; }
H5_KEEP.push('hx-hero', 'hx-metrics', 'hx-brief', 'hx-prio', 'hx-up', 'hx-phys', 'hx-act');
document.addEventListener('click', (e) => {
  const d = e.target.closest('[data-hxdone]'); if (d) { const li = d.closest('li'); li?.classList.add('hx-done'); hubSafe(() => navigator.vibrate?.(12)); setTimeout(() => hubSafe(() => ccMark(d.dataset.hxdone, 'done')), 260); return; }
  const b = e.target.closest('[data-hx]'); if (b?.dataset.hx === 'all') { hxAll = !hxAll; refresh(); }
});
document.addEventListener('toggle', (e) => { if (e.target.classList?.contains('hx-act')) { try { localStorage.setItem('hx-act', e.target.open ? '1' : '0'); } catch {} } }, true);
window.Ecosystem = { ...(window.Ecosystem || {}), hx: { priorities: hxPriorities } };
// One bedtime everywhere: the briefing's lights-out line uses tonight's sleep need (goal + strain + debt payback).
{ const _b = briefFor; briefFor = function (date) { const B = _b(date); if (!B || date !== todayIso()) return B; hubSafe(() => { const N = h6Need(date), L = B.lines.map((l) => (/^💤 Lights out/.test(l) ? `💤 Lights out ${fmtClock(N.bed)} for ${N.need} h` : l)); B.lines = L; B.text = L.join('\n'); }); return B; }; }
{ const _b = HUB.body; HUB.body = (el) => { _b(el); hubSafe(() => { const p = [...el.querySelectorAll('.rv-card p')].find((x) => /Lights out by/.test(x.textContent)); if (p) { const N = h6Need(); p.innerHTML = p.innerHTML.replace(/Lights out by <b>[^<]*<\/b> for [\d.]+ h/, `Lights out by <b>${fmtClock(N.bed)}</b> for ${N.need} h`); } }); }; }
