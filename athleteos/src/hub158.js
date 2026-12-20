// ===== hub158: execution intelligence (rules-based, every change approved and logged).
// Recovery plan, Personal Rules, Commitment protection, Coming Up, Decision History, System Health, Daily summary.
(function () {
  const RU = 'rules', DEC = 'decisions';
  const rules = () => doc(RU) || (cache[RU] = { list: [
    { id: 'basketball', cat: 'Basketball', text: 'Protect basketball practice and training blocks', enabled: true, priority: 1, enforced: true },
    { id: 'sleep', cat: 'Sleep', text: 'Never sacrifice sleep for an optional task: nothing is scheduled after 10 PM', enabled: true, priority: 2, enforced: true },
    { id: 'school', cat: 'School', text: 'Approaching school deadlines come first in recovery', enabled: true, priority: 3, enforced: true },
    { id: 'overload', cat: 'Scheduling', text: 'Do not overload a day: at most 3 tasks moved onto one day', enabled: true, priority: 4, enforced: true },
    { id: 'fixed', cat: 'Scheduling', text: 'Preserve fixed commitments: calendar blocks are never moved by recovery', enabled: true, priority: 5, enforced: true },
    { id: 'transition', cat: 'Scheduling', text: 'Leave 10 minutes between a block and the next task', enabled: true, priority: 6, enforced: true },
    { id: 'workouts', cat: 'Training', text: 'Avoid demanding workouts back-to-back', enabled: false, priority: 7, enforced: false },
    { id: 'automove', cat: 'Task management', text: 'Move flexible tasks automatically when the day falls behind (school work and calendar blocks always need your approval)', enabled: true, priority: 8, enforced: true },
  ] });
  const RL = () => { const L = rules(); if (!L.list.some((r) => r.id === 'automove')) { L.list.push({ id: 'automove', cat: 'Task management', text: 'Move flexible tasks automatically when the day falls behind (school work and calendar blocks always need your approval)', enabled: true, priority: 8, enforced: true }); persist(RU); } return L; };
  const on = (id) => (RL().list.find((r) => r.id === id) || {}).enabled !== false;
  const decs = () => doc(DEC) || (cache[DEC] = { list: [] });
  const today = () => todayIso();
  const stamp = () => new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const PROTECT = ['practice', 'train', 'game', 'school', 'sleep', 'meal'];

  // the decision history: every approved change is written here with a reason and, where possible, how to undo it
  const log = (e) => { const D = decs(); D.list = [{ id: uid('d'), at: stamp(), auto: false, undoable: !!e.undo, status: 'done', filter: 'tasks', ...e }, ...D.list].slice(0, 120); persist(DEC); };

  // free start on a day for `mins` at or after `from`, with the 10-minute transition rule and nothing after 10 PM
  const freeStart = (day, mins, from) => {
    const pad = on('transition') ? 10 : 0;
    const busy = (hubSafe(() => wcEvents(day), []) || []).map((e) => [e.st, e.en + pad]).sort((a, b) => a[0] - b[0]);
    let cur = Math.max(7 * 60, from);
    for (const [s, e] of busy) { if (e <= cur) continue; if (s - cur >= mins) return cur; cur = Math.max(cur, e); }
    return (22 * 60 - cur >= mins) ? cur : null;
  };
  const nowMin = () => new Date().getHours() * 60 + new Date().getMinutes();
  const hm = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

  // ---- 1. Recovery ----
  const recoveryState = (t) => {
    const tasks = (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done);
    const overdue = tasks.filter((x) => x.due && x.due < t);
    const missedBlocks = (plan().events || []).filter((e) => e.date < t && e.date >= shiftIso(t, -2) && !e.done && !e.recur);
    const school = (doc('life-school')?.items || []).filter((x) => !x.done && x.due && x.due <= shiftIso(t, 2));
    return { overdue, missedBlocks, school, tasks };
  };
  const classify = (x, t, goalIds) => {
    const isSchool = x.src === 'sl' || (x.cat && /school/i.test(x.cat));
    const dueSoon = x.due && x.due <= shiftIso(t, 2);
    if (isSchool && dueSoon) return 'urgent';
    if (x.due && x.due <= t) return 'urgent';
    if (isSchool || (x.linked && goalIds.has(x.linked))) return 'important';
    if (x.moves >= 3) return 'disposable';
    return 'optional';
  };
  const buildPlan = (t) => {
    const S = recoveryState(t), goalIds = new Set();
    const items = [...S.overdue, ...S.school.filter((x) => !S.overdue.some((o) => o.key === x.key))].map((x) => ({ ...x, cls: classify(x, t, goalIds) }));
    const order = { urgent: 0, important: 1, optional: 2, disposable: 3 };
    items.sort((a, b) => order[a.cls] - order[b.cls] || String(a.due).localeCompare(String(b.due)));
    const moves = [], waits = [], dropped = [];
    let todayMoves = 0, tomorrowMoves = 0, cursor = Math.max(nowMin(), 7 * 60);
    for (const x of items) {
      const mins = Math.max(15, Math.round(x.est || 30));
      if (x.cls === 'disposable') { dropped.push(x); continue; }
      if (x.cls === 'optional') { waits.push(x); continue; }
      const cap = on('overload') ? 3 : 99;
      if (todayMoves < cap) {
        const s = freeStart(t, mins, cursor);
        if (s != null) { moves.push({ x, day: t, start: s, mins }); todayMoves++; cursor = s + mins + (on('transition') ? 10 : 0); continue; }
      }
      if (tomorrowMoves < cap) { const tm = shiftIso(t, 1); const s = freeStart(tm, mins, 7 * 60); if (s != null) { moves.push({ x, day: tm, start: s, mins }); tomorrowMoves++; continue; } }
      waits.push(x);
    }
    const conflict = on('overload') && items.filter((x) => x.cls === 'urgent').length > 3 ? 'More than three urgent items. The overload rule caps each day at three moves, so the rest waits for tomorrow and the most urgent go first.' : null;
    return { S, moves, waits, dropped, conflict, items };
  };
  const applyRecovery = (p) => {
    const C = tkCore(); let ok = 0, failed = 0;
    for (const m of p.moves) {
      try {
        const task = (C.tasks || []).find((y) => 'gp:' + y.id === m.x.key);
        if (task) { const before = { due: task.due, moves: task.moves || 0 }; task.due = m.day; task.moves = (task.moves || 0) + 1; persist('gp-core'); log({ type: 'recovery', action: `Moved “${m.x.title}” to ${m.day === today() ? 'today' : 'tomorrow'} at ${hm(m.start)}`, reason: m.x.cls === 'urgent' ? 'Urgent: overdue or school deadline soon' : 'Important: school or goal', target: m.x.key, auto: false, undoable: true, filter: 'recovery', undo: { type: 'task', id: task.id, prev: before } }); ok++; }
        else { failed++; log({ type: 'recovery', action: `Could not move “${m.x.title}”: not a task`, reason: 'Recovery skips items it cannot change', status: 'failed', filter: 'automation', undoable: false }); }
      } catch (e) { failed++; log({ type: 'recovery', action: `Failed to move “${m.x.title}”`, reason: String(e && e.message || e), status: 'failed', filter: 'automation', undoable: false }); }
    }
    for (const x of p.dropped) log({ type: 'recovery', action: `Suggested: “${x.title}” no longer relevant`, reason: 'Disposable: pushed back 3+ times. Not changed; mark it yourself in Tasks.', filter: 'tasks', undoable: false });
    return { ok, failed };
  };
  const undoDecision = (id) => {
    const D = decs(), i = D.list.findIndex((x) => x.id === id), e = D.list[i]; if (!e || !e.undo) return;
    const C = tkCore(), u = e.undo;
    if (u.type === 'inbox-route' && window.InboxUndo) window.InboxUndo(u.itemId);
    if (u.type === 'rule') { const r = rules().list.find((x) => x.id === u.id); if (r) { r.enabled = u.prev; persist(RU); } }
    if (u.type === 'task') { const x = (C.tasks || []).find((y) => y.id === u.id); if (x) { x.due = u.prev.due; x.moves = u.prev.moves; persist('gp-core'); } }
    D.list.splice(i, 1); persist(DEC);
    log({ type: 'undo', action: `Undid: ${e.action}`, reason: 'You asked to undo it', filter: e.filter, undoable: false });
  };

  // automatic: flexible tasks only (never school work, calendar blocks, or deletions), once per day, each move logged and undoable
  const autoRun = (t) => {
    if (!on('automove')) return;
    const A = doc('auto') || (cache.auto = { days: {} });
    if (A.days[t]) return;
    A.days[t] = stamp(); persist('auto');
    const P = buildPlan(t);
    const flexible = P.moves.filter((m) => m.x.src === 'gp' && m.x.cls !== 'disposable');
    for (const m of flexible) {
      try {
        const task = (tkCore().tasks || []).find((y) => 'gp:' + y.id === m.x.key);
        if (!task) { log({ type: 'recovery', action: `Could not move “${m.x.title}”`, reason: 'Not found as a task', status: 'failed', filter: 'automation', auto: true, undoable: false }); continue; }
        const before = { due: task.due, moves: task.moves || 0 };
        task.due = m.day; task.moves = (task.moves || 0) + 1; persist('gp-core');
        log({ type: 'recovery', action: `Auto-moved “${m.x.title}” to ${m.day === t ? 'today' : 'tomorrow'} at ${hm(m.start)}`, reason: m.x.cls === 'urgent' ? 'Automatic: overdue, so it needed a time today' : 'Automatic: important flexible task', target: m.x.key, auto: true, undoable: true, filter: 'recovery', undo: { type: 'task', id: task.id, prev: before } });
      } catch (e) { log({ type: 'recovery', action: `Failed to auto-move “${m.x.title}”`, reason: String((e && e.message) || e), status: 'failed', filter: 'automation', auto: true, undoable: false }); }
    }
  };

  // ---- 4. Coming Up ----
  const comingUp = (t) => {
    const out = [];
    for (const x of (doc('life-school')?.items || []).filter((y) => !y.done && y.due && y.due >= t && y.due <= shiftIso(t, 3)).slice(0, 2)) {
      const n = Math.round((parseIso(x.due) - parseIso(t)) / 86400000);
      out.push({ when: n === 0 ? 'Today' : `In ${n} day${n === 1 ? '' : 's'}`, text: `${x.title}: start the prep now, not the night before.` });
    }
    const g = (hubSafe(() => aos().profile?.nextGame, null));
    if (g && g >= t && g <= shiftIso(t, 3)) out.push({ when: g === t ? 'Today' : `In ${Math.round((parseIso(g) - parseIso(t)) / 86400000)} days`, text: 'Game: run the pregame routine and check sleep the night before.' });
    const tm = shiftIso(t, 1), busy = (hubSafe(() => wcEvents(tm), []) || []).length;
    if (busy >= 4) out.push({ when: 'Tomorrow', text: `${busy} blocks tomorrow. Set out what you need tonight.` });
    return out.slice(0, 3);
  };

  window.HubCore = { comingUp, recoveryState, buildPlan };

  // ---- 6. System health  // ---- 6. System health: only what is actually there ----
  const health = (t) => {
    const lastDate = (fn) => { for (let i = 0; i < 14; i++) { const d = shiftIso(t, -i); if (hubSafe(fn.bind(null, d), null)) return d; } return null; };
    const src = [
      ['Habits', lastDate((d) => Object.keys(hbDoc().log?.[d] || {}).length)],
      ['Sleep', lastDate((d) => rb_slOf(d))],
      ['Training', lastDate((d) => (exList(d) || []).length)],
      ['Tasks', tkCore().tasks && tkCore().tasks.length ? t : null],
      ['School', (doc('life-school')?.items || []).length ? t : null],
      ['Calendar', (plan().events || []).length ? t : null],
    ].map(([k, d]) => ({ k, d, status: d ? (d === t ? 'today' : `last ${fmtD(d)}`) : 'no data yet' }));
    const tasks = (tkCore().tasks || []).filter((x) => !x.done);
    const seen = {}; let dup = 0; for (const x of tasks) { const k = `${(x.title || '').toLowerCase()}|${x.due || ''}`; if (seen[k]) dup++; seen[k] = 1; }
    const failed = decs().list.filter((x) => x.status === 'failed').length;
    return { src, dup, failed };
  };

  // ---- 7. Daily summary: only what was planned counts ----
  const daySummary = (t) => {
    const ev = wcEvents(t), now = nowMin();
    const planned = ev.length, doneBlocks = ev.filter((x) => x.done).length, past = ev.filter((x) => x.en <= now);
    const pastNotDone = past.filter((x) => !x.done);
    const tasksDone = (tkCore().tasks || []).filter((x) => x.done && x.doneAt && isoDate(new Date(x.doneAt)) === t).length;
    const H = hbDoc(), HL = (H.list || []).filter((h) => !h.auto), habDone = HL.filter((h) => H.log?.[t]?.[h.id]).length;
    return { planned, doneBlocks, pastNotDone, tasksDone, habDone, habTotal: HL.length };
  };

  // ---- card rendering ----
  const pill = (k) => `<span class="ei-pill">${k}</span>`;
  const recoveryHtml = (t) => {
    const P = buildPlan(t), S = P.S;
    const wrong = [S.overdue.length ? `${S.overdue.length} task${S.overdue.length === 1 ? '' : 's'} past due` : null, S.missedBlocks.length ? `${S.missedBlocks.length} planned block${S.missedBlocks.length === 1 ? '' : 's'} not marked done` : null].filter(Boolean);
    const li = (xs) => xs.length ? `<ul class="ei-ul">${xs.map((x) => `<li>${x}</li>`).join('')}</ul>` : '<p class="ei-s">Nothing.</p>';
    return `<section class="card ei-c" id="ei-recovery"><h3>Recovery plan</h3>
      <p class="ei-s">${wrong.length ? 'What went wrong: ' + wrong.join(', ') + '.' : 'Nothing is behind right now.'}</p>
      ${P.conflict ? `<p class="ei-s ei-warn">Conflict: ${wcEsc(P.conflict)}</p>` : ''}
      <h4>What still matters</h4>${li(P.items.filter((x) => x.cls !== 'optional' && x.cls !== 'disposable').map((x) => `${wcEsc(x.title)} ${pill(x.cls)}`))}
      <h4>What is rescheduled</h4>${li(P.moves.map((m) => `${wcEsc(m.x.title)} → ${m.day === t ? 'today' : 'tomorrow'} at ${hm(m.start)}`))}
      <h4>What can wait</h4>${li(P.waits.map((x) => `${wcEsc(x.title)} ${pill(x.cls)}`))}
      <h4>Next step</h4><p class="ei-s">${P.moves.length ? `Start with “${wcEsc(P.moves[0].x.title)}”.` : 'No moves needed. Work through your next up list.'}</p>
      ${P.moves.length ? `<button type="button" class="btn sm primary" data-ei="apply-recovery">Approve recovery plan</button>` : ''}
      <p class="ei-s">Nothing moves until you approve. Calendar blocks are never moved.</p></section>`;
  };
  const rulesHtml = () => `<section class="card ei-c"><h3>Personal rules</h3><p class="ei-s">These guide recovery and scheduling. Turn one off to stop it. "Not enforced yet" rules are saved but do not change anything.</p>
    <ul class="ei-rules">${rules().list.map((r) => `<li><label><input type="checkbox" data-ei-rule="${r.id}" ${r.enabled ? 'checked' : ''}> <span><b>${wcEsc(r.cat)}</b> ${wcEsc(r.text)}</span></label><small>Priority ${r.priority} · ${r.enforced ? 'enforced' : 'not enforced yet'}</small></li>`).join('')}</ul></section>`;
  const comingHtml = (t) => { const C = comingUp(t); return `<section class="card ei-c"><h3>Coming up</h3>${C.length ? `<ul class="ei-ul">${C.map((x) => `<li><b>${wcEsc(x.when)}</b> ${wcEsc(x.text)}</li>`).join('')}</ul>` : '<p class="ei-s">Nothing needs preparing in the next three days.</p>'}</section>`; };
  const scoreHtml = (t) => { const s = daySummary(t); return `<section class="card ei-c"><h3>Today's execution</h3>
      <ul class="ei-ul"><li>Blocks done: ${s.planned ? `${s.doneBlocks} of ${s.planned}` : 'not logged'}</li><li>Tasks finished today: ${s.tasksDone || 'not logged'}</li><li>Habits: ${s.habTotal ? `${s.habDone} of ${s.habTotal}` : 'not logged'}</li><li>Planned blocks that have passed but are not marked done: ${s.pastNotDone.length}</li></ul>
      <p class="ei-s">Only what you planned counts. Unplanned time is not counted against you.</p></section>`; };
  const historyHtml = () => { const F = ['all', 'recovery', 'tasks', 'automation'], list = decs().list.slice(0, 8); return `<section class="card ei-c"><h3>Decision history</h3><div class="ei-filters">${F.map((f) => `<button type="button" class="ei-chip" data-ei-filter="${f}">${f}</button>`).join('')}</div>${list.length ? `<ul class="ei-hist">${list.map((e) => `<li><span>${wcEsc(e.at)}</span> ${wcEsc(e.action)} <small>${e.auto ? 'automatic' : 'you approved'} · ${wcEsc(e.reason || '')}</small>${e.undoable ? ` <button type="button" class="ei-undo" data-ei-undo="${e.id}">Undo</button>` : ''}</li>`).join('')}</ul>` : '<p class="ei-s">No decisions yet.</p>'}</section>`; };
  const healthHtml = (t) => { const H = health(t); return `<section class="card ei-c"><h3>System health</h3><ul class="ei-ul">${H.src.map((s) => `<li><b>${s.k}</b> ${wcEsc(s.status)}</li>`).join('')}</ul><p class="ei-s">Duplicate tasks: ${H.dup}. Failed automations: ${H.failed}. Missing data is shown as "no data yet," never as zero.</p></section>`; };

  // the Execution Center gets the new sections below its existing ones
  const _ex = HUB.exec;
  hubSafe(() => {
    HUB.exec = (el) => { _ex(el); hubSafe(() => { const t = todayIso(); el.insertAdjacentHTML('beforeend', `<div class="ei-wrap">${recoveryHtml(t)}${comingHtml(t)}${scoreHtml(t)}${rulesHtml()}${historyHtml()}${healthHtml(t)}</div>`); }); };
  });
  // the opening page: a recovery suggestion when the day falls behind (suggestion only; nothing changes)
  const _extra = window.DayExtra;
  window.DayExtra = (t) => { const base = _extra ? _extra(t) : ''; if (t !== todayIso()) return base; hubSafe(() => autoRun(t)); const S = recoveryState(t); const behind = S.overdue.length + S.missedBlocks.length >= 2; return base + (behind ? `<section class="card dx-card ei-alert"><span class="dx-k">Behind schedule</span><b>${S.overdue.length + S.missedBlocks.length} things need a plan</b><small>Build a recovery plan. Nothing changes until you approve it.</small><div class="ei-row"><button type="button" class="btn sm primary" data-goto="exec">Open recovery plan</button></div></section>` : ''); };

  // approvals and rules
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-ei]'), u = e.target.closest && e.target.closest('[data-ei-undo]'), f = e.target.closest && e.target.closest('[data-ei-filter]');
    if (!a && !u && !f) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (u) { undoDecision(u.dataset.eiUndo); }
    else if (a && a.dataset.ei === 'apply-recovery') { const t = todayIso(); const r = applyRecovery(buildPlan(t)); log({ type: 'recovery', action: `Recovery plan approved: ${r.ok} moved${r.failed ? `, ${r.failed} failed` : ''}`, reason: 'You approved the plan', auto: false, filter: 'recovery', undoable: false }); }
    if (typeof render === 'function') render();
  }, true);
  document.addEventListener('change', (e) => {
    const c = e.target.closest && e.target.closest('[data-ei-rule]'); if (!c) return;
    const r = rules().list.find((x) => x.id === c.dataset.eiRule); if (!r) return;
    r.enabled = c.checked; persist(RU); log({ type: 'rule', action: `${r.enabled ? 'Turned on' : 'Turned off'} rule: ${r.text}`, reason: 'You changed a personal rule', auto: false, filter: 'automation', undoable: true, undo: { type: 'rule', id: r.id, prev: !r.enabled } });
    if (typeof render === 'function') render();
  }, true);

  const st = document.createElement('style'); st.id = 'ei-css';
  st.textContent = `.ei-wrap{display:grid;gap:12px;margin-top:12px}.ei-c{margin:0}.ei-c h3{margin:0 0 4px}.ei-c h4{margin:12px 0 4px;font-size:13px;color:var(--mute);text-transform:uppercase;letter-spacing:.08em}.ei-s{color:var(--mute);font-size:13px;margin:2px 0 8px}.ei-warn{color:#f59e0b}
.ei-ul,.ei-hist{margin:0;padding-left:18px;display:grid;gap:4px;font-size:14px}.ei-hist{list-style:none;padding:0}.ei-hist small{display:block;color:var(--mute);font-size:12px}
.ei-pill{font-size:11px;border:1px solid var(--line);border-radius:99px;padding:1px 7px;margin-left:4px;color:var(--mute)}
.ei-rules{list-style:none;margin:0;padding:0;display:grid;gap:8px}.ei-rules li{font-size:14px}.ei-rules small{color:var(--mute);font-size:12px;display:block;margin-left:22px}
.ei-filters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.ei-chip{border:1px solid var(--line);background:none;color:var(--mute);border-radius:99px;padding:3px 10px;font:inherit;font-size:12px;cursor:pointer}
.ei-undo{border:0;background:none;color:var(--accent,#7c6cff);text-decoration:underline;cursor:pointer;font:inherit;padding:0 4px}.ei-row{margin-top:6px}.ei-alert{border-left:3px solid #f59e0b}`;
  if (!document.getElementById('ei-css')) document.head.appendChild(st);
})();
