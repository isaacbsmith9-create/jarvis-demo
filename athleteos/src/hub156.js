// ===== hub156: goals to daily actions, with your approval. Each day the opening page asks about one action per open goal
// step (up to three). Approve adds a real task, linked to the goal; Not today hides it for that day. When a linked task
// is marked done, its goal step is ticked and the change is listed. Nothing is created without a tap, and each approval can
// be undone.
(function () {
  const SG = 'suggest';
  const sg = () => doc(SG) || (cache[SG] = { decided: {}, log: [] });
  const today = () => todayIso();
  const keyOf = (g, s, d) => `${g.id}:${s.id}:${d}`;

  // today's proposals: first open step of each goal, not already decided today, not already a task
  const proposals = (t) => {
    const G = hubSafe(() => g27Doc().goals, []) || [], tasks = tkCore().tasks || [];
    const out = [];
    for (const g of G) {
      const s = (g.steps || []).find((x) => !x.done); if (!s) continue;
      const k = keyOf(g, s, t);
      if (sg().decided[k]) continue;
      if (tasks.some((x) => !x.done && x.stepId === s.id)) continue;
      out.push({ k, g, s, title: s.text });
      if (out.length >= 3) break;
    }
    return out;
  };

  const approve = (p) => {
    const t = today(), C = tkCore(); C.tasks = C.tasks || [];
    const id = uid('t');
    C.tasks.push({ id, title: p.title, desc: `From goal: ${p.g.title || 'a goal'}`, u: false, i: true, due: t, est: 30, done: false, top: null, created: Date.now(), cat: 'goal', goalId: p.g.id, stepId: p.s.id });
    persist('gp-core');
    sg().decided[p.k] = 'approved';
    sg().log = [{ at: new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), text: `Approved: ${p.title}`, taskId: id, k: p.k }, ...(sg().log || [])].slice(0, 40);
    persist(SG);
  };
  const decline = (p) => { sg().decided[p.k] = 'not-today'; persist(SG); };
  const undoApproval = (i) => {
    const e = (sg().log || [])[i]; if (!e) return;
    const C = tkCore(); C.tasks = (C.tasks || []).filter((x) => x.id !== e.taskId);
    persist('gp-core');
    delete sg().decided[e.k]; sg().log.splice(i, 1); persist(SG);
  };

  // a linked task that is done ticks its goal step (once), and is listed
  const syncDone = () => {
    const G = hubSafe(() => g27Doc().goals, []) || [], tasks = tkCore().tasks || [];
    let changed = false;
    for (const x of tasks) {
      if (!x.done || !x.stepId || x.syncedAt) continue;
      for (const g of G) { const s = (g.steps || []).find((y) => y.id === x.stepId); if (s && !s.done) { s.done = true; changed = true; } }
      x.syncedAt = Date.now();
    }
    if (changed) { g27Save(); persist('gp-core'); }
  };

  const card = (t) => {
    syncDone();
    const P = proposals(t);
    const recent = (sg().log || []).slice(0, 3);
    if (!P.length && !recent.length) return '';
    const rows = P.map((p, i) => `<li class="sg-it"><b>${wcEsc(p.title)}</b><small>From goal: ${wcEsc(p.g.title || 'a goal')}</small><div class="sg-acts"><button type="button" class="btn sm primary" data-sg="ok" data-sgi="${i}">Approve for today</button><button type="button" class="btn sm" data-sg="no" data-sgi="${i}">Not today</button></div></li>`).join('');
    const hist = recent.map((e, i) => `<li><span>${wcEsc(e.at)}</span> ${wcEsc(e.text)} <button type="button" class="sg-undo" data-sg-undo="${i}">Undo</button></li>`).join('');
    return `<section class="card dx-card sg"><span class="dx-k">Suggested for today · you decide</span>${P.length ? `<ul class="sg-list">${rows}</ul>` : '<p class="small">Nothing new to suggest. Every open goal step has an action or a decision today.</p>'}${recent.length ? `<details class="sg-hist"><summary>Approved recently</summary><ul>${hist}</ul></details>` : ''}</section>`;
  };

  // the buttons: a task is created only on Approve
  document.addEventListener('click', (e) => {
    const u = e.target.closest && e.target.closest('[data-sg-undo]'); if (u) { e.preventDefault(); e.stopImmediatePropagation(); undoApproval(+u.dataset.sgUndo); if (typeof render === 'function') render(); return; }
    const b = e.target.closest && e.target.closest('[data-sg]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const P = proposals(today()), p = P[+b.dataset.sgi]; if (!p) return;
    if (b.dataset.sg === 'ok') approve(p); else decline(p);
    if (typeof render === 'function') render();
  }, true);

  const _extra = window.DayExtra;
  window.DayExtra = (t) => (_extra ? _extra(t) : '') + (t === todayIso() ? card(t) : '');

  const st = document.createElement('style'); st.id = 'sg-css';
  st.textContent = `.sg-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}.sg-it{border:1px solid var(--line);border-radius:12px;padding:10px;display:grid;gap:4px}.sg-it small{color:var(--mute)}.sg-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.sg-hist{margin-top:10px}.sg-hist summary{cursor:pointer;color:var(--mute);font-size:13px}.sg-hist ul{list-style:none;padding:0;margin:6px 0 0;display:grid;gap:4px;font-size:13px}.sg-hist span{color:var(--mute)}.sg-undo{border:0;background:none;color:var(--accent,#7c6cff);text-decoration:underline;cursor:pointer;font:inherit;padding:0 4px}`;
  if (!document.getElementById('sg-css')) document.head.appendChild(st);
})();
