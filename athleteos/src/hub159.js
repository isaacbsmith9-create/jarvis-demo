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
    const behind = H ? H.recoveryState(t).overdue.length + H.recoveryState(t).missedBlocks.length : 0;
    const status = behind >= 2 ? { label: 'Behind', cls: 'hh-behind' } : (R || P.length ? { label: 'On track', cls: 'hh-ok' } : { label: 'Nothing planned', cls: 'hh-none' });
    const hpr = hubSafe(() => hpReady(t), null);
    const G = hubSafe(() => g27Doc().goals, []) || [];
    const goalPct = G.length ? Math.round(G.reduce((a, g) => a + (hubSafe(() => g27Prog(g).pct, 0) || 0), 0) / G.length) : null;
    const areas = [rb_slOf(t) != null, hpr != null, (exList(t) || []).length > 0, (entriesOf(t) || []).length > 0, Object.keys(hbDoc().log?.[t] || {}).length > 0];
    const attention = (hubSafe(() => window.FollowThrough.items(t), []) || []);
    const coming = H ? H.comingUp(t) : [];
    const intel = attention.length ? { text: `${attention[0].title}`, why: attention[0].why, go: 'exec' } : (behind >= 2 ? { text: `${behind} things are behind. Build a recovery plan.`, why: 'Recovery plan', go: 'exec' } : (coming.length ? { text: coming[0].text, why: coming[0].when, go: 'plan27' } : null));
    const sec = (h, body, cls = '', col = '#8b7bff') => `<section class="hh-card ${cls}" style="--c:${col}"><h3>${h}</h3>${body}</section>`;
    const rightHtml = R ? `<div class="hh-now"><span class="hh-k">${wcEsc(R.mode)}</span><b>${wcEsc(R.title)}</b><small>${wcEsc(R.cat)} · ${wcEsc(R.time)}${R.mins ? ' · ' + hrs(R.mins) : ''}</small><div class="hh-acts"><button type="button" class="btn primary" data-hh="start" data-hhid="${wcEsc(R.id)}">Start</button>${R.cur || R.kind ? `<button type="button" class="btn" data-hh="done" data-hhid="${wcEsc(R.id)}">Complete</button>` : ''}</div></div>` : '<p class="hh-s">Nothing scheduled. Add a block or a task to get a recommendation.</p>';
    const topHtml = P.length ? `<ol class="hh-list">${P.map((p) => `<li><button type="button" class="hh-check" data-hh="done" data-hhid="${wcEsc(p.id)}" aria-label="Complete ${wcEsc(p.title)}"></button><span><b>${wcEsc(p.title)}</b><small>${wcEsc(p.kind === 'goal' ? 'Goal step' : 'Task')} · ${wcEsc(p.why)}</small></span></li>`).join('')}</ol>` : '<p class="hh-s">Nothing ranks yet. Add a task or a goal step.</p>';
    const schedHtml = `${ev.length ? `<ul class="hh-tl">${ev.map((x) => `<li><span class="hh-tt">${hmTime(x.st)}</span><span>${wcEsc(x.ev.title || 'Untitled')}${PROTECT.includes(x.ev.type) ? ' <i class="hh-prot">protected</i>' : ''}</span></li>`).join('')}</ul>` : '<p class="hh-s">No more blocks today.</p>'}${schoolSoon.length ? `<p class="hh-s">Due soon: ${schoolSoon.map((x) => wcEsc(x.title)).join(', ')}</p>` : ''}<button type="button" class="btn" data-goto="wcal">Open full planner</button>`;
    // life tracker: each area is a colored bar, filled only from logged data; unlogged shows "not logged" with no fill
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
    // the week: each day that has anything logged (training, food, habits, or a finished task)
    const wkStart = mondayOf(t), wk = Array.from({ length: 7 }, (_, i) => shiftIso(wkStart, i));
    const doneTasks = (tkCore().tasks || []).filter((x) => x.done && x.doneAt).map((x) => isoDate(new Date(x.doneAt)));
    const dots = wk.map((d) => { const any = (hubSafe(() => exList(d), []) || []).length || (hubSafe(() => (entriesOf(d) || []).length, 0)) || Object.keys(HB.log?.[d] || {}).length || doneTasks.includes(d); const future = d > t; return `<span class="hh-dot ${future ? 'fut' : any ? 'on' : 'off'}" title="${fmtD(d)}"></span>`; }).join('');
    const loggedDays = wk.filter((d) => d <= t).filter((d) => (hubSafe(() => exList(d), []) || []).length || (hubSafe(() => (entriesOf(d) || []).length, 0)) || Object.keys(HB.log?.[d] || {}).length || doneTasks.includes(d)).length;
    const statusHtml = `<div class="hh-life-wrap">${areasRows.map((r) => bar(...r)).join('')}</div><div class="hh-week"><div class="hh-dots">${dots}</div><small>${loggedDays} of ${wk.filter((d) => d <= t).length} days this week have something logged</small></div><button type="button" class="btn" data-goto="day27">Open life tracker</button>`;
    const intelHtml = intel ? `<p class="hh-i"><b>${wcEsc(intel.text)}</b><small>${wcEsc(intel.why || '')}</small></p><button type="button" class="btn" data-goto="${intel.go}">Open</button> <button type="button" class="btn" data-goto="jarvis">Directors</button>` : '<p class="hh-s">Nothing needs attention right now.</p><button type="button" class="btn" data-goto="jarvis">Directors</button>';
    const quick = [['Inbox', 'inbox'], ['Planner', 'wcal'], ['Goals', 'g27'], ['Training', 'gstr'], ['Recovery', 'recov'], ['School', 'gschoold'], ['Directors', 'jarvis'], ['App shelf', 'applib']].map(([l, g]) => `<button type="button" class="hh-q" data-goto="${g}">${l}</button>`).join('');
    const ctx = phase() === 'morning' ? 'Your priorities and the day ahead.' : phase() === 'afternoon' ? 'What is next, and what is left.' : 'What is unfinished and tomorrow.';
    return `<section class="hh-top"><div class="hh-when"><span class="hh-clock">${new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span><span class="hh-status ${status.cls}">${status.label}</span></div><h2 class="hh-greet">${greet(new Date())}</h2><p class="hh-s">${ctx}</p></section>
      <div class="hh-grid">
        ${sec('Right now', rightHtml, 'hh-wide', '#f2b33d')}
        ${sec('Today’s top three', topHtml, '', '#8b7bff')}
        ${sec('Today’s schedule', schedHtml, '', '#4da3ff')}
        ${sec('Life tracker', statusHtml, 'hh-life-card hh-wide', '#3fd69b')}
        ${intel ? sec('Hub intelligence', intelHtml, '', '#f472b6') : ''}
        ${sec('Quick access', `<div class="hh-qs">${quick}</div>`, 'hh-wide', '#ff6b7a')}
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
.hh-list,.hh-tl{list-style:none;margin:0;padding:0;display:grid;gap:8px}.hh-list li{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:start}.hh-list small{display:block;color:var(--mute);font-size:12px}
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
@media (min-width: 900px){.hh-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.hh-life-card{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px 24px;align-items:start}.hh-life-card h3{grid-column:1 / -1}.hh-life-card .hh-life-wrap{grid-column:1}.hh-life-card .hh-week{grid-column:2;margin:0}.hh-life-card .btn{grid-column:2;justify-self:start}.hh-wide{grid-column:1 / -1}.hh-qs{grid-template-columns:repeat(auto-fill,minmax(112px,1fr))}}
.hh-grid .hh-card h3{font-family:inherit}.hh-card .btn{font-family:inherit}`;
  if (!document.getElementById('hh-css')) document.head.appendChild(st);
})();
