// ===== hub169: 2027, the rest of the page. Weekly performance (7-day graph, 12-week heatmap, week over week, best days,
// areas with no record), life balance (your own targets against tracked time; no scores), yearly roadmap (Q1 to Q4 with
// your objectives and milestones, plus goal deadlines), weekly review (generated from logs, saved and editable), and priority
// alignment (your stated priorities against time, with school deadlines). Three new small stores: 2027 targets, roadmap items,
// and saved weekly reviews. Missing data reads "not logged"; nothing is assumed from an empty day.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const LAV = '#a78bfa', BLUE = '#60a5fa', EMER = '#3fd69b', AMB = '#e0a94a', CORAL = '#e0766f';
  const yearStart = '2027-01-01', yearEnd = '2027-12-31';
  window.y169Week = window.y169Week || 0;
  const AREAS = [['bb', 'Basketball', ['bb']], ['school', 'Academics', ['school']], ['phys', 'Physical health', ['strength', 'cond']], ['rec', 'Recovery', ['recovery', 'sleep']], ['pers', 'Personal development', ['personal']], ['org', 'Organization', ['other']]];
  const dayOfMs = (ms) => isoDate(new Date(ms));
  const docOf = (k, init) => doc(k) || (cache[k] = init);
  const saveDoc = (k) => persist(k);
  const hrs = (m) => (m ? (Math.round(m / 6) / 10) + ' h' : '—');

  // activity for one day: what was actually done (tasks, habits, training, study, basketball); a null means no record for that item
  const activity = (d) => {
    const tasks = (L(() => tkCore().tasks, []) || []).filter((x) => x.done && x.doneAt && dayOfMs(x.doneAt) === d).length;
    const H = L(() => hbDoc().list, []) || [];
    const habits = H.length ? H.filter((h) => L(() => hbDone(h, d), false)).length : null;
    const ex = L(() => exList(d), []) || [];
    const training = ex.length;
    const bb = ex.filter((x) => /practice|game|basketball|shoot/i.test((x.type || '') + ' ' + (x.title || ''))).length;
    const focus = (L(() => cfDoc().log, []) || []).filter((x) => x.date === d);
    const study = focus.filter((x) => /school|study|class|homework|exam|read/i.test((x.cls || '') + ' ' + (x.title || ''))).length;
    const dd = L(() => window.t27.day(d), null);
    const score = (tasks || 0) + (habits || 0) + training + study;
    return { d, tasks, habits, training, bb, study, score, hasRecord: !!(tasks || habits || training || study || (dd && dd.hasRecord)), tracked: dd ? dd.total : 0, areas: dd ? dd.tracked : null };
  };
  const weekDays = (mon) => Array.from({ length: 7 }, (_, i) => shiftIso(mon, i));
  const mondayOfT = (t) => mondayOf(t);

  // ---- weekly performance ----
  const perf = (t) => {
    const cur = mondayOfT(t), mon = shiftIso(cur, -7 * window.y169Week), days = weekDays(mon).filter((d) => d <= t || window.y169Week > 0);
    const A = days.map(activity), prevM = shiftIso(mon, -7), P = weekDays(prevM).map(activity);
    const sum = (arr, k) => arr.reduce((a, x) => a + (x[k] || 0), 0);
    const tot = (arr) => ({ tasks: sum(arr, 'tasks'), habits: sum(arr, 'habits'), training: sum(arr, 'training'), bb: sum(arr, 'bb'), study: sum(arr, 'study'), tracked: sum(arr, 'tracked') });
    const W = tot(A), PW = tot(P);
    // 7-day graph: activity per day, smooth area
    const max = Math.max(1, ...A.map((x) => x.score)), n = A.length, Wd = 300, H = 90;
    const pts = A.map((x, i) => [n > 1 ? i / (n - 1) * Wd : Wd / 2, H - (x.score / max) * (H - 14) - 6]);
    const seg = (a, b) => { const mx = (a[0] + b[0]) / 2; return `C${mx.toFixed(1)} ${a[1].toFixed(1)} ${mx.toFixed(1)} ${b[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`; };
    const dd = pts.map((p, i) => (i ? seg(pts[i - 1], p) : `M${p[0].toFixed(1)} ${p[1].toFixed(1)}`)).join(' ');
    const line = `<svg class="y169-spark" viewBox="0 0 ${Wd} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="y169g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${LAV}" stop-opacity=".4"/><stop offset="1" stop-color="${LAV}" stop-opacity="0"/></linearGradient></defs><path d="${dd} L${Wd} ${H} L0 ${H} Z" fill="url(#y169g)"/><path d="${dd}" fill="none" stroke="${LAV}" stroke-width="2.2" stroke-linecap="round"/>${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 3.4 : 2}" fill="${LAV}" opacity="${A[i].hasRecord ? 1 : .35}"/>`).join('')}</svg>`;
    const labels = A.map((x) => `<span>${parseIso(x.d).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span>`).join('');
    // 12-week heatmap: one cell per day, shaded by activity; no-record days are dashed
    const hm = []; for (let w = 11; w >= 0; w--) { const m = shiftIso(cur, -7 * w); hm.push(weekDays(m).map((d) => (d > t ? null : activity(d)))); }
    const cell = (x) => { if (x === null) return '<i class="y169-hc fut"></i>'; if (!x.hasRecord) return '<i class="y169-hc none" title="' + fmtD(x.d) + ': not logged"></i>'; const lv = x.score === 0 ? 0 : x.score <= 2 ? 1 : x.score <= 4 ? 2 : x.score <= 6 ? 3 : 4; return `<i class="y169-hc l${lv}" title="${fmtD(x.d)}: ${x.score} done"></i>`; };
    const heat = `<div class="y169-heat">${hm.map((col) => `<div class="y169-hcol">${col.map(cell).join('')}</div>`).join('')}</div>`;
    // best weekday over the last 12 weeks (only days with a record)
    const allDays = hm.flat().filter((x) => x && x.hasRecord);
    const byDow = Array.from({ length: 7 }, () => ({ s: 0, n: 0 }));
    for (const x of allDays) { const dow = (parseIso(x.d).getDay() + 6) % 7; byDow[dow].s += x.score; byDow[dow].n++; }
    const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const best = byDow.map((b, i) => ({ i, avg: b.n ? b.s / b.n : null, n: b.n })).filter((x) => x.avg != null).sort((a, b) => b.avg - a.avg)[0];
    // inconsistency: areas with no tracked time in the last 14 days
    const last14 = weekDays(shiftIso(t, -13)).map((d) => L(() => window.t27.day(d), null)).filter(Boolean);
    const noRec = AREAS.filter(([k, , keys]) => !last14.some((x) => keys.some((kk) => (x.tracked[kk] || 0) > 0)));
    const wowRow = (label, a, b) => { const diff = a - b; return `<tr><td>${label}</td><td>${a}</td><td>${b}</td><td class="${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}">${diff > 0 ? '+' : diff < 0 ? '−' : ''}${diff ? Math.abs(diff) : 'same'}</td></tr>`; };
    const wow = `<table class="y169-tb"><thead><tr><th></th><th>This week</th><th>Last week</th><th>Change</th></tr></thead><tbody>${wowRow('Tasks done', W.tasks, PW.tasks)}${wowRow('Habits done', W.habits, PW.habits)}${wowRow('Training sessions', W.training, PW.training)}${wowRow('Basketball sessions', W.bb, PW.bb)}${wowRow('Study sessions', W.study, PW.study)}<tr><td>Tracked time</td><td>${hrs(W.tracked)}</td><td>${hrs(PW.tracked)}</td><td class="${W.tracked - PW.tracked > 0 ? 'up' : W.tracked - PW.tracked < 0 ? 'down' : ''}">${W.tracked - PW.tracked ? (W.tracked - PW.tracked > 0 ? '+' : '−') + hrs(Math.abs(W.tracked - PW.tracked)) : 'same'}</td></tr></tbody></table>`;
    return `<section class="y169-card y169-wide" style="--c:${LAV}"><div class="y169-head"><div><span class="y27-k">Weekly performance</span><h3>${window.y169Week === 0 ? 'This week' : esc(parseIso(mon).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</h3></div><div class="y169-nav"><button type="button" data-y169-week="1">‹ Earlier</button><button type="button" data-y169-week="-1" ${window.y169Week === 0 ? 'disabled' : ''}>Later ›</button></div></div>
      <div class="y169-spark-wrap">${line}<div class="y169-lbl">${labels}</div></div>
      <div class="y169-two"><div><span class="y27-k2">12-week consistency</span>${heat}<div class="y169-legend"><span><i class="y169-hc none"></i>not logged</span><span><i class="y169-hc l1"></i>1 to 2</span><span><i class="y169-hc l3"></i>5 to 6</span><span><i class="y169-hc l4"></i>7 or more</span></div></div>
      <div><span class="y27-k2">Week over week</span>${wow}</div></div>
      <div class="y169-facts"><div><span>Best day (last 12 weeks)</span><b>${best ? names[best.i] : 'not logged yet'}</b>${best ? `<small>average ${best.avg.toFixed(1)} done</small>` : ''}</div><div><span>No tracked time in 14 days</span><b>${noRec.length ? noRec.map((x) => x[1]).join(', ') : 'none'}</b><small>${noRec.length ? 'these are gaps in the record, not proof of no activity' : ''}</small></div></div></section>`;
  };

  // ---- life balance: targets are your own; actual is tracked time share over the last 4 weeks ----
  const balance = (t) => {
    const T = docOf('y27-targets', { v: 1, shares: {} }), S = T.shares || {};
    const from = shiftIso(t, -27), days = weekDays(from).map((d) => L(() => window.t27.day(d), null)).filter(Boolean);
    const sums = Object.fromEntries(AREAS.map(([k, , keys]) => [k, keys.reduce((a, kk) => a + days.reduce((b, x) => b + (x.tracked[kk] || 0), 0), 0)]));
    const total = Object.values(sums).reduce((a, b) => a + b, 0);
    const share = Object.fromEntries(AREAS.map(([k]) => [k, total ? sums[k] / total * 100 : 0]));
    const hasT = AREAS.some(([k]) => S[k] > 0);
    const N = AREAS.length, R = 80, cx = 110, cy = 110;
    const pt = (i, r) => { const a = (i / N) * Math.PI * 2 - Math.PI / 2; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; };
    const poly = (vals, mx) => vals.map((v, i) => pt(i, R * Math.min(1, v / (mx || 1))).map((n) => n.toFixed(1)).join(' ')).join(' ');
    const mx = Math.max(30, ...AREAS.map(([k]) => Math.max(share[k], S[k] || 0)));
    const grid = [0.25, 0.5, 0.75, 1].map((g) => `<polygon points="${AREAS.map((_, i) => pt(i, R * g).map((n) => n.toFixed(1)).join(' ')).join(' ')}" fill="none" stroke="currentColor" opacity=".1"/>`).join('');
    const axes = AREAS.map((_, i) => { const [x, y] = pt(i, R); return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="currentColor" opacity=".1"/>`; }).join('');
    const labels = AREAS.map(([k, n], i) => { const [x, y] = pt(i, R + 16); return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" font-size="9" fill="currentColor" opacity=".75">${n}</text>`; }).join('');
    const tgt = hasT ? `<polygon points="${poly(AREAS.map(([k]) => S[k] || 0), mx)}" fill="none" stroke="${EMER}" stroke-dasharray="4 3" stroke-width="1.5"/>` : '';
    const act = total ? `<polygon points="${poly(AREAS.map(([k]) => share[k]), mx)}" fill="${LAV}" fill-opacity=".22" stroke="${LAV}" stroke-width="2"/>` : '';
    const svg = `<svg class="y169-radar" viewBox="0 0 220 220" role="img" aria-label="Actual tracked time against your targets">${grid}${axes}${tgt}${act}${labels}</svg>`;
    const gaps = hasT && total ? AREAS.filter(([k]) => S[k] > 0 && share[k] < S[k] - 5).map(([k, n]) => `<li>${n}: ${Math.round(share[k])}% of tracked time against a target of ${S[k]}%</li>`) : [];
    const form = AREAS.map(([k, n]) => `<label>${n}<input type="number" min="0" max="100" step="5" id="y169-t-${k}" value="${S[k] || ''}" placeholder="%"></label>`).join('');
    return `<section class="y169-card" style="--c:${BLUE}"><span class="y27-k">Life balance</span><h3>Actual against your targets</h3>
      <div class="y169-bal">${total ? svg : '<p class="y169-q">No tracked time in the last four weeks, so there is nothing to compare yet.</p>'}
      <div><p class="y169-q">Each axis is the share of your tracked time (last four weeks). The dashed line is the share you set. Nothing is scored.</p>
      ${hasT && total ? (gaps.length ? `<ul class="y169-gaps">${gaps.join('')}</ul>` : '<p class="y169-q">Every area with a target is at or above it.</p>') : '<p class="y169-q">Set targets below to see areas that get less attention than you intend.</p>'}</div></div>
      <details class="y169-set"><summary>Set targets (shares of time, add up to 100)</summary><div class="y169-form">${form}</div><button type="button" data-y169-tgt="1">Save targets</button></details></section>`;
  };

  // ---- yearly roadmap: Q1 to Q4 with your objectives and milestones, plus goal deadlines inside 2027 ----
  const roadmap = (t) => {
    const R = docOf('y27-roadmap', { v: 1, items: [] }), items = R.items || [];
    const G = (L(() => g27Doc().goals, []) || []).filter((g) => g.target && g.target >= yearStart && g.target <= yearEnd).map((g) => ({ id: 'g:' + g.id, title: g.title || 'Goal', date: g.target, q: Math.floor((parseIso(g.target).getMonth()) / 3) + 1, kind: 'goal', done: (L(() => g27Prog(g).pct, 0) || 0) >= 100 }));
    const all = [...items.map((x) => ({ ...x, kind: x.kind || 'milestone' })), ...G];
    const quarter = (q) => { const xs = all.filter((x) => x.q === q); const objs = xs.filter((x) => x.kind === 'objective'), done = xs.filter((x) => x.done).length; const cls = (x) => x.done ? 'done' : (x.date && x.date < t ? 'over' : 'up'); const row = (x) => `<li class="${cls(x)}"><span>${esc(x.title)}</span><small>${x.kind === 'goal' ? 'goal deadline' : x.kind === 'objective' ? 'objective' : 'milestone'}${x.date ? ' · ' + fmtD(x.date) : ''}</small><em>${x.done ? 'done' : x.date && x.date < t ? 'overdue' : 'upcoming'}</em></li>`; return `<div class="y169-q4"><h4>Q${q}</h4><p class="y169-q">${objs.length ? `${objs.filter((o) => o.done).length} of ${objs.length} objectives done` : 'No objectives yet'} · ${xs.length ? `${done} of ${xs.length} items done` : 'nothing planned'}</p><ul>${xs.length ? xs.map(row).join('') : '<li class="y169-q">Add objectives, deadlines or milestones.</li>'}</ul></div>`; };
    return `<section class="y169-card y169-wide" style="--c:${AMB}"><span class="y27-k">2027 roadmap</span><h3>Quarters</h3><div class="y169-quarters">${[1, 2, 3, 4].map(quarter).join('')}</div>
      <form class="y169-add" data-y169-road="1"><input id="y169-rt" placeholder="Objective, milestone or event" aria-label="Roadmap item"><select id="y169-rk" aria-label="Kind"><option value="milestone">Milestone</option><option value="objective">Objective</option><option value="event">Event</option></select><select id="y169-rq" aria-label="Quarter"><option value="1">Q1</option><option value="2">Q2</option><option value="3">Q3</option><option value="4">Q4</option></select><input id="y169-rd" type="date" min="2027-01-01" max="2027-12-31" aria-label="Date"><button type="submit">Add</button></form>
      <p class="y169-q">Items with a checkbox can be ticked off; goal deadlines come from 2027 Goals.</p></section>`;
  };

  // ---- weekly life review: generated from logs; saved and editable ----
  const review = (t) => {
    const cur = mondayOfT(t), mon = shiftIso(cur, -7), days = weekDays(mon).map(activity), prev = weekDays(shiftIso(mon, -7)).map(activity);
    const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
    const doneTitles = (L(() => tkCore().tasks, []) || []).filter((x) => x.done && x.doneAt && days.some((d) => d.d === dayOfMs(x.doneAt))).map((x) => x.title).slice(0, 6);
    const missed = (L(() => tkAll(), []) || []).filter((x) => !x.done && x.due && x.due >= mon && x.due <= days[6].d).map((x) => x.title).slice(0, 5);
    const tot = days.reduce((s, x) => s + x.tracked, 0), top = AREAS.map(([k, n, keys]) => ({ n, v: days.reduce((s, x) => s + keys.reduce((b, kk) => b + ((x.areas && x.areas[kk]) || 0), 0), 0) })).sort((a, b) => b.v - a.v)[0];
    const none = AREAS.filter(([k, n, keys]) => !days.some((x) => x.areas && keys.some((kk) => (x.areas[kk] || 0) > 0))).map((x) => x[1]);
    const better = [['tasks done', 'tasks'], ['habits done', 'habits'], ['training sessions', 'training'], ['study sessions', 'study']].filter(([, k]) => sum(days, k) > sum(prev, k)).map((x) => x[0]);
    const worse = [['tasks done', 'tasks'], ['habits done', 'habits'], ['training sessions', 'training'], ['study sessions', 'study']].filter(([, k]) => sum(days, k) < sum(prev, k)).map((x) => x[0]);
    const suggest = [];
    if (none.length) suggest.push(`Give ${none[0]} one block this coming week`);
    if (missed.length) suggest.push(`Finish or reschedule “${missed[0]}” early in the week`);
    if (worse.length) suggest.push(`Bring ${worse[0]} back to last week’s level`);
    while (suggest.length < 3) suggest.push('Keep the habits that were ticked most this week');
    const W = docOf('y27-reviews', { v: 1, weeks: {} }), key = mon, saved = (W.weeks || {})[key];
    const pr = saved ? saved.priorities : suggest.slice(0, 3);
    return `<section class="y169-card y169-wide" style="--c:${EMER}"><span class="y27-k">Weekly life review</span><h3>Week of ${esc(parseIso(mon).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</h3>
      <div class="y169-rev"><div><span class="y27-k2">Accomplished</span><ul>${doneTitles.length ? doneTitles.map((x) => `<li>${esc(x)}</li>`).join('') : '<li class="y169-q">No finished tasks logged that week.</li>'}</ul></div>
      <div><span class="y27-k2">Not finished</span><ul>${missed.length ? missed.map((x) => `<li>${esc(x)}</li>`).join('') : '<li class="y169-q">Nothing due that week was left open.</li>'}</ul></div>
      <div><span class="y27-k2">Time</span><p class="y169-q">${tot ? `${hrs(tot)} tracked; most went to ${esc(top.n)} (${hrs(top.v)}).` : 'No tracked time that week.'}</p><p class="y169-q">${none.length ? 'No record in: ' + esc(none.join(', ')) + '.' : 'Every area had some tracked time.'}</p></div>
      <div><span class="y27-k2">Compared with the week before</span><p class="y169-q">${better.length ? 'Up on ' + esc(better.join(', ')) + '.' : 'Nothing rose on the week before.'} ${worse.length ? 'Down on ' + esc(worse.join(', ')) + '.' : ''}</p></div></div>
      <div class="y169-pri"><span class="y27-k2">Priorities for next week ${saved ? '(saved)' : '(suggested, edit then accept)'}</span>${pr.map((p, i) => `<input id="y169-p-${i}" value="${esc(p)}" aria-label="Priority ${i + 1}">`).join('')}<button type="button" data-y169-rev="${esc(key)}">${saved ? 'Update saved review' : 'Accept and save'}</button></div>
      ${Object.keys(W.weeks || {}).length ? `<details class="y169-past"><summary>Saved reviews (${Object.keys(W.weeks).length})</summary><ul>${Object.keys(W.weeks).sort().reverse().map((k) => `<li>${esc(fmtD(k))}: ${esc((W.weeks[k].priorities || []).join(' · '))}</li>`).join('')}</ul></details>` : ''}</section>`;
  };

  // ---- priority alignment: your targets against time; school deadlines against study time ----
  const align = (t) => {
    const S = docOf('y27-targets', { v: 1, shares: {} }).shares || {};
    const from = shiftIso(t, -6), wk = weekDays(from).map((d) => L(() => window.t27.day(d), null)).filter(Boolean);
    const sums = Object.fromEntries(AREAS.map(([k, , keys]) => [k, keys.reduce((a, kk) => a + wk.reduce((b, x) => b + (x.tracked[kk] || 0), 0), 0)]));
    const tot = Object.values(sums).reduce((a, b) => a + b, 0);
    const notes = [];
    for (const [k, n] of AREAS) { const tgt = S[k] || 0; if (!tgt) continue; const actual = tot ? sums[k] / tot * 100 : 0; if (actual < tgt - 5) notes.push(`${n} is ${Math.round(actual)}% of this week’s tracked time, against your ${tgt}%. About ${Math.round((tgt / 100) * tot / 60 - sums[k] / 60)} h more would match the target.`); }
    const due = (L(() => doc('life-school')?.items, []) || []).filter((x) => !x.done && x.due && x.due >= t && x.due <= shiftIso(t, 14)).slice(0, 3);
    const studyMin = sums.school || 0;
    const schoolNote = due.length ? (studyMin < 120 ? `${due.length} school deadline${due.length === 1 ? '' : 's'} in the next 14 days (${due.map((x) => esc(x.title)).join(', ')}) and ${hrs(studyMin)} of study tracked this week. A short study block on two days would help.` : `${due.length} school deadline${due.length === 1 ? '' : 's'} in the next 14 days, with ${hrs(studyMin)} of study tracked this week.`) : 'No school deadlines in the next 14 days.';
    const hasT = AREAS.some(([k]) => S[k] > 0);
    return `<section class="y169-card" style="--c:${CORAL}"><span class="y27-k">Priority alignment</span><h3>Your priorities against your time</h3>
      ${hasT ? (notes.length ? `<ul class="y169-gaps">${notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="y169-q">Your time this week matches the targets you set.</p>') : '<p class="y169-q">Set targets in Life balance first, so priorities can be compared with time.</p>'}
      <p class="y169-q">${esc(schoolNote)}</p><p class="y169-q">Based on tracked time for the last seven days. Gaps can come from unlogged time, so check before you change the plan.</p></section>`;
  };

  const sections = (t) => `<section class="y169-wrap"><div class="y169-grid">${perf(t)}${balance(t)}${roadmap(t)}${review(t)}${align(t)}</div></section>`;
  const _p = HUB.y27;
  HUB.y27 = (el) => { if (_p) _p(el); hubSafe(() => el.insertAdjacentHTML('beforeend', sections(todayIso()))); };

  document.addEventListener('click', (e) => {
    const t = todayIso(), c = (sel) => e.target.closest && e.target.closest(sel); let b;
    if ((b = c('[data-y169-week]'))) { e.preventDefault(); window.y169Week = Math.max(0, window.y169Week + (+b.dataset.y169Week)); if (typeof render === 'function') render(); return; }
    if ((b = c('[data-y169-tgt]'))) { e.preventDefault(); const T = docOf('y27-targets', { v: 1, shares: {} }); const sh = {}; for (const [k] of AREAS) { const v = +document.getElementById('y169-t-' + k)?.value; if (v > 0) sh[k] = Math.min(100, v); } const tot = Object.values(sh).reduce((a, x) => a + x, 0); if (tot > 100) { alert('Targets add up to more than 100%.'); return; } T.shares = sh; saveDoc('y27-targets'); if (typeof render === 'function') render(); return; }
    if ((b = c('[data-y169-rev]'))) { e.preventDefault(); const key = b.dataset.y169Rev, W = docOf('y27-reviews', { v: 1, weeks: {} }); const pr = [0, 1, 2].map((i) => (document.getElementById('y169-p-' + i)?.value || '').trim()).filter(Boolean); W.weeks = W.weeks || {}; W.weeks[key] = { priorities: pr, savedAt: new Date().toISOString() }; saveDoc('y27-reviews'); if (typeof render === 'function') render(); return; }
    if (c('[data-y169-road]')) return;
  }, true);
  document.addEventListener('submit', (e) => {
    const f = e.target.closest && e.target.closest('[data-y169-road]'); if (!f) return; e.preventDefault();
    const title = (document.getElementById('y169-rt')?.value || '').trim(); if (!title) return;
    const kind = document.getElementById('y169-rk')?.value || 'milestone', q = +document.getElementById('y169-rq')?.value || 1, date = document.getElementById('y169-rd')?.value || '';
    const R = docOf('y27-roadmap', { v: 1, items: [] }); R.items = [...(R.items || []), { id: 'r' + Date.now().toString(36), title, kind, q, date: date && date.startsWith('2027') ? date : '', done: false }]; saveDoc('y27-roadmap'); if (typeof render === 'function') render();
  });
  document.addEventListener('change', (e) => { const cb = e.target.closest && e.target.closest('[data-y169-done]'); if (!cb) return; const R = docOf('y27-roadmap', { v: 1, items: [] }); R.items = (R.items || []).map((x) => x.id === cb.dataset.y169Done ? { ...x, done: cb.checked } : x); saveDoc('y27-roadmap'); if (typeof render === 'function') render(); });

  const st = document.createElement('style'); st.id = 'y169-css';
  st.textContent = `.y169-wrap{max-width:1040px;margin:16px auto 0}.y169-grid{display:grid;gap:12px}@media (min-width:900px){.y169-grid{grid-template-columns:1fr 1fr}.y169-wide{grid-column:1/-1}}
.y169-card{background:linear-gradient(165deg,color-mix(in srgb,var(--c) 9%,transparent),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid color-mix(in srgb,var(--c) 24%,transparent);border-radius:18px;padding:16px;display:grid;gap:10px;align-content:start;min-width:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 18px 40px -26px rgba(0,0,0,.85)}
.y169-card h3{margin:0;font-size:18px;font-weight:650}.y169-q{margin:0;color:var(--mute);font-size:13px}.y169-head{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap}
.y169-nav{display:flex;gap:6px}.y169-nav button,.y169-pri button,.y169-set button,.y169-add button{font:inherit;font-size:12px;color:#c9c2ff;background:rgba(167,139,250,.1);border:1px solid rgba(167,139,250,.3);border-radius:99px;padding:5px 12px;cursor:pointer}.y169-nav button:disabled{opacity:.35}
.y169-spark{width:100%;height:90px;display:block}.y169-lbl{display:grid;grid-template-columns:repeat(7,1fr);font-size:10px;color:var(--mute);text-align:center}.y169-two{display:grid;gap:14px}@media (min-width:700px){.y169-two{grid-template-columns:1fr 1fr}}
.y169-heat{display:flex;gap:4px;margin-top:6px}.y169-hcol{display:grid;gap:4px}.y169-hc{display:block;width:14px;height:14px;border-radius:4px;background:rgba(167,139,250,.12)}.y169-hc.l1{background:rgba(167,139,250,.3)}.y169-hc.l2{background:rgba(167,139,250,.5)}.y169-hc.l3{background:rgba(167,139,250,.7)}.y169-hc.l4{background:${LAV}}.y169-hc.none{background:transparent;border:1px dashed rgba(255,255,255,.18)}.y169-hc.fut{background:transparent}
.y169-legend{display:flex;flex-wrap:wrap;gap:8px;font-size:11px;color:var(--mute);margin-top:8px}.y169-legend span{display:flex;gap:4px;align-items:center}.y169-legend .y169-hc{width:10px;height:10px}
.y169-tb{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.y169-tb th{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--mute);text-align:left;padding:5px 4px}.y169-tb td{padding:6px 4px;border-top:1px solid rgba(255,255,255,.06)}.y169-tb td:not(:first-child){text-align:right}.up{color:#3fd69b}.down{color:#e0766f}
.y169-facts{display:grid;grid-template-columns:1fr 1fr;gap:10px}.y169-facts div{display:grid;gap:2px}.y169-facts span{font-size:11px;color:var(--mute)}.y169-facts b{font-size:16px}.y169-facts small{font-size:12px;color:var(--mute)}
.y169-bal{display:grid;gap:12px}@media (min-width:700px){.y169-bal{grid-template-columns:240px 1fr;align-items:center}}.y169-radar{width:100%;max-width:240px;height:auto;color:var(--fg)}
.y169-gaps{margin:0;padding-left:18px;display:grid;gap:6px;font-size:13px}.y169-set summary{cursor:pointer;color:var(--mute);font-size:13px}.y169-form{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin:8px 0}.y169-form label{display:grid;gap:4px;font-size:12px;color:var(--mute)}.y169-form input,.y169-add input,.y169-add select,.y169-pri input,.y169-rev input{font:inherit;font-size:14px;padding:7px 9px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2,rgba(255,255,255,.04));color:var(--fg);min-width:0}
.y169-quarters{display:grid;gap:12px}@media (min-width:900px){.y169-quarters{grid-template-columns:repeat(4,1fr)}}.y169-q4 h4{margin:0 0 4px;font-size:14px;color:${AMB}}.y169-q4 ul{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:6px}.y169-q4 li{display:grid;gap:1px;border-left:3px solid rgba(255,255,255,.1);padding-left:8px;font-size:13px}.y169-q4 li.done{border-color:#3fd69b}.y169-q4 li.over{border-color:#e0766f}.y169-q4 li.up{border-color:${AMB}}.y169-q4 li small{color:var(--mute);font-size:11px}.y169-q4 li em{font-style:normal;font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--mute)}
.y169-add{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}.y169-add input[type=text],.y169-add input:not([type]){flex:1 1 180px}.y169-rev{display:grid;gap:10px}@media (min-width:700px){.y169-rev{grid-template-columns:1fr 1fr}}.y169-rev ul{margin:6px 0 0;padding-left:18px;font-size:13px;display:grid;gap:3px}
.y169-pri{display:grid;gap:6px}.y169-pri input{width:100%}.y169-past summary{cursor:pointer;color:var(--mute);font-size:13px}.y169-past ul{font-size:13px;padding-left:18px}`;
  if (!document.getElementById('y169-css')) document.head.appendChild(st);
})();
