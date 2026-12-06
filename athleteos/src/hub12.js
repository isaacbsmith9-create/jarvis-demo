// ===================== Hub 2.0 — Phase 4: Insights center =====================
// One analytics home for the Insights tab. Everything is computed from logged data; empty states when it isn't there.
//  · Range: 4 or 12 weeks (weekly buckets from wrStats). Tabs: Overview · Productivity · Basketball · Physical ·
//    Academic · Goals & projects · Connections. Desktop shows wide multi-chart grids; phone shows one column.
//  · Connections: Pearson r on daily (or weekly) pairs from the last 60 days. Shown only with 10+ paired days and
//    labeled by strength; "pattern, not proof" is always stated. Never shown as cause.
//  · Historical: this month vs last, best week in range, week-by-week table.
let inRng = 4, inTb = 'overview';
const IN_TABS = [['overview', 'Overview'], ['productivity', 'Productivity'], ['basketball', 'Basketball'], ['physical', 'Physical'], ['academic', 'Academic'], ['goals', 'Goals & projects'], ['connections', 'Connections']];
function inWeeks(n) {
  const m = mondayOf(todayIso()), t = todayIso();
  return Array.from({ length: n }, (_, i) => shiftIso(m, (i - n + 1) * 7)).map((mon) => { const W = wrStats(mon); const days = W.days.filter((d) => d <= t), trDays = days.filter((d) => (hubSafe(() => trainingOf(d).mins, 0) || 0) > 0).length;
    const rate = W.done.length + W.missed.length ? Math.round(W.done.length / (W.done.length + W.missed.length) * 100) : null; return { ...W, trDays, rate, lbl: `${parseIso(mon).getMonth() + 1}/${parseIso(mon).getDate()}` }; });
}
const inAvg = (a) => { const v = a.filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
function inCorr(pairs) {
  const P = pairs.filter(([a, b]) => a != null && b != null && isFinite(a) && isFinite(b)); const n = P.length; if (n < 10) return { n, r: null };
  const mx = P.reduce((s, p) => s + p[0], 0) / n, my = P.reduce((s, p) => s + p[1], 0) / n; let sxy = 0, sx = 0, sy = 0; for (const [a, b] of P) { sxy += (a - mx) * (b - my); sx += (a - mx) ** 2; sy += (b - my) ** 2; }
  return { n, r: sx && sy ? Math.round(sxy / Math.sqrt(sx * sy) * 100) / 100 : null, P };
}
const inStrength = (r) => { const a = Math.abs(r); return a < 0.2 ? 'No clear relationship' : `${a < 0.4 ? 'Weak' : a < 0.6 ? 'Moderate' : 'Strong'} ${r > 0 ? 'positive' : 'negative'}`; };
function inScatter(P, xl, yl) {
  const W = 300, H = 170, L = 34, B = 24, T = 8, R = 8, xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs) || x0 + 1, y0 = Math.min(...ys), y1 = Math.max(...ys) || y0 + 1;
  const x = (v) => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R), y = (v) => T + (1 - (v - y0) / (y1 - y0 || 1)) * (H - T - B);
  return `<svg viewBox="0 0 ${W} ${H}" class="h3-svg in-sc" role="img" aria-label="${esc(xl)} vs ${esc(yl)}"><line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" class="h3-grid"/><line x1="${L}" x2="${L}" y1="${T}" y2="${H - B}" class="h3-grid"/>
    ${P.map(([a, b]) => `<circle cx="${r1(x(a))}" cy="${r1(y(b))}" r="3.6"/>`).join('')}<text x="${(W + L) / 2}" y="${H - 6}" text-anchor="middle" class="h3-ax">${esc(xl)}</text><text x="10" y="${(H - B) / 2}" text-anchor="middle" class="h3-ax" transform="rotate(-90 10 ${(H - B) / 2})">${esc(yl)}</text>
    <text x="${L - 4}" y="${T + 8}" text-anchor="end" class="h3-ax">${r1(y1)}</text><text x="${L - 4}" y="${H - B}" text-anchor="end" class="h3-ax">${r1(y0)}</text></svg>`;
}
function inConnections() {
  const t = todayIso(), days = Array.from({ length: 60 }, (_, i) => shiftIso(t, i - 59)), N = doc('rl-sleep')?.nights || {}, rd = (d) => hubSafe(() => hpReady(d), null), st = (d) => hubSafe(() => h6Strain(d).strain, null);
  const pct = (d) => { let m = 0, a = 0; for (const w of dayDoc(d)?.exercise || []) if (w.btc) { m += w.btc.makes || 0; a += w.btc.attempts || w.btc.shots || 0; } return a >= 20 ? Math.round(m / a * 100) : null; };
  const W = inWeeks(12);
  const defs = [
    ['Sleep → readiness', 'Hours slept vs that morning’s readiness', days.map((d) => [N[d]?.asleepH ?? null, rd(d)]), 'Sleep (h)', 'Readiness'],
    ['Strain → next readiness', 'A day’s strain vs readiness the next morning', days.slice(0, -1).map((d) => [st(d) || null, rd(shiftIso(d, 1))]), 'Strain', 'Next readiness'],
    ['Strain → that night’s sleep', 'Harder days vs hours slept that night', days.slice(0, -1).map((d) => [st(d) || null, N[shiftIso(d, 1)]?.asleepH ?? null]), 'Strain', 'Sleep (h)'],
    ['Sleep → shooting %', 'Hours slept vs shooting % that day (20+ shots)', days.map((d) => [N[d]?.asleepH ?? null, pct(d)]), 'Sleep (h)', 'Shooting %'],
    ['Training vs tasks done (weekly)', 'Weekly training minutes vs tasks finished', W.map((w) => [w.S.train || null, w.done.length]), 'Training (min)', 'Tasks done'],
    ['School load vs study time (weekly)', 'School items due vs focused study minutes', W.map((w) => [w.school || null, w.S.focus]), 'Items due', 'Study (min)'],
  ];
  return defs.map(([h, s, pairs, xl, yl]) => ({ h, s, xl, yl, ...inCorr(pairs) }));
}
function inPanel(title, sub, body, cls = '') { return `<section class="card in-p ${cls}"><div class="h3-ph"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div>${body}</section>`; }
const inBars = (W, f, o = {}) => { const v = W.map(f); return v.some((x) => x) ? h3BarsSvg(v.map((x) => x || 0), { labels: W.map((w) => w.lbl), h: 160, ...o }) : h3Empty(o.empty || 'Nothing logged in this range.'); };
const inLine = (W, f, color, o = {}) => { const v = W.map(f); return v.filter((x) => x != null).length >= 2 ? h3LineSvg([{ pts: v, color, name: o.title || '' }], { labels: W.map((w) => w.lbl), h: 160, ...o }) : h3Empty(o.empty || 'Need at least 2 weeks of data.'); };
function inKpis(W) {
  const cur = W[W.length - 1], prev = W[W.length - 2] || null, tot = (f) => W.reduce((a, w) => a + (f(w) || 0), 0), k = (l, v, s, c) => `<div class="hx-m" style="--c:${c}"><small>${l}</small><b>${v}</b><span>${s}</span></div>`;
  const rate = inAvg(W.map((w) => w.rate));
  return `<section class="hx-metrics in-k">${k('Tasks done', tot((w) => w.done.length), `${rate != null ? Math.round(rate) + '% on time' : 'no due tasks'} · ${inRng} wks`, '#14b8a6')}${k('Training', fmtDur(tot((w) => w.S.train)), `${r1(inAvg(W.map((w) => w.trDays)) || 0)} days/wk`, '#fb923c')}${k('Makes', tot((w) => w.S.makes).toLocaleString(), `${inRng} weeks`, '#22d3ee')}${k('Sleep', inAvg(W.map((w) => w.S.sleepAvg)) != null ? r1(inAvg(W.map((w) => w.S.sleepAvg))) + ' h' : '—', 'avg per night', '#8b5cf6')}${k('Study', fmtDur(tot((w) => w.S.focus)), 'focus time', '#4f7dff')}</section>`;
}
const IN_RENDER = {
  overview: (W) => { const best = [...W].sort((a, b) => b.S.active - a.S.active)[0], m0 = h4Stats(h4Month(0).days.filter((d) => d <= todayIso())), m1 = h4Stats(h4Month(-1).days);
    return `<div class="in-g2">${inPanel('Active days per week', 'check-in, training, food or blocks', inBars(W, (w) => w.S.active, { c1: H3_C.teal, c2: H3_C.blue, fmt: (v) => Math.round(v) }))}${inPanel('Training per week', 'minutes', inBars(W, (w) => w.S.train, { c1: '#fb923c', c2: '#8b5cf6', fmt: (v) => Math.round(v) + 'm' }))}</div>
      ${hubSafe(() => h4Compare(), '')}
      <section class="card h4-cmp"><div class="row" style="justify-content:space-between"><h3>🗓️ This month vs last</h3><button type="button" class="btn sm ghost" data-h3go="report">Monthly report →</button></div><ul class="h4-cmpl"><li class="hd"><span></span><span></span><b>${MON[new Date().getMonth()]}</b><small>${MON[(new Date().getMonth() + 11) % 12]}</small><em></em></li>${h4CmpRows(m0, m1)}</ul><p class="tiny muted" style="margin:6px 0 0">This month so far vs all of last month.</p></section>
      ${best && best.S.active ? `<p class="small muted in-note">Most consistent week in range: <b>${fmtD(best.mon)}</b> with ${best.S.active} active days.</p>` : ''}
      ${hubSafe(() => h7ImpactCard(), '')}<section class="card"><h3>🗓️ Consistency</h3>${hubSafe(() => h3Heat(12), '')}</section>`; },
  productivity: (W) => `<div class="in-g2">${inPanel('Tasks completed', 'per week', inBars(W, (w) => w.done.length, { c1: H3_C.teal, c2: '#6366f1', fmt: (v) => Math.round(v), empty: 'Finish tasks in Tasks or Today to see this.' }))}${inPanel('On-time rate', 'done ÷ (done + missed) per week', inLine(W, (w) => w.rate, '#14b8a6', { min: 0, fmt: (v) => Math.round(v) + '%', empty: 'Needs tasks with due dates in at least 2 weeks.' }))}
    ${inPanel('Focused study', 'minutes per week', inBars(W, (w) => w.S.focus, { c1: '#4f7dff', c2: '#8b5cf6', fmt: (v) => Math.round(v) + 'm', empty: 'Use Focus mode to log study time.' }))}${inPanel('Blocks completed', 'Gameplan blocks per week', inBars(W, (w) => w.S.blocks, { c1: '#6366f1', c2: '#22d3ee', fmt: (v) => Math.round(v) }))}</div>
    <section class="card"><h3>Week by week</h3><div class="in-tbl"><table><thead><tr><th>Week</th><th>Done</th><th>Missed</th><th>On time</th><th>Study</th><th>Active</th></tr></thead><tbody>${[...W].reverse().map((w) => `<tr><td>${fmtD(w.mon)}</td><td>${w.done.length}</td><td>${w.missed.length}</td><td>${w.rate != null ? w.rate + '%' : '—'}</td><td>${fmtDur(w.S.focus)}</td><td>${w.S.active}</td></tr>`).join('')}</tbody></table></div></section>`,
  basketball: (W) => { const T = doc('aos-tests')?.results || [], tl = [...T].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8);
    return `<div class="in-g2">${inPanel('Training hours', 'per week', inBars(W, (w) => r1(w.S.train / 60), { c1: '#fb923c', c2: '#f43f5e', fmt: (v) => r1(v) + 'h' }))}${inPanel('Training days', 'days per week with training', inBars(W, (w) => w.trDays, { c1: '#fbbf24', c2: '#fb923c', fmt: (v) => Math.round(v) }))}
      ${inPanel('Makes', 'per week', inBars(W, (w) => w.S.makes, { c1: H3_C.cyan, c2: H3_C.teal, target: doc('hub-shots')?.goal || null, fmt: (v) => Math.round(v).toLocaleString(), empty: 'Log shooting in Training Center.' }))}${inPanel('Shooting %', 'per week', inLine(W, (w) => w.S.pct, '#22d3ee', { fmt: (v) => Math.round(v) + '%', empty: 'Needs 2+ weeks with shots logged.' }))}</div>
      ${inPanel('Test results', 'latest first', tl.length ? `<ul class="h6-parts">${tl.map((r) => { const tt = hubSafe(() => testById(r.test), null); return `<li><span>${esc(tt?.name || r.test)}</span><small>${esc(hubSafe(() => fmtVal(tt, r.value), String(r.value)))} · ${fmtD(r.date)}</small></li>`; }).join('')}</ul>` : h3Empty('Add tests in Body or Athlete OS.'))}`; },
  physical: (W) => { const g = hubSafe(() => rvGoal(), 9); return `<div class="in-g2">${inPanel('Sleep', `avg per night · goal ${g} h`, inLine(W, (w) => (w.S.sleepAvg != null ? r1(w.S.sleepAvg) : null), '#8b5cf6', { target: g, targetLabel: 'Goal', fmt: (v) => r1(v) + 'h' }))}${inPanel('Readiness', 'weekly average', inLine(W, (w) => w.readyAvg, '#14b8a6', { fmt: (v) => Math.round(v) }))}
    ${inPanel('Strain', 'average per day', inLine(W, (w) => w.strainAvg, '#4f7dff', { min: 0, fmt: (v) => r1(v) }))}${inPanel('Protein', 'avg on days you logged food', inLine(W, (w) => (w.S.proAvg != null ? Math.round(w.S.proAvg) : null), '#f472b6', { target: hubSafe(() => targets(todayIso()).protein, null), targetLabel: 'Target', fmt: (v) => Math.round(v) + 'g' }))}
    ${inPanel('Morning pulse', 'weekly average', inLine(W, (w) => w.pulseAvg, '#fb7185', { fmt: (v) => Math.round(v) }))}${inPanel('Nutrition consistency', 'days with food logged per week', inBars(W, (w) => w.S.pro.length, { c1: '#84cc16', c2: '#14b8a6', fmt: (v) => Math.round(v) }))}</div>${hubSafe(() => h7LoadCard(), '')}`; },
  academic: (W) => { const C = (doc('life-school')?.classes || []).filter((c) => c.active !== false && c.slPct != null);
    return `<div class="in-g2">${inPanel('School items', 'due vs done per week', W.some((w) => w.school) ? h3BarsSvg(W.map((w) => w.school), { labels: W.map((w) => w.lbl), h: 160, c1: '#22d3ee', c2: '#4f7dff', fmt: (v) => Math.round(v) }) + `<p class="tiny muted" style="margin:4px 0 0">Done: ${W.map((w) => `${w.schoolDone}/${w.school}`).join(' · ')}</p>` : h3Empty('No Student Lens items in this range.'))}${inPanel('Study consistency', 'focus minutes per week', inBars(W, (w) => w.S.focus, { c1: '#4f7dff', c2: '#6366f1', fmt: (v) => Math.round(v) + 'm', empty: 'Use Focus mode to log study time.' }))}</div>
      ${inPanel('Grades', 'from Student Lens', C.length ? `<ul class="in-gr">${C.map((c) => `<li><span>${esc(c.name)}</span><div class="pj-bar" style="--pc:${c.slPct >= 90 ? '#14b8a6' : c.slPct >= 80 ? '#4f7dff' : c.slPct >= 70 ? '#fbbf24' : '#fb7185'}"><i style="width:${Math.min(100, c.slPct)}%"></i></div><b>${Math.round(c.slPct)}%${c.letter ? ' ' + esc(c.letter) : ''}</b></li>`).join('')}</ul>` : h3Empty('Grades appear when Student Lens has them.'))}`; },
  goals: (W) => { const P = pjDoc().list || [], G = hubSafe(() => goals(), []) || [];
    return `<div class="in-g2">${inPanel('Week goals', 'completed per week', inBars(W, (w) => w.wg.filter((g) => g.done).length, { c1: '#6366f1', c2: '#8b5cf6', fmt: (v) => Math.round(v), empty: 'Set week goals in the Sunday reset.' }))}${inPanel('Habits', '% done per week', inLine(W, (w) => w.habPct, '#8b5cf6', { min: 0, fmt: (v) => Math.round(v) + '%', empty: 'Set up habits to track this.' }))}</div>
      ${inPanel('Projects', 'progress = milestones + linked tasks', P.length ? `${P.map((p) => { const g = pjProg(p), ms = (p.milestones || []).length; return `<div class="pj-mini"><span>${esc(p.name)} <small class="muted">${p.status}${ms ? ` · ${(p.milestones || []).filter((m) => m.done).length}/${ms} milestones` : ''}</small></span><div class="pj-bar"><i style="width:${g.pct}%"></i></div><b>${g.pct}%</b></div>`; }).join('')}` : h3Empty('Create a project in Plan → Projects.'))}
      ${inPanel('Long-term goals', 'from Goals', G.length ? G.map((g) => { const s = hubSafe(() => goalState(g), { pct: 0, status: '' }); return `<div class="pj-mini"><span>${esc(g.title)}</span><div class="pj-bar" style="--pc:#4f7dff"><i style="width:${Math.min(100, Math.round(s.pct || 0))}%"></i></div><b>${Math.round(s.pct || 0)}%</b></div>`; }).join('') : h3Empty('Add goals in Plan → Goals.'))}`; },
  connections: () => { const C = inConnections(), shown = C.filter((c) => c.r != null);
    return `<p class="small muted in-note">How two things move together in your own data (last 60 days or 12 weeks). A pattern is not proof that one causes the other. Pairs need at least 10 days with both logged.</p>
      <div class="in-g2">${C.map((c) => `<section class="card in-p in-cx"><div class="h3-ph"><b>${c.h}</b><small>${c.s}</small></div>${c.r == null ? `<div class="hx-empty"><b>Not enough data yet</b><span>${c.n} of 10 paired ${/weekly/.test(c.h) ? 'weeks' : 'days'} logged.</span></div>` : `<div class="in-r"><b class="${Math.abs(c.r) < 0.2 ? '' : c.r > 0 ? 'up' : 'dn'}">${inStrength(c.r)}</b><small>r = ${c.r} · ${c.n} ${/weekly/.test(c.h) ? 'weeks' : 'days'}</small></div>${inScatter(c.P, c.xl, c.yl)}`}</section>`).join('')}</div>
      ${shown.length ? '' : '<p class="tiny muted in-note">Keep checking in, logging sleep and training. These fill in after about two weeks.</p>'}`; },
};
HUB.insights = (el) => {
  const W = inWeeks(inRng);
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">📊 INSIGHTS</p><h1>Insights</h1><p class="hub-sum">Your trends across every part of life, from what you’ve logged.</p></section>
    <div class="in-bar"><nav class="tk-views in-tabs" aria-label="Insight categories">${IN_TABS.map(([k, l]) => `<button type="button" class="${inTb === k ? 'on' : ''}" data-int="${k}">${l}</button>`).join('')}</nav>${inTb === 'connections' ? '' : `<div class="tk-views in-rng">${[4, 12].map((n) => `<button type="button" class="${inRng === n ? 'on' : ''}" data-inr="${n}">${n} wks</button>`).join('')}</div>`}</div>
    ${inTb === 'connections' ? '' : inKpis(W)}${hubSafe(() => IN_RENDER[inTb](W), h3Empty('Couldn’t draw this view.'))}
    <div class="h5-tiles">${['review', 'graphs', 'report', 'timeline'].map((k) => `<button type="button" class="h5-tile" data-h3go="${k}">${h3Ico(k)}<span>${esc(h3Label(k))}</span></button>`).join('')}</div>`;
};
document.addEventListener('click', (e) => { const t = e.target.closest('[data-int]'); if (t) { inTb = t.dataset.int; return refresh(); } const r = e.target.closest('[data-inr]'); if (r) { inRng = Number(r.dataset.inr); return refresh(); } });
window.Ecosystem = { ...(window.Ecosystem || {}), insights: { weeks: inWeeks, connections: inConnections } };
