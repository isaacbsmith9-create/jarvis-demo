// ===== hub159: home screen, one layout. Top to bottom: greeting and status; Right now; Today's top three; Today's schedule;
// Daily status (readiness, goals, life balance); Hub intelligence (one card); Quick access. Everything else from the old home
// moves into a collapsed "Everything else" section, so no functionality is removed. Content changes with the time of day
// and with what is behind. All numbers come from logs; missing data reads "not logged".
(function () {
  const PROTECT = ['practice', 'train', 'game', 'school', 'sleep', 'meal'];
  const nowMin = () => new Date().getHours() * 60 + new Date().getMinutes();
  const hmTime = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const hrs = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ' ' + (m % 60) + 'm' : ''}` : `${m} min`);
  const greet = (d) => { const h = d.getHours(); return h < 12 ? 'Good morning, Isaac.' : h < 17 ? 'Good afternoon, Isaac.' : 'Good evening, Isaac.'; };
  const phase = () => { const h = new Date().getHours(); return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'evening'; };

  // ---- Right now: the current block, else the next block, else the top priority ----
  const rightNow = (t) => {
    const now = nowMin(), ev = hubSafe(() => wcEvents(t), []) || [];
    const cur = ev.find((x) => x.st <= now && now < x.en && !x.done);
    const nxt = ev.find((x) => x.st > now && !x.done);
    if (cur || nxt) { const x = cur || nxt; const c = wcCatOfEv(x.ev); return { mode: cur ? 'Right now' : 'Up next', id: 'ev:' + x.ev.id, title: x.ev.title || 'Untitled', cat: c[1], time: `${hmTime(x.st)} – ${hmTime(x.en)}`, mins: x.en - x.st, ev: x.ev, cur: !!cur }; }
    const p = (window.ExecPriorities ? window.ExecPriorities(t) : [])[0];
    if (p) return { mode: 'Recommended next', id: p.id, title: p.title, cat: p.kind === 'goal' ? 'Goal step' : 'Task', time: p.why, mins: 30, kind: p.kind };
    return null;
  };

  // ---- Complete / start: real functions only ----
  const completeItem = (id, t) => {
    if (id && id.startsWith('ev:')) { const e = (plan().events || []).find((x) => 'ev:' + x.id === id); if (e) { e.done = true; persist('aos-plan'); } return; }
    if (id && id.startsWith('gp:')) { const x = (tkCore().tasks || []).find((y) => 'gp:' + y.id === id); if (x) { x.done = true; x.doneAt = Date.now(); persist('gp-core'); } return; }
    if (id && id.startsWith('goal:')) { const gid = id.slice(5); const g = (hubSafe(() => g27Doc().goals, []) || []).find((y) => y.id === gid); const s = g && (g.steps || []).find((y) => !y.done); if (s) { s.done = true; g27Save(); } return; }
  };
  const startItem = (r) => {
    if (!window.Ecosystem || !window.Ecosystem.focus || !window.Ecosystem.focus.start) return;
    if (r.ev) return window.Ecosystem.focus.start({ key: null, title: r.title, cls: r.cat }, r.mins || 30);
    return window.Ecosystem.focus.start({ key: r.id || null, title: r.title, cls: r.kind === 'goal' ? 'goal' : 'task' }, 30);
  };

  const build = (t) => {
    const R = rightNow(t), P = window.ExecPriorities ? window.ExecPriorities(t) : [];
    const ev = (hubSafe(() => wcEvents(t), []) || []).filter((x) => x.en > nowMin() && !x.done).slice(0, 3);
    const schoolSoon = (doc('life-school')?.items || []).filter((x) => !x.done && x.due && x.due <= shiftIso(t, 1)).slice(0, 2);
    const H = window.HubCore ? window.HubCore : null;
    const rs = H ? H.recoveryState(t) : { overdue: [], missedBlocks: [] };
    const behind = rs.overdue.length + rs.missedBlocks.length;
    const status = behind >= 2 ? { label: 'Behind', cls: 'hh-behind' } : (R || P.length ? { label: 'On track', cls: 'hh-ok' } : { label: 'Nothing planned', cls: 'hh-none' });
    const hpr = hubSafe(() => hpReady(t), null);
    const G = hubSafe(() => g27Doc().goals, []) || [];
    const sec = (h, body, cls = '', col = '#8b7bff') => `<section class="hh-card ${cls}" style="--c:${col}"><h3>${h}</h3>${body}</section>`;
    const sub = (h, body) => `<div class="hh-sub"><span class="hh-k">${h}</span>${body}</div>`;
    // 1. Today: the current block (or the next one), the top three, and the rest of today's schedule
    const rightHtml = R ? `<div class="hh-now"><span class="hh-k">${wcEsc(R.mode)}</span><b>${wcEsc(R.title)}</b><small>${wcEsc(R.cat)} · ${wcEsc(R.time)}${R.mins ? ' · ' + hrs(R.mins) : ''}</small><div class="hh-acts"><button type="button" class="btn primary" data-hh="start" data-hhid="${wcEsc(R.id)}">Start</button>${R.cur || R.kind ? `<button type="button" class="btn" data-hh="done" data-hhid="${wcEsc(R.id)}">Complete</button>` : ''}</div></div>` : '<p class="hh-s">Nothing scheduled. Add a block or a task to get a recommendation.</p>';
    const topHtml = P.length ? `<ol class="hh-list">${P.slice(0, 3).map((p) => `<li><button type="button" class="hh-check" data-hh="done" data-hhid="${wcEsc(p.id)}" aria-label="Complete ${wcEsc(p.title)}"></button><span><b>${wcEsc(p.title)}</b><small>${wcEsc(p.kind === 'goal' ? 'Goal step' : 'Task')} · ${wcEsc(p.why)}</small></span><button type="button" class="hh-dis" data-ex-dismiss="${wcEsc(p.id)}">Dismiss</button></li>`).join('')}</ol>` : '<p class="hh-s">Nothing ranks yet. Add a task or a goal step.</p>';
    const schedHtml = `${ev.length ? `<ul class="hh-tl">${ev.map((x) => `<li><span class="hh-tt">${hmTime(x.st)}</span><span>${wcEsc(x.ev.title || 'Untitled')}${PROTECT.includes(x.ev.type) ? ' <i class="hh-prot">protected</i>' : ''}</span></li>`).join('')}</ul>` : '<p class="hh-s">No more blocks today.</p>'}${schoolSoon.length ? `<p class="hh-s">Due soon: ${schoolSoon.map((x) => wcEsc(x.title)).join(', ')}</p>` : ''}<button type="button" class="btn" data-goto="wcal">Open full planner</button>`;
    const todayHtml = `<div class="hh-when"><span class="hh-clock">${new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span><span class="hh-status ${status.cls}">${status.label}</span></div><h2 class="hh-greet">${greet(new Date())}</h2>${sub('Right now', rightHtml)}${sub('Top three', topHtml)}${sub('Schedule', schedHtml)}`;
    // 2. Life overview: what today looks like in numbers. Only logged data; "not logged" otherwise.
    const doneToday = (tkCore().tasks || []).filter((x) => x.done && x.doneAt && isoDate(new Date(x.doneAt)) === t).length;
    const openToday = (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done && x.due === t).length;
    const overview = `<div class="hh-ov"><div><b>${doneToday}</b><span>tasks done today</span></div><div><b>${openToday}</b><span>tasks due today</span></div><div><b>${ev.length}</b><span>blocks left</span></div><div><b>${hpr == null ? 'not logged' : Math.round(hpr) + '%'}</b><span>readiness</span></div></div><p class="hh-s">${behind ? behind + ' item' + (behind === 1 ? '' : 's') + ' behind. Open Hub intelligence for the way back.' : 'Nothing behind.'}</p>`;
    // 3. Goals and missions: real goal progress and this week's approved missions
    const goalsRows = G.length ? G.slice(0, 4).map((g) => { const p = hubSafe(() => g27Prog(g).pct, 0) || 0; const next = (g.steps || []).find((s) => !s.done); return `<div class="hh-goal"><div><b>${wcEsc(g.title || 'Goal')}</b><small>${next ? 'Next: ' + wcEsc(next.text || 'step') : 'No open step. Add the next one.'}</small></div><span>${p}%</span><div class="hh-track"><i style="width:${p}%"></i></div></div>`; }).join('') : '<p class="hh-s">No goals yet. Set them in 2027 Goals.</p>';
    const MN = hubSafe(() => window.MissionsNow ? window.MissionsNow(t) : null, null);
    const missionRows = MN && MN.length ? `<ul class="hh-ms">${MN.map((m) => `<li><span>${wcEsc(m.text)}</span><small>${wcEsc(m.label || '')}</small></li>`).join('')}</ul>` : '<p class="hh-s">No missions this week. Sunday review proposes them.</p>';
    const goalsHtml = `${sub('Goals', goalsRows)}${sub('This week’s missions', missionRows)}<button type="button" class="btn" data-goto="g27">Open 2027 Goals</button>`;
    // 4. Life tracking: each area is a bar filled only from logs; unlogged reads "not logged"
    const trainT = 60, sleepT = 8, calT = Math.max(1, Math.round(hubSafe(() => targets(t).calories, 2400)));
    const food = hubSafe(() => (entriesOf(t) || []).length, 0) ? hubSafe(() => totalsOf(t), null) : null;
    const HB = hbDoc(), HBL = (HB.list || []).filter((h) => !h.auto);
    const habPct = HBL.length ? Math.round(HBL.filter((h) => HB.log?.[t]?.[h.id]).length / HBL.length * 100) : null;
    const sleepV = hubSafe(() => rb_slOf(t), null), trainV = (hubSafe(() => exList(t), []) || []).reduce((a, x) => a + (+x.mins || 0), 0);
    const areasRows = [
      ['Sleep', sleepV, sleepV == null ? null : sleepV.toFixed(1) + ' h', sleepV == null ? 0 : Math.min(1, sleepV / sleepT), '#8b7bff'],
      ['Recovery', hpr, hpr == null ? null : Math.round(hpr) + '%', hpr == null ? 0 : Math.min(1, hpr / 100), '#3fd69b'],
      ['Training', trainV || null, trainV ? trainV + ' min' : null, trainV ? Math.min(1, trainV / trainT) : 0, '#4da3ff'],
      ['Nutrition', food ? food.calories : null, food ? food.calories.toLocaleString() + ' kcal' : null, food ? Math.min(1, food.calories / calT) : 0, '#f2b33d'],
      ['Habits', habPct, habPct == null ? null : habPct + '%', habPct == null ? 0 : habPct / 100, '#f472b6'],
    ];
    const bar = (lab, v, txt, frac, col) => `<div class="hh-life"><span class="hh-lab">${lab}</span><div class="hh-track"><i style="width:${Math.round(frac * 100)}%;background:${col}"></i></div><b style="color:${txt ? col : 'var(--mute)'}">${txt || 'not logged'}</b></div>`;
    const wkStart = mondayOf(t), wk = Array.from({ length: 7 }, (_, i) => shiftIso(wkStart, i));
    const doneTasks = (tkCore().tasks || []).filter((x) => x.done && x.doneAt).map((x) => isoDate(new Date(x.doneAt)));
    const dayAny = (d) => (hubSafe(() => exList(d), []) || []).length || (hubSafe(() => (entriesOf(d) || []).length, 0)) || Object.keys(HB.log?.[d] || {}).length || doneTasks.includes(d);
    const dots = wk.map((d) => { const future = d > t; return `<span class="hh-dot ${future ? 'fut' : dayAny(d) ? 'on' : 'off'}" title="${fmtD(d)}"></span>`; }).join('');
    const loggedDays = wk.filter((d) => d <= t).filter(dayAny).length;
    const trackHtml = `<div class="hh-life-wrap">${areasRows.map((r) => bar(...r)).join('')}</div><div class="hh-week"><div class="hh-dots">${dots}</div><small>${loggedDays} of ${wk.filter((d) => d <= t).length} days this week have something logged</small></div><button type="button" class="btn" data-goto="day27">Open life tracker</button>`;
    // 5. Hub intelligence: up to three real items, each with its reason. Hidden when nothing needs attention.
    const intel = [];
    (hubSafe(() => window.FollowThrough.items(t), []) || []).slice(0, 2).forEach((a) => intel.push({ text: a.title, why: a.why, go: 'exec' }));
    if (behind >= 2) intel.push({ text: `${behind} things are behind`, why: 'Build a recovery plan to reschedule them.', go: 'exec' });
    ((H ? H.comingUp(t) : []) || []).slice(0, 2).forEach((c) => intel.push({ text: c.text, why: c.when, go: 'plan27' }));
    const intelHtml = intel.slice(0, 3).map((i) => `<p class="hh-i"><b>${wcEsc(i.text)}</b><small>${wcEsc(i.why || '')}</small> <button type="button" class="btn" data-goto="${i.go}">Open</button></p>`).join('');
    const quick = [['Inbox', 'inbox'], ['Planner', 'wcal'], ['Directors', 'jarvis'], ['App shelf', 'applib']].map(([l, g]) => `<button type="button" class="hh-q" data-goto="${g}">${l}</button>`).join('');
    return `<div class="hh-grid">
        ${sec('Today', todayHtml, 'hh-wide', '#f2b33d')}
        ${sec('Life overview', overview, '', '#8b7bff')}
        ${sec('Goals &amp; missions', goalsHtml, '', '#4da3ff')}
        ${sec('Life tracking', trackHtml, 'hh-life-card hh-wide', '#3fd69b')}
        ${intel.length ? sec('Hub intelligence', intelHtml, 'hh-wide', '#f472b6') : ''}
        ${sec('Quick access', `<div class="hh-qs">${quick}</div>`, 'hh-wide', '#ff6b7a')}
        ${deskCards(t)}
      </div>`;
  };

  // ---- the layout: new top section, old content folded into "Everything else" ----
  const place = (el) => {
    const t = todayIso();
    document.querySelectorAll('#view-hub .hh-home').forEach((n) => n.remove());
    const keep = (n) => n.classList.contains('hf-tabs') || n.tagName === 'NAV' || n.classList.contains('hh-home') || n.classList.contains('hm-more') || n.tagName === 'SCRIPT' || n.tagName === 'STYLE';
    const prev = el.querySelector(':scope > .hm-more');
    const prevKids = prev ? [...prev.querySelector('.hm-more-b').children].filter((n) => !n.classList.contains('hh-home')) : [];
    if (prev) prev.remove();
    const old = [...el.children].filter((n) => !keep(n));
    const more = document.createElement('details'); more.className = 'hm-more';
    more.innerHTML = '<summary><b>Everything else</b><span>Habits, analytics, activity, details</span></summary><div class="hm-more-b"></div>';
    const holder = more.querySelector('.hm-more-b');
    for (const n of [...prevKids, ...old]) holder.appendChild(n);
    const home = document.createElement('div'); home.className = 'hh-home';
    home.innerHTML = build(t);
    const tabs = el.querySelector(':scope > .hf-tabs') || el.querySelector(':scope > nav');
    if (tabs) tabs.after(home); else el.prepend(home);
    home.after(more);
    hubSafe(() => { if (old.length && !more.querySelector('.hm-more-b > *')) more.remove(); });
  };
  hubSafe(() => {
    for (const k of ['home', 'today']) {
      const _h = HUB[k]; if (!_h) continue;
      HUB[k] = (el) => { _h(el); hubSafe(() => place(el)); };
    }
  });

  // after every render: the home layout is applied last, so nothing added later can sit above it
  const _r = render;
  render = function () { _r(); hubSafe(() => { const k = h3Active(); const vb = document.querySelector('#view-hub #vbody'); if (vb && (k === 'home' || k === 'today')) place(vb); }); };


  // ---- desktop bento cards (from logs only; "not logged" when empty) ----
  const deskCards = (t) => {
    const wk = mondayOf(t), D = Array.from({ length: 7 }, (_, i) => shiftIso(wk, i));
    const dn = (d) => parseIso(d).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3);
    const tasks = (hubSafe(() => tkAll(), []) || []);
    const bars = D.map((d) => { const due = tasks.filter((x) => x.due === d), done = (hubSafe(() => tkCore().tasks, []) || []).filter((x) => x.done && x.due === d).length; const total = due.length + done; return { d, total, done }; });
    const tasksCard = `<section class="hh-card hh-s2" style="--c:#8b7bff"><h3>Tasks this week</h3>${bars.some((b) => b.total) ? `<div class="dk-bars">${bars.map((b) => `<div class="dk-col"><div class="dk-bar"><i style="height:${Math.min(100, b.total * 22)}%"><em style="height:${b.total ? Math.round(b.done / b.total * 100) : 0}%"></em></i></div><small>${dn(b.d)}</small><b>${b.total ? b.done + '/' + b.total : 'none'}</b></div>`).join('')}</div>` : '<p class="hh-s">No tasks due this week.</p>'}</section>`;
    const HB = hbDoc(), HL = (HB.list || []).filter((h) => !h.auto);
    const habRows = HL.slice(0, 5).map((h) => `<div class="dk-hrow"><span>${wcEsc(h.name || 'Habit')}</span><div class="dk-dots">${D.map((d) => `<i class="${d > t ? 'fut' : HB.log?.[d]?.[h.id] ? 'on' : 'off'}" title="${fmtD(d)}"></i>`).join('')}</div></div>`).join('');
    const habitsCard = `<section class="hh-card hh-s2" style="--c:#f472b6"><h3>Habits this week</h3>${HL.length ? habRows : '<p class="hh-s">No habits yet. Add them in Habits.</p>'}</section>`;
    const energy = D.map((d) => ({ d, v: hubSafe(() => hpReady(d), null) }));
    const energyCard = `<section class="hh-card hh-s1" style="--c:#3fd69b"><h3>Energy this week</h3><div class="dk-bars sm">${energy.map((e) => `<div class="dk-col"><div class="dk-bar"><i style="height:${e.v == null ? 0 : Math.round(e.v)}%"></i></div><small>${dn(e.d)}</small><b>${e.v == null ? '—' : Math.round(e.v)}</b></div>`).join('')}</div><p class="hh-s">${energy.some((e) => e.v != null) ? 'Readiness score from your logs.' : 'Not logged this week.'}</p></section>`;
    const G = hubSafe(() => g27Doc().goals, []) || [];
    const goalsCard = `<section class="hh-card hh-s1" style="--c:#4da3ff"><h3>Goals of the year</h3>${G.length ? G.slice(0, 5).map((g) => { const p = hubSafe(() => g27Prog(g).pct, 0) || 0; return `<div class="dk-goal"><span>${wcEsc(g.title || 'Goal')}</span><b>${p}%</b><div class="dk-track"><i style="width:${p}%"></i></div></div>`; }).join('') : '<p class="hh-s">No goals yet. Set them in 2027 Goals.</p>'}</section>`;
    const y0 = '2027-01-01', y1 = '2027-12-31', past = t >= y0 ? Math.min(52, Math.floor((parseIso(t) - parseIso(y0)) / 604800000)) : 0;
    const left = t < y0 ? 52 : Math.max(0, Math.ceil((parseIso(y1) - parseIso(t)) / 604800000));
    const cells = Array.from({ length: 52 }, (_, i) => `<i class="${i < past ? 'done' : i === past ? 'now' : ''}"></i>`).join('');
    const weeksCard = `<section class="hh-card hh-s1" style="--c:#f2b33d"><h3>2027 weeks left</h3><div class="dk-weeks">${cells}</div><p class="hh-s">${t < y0 ? 'The year starts Jan 1. ' : ''}${left} week${left === 1 ? '' : 's'} left in 2027.</p></section>`;
    const tasks27 = (hubSafe(() => tkCore().tasks, []) || []).filter((x) => x.done && x.doneAt && new Date(x.doneAt).getFullYear() === 2027).length;
    const trainDays27 = (() => { let n = 0; for (let d = y0; d <= t && d <= y1; d = shiftIso(d, 1)) if ((hubSafe(() => exList(d), []) || []).length) n++; return n; })();
    const numbers = `<section class="hh-card hh-s2" style="--c:#ff6b7a"><h3>2027 in numbers</h3><div class="dk-nums"><div><b>${t < y0 ? 'not started' : tasks27}</b><span>tasks done</span></div><div><b>${t < y0 ? 'not started' : (trainDays27 || 'not logged')}</b><span>training days</span></div><div><b>${left}</b><span>weeks left</span></div></div></section>`;
    return tasksCard + habitsCard + energyCard + goalsCard + weeksCard + numbers;
  };

  // ---- actions (all real) ----
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-hh]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = todayIso(), id = b.dataset.hhid;
    if (b.dataset.hh === 'done') completeItem(id, t);
    if (b.dataset.hh === 'start') { const R = rightNow(t); if (R) startItem(R); }
    if (typeof render === 'function') render();
  }, true);

  const st = document.createElement('style'); st.id = 'hh-css';
  st.textContent = `.hh-home{margin:4px 0 14px}.hh-top{padding:6px 2px 10px}.hh-when{display:flex;justify-content:space-between;align-items:center}.hh-clock{font-size:34px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-.02em;color:var(--fg)}.hh-status{font-size:12px;border-radius:99px;padding:3px 10px;border:1px solid var(--line);color:var(--mute)}.hh-ok{color:var(--good,#3fd69b);border-color:rgba(63,214,155,.4)}.hh-behind{color:#f59e0b;border-color:rgba(245,158,11,.5)}
.hh-greet{margin:4px 0 2px;font-size:22px;font-weight:600;color:var(--fg)}.hh-s{color:var(--mute);font-size:13px;margin:4px 0 8px}
.hh-grid{display:grid;gap:10px;grid-template-columns:1fr}.hh-card{border:1px solid color-mix(in srgb, var(--c) 28%, transparent);border-radius:16px;padding:14px;background:linear-gradient(160deg, color-mix(in srgb, var(--c) 10%, var(--surface)) 0%, var(--surface) 60%)}.hh-card h3{margin:0 0 10px;font-size:12px;text-transform:uppercase;letter-spacing:.12em;color:var(--c);font-weight:700;display:flex;align-items:center;gap:8px}.hh-card h3::before{content:'';width:8px;height:8px;border-radius:50%;background:var(--c);box-shadow:0 0 10px var(--c)}
.hh-now b{display:block;font-size:20px;margin:2px 0}.hh-now small{color:var(--mute)}.hh-k{font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:var(--mute)}.hh-acts{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.hh-list,.hh-tl{list-style:none;margin:0;padding:0;display:grid;gap:8px}.hh-list li{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:start}.hh-list small{display:block;color:var(--mute);font-size:12px}.hh-dis{background:none;border:1px solid var(--line);color:var(--mute);border-radius:99px;padding:2px 8px;font:inherit;font-size:11px;cursor:pointer;align-self:start}
.hh-check{width:22px;height:22px;border-radius:50%;border:1.5px solid rgba(255,255,255,.45);background:transparent;cursor:pointer;margin-top:2px;padding:0}.hh-check:hover{border-color:var(--accent,#7c6cff)}
.hh-tl li{display:grid;grid-template-columns:72px 1fr;gap:8px;font-size:14px}.hh-tt{color:var(--mute);font-variant-numeric:tabular-nums}.hh-prot{font-style:normal;font-size:11px;border:1px solid var(--line);border-radius:99px;padding:0 6px;color:var(--mute);margin-left:4px}
.hh-life-wrap{display:grid;gap:10px}.hh-life{display:grid;grid-template-columns:64px minmax(30px,1fr) auto;gap:6px;align-items:center;font-size:13px}.hh-lab{color:var(--mute)}.hh-track{height:8px;min-width:40px;border-radius:99px;background:rgba(255,255,255,.09);overflow:hidden}.hh-track i{display:block;height:100%;border-radius:99px;box-shadow:0 0 8px currentColor}.hh-life b{text-align:right;font-variant-numeric:tabular-nums;font-weight:600;font-size:13px;white-space:nowrap}.hh-week{margin:12px 0 10px;display:grid;gap:6px}.hh-dots{display:flex;gap:5px;flex-wrap:nowrap}.hh-dot{width:18px;height:18px;border-radius:6px;flex:0 0 auto;background:color-mix(in srgb, var(--fg) 8%, transparent)}.hh-dot.on{background:#3fd69b;box-shadow:0 0 10px rgba(63,214,155,.6)}.hh-dot.fut{border:1px dashed color-mix(in srgb, var(--fg) 25%, transparent);background:none}.hh-week small{color:var(--mute);font-size:12px}
.hh-stats{display:grid;gap:6px}.hh-stat{background:none;border:0;border-bottom:1px solid var(--line);padding:8px 2px;text-align:left;color:var(--fg);cursor:pointer;font-family:inherit;display:flex;justify-content:space-between;align-items:baseline;gap:10px;width:100%}.hh-stat:last-child{border-bottom:0}.hh-stat span{font-size:13px;color:var(--mute)}.hh-stat b{font-family:inherit;font-size:15px;font-weight:600;font-variant-numeric:tabular-nums;text-align:right}
.hh-i b{display:block;font-size:15px;font-weight:500}.hh-i small{color:var(--mute)}.hh-qs{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px}.hh-q{border:1px solid color-mix(in srgb, #ff6b7a 35%, transparent);background:color-mix(in srgb, #ff6b7a 8%, transparent);color:var(--fg);border-radius:12px;padding:12px 8px;font-family:inherit;font-size:14px;font-weight:500;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hh-q:hover{border-color:var(--accent,#7c6cff)}
.hm-more{margin-top:10px;border-top:1px solid var(--line);padding-top:8px}.hm-more>summary{cursor:pointer;list-style:none;display:flex;justify-content:space-between;align-items:baseline;padding:8px 2px;color:var(--mute)}.hm-more>summary b{color:var(--fg);font-weight:600}.hm-more>summary span{font-size:12px}.hm-more-b{display:grid;gap:12px;margin-top:8px}
/* the home takes the whole main area on desktop; the empty side column is hidden while it shows */
.td-cols:has(.hh-home){grid-template-columns:minmax(0,1fr)!important}
.td-cols:has(.hh-home) > .td-side:empty{display:none!important}
.hh-home{width:100%;max-width:1040px}
/* desktop bento: colored cards in a 4-column grid, like the dashboards you showed me */
.dk-bars{display:flex;gap:8px;align-items:flex-end;height:120px}.dk-bars.sm{height:90px}.dk-col{flex:1;display:grid;justify-items:center;gap:4px;align-content:end;height:100%}.dk-bar{width:100%;max-width:26px;height:80px;border-radius:8px;background:rgba(255,255,255,.07);display:flex;align-items:flex-end;overflow:hidden}.dk-bars.sm .dk-bar{height:60px}.dk-bar i{display:block;width:100%;min-height:4px;border-radius:8px;background:var(--c);position:relative;overflow:hidden}.dk-bar em{display:block;position:absolute;left:0;bottom:0;width:100%;background:rgba(255,255,255,.35)}.dk-col small{color:var(--mute);font-size:11px}.dk-col b{font-size:12px;font-variant-numeric:tabular-nums}
.dk-hrow{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:13px}.dk-dots{display:flex;gap:5px}.dk-dots i{width:14px;height:14px;border-radius:50%;background:rgba(255,255,255,.08)}.dk-dots i.on{background:var(--c,#f472b6);box-shadow:0 0 8px var(--c,#f472b6)}.dk-dots i.fut{border:1px dashed rgba(255,255,255,.2);background:none}
.dk-goal{display:grid;gap:4px;padding:6px 0}.dk-goal span{font-size:13px}.dk-goal b{font-size:12px;color:var(--c);justify-self:end;margin-top:-22px}.dk-track{height:6px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}.dk-track i{display:block;height:100%;background:var(--c);border-radius:99px}
.dk-weeks{display:grid;grid-template-columns:repeat(13,1fr);gap:4px}.dk-weeks i{aspect-ratio:1;border-radius:4px;background:rgba(255,255,255,.08)}.dk-weeks i.done{background:var(--c)}.dk-weeks i.now{outline:2px solid var(--c);outline-offset:1px}
.dk-nums{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.dk-nums div{display:grid;gap:2px}.dk-nums b{font-size:22px;font-variant-numeric:tabular-nums;color:var(--c)}.dk-nums span{font-size:12px;color:var(--mute)}
@media (min-width: 1100px){.hh-home{max-width:none}.hh-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.hh-grid .hh-s2{grid-column:span 2}.hh-grid .hh-s1{grid-column:span 1}.hh-grid .hh-wide{grid-column:1 / -1}.hh-card{min-height:0}.hh-life-card{grid-column:1 / -1}}
@media (max-width: 1099px){.hh-grid .hh-card.hh-s1,.hh-grid .hh-card.hh-s2{grid-column:auto}}
@media (max-width: 899px){.hh-grid .hh-card.hh-s1,.hh-grid .hh-card.hh-s2{display:none}}
@media (min-width: 900px){.hh-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.hh-life-card{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px 24px;align-items:start}.hh-life-card h3{grid-column:1 / -1}.hh-life-card .hh-life-wrap{grid-column:1}.hh-life-card .hh-week{grid-column:2;margin:0}.hh-life-card .btn{grid-column:2;justify-self:start}.hh-wide{grid-column:1 / -1}.hh-qs{grid-template-columns:repeat(auto-fill,minmax(112px,1fr))}}
.hh-grid .hh-card h3{font-family:inherit}.hh-card .btn{font-family:inherit}`;
  if (!document.getElementById('hh-css')) document.head.appendChild(st);
})();
