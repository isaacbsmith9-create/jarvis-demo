// ===== hub152: follow-through (accountability engine, first version). It reads what the Hub already records: how often a
// task was pushed back, which deadlines passed without being marked done, which planned blocks were not marked done, and
// habit logs for the last 7 days against the 7 before. Each item is a plain rule, labeled as one. Every action is yours,
// every change is written to a history with an Undo, and nothing is deleted.
(function () {
  const KEY = 'accountability';
  const acc = () => doc(KEY) || (cache[KEY] = { log: [], snoozed: {} });
  const save = () => persist(KEY);
  const addDays = (d, n) => shiftIso(d, n);
  const nowLabel = () => new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const snoozed = (key, t) => (acc().snoozed || {})[key] && (acc().snoozed[key] >= t);

  // the first open stretch of at least `mins` on `day`, starting at or after `from` (7 AM to 10 PM)
  const slotOn = (day, mins, from = 7 * 60) => {
    const busy = (hubSafe(() => itemsOn(day), []) || []).filter((x) => x.time).map((x) => { const st = wcMin(x.time); const en = x.end ? wcMin(x.end) : st + (x.mins || 30); return [st, en > st ? en : st + (x.mins || 30)]; }).sort((a, b) => a[0] - b[0]);
    let cur = Math.max(7 * 60, from);
    for (const [s, e] of busy) { if (e <= cur) continue; if (s - cur >= mins) return cur; cur = Math.max(cur, e); }
    return (22 * 60 - cur >= mins) ? cur : null;
  };
  const hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

  // rules: each item carries the actions it offers
  const items = (t) => {
    const out = [];
    const tasks = tkCore().tasks || [];
    // 1. pushed back three or more times
    for (const x of tasks.filter((y) => !y.done && (y.moves || 0) >= 3).slice(0, 2)) {
      const key = 'moved:' + x.id; if (snoozed(key, t)) continue;
      out.push({ key, title: `“${x.title}” has been pushed back ${x.moves} times`, why: 'Rule: three or more pushes', tasks: x, acts: ['resched', 'done', 'blocked', 'dropped', 'skip'] });
    }
    // 2. deadline passed, not marked done
    for (const x of tkAll().filter((y) => !y.done && y.due && y.due < t).slice(0, 2)) {
      const key = 'due:' + x.key; if (snoozed(key, t)) continue;
      out.push({ key, title: `“${x.title}” was due ${fmtD(x.due)} and is not marked done`, why: 'Rule: due date passed', tasks: x.src === 'gp' ? (tasks.find((y) => 'gp:' + y.id === x.key) || null) : null, acts: x.src === 'gp' ? ['resched', 'done', 'blocked', 'dropped', 'skip'] : ['skip'] });
    }
    // 3. planned blocks from the last three days not marked done
    for (let i = 1; i <= 3; i++) {
      const d = addDays(t, -i);
      for (const e of (plan().events || []).filter((y) => y.date === d && !y.done && !y.recur).slice(0, 2)) {
        const key = 'blk:' + e.id; if (snoozed(key, t)) continue;
        out.push({ key, title: `“${e.title || 'Block'}” on ${fmtD(d)} is not marked done`, why: 'Rule: planned block, not marked done', ev: e, acts: ['resched', 'done', 'blocked', 'skip'] });
      }
    }
    // 4. habits: last 7 days against the 7 before
    const H = hbDoc().list || [];
    for (const h of H) {
      const key = 'hab:' + h.id; if (snoozed(key, t)) continue;
      const c = (from, n) => { let k = 0; for (let i = from; i < from + n; i++) if (hbDone(h, addDays(t, -i))) k++; return k; };
      const now = c(0, 7), was = c(7, 7);
      if (was >= 4 && now <= was - 3) out.push({ key, title: `${h.name || 'A habit'}: ${now} of the last 7 days, down from ${was}`, why: 'Rule: consistency dropped by 3 or more', habit: h, acts: ['skip', 'blocked'] });
    }
    return out.slice(0, 4);
  };

  // apply an action; every change is logged with what it replaced, so it can be undone
  const apply = (it, act, reason) => {
    const t = todayIso(), entry = { at: nowLabel(), key: it.key, act, title: it.title, reason: reason || '' };
    if (act === 'resched' && it.tasks) {
      entry.undo = { type: 'task', id: it.tasks.id, prevDue: it.tasks.due, prevMoves: it.tasks.moves || 0 };
      it.tasks.due = addDays(t, 1); it.tasks.moves = (it.tasks.moves || 0) + 1; persist('gp-core');
    } else if (act === 'resched' && it.ev) {
      const mins = it.ev.mins || 30, start = slotOn(addDays(t, 1), mins) ?? 9 * 60;
      entry.undo = { type: 'event', id: it.ev.id, prevDate: it.ev.date, prevStart: it.ev.start, prevEnd: it.ev.end };
      it.ev.date = addDays(t, 1); it.ev.start = hhmm(start); it.ev.end = hhmm(start + mins); persist('aos-plan');
    } else if (act === 'done' && it.tasks) {
      entry.undo = { type: 'task-done', id: it.tasks.id, prevDone: !!it.tasks.done };
      it.tasks.done = true; persist('gp-core');
    } else if (act === 'done' && it.ev) {
      entry.undo = { type: 'ev-done', id: it.ev.id, prevDone: !!it.ev.done };
      it.ev.done = true; persist('aos-plan');
    } else if (act === 'dropped' && it.tasks) {
      entry.undo = { type: 'task-done', id: it.tasks.id, prevDone: !!it.tasks.done };
      it.tasks.done = true; it.tasks.dropped = true; persist('gp-core');
    } else if (act === 'blocked') {
      acc().snoozed[it.key] = addDays(t, 3);
    } else if (act === 'skip') {
      acc().snoozed[it.key] = addDays(t, 7);
    }
    if (act === 'resched') acc().snoozed[it.key] = addDays(t, 1);
    acc().log = [entry, ...(acc().log || [])].slice(0, 60);
    save();
    if (typeof render === 'function') render();
  };
  const undo = (idx) => {
    const L = acc().log || [], e = L[idx]; if (!e || !e.undo) return;
    const u = e.undo;
    if (u.type === 'task') { const x = (tkCore().tasks || []).find((y) => y.id === u.id); if (x) { x.due = u.prevDue; x.moves = u.prevMoves; persist('gp-core'); } }
    if (u.type === 'task-done') { const x = (tkCore().tasks || []).find((y) => y.id === u.id); if (x) { x.done = u.prevDone; delete x.dropped; persist('gp-core'); } }
    if (u.type === 'event') { const x = (plan().events || []).find((y) => y.id === u.id); if (x) { x.date = u.prevDate; x.start = u.prevStart; x.end = u.prevEnd; persist('aos-plan'); } }
    if (u.type === 'ev-done') { const x = (plan().events || []).find((y) => y.id === u.id); if (x) { x.done = u.prevDone; persist('aos-plan'); } }
    if (e.act === "resched") delete acc().snoozed[e.key];
    L.splice(idx, 1); acc().log = L; save();
    if (typeof render === 'function') render();
  };

  const LABEL = { resched: 'Reschedule to tomorrow', done: 'Mark done', blocked: 'Blocked (3 days)', dropped: 'No longer relevant', skip: 'Skip on purpose (7 days)' };
  const card = (t) => {
    const list = items(t);
    const hist = (acc().log || []).slice(0, 5);
    if (!list.length && !hist.length) return '';
    const rows = list.map((it) => `<li class="fu-it"><b>${wcEsc(it.title)}</b><small>${wcEsc(it.why)}</small><div class="fu-acts">${it.acts.map((a) => `<button type="button" class="btn sm${a === 'resched' ? ' primary' : ''}" data-fu="${a}" data-fk="${wcEsc(it.key)}">${LABEL[a]}</button>`).join('')}</div></li>`).join('');
    const hl = hist.map((h, i) => `<li><span>${wcEsc(h.at)}</span> ${wcEsc(LABEL[h.act] || h.act)}: ${wcEsc(h.title)}${h.undo ? ` <button type="button" class="fu-undo" data-fu-undo="${i}">Undo</button>` : ''}</li>`).join('');
    return `<section class="card dx-card fu"><span class="dx-k">Follow-through · rules, not AI</span>${list.length ? `<ul class="fu-list">${rows}</ul>` : '<p class="small">Nothing needs a decision.</p>'}${hist.length ? `<details class="fu-hist"><summary>Recent changes (${hist.length})</summary><ul>${hl}</ul></details>` : ''}</section>`;
  };

  // the buttons: a change is made only when one of these is pressed
  document.addEventListener('click', (e) => {
    const u = e.target.closest && e.target.closest('[data-fu-undo]'); if (u) { e.preventDefault(); e.stopImmediatePropagation(); undo(+u.dataset.fuUndo); return; }
    const b = e.target.closest && e.target.closest('[data-fu]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = todayIso(), key = b.dataset.fk, act = b.dataset.fu;
    const it = items(t).find((x) => x.key === key);
    if (!it) return;
    apply(it, act);
  }, true);

  // the opening page: after the day view's other cards
  const _extra = window.DayExtra;
  window.DayExtra = (t) => (_extra ? _extra(t) : '') + (t === todayIso() ? card(t) : '');

  const st = document.createElement('style'); st.id = 'fu-css';
  st.textContent = `.fu-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}.fu-it{border:1px solid var(--line);border-radius:12px;padding:10px;display:grid;gap:4px}.fu-it small{color:var(--mute)}.fu-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.fu-hist{margin-top:10px}.fu-hist summary{cursor:pointer;color:var(--mute);font-size:13px}.fu-hist ul{list-style:none;padding:0;margin:6px 0 0;display:grid;gap:4px;font-size:13px}.fu-hist span{color:var(--mute)}.fu-undo{border:0;background:none;color:var(--accent,#7c6cff);text-decoration:underline;cursor:pointer;font:inherit;padding:0 4px}`;
  if (!document.getElementById('fu-css')) document.head.appendChild(st);
  // read by the Execution Center (hub154)
  window.FollowThrough = { items };
})();
