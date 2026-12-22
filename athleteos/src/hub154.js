// ===== hub154: Execution Center and project next steps. The Center is one page in the Plan app: today's three priorities
// (chosen by rules, changeable by you), the next tasks, the focus timer (the existing one), this week's three, and needs
// attention (hidden when empty). Projects gain a next action and a stalled flag, from their own milestones and log.
// Rules, not AI. Nothing changes until you press a button.
(function () {
  const EX = 'exec';
  const exDoc = () => doc(EX) || (cache[EX] = { pins: {} });
  const daysBetween = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 86400000);

  // candidates for today: overdue and due-today tasks first, then goal next steps, then open tasks by due date
  const candidates = (t) => {
    const tasks = (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done);
    const rank = (x) => (x.due && x.due < t ? 0 : x.due === t ? 1 : x.due ? 2 : 3);
    const taskC = tasks.slice().sort((a, b) => rank(a) - rank(b) || String(a.due || 'z').localeCompare(String(b.due || 'z'))).slice(0, 6).map((x) => ({ id: x.key, title: x.title, why: x.due ? (x.due < t ? `due ${fmtD(x.due)}, not done` : x.due === t ? 'due today' : `due ${fmtD(x.due)}`) : 'no due date', kind: 'task' }));
    const goalC = (hubSafe(() => g27Doc().goals, []) || []).map((g) => { const S = g.steps || [], open = S.find((s) => !s.done); return open ? { id: 'goal:' + g.id, title: open.text, why: `next step for “${g.title || 'a goal'}”`, kind: 'goal' } : null; }).filter(Boolean).slice(0, 3);
    return [...taskC, ...goalC];
  };
  const priorities = (t) => {
    if (window.ExecRank) return window.ExecRank(t);
    const C = candidates(t), pins = (exDoc().pins || {})[t];
    if (pins && pins.length) { const picked = pins.map((id) => C.find((c) => c.id === id)).filter(Boolean); if (picked.length) return { list: picked.slice(0, 3), pinned: true, C }; }
    return { list: C.slice(0, 3), pinned: false, C };
  };
  window.ExecPriorities = (t) => priorities(t).list.map((x) => ({ id: x.id, title: x.title, why: x.why, kind: x.kind }));
  const nextTasks = (t) => (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done).slice(0, 5);
  const weekThree = (t) => { const D = hubSafe(() => doc('plan27'), null) || {}; return (D.focus || {})[mondayOf(t)] || []; };
  const attentionCount = (t) => (hubSafe(() => accountabilityItems(t), []) || []).length;

  // the page
  const page = (el) => {
    const t = todayIso(), P = priorities(t), N = nextTasks(t), W = weekThree(t).filter(Boolean);
    const att = hubSafe(() => accountabilityItems(t), []) || [];
    const MS = hubSafe(() => window.MissionsNow ? window.MissionsNow(t) : null, null);
    const pickList = P.C.map((c) => `<label class="ex-pick"><input type="checkbox" data-ex-pick="${wcEsc(c.id)}" ${P.list.some((x) => x.id === c.id) ? 'checked' : ''}><span>${wcEsc(c.title)}</span><small>${wcEsc(c.why)}</small></label>`).join('');
    el.innerHTML = `<header class="ex-h"><p class="ex-date">${parseIso(t).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p><h1>Execution</h1></header>
      <section class="card ex-c"><h3>Today's three</h3><p class="ex-s">${P.pinned ? 'Chosen by you.' : 'Chosen by rules: overdue first, then due today, then goal steps.'}</p>
        <ol class="ex-list">${P.list.map((x) => `<li><b>${wcEsc(x.title)}</b><small>${wcEsc(x.why)}</small></li>`).join('') || '<li class="ex-none">Nothing ranks yet. Add a task or a goal step.</li>'}</ol>
        <details class="ex-change"><summary>Change these</summary><div class="ex-picks">${pickList || '<p class="ex-s">No candidates yet.</p>'}</div><button type="button" class="btn sm primary" data-ex-save="1">Save my three</button> ${P.pinned ? '<button type="button" class="btn sm" data-ex-reset="1">Go back to rules</button>' : ''}</details>
      </section>
      <section class="card ex-c"><h3>Next up</h3>${N.length ? `<ul class="ex-ul">${N.map((x) => `<li><b>${wcEsc(x.title)}</b><small>${x.due ? (x.due < t ? `due ${fmtD(x.due)}, not done` : `due ${fmtD(x.due)}`) : 'no due date'}</small></li>`).join('')}</ul>` : '<p class="ex-s">No open tasks.</p>'}</section>
      ${MS ? `<section class="card ex-c"><h3>This week's missions</h3><ul class="ex-ul">${MS.map((m) => `<li><span>${wcEsc(m.text)}</span> <small>${wcEsc(m.label)}</small></li>`).join('')}</ul><p class="ex-s">Progress is from your logs.</p></section>` : ''}
      <section class="card ex-c"><h3>Focus session</h3><p class="ex-s">Uses the focus timer: pick a task, set the minutes, and it tracks elapsed time and asks for a note when you finish.</p>
        <div class="ex-focus"><select id="ex-task">${N.map((x) => `<option value="${wcEsc(x.key)}">${wcEsc(x.title)}</option>`).join('') || '<option value="">No tasks</option>'}</select>
        <select id="ex-mins">${[25, 45, 60, 90].map((m) => `<option value="${m}">${m} min</option>`).join('')}</select>
        <button type="button" class="btn sm primary" data-ex-focus="1">Start focus</button></div></section>
      <section class="card ex-c"><h3>This week's three</h3>${W.length ? `<ol class="ex-ul">${W.map((x) => `<li>${wcEsc(x)}</li>`).join('')}</ol>` : '<p class="ex-s">Not set yet. Set them in the 2027 Planner.</p>'}<p class="ex-s">Missions are not tracked as done yet, so this list does not show progress.</p></section>
      ${att.length ? `<section class="card ex-c ex-att"><h3>Needs attention</h3><ul class="ex-ul">${att.slice(0, 4).map((a) => `<li><b>${wcEsc(a.title)}</b><small>${wcEsc(a.why)}</small></li>`).join('')}</ul><button type="button" class="btn sm" data-goto="plan27">Open the follow-through</button></section>` : ''}`;
  };

  // page links and actions
  hubSafe(() => {
    SUBS.hub.push([EX, 'Execution']); HAPP_LBL[EX] = 'Execution';
    HUB[EX] = page;
    const P = HubApps.get('gplan');
    if (P) { if (!P.pages.includes(EX)) P.pages.unshift(EX); if (!P.tabs.includes(EX)) P.tabs.unshift(EX); }
  });
  document.addEventListener('click', (e) => {
    const save = e.target.closest && e.target.closest('[data-ex-save]');
    const reset = e.target.closest && e.target.closest('[data-ex-reset]');
    const focus = e.target.closest && e.target.closest('[data-ex-focus]');
    if (!save && !reset && !focus) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = todayIso(), D = exDoc(); D.pins = D.pins || {};
    if (save) { const ids = [...document.querySelectorAll('[data-ex-pick]:checked')].map((x) => x.dataset.exPick).slice(0, 3); D.pins[t] = ids; persist(EX); }
    if (reset) { delete D.pins[t]; persist(EX); }
    if (focus) {
      const key = document.getElementById('ex-task')?.value, mins = +document.getElementById('ex-mins')?.value || 25;
      const title = document.getElementById('ex-task')?.selectedOptions?.[0]?.textContent || 'Focus';
      if (key && window.Ecosystem?.focus?.start) window.Ecosystem.focus.start({ key, title, cls: 'task' }, mins);
    }
    if (typeof render === 'function') render();
  }, true);

  // projects: a next action and a stalled flag, from each project's own milestones and log
  const projects = () => (hubSafe(() => pjDoc().list, []) || []).filter((p) => p.status === 'active');
  const nextStep = (p) => { const M = p.milestones || []; if (!M.length) return 'Add milestones so it has a next step'; const m = M.find((x) => !x.done); return m ? `Next milestone: ${m.title || m.text || 'untitled'}` : 'All milestones done. Mark the project complete.'; };
  const stalled = (p, t) => { const last = (p.log || [])[0]?.at; const since = last ? isoDate(new Date(last)) : isoDate(new Date(p.at || Date.now())); return daysBetween(since, t) >= 14; };
  window.ProjectNext = { nextStep, stalled, projects };

  const _pj = HUB.projects;
  HUB.projects = (el) => {
    _pj(el);
    hubSafe(() => {
      const t = todayIso(), P = projects();
      if (!P.length) return;
      const rows = P.map((p) => `<li><b>${wcEsc(p.name || 'Project')}</b><small>${wcEsc(nextStep(p))}${stalled(p, t) ? ' · <span class="ex-stall">stalled: no activity for 14+ days</span>' : ''}</small></li>`).join('');
      el.insertAdjacentHTML('afterbegin', `<section class="card ex-c pj-next"><h3>Project next steps</h3><p class="ex-s">Progress comes from milestones. Rules, not AI.</p><ul class="ex-ul">${rows}</ul></section>`);
    });
  };

  // the accountability items (hub152) feed the Center's attention list; they are read here, not recalculated
  const accountabilityItems = (t) => (typeof window.FollowThrough?.items === 'function' ? window.FollowThrough.items(t) : []).map((x) => ({ title: x.title, why: x.why }));

  const st = document.createElement('style'); st.id = 'ex-css';
  st.textContent = `.ex-h .ex-date{margin:0;text-transform:uppercase;letter-spacing:.12em;font-size:12px;color:var(--mute)}.ex-h h1{margin:2px 0 10px}
.ex-c{margin:12px 0}.ex-c h3{margin:0 0 4px}.ex-s{color:var(--mute);font-size:13px;margin:2px 0 8px}
.ex-list,.ex-ul{margin:0;padding-left:18px;display:grid;gap:6px}.ex-list li,.ex-ul li{font-size:15px}.ex-list small,.ex-ul small{display:block;color:var(--mute);font-size:12px}.ex-none{color:var(--mute)}
.ex-change{margin-top:10px}.ex-change summary{cursor:pointer;color:var(--mute);font-size:13px}.ex-picks{display:grid;gap:8px;margin:8px 0}.ex-pick{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;font-size:14px}.ex-pick small{grid-column:2;color:var(--mute);font-size:12px}
.ex-focus{display:flex;gap:8px;flex-wrap:wrap}.ex-focus select{font:inherit;padding:6px 8px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--fg)}
.ex-stall{color:#f59e0b}.ex-att{border-left:3px solid #f59e0b}`;
  if (!document.getElementById('ex-css')) document.head.appendChild(st);
})();
