// ===== hub153: life review, the seven parts, for the week that just ended and the month that just ended. Every number comes
// from what is logged; nothing logged shows "not logged". Missions and schedule changes are suggestions: they are saved only
// when you approve them, and nothing on the calendar moves from this page.
(function () {
  const RV = 'life-review';
  const rv = () => doc(RV) || (cache[RV] = { weeks: {}, months: {} });
  const days = (from, n) => Array.from({ length: n }, (_, i) => shiftIso(from, i));
  const avg = (xs) => { const v = xs.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const fmt = (v, unit = '') => (v == null ? 'not logged' : `${typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(1) : v}${unit}`);

  // the facts for a span of days (from a Monday for a week, or from the 1st for a month)
  const facts = (from, n) => {
    const D = days(from, n), t = todayIso(), past = D.filter((d) => d < t || d === t);
    const trainDays = D.filter((d) => (hubSafe(() => exList(d), []) || []).length).length;
    const trainMin = D.reduce((a, d) => a + (hubSafe(() => exList(d), []) || []).reduce((x, w) => x + (+w.mins || 0), 0), 0);
    const sleep = avg(past.map((d) => hubSafe(() => sc_hours(d), null)));
    const rec = avg(past.map((d) => hubSafe(() => hpReady(d), null)));
    const foodDays = D.filter((d) => (hubSafe(() => entriesOf(d), []) || []).length).length;
    const H = hbDoc(), HL = (H.list || []).filter((h) => !h.auto);
    const habPoss = HL.length * past.length, habDone = past.reduce((a, d) => a + HL.filter((h) => H.log?.[d]?.[h.id]).length, 0);
    const T = tkCore().tasks || [], lo = from, hi = shiftIso(from, n - 1);
    const tasksDone = T.filter((x) => x.done && x.doneAt && isoDate(new Date(x.doneAt)) >= lo && isoDate(new Date(x.doneAt)) <= hi).length;
    const tasksMissed = tkAll().filter((x) => !x.done && x.due && x.due >= lo && x.due <= hi && x.due < t).length;
    const school = (doc('life-school')?.items || []).filter((x) => x.due >= lo && x.due <= hi), schoolDone = school.filter((x) => x.done).length;
    const blocksNotDone = (plan().events || []).filter((e) => e.date >= lo && e.date <= hi && e.date < t && !e.done && !e.recur).length;
    const pushed = (T.filter((x) => (x.moves || 0) >= 3 && !x.done)).length;
    const shots = hubSafe(() => shWeek(lo), null);
    return { D, trainDays, trainMin, sleep, rec, foodDays, habPct: habPoss ? Math.round(habDone / habPoss * 100) : null, tasksDone, tasksMissed, school: school.length ? `${schoolDone} of ${school.length}` : null, blocksNotDone, pushed, makes: shots ? shots.makes : null, habits: HL };
  };

  // suggestions from the numbers (rules), each one a concrete change you can approve
  const suggestions = (F) => {
    const out = [];
    if (F.trainDays < 3) out.push({ id: 'train', text: `Train on 3 days next week (${F.trainDays} logged this period).` });
    if (F.habPct != null && F.habPct < 70) out.push({ id: 'habits', text: `Habits were ${F.habPct}% done. Pick the two you skipped most and make them smaller.` });
    if (F.blocksNotDone >= 2) out.push({ id: 'blocks', text: `${F.blocksNotDone} planned blocks were not marked done. Move the next ones into open time, not onto a full day.` });
    if (F.tasksMissed >= 2) out.push({ id: 'tasks', text: `${F.tasksMissed} tasks passed their due date. Reschedule them now, or mark them no longer relevant.` });
    if (F.sleep != null && F.sleep < 8) out.push({ id: 'sleep', text: `Sleep averaged ${F.sleep.toFixed(1)} h. Protect the bedtime block on the calendar.` });
    return out;
  };

  const section = (n, title, body) => `<div class="lr-sec"><h4>${n}. ${title}</h4>${body}</div>`;
  const li = (xs) => `<ul class="lr-ul">${xs.map((x) => `<li>${wcEsc(x)}</li>`).join('')}</ul>`;

  const review = (from, n, key, label) => {
    const F = facts(from, n), S = suggestions(F), saved = (rv()[key === 'week' ? 'weeks' : 'months'] || {})[from];
    const perf = li([`Tasks finished: ${fmt(F.tasksDone)}`, `School: ${F.school || 'not logged'}`, `Training: ${F.trainDays} day${F.trainDays === 1 ? '' : 's'}${F.trainMin ? ` · ${F.trainMin} min` : ''}`, `Makes: ${fmt(F.makes)}`, `Habits: ${fmt(F.habPct, '% done')}`]);
    const goals = li(goalLines());
    const missed = li([`Tasks past due, not done: ${F.tasksMissed}`, `Planned blocks not marked done: ${F.blocksNotDone}`, `Tasks pushed back 3+ times: ${F.pushed}`]);
    const patterns = li([`Sleep average: ${fmt(F.sleep, ' h')}`, `Recovery average: ${fmt(F.rec != null ? Math.round(F.rec) : null, '%')}`, `Food logged on ${F.foodDays} day${F.foodDays === 1 ? '' : 's'}`]);
    const recs = S.length ? li(S.map((x) => x.text)) : '<p class="small">Nothing stands out from the numbers.</p>';
    const missions = suggestMissions(F, key === 'week' ? 'week' : 'month');
    const missionsHtml = saved ? `<p class="small">Approved for next period:</p>${li(saved.missions)}` : `<ul class="lr-ul">${missions.map((m) => `<li>${wcEsc(m)}</li>`).join('')}</ul><button type="button" class="btn sm primary" data-lr-approve="${key}|${from}">Approve these missions</button>`;
    const schedule = S.length ? `<p class="small">These are suggestions. Nothing moves until you say so.</p><button type="button" class="btn sm" data-goto="plan27">Open the planner to change the week</button>` : '<p class="small">No schedule changes suggested.</p>';
    return `<section class="card lr"><span class="dx-k">${label} · rules, not AI</span><h3>${label} review</h3>
      ${section(1, 'Performance', perf)}${section(2, 'Goal progress', goals)}${section(3, 'Missed opportunities', missed)}${section(4, 'Patterns', patterns)}${section(5, 'Recommendations', recs)}${section(6, `Next ${key === 'week' ? 'week' : 'month'}'s missions`, missionsHtml)}${section(7, 'Schedule adjustments', schedule)}</section>`;
  };

  const goalLines = () => {
    const G = hubSafe(() => g27Doc().goals, []) || [];
    if (!G.length) return ['No 2027 goals yet. Add them in 2027 Goals.'];
    return G.slice(0, 6).map((g) => `${g.title || 'Goal'}: ${hubSafe(() => g27Prog(g).txt, 'not logged')}`);
  };
  const suggestMissions = (F, period = 'week') => {
    const out = [];
    out.push(`Train ${Math.min(5, Math.max(3, F.trainDays + 1))} days`);
    out.push(F.habPct != null && F.habPct < 80 ? `Habits: 80%+ done (now ${F.habPct}%)` : 'Keep habits at 80%+ done');
    if (F.school) out.push('School: finish every item due next ' + period);
    if (F.makes == null) out.push('Makes: log a shooting session (not logged yet)');
    else if (F.makes === 0) out.push(`Makes: log at least one shooting session this ${period}`);
    else out.push(`Makes: beat ${F.makes} this ${period}`);
    return out.slice(0, 4);
  };

  // approval: the missions are saved only when this button is pressed
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-lr-approve]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const [key, from] = b.dataset.lrApprove.split('|');
    const bucket = key === 'week' ? 'weeks' : 'months';
    const F = facts(from, key === 'week' ? 7 : 30);
    const R = rv(); R[bucket] = R[bucket] || {}; R[bucket][from] = { missions: suggestMissions(F, key === 'week' ? 'week' : 'month'), approvedAt: new Date().toISOString() };
    persist(RV); if (typeof render === 'function') render();
  }, true);

  // the planner: this week's (or last week's) review sits above the Weekly review section; the month's on the 1st
  const _p = window.DayExtra;
  window.DayExtra = (t) => (_p ? _p(t) : '');
  hubSafe(() => {
    const _pl = HUB.plan27;
    HUB.plan27 = (el) => {
      _pl(el);
      const t = todayIso(), lastMon = shiftIso(mondayOf(t), -7);
      const block = document.createElement('div'); block.className = 'lr-wrap';
      block.innerHTML = `${review(lastMon, 7, 'week', 'Last week')}${parseIso(t).getDate() === 1 ? review(shiftIso(t, -30), 30, 'month', 'Last 30 days') : ''}`;
      const anchor = [...el.querySelectorAll('h2.dx-sec')].find((h) => h.textContent === 'Weekly review');
      if (anchor) anchor.before(block); else el.appendChild(block);
    };
  });

  const st = document.createElement('style'); st.id = 'lr-css';
  st.textContent = `.lr{margin:12px 0}.lr h3{margin:4px 0 8px}.lr-sec{margin:12px 0}.lr-sec h4{margin:0 0 4px;font-size:14px}.lr-ul{margin:0;padding-left:18px;display:grid;gap:4px;font-size:14px}.lr .btn{margin-top:6px}`;
  if (!document.getElementById('lr-css')) document.head.appendChild(st);
})();
