// ===================== Hub 2.0 — Phase 3: Hub Intelligence · Weekly Review · recommendations =====================
// Real AI only: Claude through the artifact "sample" capability (askAI, same as Ask/Coach/Directors). When it is not
// available (page opened outside Claude) the AI parts say so; everything computed from data still works.
//  · Hub Intelligence (tab "ask"): bigger data context (hubContext + tasks, projects, Body, this/last week, month),
//    grouped prompts, answers with proposed actions (task / calendar block / Top 3) that you approve one by one.
//    History in doc "hub-ask" (items gain an optional "actions" list).
//  · Weekly Review (tab "review", Insights): numbers computed from your logs (tasks done and missed, basketball,
//    school, health, habits, goals, next week), charts, comparison with the week before; "Write my review" asks Claude
//    for 3 wins / 3 to improve / 3 priorities from those numbers only. Saved per week in doc "hub-reviews" { weeks }.
//  · Daily briefing: "Suggested next" (rules on real data, labeled) + optional Claude recommendations cached per day
//    in doc "hub-recs" { date, recs: [{ text, why }] }.
SUBS.hub.push(['review', 'Weekly review']);
H3_I.review = '<path d="M4 19h16M7 16V9M12 16V5M17 16v-4"/><circle cx="17" cy="8" r="2"/>';
{ const g = H3_GROUPS.find((x) => x[0] === 'Insights'); if (g) g[1].splice(1, 0, 'review'); }
H5_SPACES.insights.kids = ['review', ...H5_SPACES.insights.kids]; H5_PARENT.review = 'insights';
hubSafe(() => { const i = AD_INTEL.findIndex((x) => x[0] === 'report'); AD_INTEL.splice(i < 0 ? 2 : i, 0, ['review', 'Weekly review', 'Your week as a performance report']); });

// ---------- shared: one week of numbers ----------
function wrStats(mon) {
  const days = Array.from({ length: 7 }, (_, i) => shiftIso(mon, i)), end = shiftIso(mon, 6), t = todayIso(), S = h4Stats(days);
  const T = tkCore().tasks || [], inWk = (ms) => ms && isoDate(new Date(ms)) >= mon && isoDate(new Date(ms)) <= end;
  const done = T.filter((x) => x.done && inWk(x.doneAt)), missed = tkAll().filter((x) => !x.done && x.due && x.due >= mon && x.due <= end && x.due < t);
  const school = (doc('life-school')?.items || []).filter((x) => x.due >= mon && x.due <= end), schoolDone = school.filter((x) => x.done).length;
  const games = (hubSafe(() => snReal(), []) || []).filter((g) => g.date >= mon && g.date <= end);
  const H = doc('hub-habits'), HL = (H?.list || []).filter((h) => !h.auto), past = days.filter((d) => d <= t), habPoss = HL.length * past.length, habDone = past.reduce((a, d) => a + HL.filter((h) => H?.log?.[d]?.[h.id]).length, 0);
  const WG = doc('hub-weekgoals')?.weeks?.[mon] || [], strain = days.map((d) => (d <= t ? hubSafe(() => h6Strain(d).strain, null) : null)), ready = days.map((d) => hubSafe(() => hpReady(d), null)), N = doc('rl-sleep')?.nights || {}, sleep = days.map((d) => N[d]?.asleepH ?? null);
  const P = doc('hub-pulse')?.days || {}, pulse = days.map((d) => P[d]?.rhr).filter((x) => x > 0), av = (a) => { const v = a.filter((x) => x != null); return v.length ? r1(v.reduce((s, x) => s + x, 0) / v.length) : null; };
  return { mon, end, days, S, done, missed, school: school.length, schoolDone, games, habPct: habPoss ? Math.round(habDone / habPoss * 100) : null, wg: WG, strain, ready, sleep, strainAvg: av(strain), readyAvg: av(ready), pulseAvg: av(pulse), hb: HL.length };
}
const wrPlain = (W) => ({ week: `${W.mon} to ${W.end}`, tasksDone: W.done.map((x) => x.title), tasksMissed: W.missed.map((x) => `${x.title} (due ${x.due})`), training: { minutes: W.S.train, sessions: W.S.sessions, makes: W.S.makes, attempts: W.S.att, shootingPct: W.S.pct, games: W.games.map((g) => ({ date: g.date, opp: g.opp, pts: g.pts ?? null })) }, school: { itemsDue: W.school, done: W.schoolDone, focusMinutes: W.S.focus }, health: { sleepAvgH: W.S.sleepAvg != null ? r1(W.S.sleepAvg) : null, readinessAvg: W.readyAvg, strainAvg: W.strainAvg, morningPulseAvg: W.pulseAvg, proteinAvgG: W.S.proAvg != null ? Math.round(W.S.proAvg) : null, checkIns: W.S.checks }, habitsPct: W.habPct, weekGoals: W.wg.map((g) => ({ text: g.text || g.title, done: !!g.done })), activeDays: W.S.active });

// ---------- Hub Intelligence ----------
function hiContext() {
  const t = todayIso(), base = hubSafe(() => hubContext(), {}) || {}, m = mondayOf(t);
  return { ...base,
    tasks: { open: tkAll().filter((x) => !x.done).slice(0, 40).map((x) => ({ title: x.title, category: x.cat, priority: x.pri, due: x.due, est: x.est, top3: x.top, source: x.src === 'sl' ? 'Student Lens' : 'Gameplan', project: x.proj ? (pjDoc().list || []).find((p) => p.id === x.proj)?.name || null : null })), overdue: tkAll().filter((x) => !x.done && x.due && x.due < t).length, doneLast14: (tkCore().tasks || []).filter((x) => x.done && x.doneAt > Date.now() - 14 * 864e5).map((x) => ({ title: x.title, on: isoDate(new Date(x.doneAt)) })) },
    projects: (pjDoc().list || []).map((p) => ({ name: p.name, status: p.status, deadline: p.deadline || null, progressPct: pjProg(p).pct, openMilestones: (p.milestones || []).filter((x) => !x.done).map((x) => x.title) })),
    body: { strainToday: hubSafe(() => h6Strain(t).strain, null), strainTarget: hubSafe(() => h6Target(t), null), pulse: hubSafe(() => h6Pulse(t), null), sleepNeedTonight: hubSafe(() => h6Need(t), null), trainingLoadRatio: hubSafe(() => h7Acwr(), null), habitImpact: hubSafe(() => h7Impact().rows.slice(0, 5), []) },
    thisWeek: hubSafe(() => wrPlain(wrStats(m)), null), lastWeek: hubSafe(() => wrPlain(wrStats(shiftIso(m, -7))), null),
    thisMonth: hubSafe(() => { const s = h4Stats(h4Month(0).days.filter((d) => d <= t)); return { activeDays: s.active, trainingMin: s.train, sessions: s.sessions, makes: s.makes, sleepAvgH: s.sleepAvg != null ? r1(s.sleepAvg) : null, focusMin: s.focus, checkIns: s.checks }; }, null),
    lastMonth: hubSafe(() => { const s = h4Stats(h4Month(-1).days); return { activeDays: s.active, trainingMin: s.train, makes: s.makes, sleepAvgH: s.sleepAvg != null ? r1(s.sleepAvg) : null, focusMin: s.focus }; }, null),
    notes: (ntDoc().list || []).slice(-10).map((n) => ({ title: n.title, type: n.cat })),
  };
}
const HI_GROUPS = [['Today', ['What should I prioritize today?', 'What should I do in my next free block?', 'Am I ready to train hard today?']], ['Plan', ['Organize my upcoming week', 'Plan my study time before the Dec 16 exams', 'What assignments are coming up?']], ['Analyze', ['How productive was I this month?', 'How much time did I spend on basketball?', 'What have I been neglecting?', 'How has my recovery changed this month?']]];
const HI_RULES = `${typeof ASK_RULES !== 'undefined' ? ASK_RULES : ''}
You are Hub Intelligence. Besides answering, you may PROPOSE up to 4 concrete actions the user can approve with one tap. Only propose actions that follow directly from the question and the data. Action types:
- {"type":"task","title":string,"due":"YYYY-MM-DD"|null,"category":"school"|"basketball"|"health"|"project"|"personal","priority":"high"|"medium"|"low","est":minutes|null}
- {"type":"block","title":string,"date":"YYYY-MM-DD","start":"HH:MM","mins":number} (a time block on that day's plan; pick free times from the schedule)
- {"type":"top3","title":string} (must match the title of an existing open task)
Return JSON: {"answer": string (plain text, "- " bullets allowed, under 250 words unless a plan was asked for), "actions": [ ... ]}`;
let hiBusy = false, hiPending = '';
async function hiRun(q) {
  q = String(q || '').trim(); if (!q || hiBusy) return; if (!aiOn()) return toast('Hub Intelligence needs Claude: open the Hub inside the Claude app.');
  hiBusy = true; hiPending = q; refresh();
  try {
    const hist = askDoc().items.slice(-4).map((x) => `Q: ${x.q}\nA: ${x.a}`).join('\n\n');
    const r = await askAI(`${HI_RULES}\n\nDATA:\n${JSON.stringify(hiContext())}\n\n${hist ? `Earlier in this chat:\n${hist}\n\n` : ''}Question: ${q}`, true);
    const acts = (Array.isArray(r?.actions) ? r.actions : []).slice(0, 4).filter((a) => a && ['task', 'block', 'top3'].includes(a.type) && a.title).map((a) => ({ ...a, id: uid('ha'), state: 'new' }));
    const D = askDoc(); D.items = [...D.items, { q, a: String(r?.answer || '').trim() || 'No answer came back. Try again.', at: Date.now(), actions: acts }].slice(-30); cache['hub-ask'] = D; persist('hub-ask');
  } catch (e) { toast(hubSafe(() => aiError(e), 'Hub Intelligence couldn’t answer. Try again.')); }
  hiBusy = false; hiPending = ''; refresh();
}
function hiApply(itemAt, actId) {
  const D = askDoc(), it = D.items.find((x) => String(x.at) === String(itemAt)), a = it?.actions?.find((x) => x.id === actId); if (!a || a.state !== 'new') return;
  const C = tkCore(); C.tasks = C.tasks || [];
  if (a.type === 'task') { const pr = a.priority || 'medium'; C.tasks.push({ id: uid('t'), title: String(a.title).slice(0, 90), u: pr === 'high', i: pr !== 'low', due: /^\d{4}-\d{2}-\d{2}$/.test(a.due || '') ? a.due : '', done: false, top: null, created: Date.now(), cat: a.category || 'personal', est: Number(a.est) || null, src: 'Hub Intelligence' }); persist('gp-core'); }
  else if (a.type === 'top3') { const x = C.tasks.find((y) => !y.done && y.title.toLowerCase() === String(a.title).toLowerCase()); if (!x) return toast('That task isn’t on your list anymore'); x.top = todayIso(); persist('gp-core'); }
  else if (a.type === 'block') { if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date || '') || !/^\d{1,2}:\d{2}$/.test(a.start || '')) return toast('That block is missing a date or time'); const k = 'gp-d-' + a.date, G = doc(k) || (cache[k] = { blocks: [], entries: [], night: { done: {}, completedAt: null } }); G.blocks = [...(G.blocks || []), { id: uid('b'), title: String(a.title).slice(0, 80), start: a.start.padStart(5, '0'), mins: Math.max(10, Math.min(240, Number(a.mins) || 30)), type: 'focus', done: false, src: 'Hub Intelligence' }]; persist(k); }
  a.state = 'done'; cache['hub-ask'] = D; persist('hub-ask'); hubSafe(() => saveBrief()); toast({ task: 'Task added', top3: 'Added to Top 3', block: `Block added to ${fmtDL(a.date)}` }[a.type]); refresh();
}
const hiActTxt = (a) => (a.type === 'task' ? `☑️ Add task: ${a.title}${a.due ? ` · due ${fmtD(a.due)}` : ''}` : a.type === 'block' ? `🗓️ Block: ${a.title} · ${fmtD(a.date)} ${fmtClock(a.start)} · ${a.mins || 30} min` : `⭐ Top 3: ${a.title}`);
HUB.ask = (el) => {
  const items = askDoc().items.slice().reverse();
  el.innerHTML = `<section class="hi-hero"><span class="hx-ai big" aria-hidden="true">✦</span><div><p class="h5-kick">MORE</p><h1>Hub Intelligence</h1><p>Reads your schedule, tasks, school, training, recovery and food. Suggests actions; nothing changes until you tap Add.</p></div></section>
    ${aiOn() ? '' : '<div class="hx-empty" style="margin-bottom:14px"><b>Needs Claude</b><span>Open the Hub inside the Claude app or claude.ai to ask questions. Everything else in the Hub works without it.</span></div>'}
    <section class="card hi-box"><form id="hi-f"><textarea id="hi-q" rows="2" maxlength="600" placeholder="Ask anything about your life, schedule or progress…"${hiBusy ? ' disabled' : ''}></textarea><div class="row" style="justify-content:space-between;gap:8px;margin-top:8px"><span class="tiny muted">Answers use only your Hub data.</span><button class="btn primary" type="submit"${hiBusy || !aiOn() ? ' disabled' : ''}>${hiBusy ? 'Thinking…' : 'Ask ✦'}</button></div></form>
      <div class="hi-groups">${HI_GROUPS.map(([g, qs]) => `<div><small>${g}</small><div class="hi-chips">${qs.map((q) => `<button type="button" class="chip" data-hiq="${esc(q)}"${hiBusy || !aiOn() ? ' disabled' : ''}>${esc(q)}</button>`).join('')}</div></div>`).join('')}</div></section>
    ${hiPending ? `<section class="card hi-a"><b class="ask-qt">${esc(hiPending)}</b><p class="muted hi-think">Reading your Hub<span>.</span><span>.</span><span>.</span></p></section>` : ''}
    ${items.map((x) => `<section class="card hi-a"><div class="row" style="justify-content:space-between;gap:8px"><b class="ask-qt">${esc(x.q)}</b><span class="tiny muted">${fmtD(isoOf(x.at))}</span></div><div class="ask-body">${hubSafe(() => askFormat(x.a), esc(x.a))}</div>
      ${(x.actions || []).length ? `<div class="hi-acts"><small>Suggested actions</small>${x.actions.map((a) => `<div class="hi-act ${a.state}"><span>${esc(hiActTxt(a))}</span>${a.state === 'done' ? '<em>Added ✓</em>' : `<button type="button" class="btn sm primary" data-hia="${a.id}" data-at="${x.at}">Add</button>`}</div>`).join('')}</div>` : ''}</section>`).join('')}
    ${items.length ? '<div style="text-align:center;margin:10px 0"><button type="button" class="btn sm ghost" data-hiclear>Clear history</button></div>' : ''}`;
  const f = el.querySelector('#hi-f'); if (f) f.onsubmit = (e) => { e.preventDefault(); hiRun(el.querySelector('#hi-q').value); };
  const ta = el.querySelector('#hi-q'); if (ta) ta.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); hiRun(ta.value); } };
};

// ---------- Weekly Review ----------
const wrDoc = () => doc('hub-reviews') || (cache['hub-reviews'] = { v: 1, weeks: {} });
let wrOff = 0, wrBusy = false;
function wrRules(W, P) { // from numbers only, labeled as such
  const win = [], imp = [];
  if (W.done.length) win.push(`Finished ${W.done.length} task${W.done.length > 1 ? 's' : ''}`);
  if (W.S.makes && W.S.makes >= (P.S.makes || 0)) win.push(`${W.S.makes.toLocaleString()} makes${P.S.makes ? ` (${P.S.makes.toLocaleString()} last week)` : ''}`);
  if (W.S.train > P.S.train && W.S.train) win.push(`More training than last week: ${fmtDur(W.S.train)}`);
  if (W.S.checks >= 5) win.push(`Checked in ${W.S.checks} mornings`);
  if (W.missed.length) imp.push(`${W.missed.length} task${W.missed.length > 1 ? 's' : ''} missed their due date`);
  if (W.S.sleepAvg != null && W.S.sleepAvg < (hubSafe(() => rvGoal(), 9) - 0.75)) imp.push(`Sleep averaged ${r1(W.S.sleepAvg)} h, under your ${hubSafe(() => rvGoal(), 9)} h goal`);
  if (W.habPct != null && W.habPct < 60) imp.push(`Habits at ${W.habPct}%`);
  if (W.S.checks < 3) imp.push(`Only ${W.S.checks} morning check-ins`);
  return { win: win.slice(0, 3), imp: imp.slice(0, 3) };
}
async function wrWrite(mon) {
  if (!aiOn()) return toast('Writing the review needs Claude: open the Hub inside the Claude app.'); if (wrBusy) return;
  wrBusy = true; refresh();
  try {
    const W = wrStats(mon), P = wrStats(shiftIso(mon, -7)), nx = shiftIso(mon, 7), next = { tasksDue: tkAll().filter((x) => !x.done && x.due >= nx && x.due <= shiftIso(nx, 6)).map((x) => `${x.title} (${x.due})`), games: (hubSafe(() => snSched(nx, shiftIso(nx, 6)), []) || []).filter((s) => s.kind !== 'scout').map((g) => `${g.date} ${g.home === 'away' ? '@' : 'vs'} ${g.opp}`) };
    const r = await askAI(`${typeof ASK_RULES !== 'undefined' ? ASK_RULES : ''}\nWrite a weekly performance review for the user from these numbers ONLY. Be specific (use the numbers), honest about misses, encouraging but not fluffy. Correlation is not causation.\nTHIS WEEK: ${JSON.stringify(wrPlain(W))}\nWEEK BEFORE: ${JSON.stringify(wrPlain(P))}\nNEXT WEEK: ${JSON.stringify(next)}\nReturn JSON: {"summary": string (2-3 sentences), "wins": [3 strings], "improve": [3 strings], "priorities": [3 strings for next week, each a concrete action]}`, true);
    const D = wrDoc(); D.weeks = { ...(D.weeks || {}), [mon]: { ...(D.weeks?.[mon] || {}), at: Date.now(), summary: String(r.summary || ''), wins: (r.wins || []).slice(0, 3).map(String), improve: (r.improve || []).slice(0, 3).map(String), priorities: (r.priorities || []).slice(0, 3).map(String) } }; persist('hub-reviews');
  } catch (e) { toast(hubSafe(() => aiError(e), 'Couldn’t write the review. Try again.')); }
  wrBusy = false; refresh();
}
HUB.review = (el) => {
  const mon = shiftIso(mondayOf(todayIso()), -7 * wrOff), W = wrStats(mon), P = wrStats(shiftIso(mon, -7)), R = wrDoc().weeks?.[mon]?.wins ? wrDoc().weeks[mon] : null, rules = wrRules(W, P), cur = wrOff === 0, g = hubSafe(() => rvGoal(), 9);
  const nx = shiftIso(mon, 7), upT = tkAll().filter((x) => !x.done && x.due >= nx && x.due <= shiftIso(nx, 6)), upG = (hubSafe(() => snSched(nx, shiftIso(nx, 6)), []) || []).filter((s) => s.kind !== 'scout');
  const kp = (l, v, s, c) => `<div class="hx-m" style="--c:${c}"><small>${l}</small><b>${v}</b><span>${s}</span></div>`, lbl = W.days.map((d) => DOW[parseIso(d).getDay()].slice(0, 2));
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">📊 INSIGHTS</p><h1>Weekly review</h1><p class="hub-sum">${fmtD(mon)} – ${fmtD(W.end)}${cur ? ' · so far' : ''}</p></section>
    <div class="row h4-mnav"><button type="button" class="btn sm" data-wr="-1"${wrOff >= 11 ? ' disabled' : ''}>← Earlier</button><b>${cur ? 'This week' : wrOff === 1 ? 'Last week' : `${wrOff} weeks ago`}</b><button type="button" class="btn sm" data-wr="1"${cur ? ' disabled' : ''}>Later →</button></div>
    <section class="hx-metrics wr-k">${kp('Tasks done', W.done.length, `${W.missed.length} missed`, '#14b8a6')}${kp('Training', fmtDur(W.S.train), `${W.S.sessions} sessions`, '#fb923c')}${kp('Makes', W.S.makes.toLocaleString(), W.S.pct != null ? `${W.S.pct}%` : 'no shots logged', '#22d3ee')}${kp('Sleep', W.S.sleepAvg != null ? r1(W.S.sleepAvg) + ' h' : '—', `goal ${g} h`, '#8b5cf6')}${kp('Habits', W.habPct != null ? W.habPct + '%' : '—', W.hb ? `${W.hb} habits` : 'none set up', '#6366f1')}</section>
    <section class="card hx-brief wr-ai"><div class="hx-bh"><span class="hx-ai" aria-hidden="true">✦</span><div><h3>Your review</h3><small>${R ? `Written by Claude from this week’s numbers · ${fmtD(isoOf(R.at))}` : 'From your numbers'}</small></div></div>
      ${R ? `${R.summary ? `<p class="wr-sum">${esc(R.summary)}</p>` : ''}<div class="wr-3">${[['🏆 Wins', R.wins, 'w'], ['🔧 To improve', R.improve, 'i'], ['🎯 Next week', R.priorities, 'p']].map(([h, L, c]) => `<div class="wr-col ${c}"><h4>${h}</h4><ol>${L.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div>`).join('')}</div>`
        : `<div class="wr-3">${[['🏆 Wins', rules.win, 'w'], ['🔧 To improve', rules.imp, 'i']].map(([h, L, c]) => `<div class="wr-col ${c}"><h4>${h}</h4>${L.length ? `<ol>${L.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : '<p class="small muted">Not enough logged yet.</p>'}</div>`).join('')}</div>`}
      <div class="hx-bact"><button type="button" class="btn sm${R ? '' : ' primary'}" data-wrw="${mon}"${wrBusy || !aiOn() ? ' disabled' : ''}>${wrBusy ? 'Writing…' : R ? '✦ Rewrite' : '✦ Write my review'}</button>${aiOn() ? '' : '<span class="tiny muted">Needs Claude</span>'}</div></section>
    <div class="h4-rgrid">
      <section class="card"><h3>🔥 Strain by day</h3>${W.strain.some((v) => v) ? h3BarsSvg(W.strain.map((v) => v || 0), { labels: lbl, fmt: (v) => r1(v), c1: '#4f7dff', c2: '#8b5cf6', title: 'Strain by day', h: 140 }) : h3Empty('No training logged this week.')}</section>
      <section class="card"><h3>😴 Sleep and readiness</h3>${W.sleep.some((v) => v != null) || W.ready.some((v) => v != null) ? h3LineSvg([{ pts: W.sleep, color: '#8b5cf6', name: 'Sleep' }], { labels: lbl, target: g, targetLabel: 'Goal', fmt: (v) => r1(v) + 'h', title: 'Sleep', h: 140 }) + (W.readyAvg != null ? `<p class="tiny muted" style="margin:4px 0 0">Readiness avg ${W.readyAvg}${W.pulseAvg ? ` · morning pulse avg ${W.pulseAvg}` : ''}</p>` : '') : h3Empty('No sleep logged this week.')}</section>
    </div>
    <div class="h4-rgrid">
      <section class="card"><h3>☑️ Tasks</h3>${W.done.length ? `<ul class="hx-al">${W.done.slice(0, 8).map((x) => `<li><span class="hx-ai2">✅</span><div><b>${esc(x.title)}</b><small>${fmtDL(isoDate(new Date(x.doneAt)))}</small></div></li>`).join('')}</ul>` : '<p class="small muted">No tasks marked done this week.</p>'}${W.missed.length ? `<h4 class="tk-g" style="margin-top:12px">Missed</h4><ul class="hx-al">${W.missed.slice(0, 6).map((x) => `<li><span class="hx-ai2">⏰</span><div><b>${esc(x.title)}</b><small>due ${fmtDL(x.due)}</small></div></li>`).join('')}</ul>` : ''}</section>
      <section class="card"><h3>📚 School · 🏀 Basketball</h3><ul class="h6-parts"><li><span>School items due</span><small>${W.schoolDone}/${W.school} done</small></li><li><span>Focused study</span><small>${fmtDur(W.S.focus)}</small></li><li><span>Training sessions</span><small>${W.S.sessions}</small></li><li><span>Games</span><small>${W.games.length ? W.games.map((x) => `${x.opp || ''}${x.pts != null ? ` ${x.pts} pts` : ''}`).join(', ') : 'none'}</small></li><li><span>Week goals</span><small>${W.wg.length ? `${W.wg.filter((x) => x.done).length}/${W.wg.length}` : 'none set'}</small></li></ul></section>
    </div>
    <section class="card h4-cmp"><div class="row" style="justify-content:space-between"><h3>⚖️ vs the week before</h3></div><ul class="h4-cmpl"><li class="hd"><span></span><span></span><b>This</b><small>Before</small><em></em></li>${h4CmpRows(W.S, P.S)}</ul></section>
    <section class="card"><h3>➡️ Next week</h3>${upT.length || upG.length ? `<ul class="h6-parts">${upG.map((x) => `<li><span>🏀 ${x.home === 'away' ? '@' : 'vs'} ${esc(x.opp)}</span><small>${fmtDL(x.date)}</small></li>`).join('')}${upT.slice(0, 8).map((x) => `<li><span>☑️ ${esc(x.title)}</span><small>${fmtDL(x.due)}</small></li>`).join('')}</ul>` : '<p class="small muted">Nothing scheduled yet.</p>'}</section>`;
};
{ const _m = ibMsgs; ibMsgs = function (t = todayIso()) { const M = _m(t); if (parseIso(t).getDay() === 0 && nowM() >= 17 * 60) M.push({ id: 'review', at: 17 * 60, icon: '📊', title: 'Weekly review is ready', text: 'Open Insights → Weekly review to see your week and write next week’s priorities.' }); return M.sort((a, b) => b.at - a.at); }; }

// ---------- recommendations in the briefing ----------
function recRules() {
  const t = todayIso(), out = [], P = hxPriorities(), over = P.filter((x) => x.bucket === 'overdue'), rd = hubSafe(() => hpReady(t), null), D = hubSafe(() => h2Debt(t), null), A = hubSafe(() => h7Acwr(), null), pu = hubSafe(() => h6Pulse(t), null);
  if (P[0]) out.push(`Start with “${P[0].title}” (${P[0].bucket === 'overdue' ? 'overdue' : P[0].bucket === 'today' ? 'due today' : 'top priority'}).`);
  if (over.length >= 3) out.push(`${over.length} overdue items: block 30 minutes today to clear the two oldest.`);
  if (pu?.flag === 'high') out.push(`Morning pulse is ${pu.diff} above normal: keep training light and hydrate.`);
  else if (rd != null && rd < 55) out.push(`Readiness ${rd}: skill work over hard conditioning today.`);
  if (A?.ok && A.r > 1.3) out.push(`Training load is ${A.r}× your average: skip extra jumping/conditioning.`);
  if (D?.debt > 3) out.push(`Sleep debt ${D.debt} h this week: lights out by ${fmtClock(D.bed)}.`);
  return out.slice(0, 3);
}
const recDoc = () => doc('hub-recs');
let recBusy = false;
async function recAI() {
  if (!aiOn()) return toast('Needs Claude: open the Hub inside the Claude app.'); if (recBusy) return; recBusy = true; refresh();
  try { const r = await askAI(`${HI_RULES.split('Return JSON')[0]}\nGive the user exactly 3 recommendations for the rest of TODAY, most important first, each tied to specific data (a task, a time, a number). Return JSON: {"recs":[{"text": string (one sentence, an action), "why": string (short, cites the data)}]}\nDATA:\n${JSON.stringify(hiContext())}`, true);
    cache['hub-recs'] = { v: 1, date: todayIso(), at: Date.now(), recs: (r.recs || []).slice(0, 3).map((x) => ({ text: String(x.text || ''), why: String(x.why || '') })) }; persist('hub-recs'); }
  catch (e) { toast(hubSafe(() => aiError(e), 'Couldn’t get recommendations.')); }
  recBusy = false; refresh();
}
{ const _b = hxBrief; hxBrief = function (free) { const h = _b(free), R = recDoc(), ai = R?.date === todayIso() ? R.recs : null, rules = recRules();
  const block = `<div class="rec"><div class="rec-h"><small>${ai ? `✦ Suggested by Claude · ${tdClock(new Date(R.at).getHours() * 60 + new Date(R.at).getMinutes())}` : 'Suggested next · from your data'}</small>${aiOn() ? `<button type="button" class="linkish" data-rec="ai"${recBusy ? ' disabled' : ''}>${recBusy ? 'Thinking…' : ai ? 'Refresh' : '✦ Ask Claude'}</button>` : ''}</div>
    ${(ai || rules.map((text) => ({ text }))).length ? `<ol>${(ai || rules.map((text) => ({ text }))).map((x) => `<li><b>${esc(x.text)}</b>${x.why ? `<small>${esc(x.why)}</small>` : ''}</li>`).join('')}</ol>` : '<p class="small muted" style="margin:4px 0 0">Nothing urgent. Good time to get ahead on next week.</p>'}</div>`;
  return h.replace('<div class="hx-bact">', block + '<div class="hx-bact">'); }; }
document.addEventListener('click', (e) => {
  const q = e.target.closest('[data-hiq]'); if (q) return hiRun(q.dataset.hiq);
  const a = e.target.closest('[data-hia]'); if (a) return hiApply(a.dataset.at, a.dataset.hia);
  if (e.target.closest('[data-hiclear]')) { cache['hub-ask'] = { v: 1, items: [] }; persist('hub-ask'); return refresh(); }
  const w = e.target.closest('[data-wr]'); if (w) { wrOff = Math.max(0, Math.min(11, wrOff - Number(w.dataset.wr))); return refresh(); }
  const ww = e.target.closest('[data-wrw]'); if (ww) return wrWrite(ww.dataset.wrw);
  if (e.target.closest('[data-rec="ai"]')) return recAI();
});
window.Ecosystem = { ...(window.Ecosystem || {}), intel: { context: hiContext, week: wrStats, recs: recRules } };
