// ===== hub164: execution engine on the Execution Center. Priority tiers (MUST / SHOULD / OPTIONAL) from rules, with a manual
// override you can change. Dismiss for the day. Nothing that needs more time than the gap before your next block is recommended.
// End-of-day triage for unfinished tasks: Tomorrow, Later this week, Remove (archived in Execution, not deleted), or a new tier.
// Every triage change is logged and can be undone. Nothing moves unless you press a button. Rules, not AI.
(function () {
  const EXD = 'exec';
  const xd = () => { const d = doc(EXD) || (cache[EXD] = { pins: {} }); d.pins = d.pins || {}; d.tiers = d.tiers || {}; d.dismissed = d.dismissed || {}; d.archived = d.archived || {}; d.tri = d.tri || []; return d; };
  const saveX = () => persist(EXD);
  const nowM = () => new Date().getHours() * 60 + new Date().getMinutes();
  const TIERS = ['MUST', 'SHOULD', 'OPTIONAL'];
  const TLBL = { MUST: 'Must do', SHOULD: 'Should do', OPTIONAL: 'Optional' };
  const RANK = { MUST: 0, SHOULD: 1, OPTIONAL: 2 };
  const sundayOf = (t) => shiftIso(mondayOf(t), 6);
  const gtask = (key) => (tkCore().tasks || []).find((y) => 'gp:' + y.id === key);

  // candidates: open tasks (today's tasks, school items and tasks) and the next open step of each goal
  const taskCands = (t) => { const D = xd(), dis = D.dismissed[t] || []; return (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done && !D.archived[x.key] && !dis.includes(x.key)).map((x) => ({ key: x.key, id: x.key, title: x.title, due: x.due || null, est: x.est ? +x.est : null, pri: x.pri, cat: x.cat, proj: x.proj, src: x.src, kind: 'task' })); };
  const goalCands = (t) => { const D = xd(), dis = D.dismissed[t] || []; return (hubSafe(() => g27Doc().goals, []) || []).map((g) => { const open = (g.steps || []).find((s) => !s.done); return open ? { key: 'goal:' + g.id, id: 'goal:' + g.id, title: open.text, due: null, est: null, goal: g.title || 'a goal', src: 'goal', kind: 'goal' } : null; }).filter((c) => c && !D.archived[c.key] && !dis.includes(c.key)); };

  // tiers: a manual choice wins; otherwise rules (deadline within 2 days or high priority = MUST; goal, medium, project, basketball or school = SHOULD)
  const autoTier = (x, t) => { if (x.due && x.due <= shiftIso(t, 2)) return 'MUST'; if (x.pri === 'high') return 'MUST'; if (x.kind === 'goal' || x.pri === 'medium' || x.proj || x.cat === 'basketball' || x.cat === 'school') return 'SHOULD'; return 'OPTIONAL'; };
  const tierOf = (x, t) => { const m = xd().tiers[x.key]; return TIERS.includes(m) ? m : autoTier(x, t); };
  // time: minutes until the next block that is not done (null when nothing is scheduled after now)
  const gap = (t) => { const now = nowM(), ev = (hubSafe(() => wcEvents(t), []) || []).filter((e) => !e.done && e.st >= now); const next = ev.length ? Math.min(...ev.map((e) => e.st)) : null; return { next, mins: next == null ? null : next - now }; };
  const ranked = (t) => {
    const g = gap(t);
    const all = [...taskCands(t), ...goalCands(t)].map((x) => ({ ...x, tier: tierOf(x, t), fits: x.est == null || g.mins == null || x.est <= g.mins })).sort((a, b) => RANK[a.tier] - RANK[b.tier] || (a.due || 'z').localeCompare(b.due || 'z'));
    return { all, ok: all.filter((x) => x.fits), tooLong: all.filter((x) => !x.fits), gap: g };
  };
  const why = (x, t) => [TLBL[x.tier], x.est ? x.est + ' min' : 'no estimate', x.due ? (x.due < t ? 'overdue since ' + fmtD(x.due) : x.due === t ? 'due today' : 'due ' + fmtD(x.due)) : (x.goal ? 'goal: ' + x.goal : null)].filter(Boolean).join(' · ');
  const top3 = (t) => { const R = ranked(t), pins = xd().pins[t]; if (pins && pins.length) { const picked = pins.map((id) => R.all.find((c) => c.id === id)).filter(Boolean); if (picked.length) return { list: picked.slice(0, 3), pinned: true, R }; } return { list: R.ok.slice(0, 3), pinned: false, R }; };

  // the Execution Center and the home screen read these (the Center's pick list uses ExecRank)
  window.ExecRank = (t) => { const T = top3(t); return { list: T.list.map((x) => ({ id: x.id, title: x.title, why: why(x, t), kind: x.kind === 'goal' ? 'goal' : 'task' })), pinned: T.pinned, C: T.R.all.map((x) => ({ id: x.id, title: x.title, why: why(x, t), kind: x.kind === 'goal' ? 'goal' : 'task' })) }; };
  window.ExecPriorities = (t) => top3(t).list.map((x) => ({ id: x.id, title: x.title, why: why(x, t), kind: x.kind === 'goal' ? 'goal' : 'task', tier: x.tier, est: x.est }));

  const tierSelect = (x, t) => { const cur = TIERS.includes(xd().tiers[x.key]) ? xd().tiers[x.key] : ''; const opts = [['', 'Auto'], ...TIERS.map((k) => [k, TLBL[k]])]; return `<select data-ex-tier="${wcEsc(x.key)}" aria-label="Priority for ${wcEsc(x.title)}">${opts.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${l}</option>`).join('')}</select>`; };
  const pickRow = (x, t) => `<li class="ex6-row"><div><b>${wcEsc(x.title)}</b><small>${wcEsc(why(x, t))}</small></div><div class="ex6-acts">${tierSelect(x, t)}<button type="button" class="btn sm" data-ex-dismiss="${wcEsc(x.key)}">Dismiss</button></div></li>`;

  const section = (t) => {
    const R = ranked(t), D = xd(), now = nowM();
    const groups = TIERS.map((tr) => { const items = R.ok.filter((x) => x.tier === tr); return `<div class="ex6-g"><h4>${TLBL[tr]} <small>${items.length}${items.reduce((a, x) => a + (x.est || 0), 0) ? ' · ' + items.reduce((a, x) => a + (x.est || 0), 0) + ' min' : ''}</small></h4>${items.length ? `<ul class="ex6-ul">${items.slice(0, 8).map((x) => pickRow(x, t)).join('')}${items.length > 8 ? `<li class="ex-s">and ${items.length - 8} more</li>` : ''}</ul>` : '<p class="ex-s">None.</p>'}</div>`; }).join('');
    const tooLong = R.tooLong.length ? `<p class="ex-s">Not recommended right now: ${R.tooLong.length} need more time than the ${R.gap.mins} min before your next block (${R.tooLong.slice(0, 2).map((x) => wcEsc(x.title)).join(', ')}).</p>` : '';
    const endOfDay = 21 * 60 + 30;
    const busy = (hubSafe(() => wcEvents(t), []) || []).filter((e) => !e.done && e.en > now).reduce((a, e) => a + Math.max(0, e.en - Math.max(e.st, now)), 0);
    const freeMins = Math.max(0, endOfDay - now - busy);
    const freeTxt = now >= endOfDay ? 'past 9:30 PM' : `about ${Math.floor(freeMins / 60)} h ${freeMins % 60} min`;
    const musts = R.all.filter((x) => x.tier === 'MUST');
    const mustMins = musts.reduce((a, x) => a + (x.est || 0), 0), noEst = musts.filter((x) => !x.est).length;
    const doneToday = (tkCore().tasks || []).filter((x) => x.done && x.doneAt && isoDate(new Date(x.doneAt)) === t).length;
    const leftToday = (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done && x.due && x.due <= t).length;
    const summary = `<section class="card ex-c ex6-sum"><h3>Today in numbers</h3><div class="ex6-nums"><div><b>${doneToday}</b><span>tasks done</span></div><div><b>${leftToday}</b><span>left, due or overdue</span></div><div><b>${mustMins ? mustMins + ' min' : 'not estimated'}</b><span>must-do time${noEst ? ' · ' + noEst + ' without estimate' : ''}</span></div><div><b>${freeTxt}</b><span>free, from calendar (rough)</span></div></div></section>`;
    const unfinished = (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done && x.src === 'gp' && x.due && x.due <= t && !D.archived[x.key]);
    const later = shiftIso(t, 2) <= sundayOf(t);
    const triRows = unfinished.map((x) => `<li class="ex6-row"><div><b>${wcEsc(x.title)}</b><small>${x.due < t ? 'overdue since ' + fmtD(x.due) : 'due today'}${x.est ? ' · ' + x.est + ' min' : ''}</small></div><div class="ex6-acts"><button type="button" class="btn sm" data-ex-tri="tomorrow" data-ex-key="${wcEsc(x.key)}">Tomorrow</button>${later ? `<button type="button" class="btn sm" data-ex-tri="week" data-ex-key="${wcEsc(x.key)}">Later this week</button>` : ''}<button type="button" class="btn sm" data-ex-tri="remove" data-ex-key="${wcEsc(x.key)}">Remove</button>${tierSelect(x, t)}</div></li>`).join('');
    const last = D.tri[0];
    const triage = unfinished.length || last ? `<section class="card ex-c ex6-tri"><h3>${now >= 17 * 60 ? 'End of day' : 'Unfinished from before'}</h3><p class="ex-s">Nothing moves until you press a button. Pick one for each: tomorrow, later this week, remove, or a new priority.</p>${unfinished.length ? `<ul class="ex6-ul">${triRows}</ul>` : '<p class="ex-s">Nothing unfinished.</p>'}${last ? `<div class="ex6-undo"><button type="button" class="btn sm" data-ex-undo="1">Undo last change</button><small>${wcEsc(last.note)}</small></div>` : ''}</section>` : '';
    return summary + triage + `<section class="card ex-c ex6-pri"><h3>Priorities</h3><p class="ex-s">Rules set the tier. Change any of them. Dismiss hides an item for today only.</p>${tooLong}${groups}</section>`;
  };

  // the Execution page gets the summary, the triage and the tiered list, above its existing sections
  hubSafe(() => { const _pg = HUB.exec; if (!_pg) return; HUB.exec = (el) => { _pg(el); hubSafe(() => el.insertAdjacentHTML('afterbegin', section(todayIso()))); hubSafe(() => el.insertAdjacentHTML('beforeend', focusTodayHtml(todayIso()))); }; });

  // today's focus, read from the same log that Focus Operations (Life Systems > Focus) reads. Not a second log.
  const focusTodayHtml = (t) => { const L = (cfDoc().log || []).filter((x) => x.date === t); if (!L.length) return '<section class="card ex-c"><h3>Focus today</h3><p class="ex-s">No focus sessions yet today. Start one from a task.</p></section>'; const mins = L.reduce((a, x) => a + (+x.mins || 0), 0), fin = L.filter((x) => x.done === true).length, rec = L.filter((x) => typeof x.done === 'boolean').length; return `<section class="card ex-c"><h3>Focus today</h3><div class="ex6-nums"><div><b>${fmtDur(mins)}</b><span>focus time</span></div><div><b>${L.length}</b><span>sessions</span></div></div><p class="ex-s">${rec ? fin + ' of ' + rec + ' recorded sessions finished.' : 'Finished: not recorded for these sessions.'}</p><button type="button" class="btn sm" data-goto="lso">Open focus analytics</button></section>`; };
  // actions
  document.addEventListener('click', (e) => {
    const dis = e.target.closest && e.target.closest('[data-ex-dismiss]'), tri = e.target.closest && e.target.closest('[data-ex-tri]'), und = e.target.closest && e.target.closest('[data-ex-undo]');
    if (!dis && !tri && !und) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = todayIso(), D = xd();
    if (dis) { const k = dis.dataset.exDismiss; D.dismissed[t] = [...(D.dismissed[t] || []), k]; saveX(); }
    if (tri) {
      const k = tri.dataset.exKey, act = tri.dataset.exTri, x = gtask(k);
      if (act === 'remove') { D.archived[k] = t; D.tri.unshift({ act: 'archive', key: k, note: 'Removed from Execution (still in your task list)', at: Date.now() }); saveX(); }
      else if (x) {
        const prev = x.due || null, nd = act === 'tomorrow' ? shiftIso(t, 1) : shiftIso(t, 2);
        x.due = nd; persist('gp-core');
        D.tri.unshift({ act: 'due', key: k, prev, note: `${x.title}: due ${fmtD(nd)} (was ${prev ? fmtD(prev) : 'no date'})`, at: Date.now() }); saveX();
      }
      D.tri = D.tri.slice(0, 20); saveX();
    }
    if (und) {
      const last = D.tri.shift();
      if (last) {
        if (last.act === 'archive') delete D.archived[last.key];
        if (last.act === 'due') { const x = gtask(last.key); if (x) { x.due = last.prev; persist('gp-core'); } }
        saveX();
      }
    }
    if (typeof render === 'function') render();
  }, true);
  document.addEventListener('change', (e) => {
    const s = e.target.closest && e.target.closest('[data-ex-tier]'); if (!s) return;
    const D = xd(), k = s.dataset.exTier;
    if (s.value && TIERS.includes(s.value)) D.tiers[k] = s.value; else delete D.tiers[k];
    saveX(); if (typeof render === 'function') render();
  });

  const st = document.createElement('style'); st.id = 'ex6-css';
  st.textContent = `.ex6-row{display:grid;gap:6px;padding:8px 0;border-bottom:1px solid var(--line)}.ex6-row:last-child{border-bottom:0}.ex6-row small{display:block;color:var(--mute);font-size:12px}.ex6-acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}.ex6-acts select{font:inherit;font-size:12px;padding:4px 6px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--fg)}
.ex6-g h4{margin:12px 0 4px;font-size:13px;color:var(--fg)}.ex6-g h4 small{color:var(--mute);font-weight:400}.ex6-ul{list-style:none;margin:0;padding:0}
.ex6-nums{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}.ex6-nums div{display:grid;gap:2px}.ex6-nums b{font-size:18px;font-variant-numeric:tabular-nums}.ex6-nums span{font-size:12px;color:var(--mute)}
.ex6-undo{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px}.ex6-undo small{color:var(--mute)}`;
  if (!document.getElementById('ex6-css')) document.head.appendChild(st);
})();
