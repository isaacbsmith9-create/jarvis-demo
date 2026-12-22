// ===================== Hub 3.0 — context layer, cross-app intelligence, ecosystem =====================
// All seven apps are pages of ONE artifact sharing one account database (data/users/<id>), so the Hub reads their docs
// directly; nothing is copied. This file adds:
//  · HX_APPS: which docs each app owns, what the Hub can read/write, and what it can't (honest limits).
//  · hxCtx(): unified context by app, each section tagged with its source docs (used by Hub Intelligence + commands).
//  · hxSignals(): cross-app rules. Every item is typed: fact (read from a doc), metric (calculated), pattern (two areas
//    lining up), recommendation (a suggestion, with why + an optional action that needs your OK).
//  · Intelligence page 2.0 (tab "ask"), Ecosystem page (tab "ecosystem") with per-app status and summaries.
const HX_APPS = [
  { id: 'gp', name: 'Gameplan', color: '#f59e0b', docs: ['gp-core', 'gp-d-*', 'gp-sig'], reads: 'Tasks (the Hub task system), Top 3, routine, day blocks', writes: 'Tasks, Top 3, blocks', limits: 'Routine editing stays in Gameplan.' },
  { id: 'school', name: 'Student Lens', color: '#22d3ee', docs: ['life-school', 'sl-data'], reads: 'Classes, assignments, exams, grades, GPA', writes: 'Nothing (read-only)', limits: 'One-way: checking an assignment off in the Hub hides it in the Hub only; tick it in Student Lens too.' },
  { id: 'btc', name: 'Training Center', color: '#fb923c', docs: ['tc-app', 'btc-sig', 'day-* exercise (btc)'], reads: 'Finished sessions (minutes, makes, attempts), weekly summary', writes: 'Nothing', limits: 'Sessions appear after you finish them in Training Center.' },
  { id: 'rl', name: 'Recovery Lens', color: '#10b981', docs: ['rl', 'rl-check', 'rl-sleep', 'rl-ready', 'rl-body'], reads: 'Readiness, sleep, check-ins, soreness, sleep goal', writes: 'Soreness (map), morning pulse', limits: 'Readiness is calculated by Recovery Lens from its check-in.' },
  { id: 'ml', name: 'MacroLens', color: '#84cc16', docs: ['day-* (food, water)', 'ml-*'], reads: 'Meals, calories, protein, water, targets', writes: 'Usual foods, water', limits: 'Photo/AI food search lives in MacroLens.' },
  { id: 'aos', name: 'Athlete OS', color: '#4f7dff', docs: ['aos-*', 'core', 'day-* exercise'], reads: 'Workouts, tests & PRs, games, goals, mind check-ins', writes: 'Tests, weight (same data)', limits: 'Same code as the Hub, so everything is shared.' },
];
const hxLatest = (pred, n = 60) => { const t = todayIso(); for (let i = 0; i < n; i++) { const d = shiftIso(t, -i); if (hubSafe(() => pred(d), false)) return d; } return null; };
function hxAppStatus(id) {
  const t = todayIso(), S = doc('life-school');
  const s = {
    gp: () => ({ ok: !!doc('gp-core'), latest: hxLatest((d) => (doc('gp-d-' + d)?.blocks || []).length), have: `${(doc('gp-core')?.tasks || []).filter((x) => !x.done).length} open tasks` }),
    school: () => ({ ok: !!S, latest: S?.updatedAt ? isoDate(new Date(S.updatedAt)) : null, have: S ? `${(S.classes || []).length} classes · ${(S.items || []).filter((x) => !x.done).length} open items` : 'Open Student Lens once to publish your classes' }),
    btc: () => ({ ok: !!doc('btc-sig') || !!hxLatest((d) => (dayDoc(d)?.exercise || []).some((x) => x.btc)), latest: hxLatest((d) => (dayDoc(d)?.exercise || []).some((x) => x.btc)), have: `${(h3Data()?.shots || []).slice(-1)[0]?.[0] || 0} makes this week` }),
    rl: () => ({ ok: !!doc('rl-check') || !!doc('rl-sleep'), latest: hxLatest((d) => doc('rl-check')?.days?.[d] || doc('rl-sleep')?.nights?.[d]), have: `${Object.keys(doc('rl-sleep')?.nights || {}).length} nights of sleep` }),
    ml: () => ({ ok: !!hxLatest((d) => hasFood(d)), latest: hxLatest((d) => hasFood(d)), have: hubSafe(() => `${Math.round(totalsOf(t).calories || 0)} kcal today`, '') }),
    aos: () => ({ ok: true, latest: hxLatest((d) => (dayDoc(d)?.exercise || []).length), have: `${(doc('aos-tests')?.results || []).length} test results · ${(doc('aos-games')?.games || []).length} games` }),
  }[id];
  const r = hubSafe(s, { ok: false, latest: null, have: '' }) || {}; r.age = r.latest ? daysBetween(r.latest, t) : null; return r;
}
const hxSyncState = () => document.getElementById('sync')?.dataset.s || 'local';
const hxPending = () => { let n = 0; try { for (let i = 0; i < localStorage.length; i++) if (/^mlpend:/.test(localStorage.key(i))) n++; } catch {} return n; };
// ---------- unified context ----------
// One context for every Claude call (Hub Intelligence answers, commands, summaries): hiContext gains sources,
// typed signals and free time, so nothing builds its own competing copy.
{ const _h = hiContext; hiContext = function () { const b = _h(), t = todayIso(); return { ...b, sources: HX_APPS.map((a) => ({ app: a.name, docs: a.docs, latestData: hxAppStatus(a.id).latest })), signals: hxSignals().map((s) => ({ kind: s.kind, area: s.area, title: s.title, why: s.why })),
  freeTimeToday: hxFree(t, 30).map((f) => `${tdClock(f.st)}–${tdClock(f.st + f.mins)}`), freeTimeTomorrow: hxFree(shiftIso(t, 1), 30).map((f) => `${tdClock(f.st)}–${tdClock(f.st + f.mins)}`),
  legend: 'Signals are typed: fact = read from an app, metric = calculated, pattern = two areas lining up (not proof of cause), recommendation = a suggestion. Keep these distinctions in your answer.' }; }; }
const hxCtx = () => hiContext();
// Free blocks on a day: between school end (12:15 on weekdays, 9:00 weekends) and bedtime, around everything scheduled.
function hxFree(d, min = 30) {
  const wd = parseIso(d).getDay(), n = d === todayIso() ? nowM() : 0, start = Math.max(n + 10, wd > 0 && wd < 6 ? 12 * 60 + 15 : 9 * 60), bed = toMinT(hubSafe(() => h6Need(d).bed, '22:00') || '22:00') - 30;
  const its = (hubSafe(() => tdItems(d), []) || []).filter((x) => x.type !== 'sleep' && x.st != null).map((x) => [x.st, x.st + (x.mins || 30)]).sort((a, b) => a[0] - b[0]), out = []; let cur = start;
  for (const [s, e] of its) { if (e <= cur) continue; if (s - cur >= min) out.push({ st: cur, mins: s - cur }); cur = Math.max(cur, e); }
  if (bed - cur >= min) out.push({ st: cur, mins: bed - cur }); return out.filter((f) => f.st < bed).map((f) => ({ ...f, mins: Math.min(f.mins, 180) }));
}
// ---------- cross-app signals ----------
function hxSignals() {
  const t = todayIso(), tm = shiftIso(t, 1), out = [], add = (o) => out.push({ id: o.id, kind: o.kind, area: o.area, title: o.title, why: o.why || [], action: o.action || null, rank: o.rank || 50 });
  const g = hubSafe(() => rvGoal(), 9) || 9, N = doc('rl-sleep')?.nights || {}, sl3 = [0, 1, 2].map((i) => N[shiftIso(t, -i)]?.asleepH).filter((x) => x > 0), slAvg = sl3.length ? sl3.reduce((a, b) => a + b, 0) / sl3.length : null;
  const st3 = [1, 2, 3].map((i) => hubSafe(() => h6Strain(shiftIso(t, -i)).strain, 0) || 0), stAvg = st3.reduce((a, b) => a + b, 0) / 3, A = hubSafe(() => h7Acwr(), null);
  // 1. hard training + short sleep
  if (slAvg != null && slAvg < g - 1 && (stAvg >= 11 || (A?.ok && A.r > 1.3))) add({ id: 'load-sleep', kind: 'pattern', area: 'Physical', rank: 90, title: 'Hard training week, short on sleep', why: [`Sleep ${r1(slAvg)} h avg (last ${sl3.length} nights) vs ${g} h goal · Recovery Lens`, `Strain ${r1(stAvg)} avg last 3 days${A?.ok ? ` · load ${A.r}× normal` : ''} · calculated`], action: { type: 'reminder', title: `Lights out by ${fmtClock(hubSafe(() => h6Need(t).bed, '22:00'))} tonight` } });
  // 2. deadlines stacking up during a busy basketball stretch
  const due3 = tkAll().filter((x) => !x.done && x.due >= t && x.due <= shiftIso(t, 3)), bb3 = [0, 1, 2, 3].reduce((a, i) => a + (hubSafe(() => tdItems(shiftIso(t, i)), []) || []).filter((x) => /practice|game|lift|workout/i.test(`${x.type} ${x.title}`)).length, 0);
  if (due3.length >= 3 && bb3 >= 3) { const f = hxFree(t, 45)[0] || hxFree(tm, 45)[0], fd = hxFree(t, 45)[0] ? t : tm; add({ id: 'deadline-crunch', kind: 'pattern', area: 'School + Basketball', rank: 85, title: `${due3.length} deadlines in 3 days during ${bb3} practices/games`, why: [`Due: ${due3.slice(0, 3).map((x) => x.title).join(', ')}`, `${bb3} basketball sessions on the calendar in the same window`], action: f ? { type: 'block', title: `Work block: ${due3[0].title}`, date: fd, start: ccHHMM(f.st), mins: Math.min(60, f.mins) } : null }); }
  // 3. nutrition vs training
  const m = mondayOf(t), W = hubSafe(() => h4Stats(Array.from({ length: daysBetween(m, t) + 1 }, (_, i) => shiftIso(m, i))), null), P = hubSafe(() => targets(t).protein, null);
  if (W && W.train >= 180 && P && W.proAvg != null && W.proAvg < P * 0.8) add({ id: 'fuel', kind: 'pattern', area: 'Nutrition + Training', rank: 70, title: 'Training a lot, protein running low', why: [`${fmtDur(W.train)} training this week · Athlete OS / Training Center`, `Protein ${Math.round(W.proAvg)} g avg vs ${P} g target on ${W.pro.length} logged days · MacroLens`] });
  if (W && W.sessions >= 3 && W.pro.length < Math.max(1, daysBetween(m, t))) add({ id: 'fuel-log', kind: 'fact', area: 'Nutrition', rank: 40, title: `Food logged ${W.pro.length} of ${daysBetween(m, t) + 1} days this week`, why: ['Days without food logs can’t count toward protein or calories · MacroLens'] });
  // 4. stalled / postponed tasks
  for (const [i, x] of tkAll().filter((y) => !y.done && y.due && daysBetween(y.due, t) >= 7).slice(0, 2).entries()) { const f = hxFree(t, 30)[i]; add({ id: 'stalled:' + x.key, kind: 'recommendation', area: 'Tasks', rank: 75, title: `“${x.title}” has been overdue ${daysBetween(x.due, t)} days`, why: [`Due ${fmtDL(x.due)} · ${x.src === 'sl' ? 'Student Lens' : 'Gameplan'}`, x.ro ? 'If it’s already done, tick it in Student Lens' : 'Finish it, reschedule it, or delete it'], action: x.ro ? null : f ? { type: 'block', title: x.title, date: t, start: ccHHMM(f.st), mins: Math.min(45, f.mins) } : { type: 'reschedule', key: x.key, due: tm } }); }
  for (const x of (tkCore().tasks || []).filter((y) => !y.done && (y.moves || 0) >= 2).slice(0, 2)) add({ id: 'moved:' + x.id, kind: 'fact', area: 'Tasks', rank: 72, title: `“${x.title}” has been pushed back ${x.moves} times`, why: ['Counted every time its due date moved later'] });
  // 5. game tomorrow / today
  const gm = (hubSafe(() => snSched(t, tm), []) || []).find((s) => s.kind !== 'scout');
  if (gm) { const when = gm.date === t ? 'today' : 'tomorrow', rd = hubSafe(() => hpReady(t), null); add({ id: 'game:' + gm.date, kind: 'fact', area: 'Basketball', rank: 95, title: `Game ${when}: ${gm.home === 'away' ? '@' : 'vs'} ${gm.opp}${gm.time ? ' · ' + fmtClock(gm.time) : ''}`, why: [rd != null ? `Readiness ${rd} · Recovery Lens` : 'No check-in yet today', `Bed by ${fmtClock(hubSafe(() => h6Need(t).bed, '22:00'))} for ${hubSafe(() => h6Need(t).need, g)} h`, P ? `Protein target ${P} g · MacroLens` : null].filter(Boolean), action: gm.date === tm ? { type: 'task', title: `Pack bag + pre-game meal plan (${gm.opp})`, due: t, category: 'basketball', priority: 'medium' } : null }); }
  // 6. recovery before training
  const pu = hubSafe(() => h6Pulse(t), null), rd = hubSafe(() => hpReady(t), null), trainToday = (hubSafe(() => tdItems(t), []) || []).some((x) => /lift|workout|conditioning|plyo/i.test(`${x.type} ${x.title}`) && !x.done);
  if (trainToday && (pu?.flag === 'high' || (rd != null && rd < 55))) add({ id: 'recover-first', kind: 'recommendation', area: 'Physical', rank: 88, title: 'Check recovery before your extra workout today', why: [pu?.flag === 'high' ? `Morning pulse ${pu.today}, ${pu.diff} above your normal ${pu.base}` : `Readiness ${rd}`, 'A lift/conditioning session is on today’s schedule'] });
  // 7. exam coming, little study
  const ex = (doc('life-school')?.items || []).filter((x) => !x.done && ['exam', 'test'].includes(x.type) && x.due >= t && x.due <= shiftIso(t, 10)).sort((a, b) => a.due.localeCompare(b.due))[0], study7 = (doc('hub-focus')?.log || []).filter((l) => l.date > shiftIso(t, -7)).reduce((a, l) => a + (l.mins || 0), 0);
  if (ex && study7 < 90) { const f = hxFree(t, 40)[0] || hxFree(tm, 40)[0], fd = hxFree(t, 40)[0] ? t : tm; add({ id: 'exam:' + ex.id, kind: 'recommendation', area: 'School', rank: 86, title: `${ex.title} in ${daysBetween(t, ex.due)} days, ${study7} min studied this week`, why: [`Exam ${fmtDL(ex.due)} · Student Lens`, `${study7} min of focus logged in 7 days · Hub focus log`], action: f ? { type: 'block', title: `Study: ${ex.title}`, date: fd, start: ccHHMM(f.st), mins: Math.min(45, f.mins) } : null }); }
  // 8. metrics worth knowing
  if (A?.ok && A.r > 1.5) add({ id: 'acwr', kind: 'metric', area: 'Physical', rank: 80, title: `Training load ${A.r}× your 4-week average`, why: ['7-day load ÷ 28-day weekly average · calculated'] });
  if (pu?.today != null && pu.base) add({ id: 'pulse', kind: 'metric', area: 'Physical', rank: 30, title: `Morning pulse ${pu.today} (normal ${pu.base})`, why: ['Median of your recent mornings · calculated'] });
  const over = tkAll().filter((x) => !x.done && x.due && x.due < t).length; if (over) add({ id: 'overdue', kind: 'fact', area: 'Tasks', rank: 60, title: `${over} overdue item${over > 1 ? 's' : ''}`, why: ['Gameplan tasks + Student Lens assignments past their due date'] });
  if (parseIso(t).getDay() === 0 && !doc('hub-reviews')?.weeks?.[mondayOf(t)]) add({ id: 'review', kind: 'recommendation', area: 'Planning', rank: 65, title: 'Weekly review is due', why: ['It’s Sunday and this week’s review isn’t written'], action: { type: 'open', sub: 'review' } });
  const dis = new Set(doc('hub-sig')?.dismissed?.[t] || []);
  return out.filter((s) => !dis.has(s.id)).sort((a, b) => b.rank - a.rank);
}
// apply a signal's action (always from a tap)
function hxDo(a) {
  if (!a) return; const C = tkCore(); C.tasks = C.tasks || [];
  if (a.type === 'block') { const k = 'gp-d-' + a.date, G = doc(k) || (cache[k] = { blocks: [], entries: [], night: { done: {}, completedAt: null } }); G.blocks = [...(G.blocks || []), { id: uid('b'), title: a.title, start: a.start, mins: a.mins || 30, type: 'focus', done: false, src: 'Hub' }]; persist(k); toast(`Added ${fmtClock(a.start)} ${a.title} to ${fmtDL(a.date)}`); }
  else if (a.type === 'task') { const pr = a.priority || 'medium'; C.tasks.push({ id: uid('t'), title: a.title, u: pr === 'high', i: pr !== 'low', due: a.due || '', done: false, top: null, created: Date.now(), cat: a.category || 'personal', src: 'Hub' }); persist('gp-core'); toast('Task added'); }
  else if (a.type === 'reschedule') { const x = C.tasks.find((y) => 'gp:' + y.id === a.key); if (x) { x.due = a.due; x.moves = (x.moves || 0) + 1; persist('gp-core'); toast(`Moved to ${fmtDL(a.due)}`); } }
  else if (a.type === 'reminder') { hubSafe(() => acAdd({ kind: 'reminder', title: a.title, body: '' })); toast('Reminder added to Activity'); }
  else if (a.type === 'open') return go('hub', a.sub);
  hubSafe(() => saveBrief()); refresh();
}
const hxActLabel = (a) => (!a ? '' : a.type === 'block' ? `Add ${fmtClock(a.start)} block · ${fmtD(a.date)}` : a.type === 'task' ? 'Add task' : a.type === 'reschedule' ? `Move to ${fmtD(a.due)}` : a.type === 'reminder' ? 'Remind me' : 'Open');
// track postponements going forward (any time a Gameplan task's due date moves later)
{ const _s = tkSave; tkSave = function (id) { const x = id ? (tkCore().tasks || []).find((y) => y.id === id) : null, before = x?.due; const r = _s(id); if (x && before && x.due && x.due > before) { x.moves = (x.moves || 0) + 1; persist('gp-core'); } return r; }; }
{ const _d = tbDrop; tbDrop = function (key, col) { const x = (tkCore().tasks || []).find((y) => 'gp:' + y.id === key), before = x?.due; const r = _d(key, col); if (x && before && x.due && x.due > before) { x.moves = (x.moves || 0) + 1; persist('gp-core'); } return r; }; }
// ---------- Intelligence page 2.0 ----------
const HX_KIND = { fact: ['Fact', 'from your apps'], metric: ['Metric', 'calculated'], pattern: ['Pattern', 'two areas lining up, not proof of cause'], recommendation: ['Suggestion', 'the Hub’s idea; you decide'] };
const hxSig = (s) => `<li class="hxs k-${s.kind}"><span class="hxs-k">${HX_KIND[s.kind][0]}</span><div class="hxs-m"><b>${esc(s.title)}</b><small>${esc(s.area)}</small>${s.why.length ? `<ul>${s.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}</div><div class="hxs-a">${s.action ? `<button type="button" class="btn sm primary" data-hxs="do" data-id="${esc(s.id)}">${esc(hxActLabel(s.action))}</button>` : ''}<button type="button" class="btn sm ghost" data-hxs="hide" data-id="${esc(s.id)}" aria-label="Dismiss for today">✕</button></div></li>`;
{ const _a = HUB.ask; HUB.ask = (el) => { _a(el); hubSafe(() => {
  const t = todayIso(), S = hxSignals(), recs = S.filter((s) => s.kind === 'recommendation' || s.action), obs = S.filter((s) => !recs.includes(s)), cross = S.filter((s) => s.kind === 'pattern');
  const left = hxLeft(t), P = hxPriorities(), free = hxFree(t, 30), rd = hubSafe(() => hpReady(t), null), st = hubSafe(() => h6Strain(t).strain, null);
  const upcoming = []; for (let i = 1; i <= 7; i++) { const d = shiftIso(t, i), due = tkAll().filter((x) => !x.done && x.due === d), gm = (hubSafe(() => snSched(d, d), []) || []).filter((s) => s.kind !== 'scout'); if (due.length >= 2 || gm.length || due.some((x) => ['exam', 'test'].includes(x.type))) upcoming.push(`<li><b>${fmtDL(d)}</b><span>${[...gm.map((x) => `🏀 ${x.home === 'away' ? '@' : 'vs'} ${esc(x.opp)}`), ...due.slice(0, 3).map((x) => `${['exam', 'test'].includes(x.type) ? '📝' : '☑️'} ${esc(x.title)}`)].join(' · ')}${due.length > 3 ? ` +${due.length - 3}` : ''}</span></li>`); }
  const changes = (hubSafe(() => hxActivity(), '') || '').match(/<ul class="hx-al">[\s\S]*<\/ul>/)?.[0] || '<p class="small muted">Nothing new in the last few days.</p>';
  const rep = `<section class="card hxi-rep"><div class="hx-bh"><span class="hx-ai">✦</span><div><h3>Daily intelligence report</h3><small>${fmtDL(t)} · computed from your apps, not AI</small></div></div>
    <div class="hxi-facts"><div><small>Still today</small><b>${left.length}</b><span>${left[0] ? `next ${tdClock(left[0].st)} ${esc(hubSafe(() => hcShort(left[0].title), left[0].title))}` : 'nothing scheduled'}</span></div><div><small>Open priorities</small><b>${P.length}</b><span>${P[0] ? esc(P[0].title) : 'all clear'}</span></div><div><small>Free time left</small><b>${fmtDur(free.reduce((a, f) => a + f.mins, 0))}</b><span>${free[0] ? `next ${tdClock(free[0].st)}` : 'none'}</span></div><div><small>Body</small><b>${rd ?? '—'}</b><span>readiness${st != null ? ` · strain ${st.toFixed(1)}` : ''}</span></div></div>
    <p class="tiny muted hxi-leg">${Object.values(HX_KIND).map(([a, b]) => `<b>${a}</b> ${b}`).join(' · ')}</p></section>`;
  const block = `${rep}
    <div class="hxi-g">${`<section class="card"><h3>💡 Recommendations</h3>${recs.length ? `<ul class="hxs-l">${recs.map(hxSig).join('')}</ul>` : '<p class="small muted">No suggestions right now.</p>'}</section>`}
      <section class="card"><h3>🔎 Observations</h3>${obs.length ? `<ul class="hxs-l">${obs.map(hxSig).join('')}</ul>` : '<p class="small muted">Nothing stands out today.</p>'}</section>
      <section class="card"><h3>⚠️ Coming up (7 days)</h3>${upcoming.length ? `<ul class="hxi-up">${upcoming.join('')}</ul>` : '<p class="small muted">No busy days or exams ahead.</p>'}</section>
      <section class="card"><h3>🔗 Cross-app</h3>${cross.length ? `<ul class="hxs-l">${cross.map(hxSig).join('')}</ul>` : '<p class="small muted">No cross-app patterns right now.</p>'}${(hubSafe(() => inConnections(), []) || []).filter((c) => c.r != null && Math.abs(c.r) >= 0.4).map((c) => `<p class="small" style="margin:8px 0 0"><span class="hxs-k inline">Pattern</span> ${esc(c.h)}: ${inStrength(c.r).toLowerCase()} (r ${c.r}, ${c.n} days)</p>`).join('')}</section>
      <section class="card"><h3>🕘 Recent changes</h3>${changes}</section></div>
    <p class="hxi-askh">Ask Hub Intelligence</p>`;
  const hero = el.querySelector('.hi-hero'); hero?.insertAdjacentHTML('afterend', block);
}); }; }
// ---------- Ecosystem page ----------
SUBS.hub.push(['ecosystem', 'Ecosystem']); H3_I.ecosystem = '<circle cx="12" cy="12" r="3"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/><path d="m7 7 3 3M17 7l-3 3M7 17l3-3M17 17l-3-3"/>';
{ const g = H3_GROUPS.find((x) => x[0] === 'More'); if (g) g[1].splice(1, 0, 'ecosystem'); }
const HX_SUM = {
  gp: () => { const C = doc('gp-core'), t = todayIso(); return [`${(C?.tasks || []).filter((x) => !x.done).length} open tasks, ${(C?.tasks || []).filter((x) => x.top === t).length} in Top 3 today`, `${(doc('gp-d-' + t)?.blocks || []).length} blocks today, ${(doc('gp-d-' + t)?.blocks || []).filter((b) => b.done).length} done`]; },
  school: () => { const S = doc('life-school'), t = todayIso(), it = (S?.items || []).filter((x) => !x.done); return [`${it.filter((x) => x.due && x.due < t).length} overdue · ${it.filter((x) => x.due >= t && x.due <= shiftIso(t, 7)).length} due this week`, ...(S?.classes || []).filter((c) => c.slPct != null).slice(0, 4).map((c) => `${c.name}: ${Math.round(c.slPct)}%${c.letter ? ' ' + c.letter : ''}`), S?.gpa != null ? `GPA ${S.gpa}` : null].filter(Boolean); },
  btc: () => { const W = wrStats(mondayOf(todayIso())); return [`${W.S.makes.toLocaleString()} makes this week${W.S.pct != null ? ` (${W.S.pct}%)` : ''}`, `${fmtDur(W.S.train)} training, ${W.S.sessions} sessions`]; },
  rl: () => { const t = todayIso(), W = wrStats(mondayOf(t)); return [`Readiness today ${hubSafe(() => hpReady(t), null) ?? '—'} · week avg ${W.readyAvg ?? '—'}`, `Sleep ${W.S.sleepAvg != null ? r1(W.S.sleepAvg) + ' h' : '—'} avg (goal ${hubSafe(() => rvGoal(), 9)} h) · ${W.S.checks} check-ins`, (hubSafe(() => rvSore(t), []) || []).length ? `Sore: ${rvSore(t).map(([a]) => a).join(', ')}` : 'No soreness logged today']; },
  ml: () => { const t = todayIso(), T = totalsOf(t), G = targets(t), W = wrStats(mondayOf(t)); return [`Today ${Math.round(T.calories || 0)} / ${G.calories} kcal · ${Math.round(T.protein || 0)} / ${G.protein} g protein`, `${W.S.pro.length} days logged this week · protein avg ${W.S.proAvg != null ? Math.round(W.S.proAvg) + ' g' : '—'}`, hxPending() ? `⚠️ ${hxPending()} unsynced MacroLens save(s) on this device` : null].filter(Boolean); },
  aos: () => { const W = wrStats(mondayOf(todayIso())), A = hubSafe(() => h7Acwr(), null), S = hubSafe(() => snStats(), null); return [`${fmtDur(W.S.train)} training this week${A?.ok ? ` · load ${A.r}×` : ''}`, S?.n ? `${S.n} games · ${S.ppg ?? '—'} ppg` : 'No games logged', `${(doc('aos-tests')?.results || []).length} test results`]; },
};
let ecoAI = {}, ecoBusy = '';
HUB.ecosystem = (el) => {
  const sync = hxSyncState(), pend = hxPending();
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">⌘ MORE</p><h1>Ecosystem</h1><p class="hub-sum">All your apps are pages of one artifact sharing one account database. The Hub reads their data directly; this shows what is actually there.</p></section>
    <section class="card eco-sync"><div class="eco-st s-${sync}"><i></i><b>${{ synced: 'Account database: synced', loading: 'Account database: syncing…', error: 'Account database: not synced', local: 'This device only (open inside Claude to sync)' }[sync] || sync}</b></div>${pend ? `<p class="small" style="color:#fcd34d;margin:6px 0 0">${pend} MacroLens save(s) waiting on this device. Opening the Hub retries them.</p>` : ''}<p class="tiny muted" style="margin:6px 0 0">Apps update the shared data when you use them. Nothing runs in the background while every app is closed (the only exception: your scheduled phone messages).</p></section>
    <div class="eco-g">${HX_APPS.map((a) => { const s = hxAppStatus(a.id), stale = s.age != null && s.age > 3, A = AP_LIST.find((x) => x.id === a.id), L = hubSafe(() => HX_SUM[a.id](), []) || [];
      return `<section class="card eco-c" style="--ec:${a.color}"><div class="eco-h"><span class="ad-ic" style="--c:${a.color}">${A ? `<svg viewBox="0 0 24 24" class="h3-ic" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${AD_SVG[a.id] || ''}</svg>` : ''}</span><div><b>${a.name}</b><small class="eco-${!s.ok ? 'no' : stale ? 'old' : 'ok'}">${!s.ok ? 'No data yet' : s.latest ? `Latest data ${s.age === 0 ? 'today' : s.age === 1 ? 'yesterday' : fmtD(s.latest)}` : 'Connected'}</small></div>${A ? `<a class="btn sm" href="${A.href}" data-ml>Open</a>` : ''}</div>
        <p class="eco-have">${esc(s.have || '')}</p><h4 class="tk-g">Summary</h4><ul class="eco-sum">${L.map((x) => `<li>${esc(x)}</li>`).join('') || '<li class="muted">Nothing logged yet.</li>'}</ul>
        ${ecoAI[a.id] ? `<div class="eco-ai"><small>✦ Claude</small><p>${esc(ecoAI[a.id])}</p></div>` : ''}
        <details class="eco-d"><summary>What the Hub can see and do</summary><p><b>Reads:</b> ${esc(a.reads)}</p><p><b>Writes:</b> ${esc(a.writes)}</p><p><b>Limits:</b> ${esc(a.limits)}</p><p class="tiny muted">Data: ${a.docs.map(esc).join(', ')}</p></details>
        ${aiOn() ? `<button type="button" class="btn sm ghost" data-eco="${a.id}"${ecoBusy ? ' disabled' : ''}>${ecoBusy === a.id ? 'Summarizing…' : '✦ AI summary'}</button>` : ''}</section>`; }).join('')}</div>`;
};
async function ecoSummary(id) {
  if (!aiOn() || ecoBusy) return; ecoBusy = id; refresh(); const a = HX_APPS.find((x) => x.id === id);
  try { const r = await askAI(`${typeof ASK_RULES !== 'undefined' ? ASK_RULES : ''}\nSummarize the user's ${a.name} data in 3 short sentences: what's going well, what needs attention, one specific next step. Use only these facts.\nFACTS: ${JSON.stringify(HX_SUM[id]())}\nWEEK: ${JSON.stringify(hubSafe(() => wrPlain(wrStats(mondayOf(todayIso()))), {}))}\nReturn JSON: {"summary": string}`, true); ecoAI[id] = String(r.summary || ''); }
  catch (e) { toast(hubSafe(() => aiError(e), 'Couldn’t summarize.')); }
  ecoBusy = ''; refresh();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-hxs]'); if (b) { const s = hxSignals().find((x) => x.id === b.dataset.id); if (b.dataset.hxs === 'do' && s) return hxDo(s.action); if (b.dataset.hxs === 'hide') { const D = doc('hub-sig') || (cache['hub-sig'] = { v: 1, dismissed: {} }), t = todayIso(); D.dismissed = { [t]: [...(D.dismissed?.[t] || []), b.dataset.id] }; persist('hub-sig'); return refresh(); } }
  const c = e.target.closest('[data-eco]'); if (c) return ecoSummary(c.dataset.eco);
});
window.Ecosystem = { ...(window.Ecosystem || {}), hx: { ...(window.Ecosystem?.hx || {}), ctx: hxCtx, signals: hxSignals, free: hxFree, apps: HX_APPS, status: hxAppStatus } };
