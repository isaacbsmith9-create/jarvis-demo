// ===== THE HUB, rebuilt: one app, 16 apps inside, one database =====
// Phone: home screen of app icons + a dock (Home · Log · Voice · Search). Computer: the sidebar is the app rail.
// Every app reads and writes the same docs, so logging anywhere shows up everywhere.
// New docs: hub-three { days: { [date]: [{ t, done }] } } (today's 3 things), hub-reflect { days: { [date]: { well, didnt, learn, change, mood } } }.

// [key, name, color, home, tabs, pages]
const AP7 = [
  ['today', 'Today', '#e0b44c', 'today', ['today', 'activity'], ['today', 'home', 'activity', 'apps', 'automations', 'widget']],
  ['checkin', 'Check-in', '#7c6cf0', 'nightly', ['nightly'], ['nightly']],
  ['calendar', 'Calendar', '#ef5a5a', 'planner', ['planner', 'calendar', 'weekplan', 'week'], ['planner', 'calendar', 'weekplan', 'week']],
  ['tasks', 'Tasks', '#4f7dff', 'tasks', ['tasks', 'inbox', 'command'], ['tasks', 'inbox', 'command', 'decide']],
  ['workouts', 'Workouts', '#3fd69b', 'workouts', ['workouts', 'whistory'], ['workouts', 'whistory']],
  ['shooting', 'Shooting', '#f08a3c', 'shoot', ['shoot'], ['shoot']],
  ['gamelab', 'Game Lab', '#2bb7d9', 'gamelab', ['gamelab', 'game', 'season'], ['gamelab', 'game', 'season']],
  ['iq', 'IQ', '#b06cf0', 'iqhub', ['iqhub'], ['iqhub']],
  ['fuel', 'Fuel', '#8ccf4d', 'fuel', ['fuel', 'fuelweek', 'fuelplan'], ['fuel', 'fuelweek', 'fuelplan']],
  ['body', 'Body', '#e86a92', 'body', ['body', 'records', 'life'], ['body', 'records', 'life']],
  ['habits', 'Habits', '#4cc26e', 'habits', ['habits', 'routines'], ['habits', 'routines']],
  ['jarvis', 'JARVIS', '#6c7cff', 'aicoach', ['aicoach', 'cc', 'directors', 'jbrief'], ['aicoach', 'cc', 'directors', 'jbrief', 'jrecs', 'dxassign', 'meetings', 'decisions', 'jprojects', 'jintel', 'jactivity', 'jdirs', 'create', 'ask']],
  ['review', 'Review', '#f2b33d', 'review', ['review', 'insights', 'graphs', 'report'], ['review', 'insights', 'graphs', 'report', 'timeline', 'lifeline', 'history', 'lifeintel', 'ecosystem']],
  ['goals', 'Goals', '#ff7a45', 'goals', ['goals', 'mission', 'skills', 'projects'], ['goals', 'mission', 'mcp', 'skills', 'projects', 'plan', 'time', 'ops', 'people']],
  ['money', 'Money', '#22c55e', 'money', ['money', 'moneyinc', 'moneyspend', 'moneygoals'], ['money', 'moneyinc', 'moneyspend', 'moneygoals']],
  ['mind', 'Mind', '#8fb8ac', 'mindos', ['mindos', 'mfocus', 'mlearn', 'mref'], ['mindos', 'mlab', 'mfocus', 'mlearn', 'mset', 'mref', 'know', 'notes']],
];
const APIC = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  checkin: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>',
  workouts: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  shooting: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  gamelab: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m10 9 5 3-5 3z"/>',
  iq: '<path d="M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3zM9.5 20.5h5"/>',
  fuel: '<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 3-3 7h3v11"/>',
  body: '<path d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.4-7.5 10-7.5 10z"/>',
  habits: '<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11V9.5a3.5 3.5 0 0 1 3.5-3.5h13.5M7 21.5 3.5 18 7 14.5"/><path d="M20.5 13v1.5a3.5 3.5 0 0 1-3.5 3.5H3.5"/>',
  jarvis: '<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4M9 12.5h.01M15 12.5h.01M9.5 16h5"/>',
  review: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  goals: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  money: '<path d="M12 2.5v19M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  mind: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  log: '<path d="M12 5v14M5 12h14"/>', voice: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>', home: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/>',
};
const apIco = (k, cls = 'h3-ic') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${APIC[k] || APIC.home}</svg>`;
const apDef = (k) => AP7.find((a) => a[0] === k);
const ap7Of = (p) => (AP7.find((a) => a[5].includes(p)) || AP7[0])[0];
hubSafe(() => {
  for (const k of Object.keys(HAPPS)) delete HAPPS[k];
  for (const [k, name, c, home, tabs, pages] of AP7) HAPPS[k] = { name, sub: '', c, home, tabs, pages: () => pages, ic: apIco(k) };
  Object.assign(HAPP_LBL, { today: 'Today', activity: 'Activity', nightly: 'Tonight', planner: 'Day', calendar: 'Calendar', weekplan: 'Plan week', week: 'Week', tasks: 'Tasks', inbox: 'Inbox', command: 'Deadlines', workouts: 'Log', whistory: 'History', shoot: 'Shooting', gamelab: 'Games', game: 'Next game', season: 'Season', iqhub: 'IQ', fuel: 'Today', fuelweek: 'Trends', fuelplan: 'Game fuel', body: 'Body', records: 'Records', life: 'Overview', habits: 'Habits', routines: 'Routines', aicoach: 'Coach', cc: 'Center', directors: 'Directors', jbrief: 'Brief', review: 'Weekly', insights: 'Insights', graphs: 'Charts', report: 'Monthly', goals: 'Goals', mission: 'Missions', skills: 'Skills', projects: 'Projects', mindos: 'Home', mfocus: 'Focus', mlearn: 'Learn', mref: 'Reflect' });
  if (happOn && !HAPPS[happOn]) happOn = null;
  const h = (window.__startHash || '').replace('#', '').toLowerCase(), alias = { cmd: 'jarvis', train: 'workouts', plan: 'calendar', mind: 'mind', shots: 'shooting', checkin: 'checkin', review: 'review' };
  const k = HAPPS[h] ? h : alias[h]; if (k) { happOn = k; state.sub.hub = HAPPS[k].home; }
  const d = hubSafe(() => ccDoc()?.def); if (d && HAPPS.jarvis.pages().includes(d)) HAPPS.jarvis.home = d;
});

// ---------- small shared data helpers ----------
const thrDoc = () => doc('hub-three') || (cache['hub-three'] = { v: 1, days: {} });
const thrDay = (d = todayIso()) => (thrDoc().days[d] || []).slice(0, 3);
function thrSet(d, L) { const D = thrDoc(); D.days[d] = L.filter((x) => x.t && x.t.trim()).slice(0, 3); persist('hub-three'); }
const rfDoc = () => doc('hub-reflect') || (cache['hub-reflect'] = { v: 1, days: {} });
const apWeekDays = (t = todayIso()) => Array.from({ length: 7 }, (_, i) => shiftIso(mondayOf(t), i)).filter((d) => d <= t);
function apScore(t = todayIso()) { const W = hubSafe(() => shWeek(t), { makes: 0 }), goal = hubSafe(() => shDoc().goal, 1000) || 1000, days = apWeekDays(t);
  const work = days.filter((d) => (dayDoc(d)?.exercise || []).length).length;
  const prot = days.filter((d) => hubSafe(() => mealCount(d) >= 2 && totalsOf(d).protein >= targets(d).protein * 0.9, false)).length;
  const T = thrDay(t); return { makes: W.makes || 0, goal, work, prot, days: days.length, thr: T.filter((x) => x.done).length, thrN: T.length }; }
function apBadge(k) { return hubSafe(() => { const t = todayIso();
  if (k === 'tasks') return tkAll().filter((x) => !x.done && x.due && x.due <= t).length;
  if (k === 'checkin') { let n = 0; if (recoveryInputs(t).sleepH == null && !dayDoc(t)?.feel) n++; if (new Date().getHours() >= 18 && !rfDoc().days[t]) n++; return n; }
  if (k === 'today') { const T = thrDay(t); return T.length ? T.filter((x) => !x.done).length : 0; }
  if (k === 'jarvis') return ((doc('aos-directors') || {}).recs || []).filter((r) => r.status === 'new').length;
  return 0; }, 0) || 0; }

// ---------- the app always matches the page you're on; phone dock + computer rail ----------
{ const _r = render; render = function () { hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub') return; const p = state.sub.hub || 'home';
  if (!happOn || !HAPPS[happOn] || !HAPPS[happOn].pages().includes(p)) happOn = ap7Of(p); }); _r();
  hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub' || !happOn) return; const A = HAPPS[happOn], cur = h3Active(), R = document.documentElement, vb = document.querySelector('#view-hub #vbody');
    R.classList.toggle('ap-home', cur === 'home'); R.style.setProperty('--apc', cur === 'home' ? '#e0b44c' : A.c);
    if (cur === 'home') { vb?.querySelector(':scope > .ap-h')?.remove(); vb?.querySelector('.hf-sw')?.remove(); }
    const hd = vb?.querySelector(':scope > .ap-h'); if (hd) { const back = hd.querySelector('.ap-back'); if (back) back.innerHTML = `${apIco('home')}<span>Apps</span>`;
      const ic = hd.querySelector('.ap-ic'); if (ic) ic.innerHTML = apIco(happOn); const sm = hd.querySelector('.ap-id small'); if (sm) sm.remove();
      const nav = hd.querySelector('.ap-tabs'); if (nav && A.pages().length < 2) nav.remove(); }
    const tab = document.querySelector('.h3-tab'); if (tab) tab.innerHTML = [['home', 'Home', 'data-app-exit'], ['log', 'Log', 'data-aplog'], ['voice', 'Voice', 'data-apvoice'], ['search', 'Search', 'data-apsearch']].map(([k, l, a]) => `<button type="button" class="${k === 'home' && cur === 'home' ? 'on' : ''}" ${a}>${apIco(k)}<span>${l}</span></button>`).join('');
    const side = document.querySelector('.h3-side nav'); if (side) side.innerHTML = `<div class="ap-rail">${AP7.map(([k, n, c]) => { const b = apBadge(k), on = k === happOn && cur !== 'home';
      return `<button type="button" class="ap-rl${on ? ' on' : ''}" style="--c:${c}" data-app-open="${k}"><i>${apIco(k)}</i><span>${esc(n)}</span>${b ? `<em>${b}</em>` : ''}</button>${on && A.pages().length > 1 ? `<div class="ap-sub">${A.pages().map((p) => `<button type="button" class="${p === cur ? 'on' : ''}" data-h3go="${p}">${esc(HAPP_LBL[p] || nvLbl(p))}</button>`).join('')}</div>` : ''}`; }).join('')}</div>`;
    const brand = document.querySelector('.h3-brand b'); if (brand) brand.textContent = cur === 'home' ? 'The Hub' : A.name;
  }); }; }
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-aplog]')) { e.preventDefault(); return apLog(); }
  if (e.target.closest('[data-apvoice]')) { e.preventDefault(); return hubSafe(() => vjOpenPanel(true)); }
  if (e.target.closest('[data-apsearch]')) { e.preventDefault(); return hubSafe(() => h4KOpen()); }
}, true);
window.addEventListener('hashchange', () => { const h = location.hash.slice(1).toLowerCase(), k = HAPPS[h] ? h : { cmd: 'jarvis', train: 'workouts', plan: 'calendar' }[h]; if (k) hubSafe(() => happOpen(k)); });
document.addEventListener('keydown', (e) => { if (window.APP_MODE !== 'hub' || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable || document.getElementById('sheet')?.open) return;
  if (e.key === 'l' || e.key === 'L') { e.preventDefault(); apLog(); } else if (e.key === 'Escape' && h3Active() !== 'home') { happExit(); } });

// ---------- Home screen ----------
HUB.home = (el) => { const t = todayIso(), S = apScore(t), T = thrDay(t);
  el.innerHTML = `<section class="aph"><header class="aph-h"><div><small>${esc(DOW[parseIso(t).getDay()])}</small><h1>${esc(MON[parseIso(t).getMonth()])} ${parseIso(t).getDate()}</h1></div>
    <div class="aph-sc"><span><b>${S.makes.toLocaleString()}</b><small>/ ${S.goal.toLocaleString()} makes</small></span><span><b>${S.work}</b><small>workout days</small></span><span><b>${S.prot}/${S.days}</b><small>protein days</small></span></div></header>
    ${thrCard(t, true)}
    <div class="aph-grid">${AP7.map(([k, n, c]) => { const b = apBadge(k); return `<button type="button" class="aph-a" style="--c:${c}" data-app-open="${k}"><span class="aph-i">${apIco(k)}${k === 'calendar' ? `<em class="aph-cal"><small>${esc(DOW[parseIso(t).getDay()].slice(0, 3))}</small>${parseIso(t).getDate()}</em>` : ''}${b ? `<i class="aph-b">${b}</i>` : ''}</span><span class="aph-l">${esc(n)}</span></button>`; }).join('')}</div>
    <p class="tiny muted aph-links">Every app has its own link for your phone's home screen, like <code>…#shooting</code> or <code>…#fuel</code>. All apps share the same data. <button type="button" class="linkish" data-hm="all">All pages</button></p></section>`; };

// ---------- Today's 3 things (Home + top of Today) ----------
function thrCard(t, compact) { const T = thrDay(t), y = rfDoc().days[shiftIso(t, -1)]?.change;
  if (!T.length) return `<section class="thr empty"><div class="thr-h"><b>Your 3 things today</b><button type="button" class="btn sm" data-thr-edit>Pick 3</button></div><p class="small muted">${y ? `Last night you said: <i>${esc(y)}</i>` : 'Three things that make today a win. The 9 PM check-in asks how they went.'}</p></section>`;
  return `<section class="thr"><div class="thr-h"><b>Your 3 things · ${T.filter((x) => x.done).length}/${T.length}</b><button type="button" class="linkish" data-thr-edit>Edit</button></div>
    ${T.map((x, i) => `<label class="thr-i${x.done ? ' done' : ''}"><input type="checkbox" data-thr="${i}" ${x.done ? 'checked' : ''}><span>${esc(x.t)}</span></label>`).join('')}</section>`; }
function thrEdit(t = todayIso()) { const T = thrDay(t), y = rfDoc().days[shiftIso(t, -1)]?.change, sug = [y, ...(hubSafe(() => (dpItems(t) || []).filter((x) => !x.done).map((x) => x.title), []) || []), ...(hubSafe(() => tkAll().filter((x) => !x.done && x.due && x.due <= shiftIso(t, 1)).map((x) => x.title || x.t), []) || [])].filter(Boolean).filter((s, i, a) => a.indexOf(s) === i).slice(0, 6);
  openSheet('Your 3 things today', `<p class="small muted">Pick the 3 things that make today a win.</p>${[0, 1, 2].map((i) => `<input class="thr-in" data-thri="${i}" maxlength="80" placeholder="Thing ${i + 1}" value="${esc(T[i]?.t || '')}">`).join('')}
    ${sug.length ? `<p class="tiny muted" style="margin:10px 0 4px">Ideas from your plan and last night:</p><div class="chips">${sug.map((s) => `<button type="button" class="chip" data-thrs="${esc(s)}">${esc(String(s).slice(0, 40))}</button>`).join('')}</div>` : ''}
    <button type="button" class="btn" id="thr-go" style="margin-top:12px;width:100%">Save</button>`); }
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-thr-edit]')) { e.preventDefault(); return thrEdit(); }
  const s = e.target.closest('[data-thrs]'); if (s) { const f = [...document.querySelectorAll('.thr-in')].find((x) => !x.value.trim()); if (f) f.value = s.dataset.thrs; return; }
  if (e.target.closest('#thr-go')) { const t = todayIso(), old = thrDay(t); thrSet(t, [...document.querySelectorAll('.thr-in')].map((x, i) => ({ t: x.value.trim(), done: old[i]?.t === x.value.trim() ? !!old[i].done : false }))); closeSheet(); refresh(); }
});
document.addEventListener('change', (e) => { const c = e.target.closest('[data-thr]'); if (!c) return; const t = todayIso(), L = thrDay(t); if (!L[+c.dataset.thr]) return; L[+c.dataset.thr].done = c.checked; thrSet(t, L); refresh(); });
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub' || h3Active() !== 'today') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb || vb.querySelector(':scope > .thr')) return;
  const hd = vb.querySelector(':scope > .ap-h'); (hd || vb.firstElementChild)?.insertAdjacentHTML(hd ? 'afterend' : 'beforebegin', thrCard(todayIso())); }); }; }

// ---------- Log sheet (dock + key L) ----------
function apLog() { openSheet('Log', `<div class="lg">
  <section><h4>${apIco('shooting')} Makes</h4><div class="lg-r"><input type="number" id="lg-m" min="1" max="2000" placeholder="Made" inputmode="numeric"><input type="number" id="lg-a" min="1" max="3000" placeholder="Shots (optional)" inputmode="numeric"><button type="button" class="btn sm" data-lg="makes">Add</button></div></section>
  <section><h4>${apIco('fuel')} Water</h4><div class="lg-r">${[8, 16, 20, 32].map((o) => `<button type="button" class="chip" data-lgw="${o}">+${o} oz</button>`).join('')}</div></section>
  <section><h4>${apIco('workouts')} Workout</h4><div class="lg-r"><input id="lg-wt" placeholder="What (lift, skills, conditioning…)"><input type="number" id="lg-wm" min="1" max="300" placeholder="Min" inputmode="numeric"><button type="button" class="btn sm" data-lg="work">Add</button></div></section>
  <section><h4>${apIco('fuel')} Food</h4><div class="lg-r"><input id="lg-f" placeholder="e.g. steak and rice for lunch"><button type="button" class="btn sm" data-lg="food">Add</button></div></section>
  <section><h4>${apIco('gamelab')} Game stats</h4><div class="lg-r"><button type="button" class="chip" data-lgo="gamelab">Open Game Lab</button><button type="button" class="chip" data-act="checkin">Morning check-in</button><button type="button" class="chip" data-lgo="nightly">Tonight's check-in</button></div></section>
  <p class="small" id="lg-msg" aria-live="polite"></p></div>`); setTimeout(() => document.getElementById('lg-m')?.focus(), 60); }
document.addEventListener('click', (e) => { const msg = (t) => { const m = document.getElementById('lg-msg'); if (m) m.textContent = t; };
  const w = e.target.closest('[data-lgw]'); if (w) { addWater(+w.dataset.lgw); msg(`Water: ${dayDoc(todayIso())?.water || 0} oz today.`); return refresh(); }
  const o = e.target.closest('[data-lgo]'); if (o) { closeSheet(); return go('hub', o.dataset.lgo); }
  const b = e.target.closest('[data-lg]'); if (!b) return; const k = b.dataset.lg, v = (id) => document.getElementById(id)?.value.trim() || '';
  if (k === 'makes') { const r = vjLogShots(+v('lg-m'), +v('lg-a') || null); msg(r.reply); if (r.changed) { toast(r.reply); document.getElementById('lg-m').value = ''; document.getElementById('lg-a').value = ''; refresh(); } }
  if (k === 'work') { const r = vjLogWorkout(+v('lg-wm'), v('lg-wt') || 'workout'); msg(r.reply || 'Logged.'); refresh(); }
  if (k === 'food' && v('lg-f')) { const q = v('lg-f'); closeSheet(); thText = q; thOpen = true; go('hub', 'today'); setTimeout(() => hubSafe(() => thGo()), 200); }
});

// ---------- Shooting app ----------
SUBS.hub.push(['shoot', 'Shooting']); H3_I.shoot = APIC.shooting; H3_I.nightly = APIC.checkin;
HUB.shoot = (el) => { const t = todayIso(), W = shWeek(t), goal = shDoc().goal || 1000, today = mkDay(t), pct = Math.min(100, Math.round(W.makes / goal * 100)), left = Math.max(0, goal - W.makes), daysLeft = 7 - ((parseIso(t).getDay() + 6) % 7);
  const wk = Array.from({ length: 8 }, (_, i) => { const m = shiftIso(mondayOf(t), -7 * (7 - i)); return [m, shWeek(m).makes || 0]; }), mx = Math.max(goal, ...wk.map((x) => x[1]));
  const dd = apWeekDays(t).map((d) => [d, mkDay(d)]), best = dd.reduce((a, x) => (x[1] > a[1] ? x : a), ['', 0]);
  const L = (dayDoc(t)?.exercise || []).filter((x) => mkEx(x) > 0);
  el.innerHTML = `<section class="xsb"><div class="xsb-k"><div><small>Today</small><b>${today}</b><span>makes</span></div><div><small>This week</small><b>${W.makes.toLocaleString()}</b><span>of ${goal.toLocaleString()} · ${pct}%</span></div><div><small>Per day to finish</small><b>${left ? Math.ceil(left / daysLeft) : 0}</b><span>${left ? `${left.toLocaleString()} left · ${daysLeft} day${daysLeft > 1 ? 's' : ''}` : 'Goal hit'}</span></div></div>
    <div class="xsb-bar"><i style="width:${pct}%"></i></div></section>
    <section class="card"><div class="lg-r"><input type="number" id="sh-m" min="1" max="2000" placeholder="Makes" inputmode="numeric"><input type="number" id="sh-a" min="1" max="3000" placeholder="Shots (optional)" inputmode="numeric"><button type="button" class="btn" id="sh-go">Log makes</button></div><p class="small muted" id="sh-msg"></p></section>
    <div class="xsb-two"><section class="card"><h3>Last 8 weeks</h3><svg viewBox="0 0 320 140" class="xsb-ch" role="img" aria-label="Makes per week">${wk.map(([m, n], i) => { const h = Math.round(n / mx * 110); return `<rect x="${i * 40 + 6}" y="${120 - h}" width="28" height="${Math.max(h, 1)}" rx="4" fill="${i === 7 ? 'var(--c)' : 'color-mix(in srgb, var(--c) 45%, transparent)'}"><title>Week of ${m}: ${n}</title></rect><text x="${i * 40 + 20}" y="134" text-anchor="middle">${+m.slice(8)}</text>`; }).join('')}<line x1="0" x2="320" y1="${120 - Math.round(goal / mx * 110)}" y2="${120 - Math.round(goal / mx * 110)}" stroke="currentColor" stroke-dasharray="4 4" opacity=".35"/></svg><p class="tiny muted">Dashed line = weekly goal</p></section>
    <section class="card"><h3>This week by day</h3>${dd.map(([d, n]) => `<div class="xsb-r"><span>${DOW[parseIso(d).getDay()].slice(0, 3)}</span><i style="--w:${Math.round(n / Math.max(best[1], 1) * 100)}%"></i><b>${n}</b></div>`).join('')}
      <div class="xsb-r" style="margin-top:10px"><span>Goal</span><label class="small"><input type="number" id="sh-goal" min="50" max="20000" step="50" value="${goal}" style="width:90px"> makes / week</label></div></section></div>
    ${L.length ? `<section class="card"><h3>Today's sessions</h3>${L.map((x) => `<div class="xsb-r"><span>${esc(x.name || x.type || 'Shooting')}</span><b>${mkEx(x)}${x.att ? ` / ${x.att}` : ''}</b></div>`).join('')}</section>` : ''}`;
  el.querySelector('#sh-go').onclick = () => { const r = vjLogShots(+el.querySelector('#sh-m').value, +el.querySelector('#sh-a').value || null); toast(r.reply); if (r.changed) refresh(); else el.querySelector('#sh-msg').textContent = r.reply; };
  el.querySelector('#sh-goal').onchange = (e) => { const g = Math.round(+e.target.value); if (g >= 50) { shDoc().goal = g; persist('hub-shots'); refresh(); } }; };

// ---------- Check-in app: tonight's 4 questions ----------
SUBS.hub.push(['nightly', 'Check-in']);
HUB.nightly = (el) => { const t = todayIso(), R = rfDoc().days[t] || {}, T = thrDay(t), d = dayDoc(t) || {}, morning = recoveryInputs(t).sleepH != null || !!d.feel;
  const facts = [[`${mkDay(t)}`, 'makes'], [`${(d.exercise || []).reduce((a, x) => a + (+x.mins || 0), 0)} min`, 'trained'], [`${Math.round(hubSafe(() => totalsOf(t).protein, 0) || 0)} g`, 'protein'], [`${d.water || 0} oz`, 'water']];
  const past = Object.keys(rfDoc().days).filter((x) => x < t).sort().reverse().slice(0, 7);
  el.innerHTML = `<section class="xsb"><div class="xsb-k">${facts.map(([v, l]) => `<div><small>Today</small><b>${esc(v)}</b><span>${l}</span></div>`).join('')}</div></section>
    ${morning ? '' : `<section class="card thr-warn"><b>Morning check-in not done</b><p class="small muted">Sleep, energy and soreness set your readiness.</p><button type="button" class="btn sm" data-act="checkin">Do it now</button></section>`}
    <section class="card nt"><h3>Tonight · ${esc(fmtDL(t))}</h3>${T.length ? `<p class="small">Your 3 things: ${T.map((x) => `${x.done ? '✓' : '○'} ${esc(x.t)}`).join(' · ')}</p>` : ''}
      ${[['well', 'What went well?'], ['didnt', 'What didn’t?'], ['learn', 'What did you learn?'], ['change', 'What changes tomorrow? (becomes one of tomorrow’s 3 things)']].map(([k, q]) => `<label class="nt-q"><span>${q}</span><textarea data-nt="${k}" rows="2" maxlength="400">${esc(R[k] || '')}</textarea></label>`).join('')}
      <label class="nt-q"><span>Energy today</span><input type="range" min="1" max="10" data-nt="mood" value="${R.mood || 6}"><b id="nt-mv">${R.mood || 6}/10</b></label>
      <button type="button" class="btn" id="nt-go" style="width:100%">${rfDoc().days[t] ? 'Update tonight' : 'Save tonight'}</button><p class="small muted" id="nt-msg"></p></section>
    ${past.length ? `<section class="card"><h3>Past nights</h3>${past.map((x) => { const P = rfDoc().days[x]; return `<details class="nt-p"><summary>${esc(fmtDL(x))}${P.mood ? ` · energy ${P.mood}/10` : ''}</summary>${['well', 'didnt', 'learn', 'change'].filter((k) => P[k]).map((k) => `<p class="small"><b>${{ well: 'Went well', didnt: 'Didn’t', learn: 'Learned', change: 'Change' }[k]}:</b> ${esc(P[k])}</p>`).join('')}</details>`; }).join('')}</section>` : ''}`;
  el.querySelector('[data-nt="mood"]').oninput = (e) => { el.querySelector('#nt-mv').textContent = e.target.value + '/10'; };
  el.querySelector('#nt-go').onclick = () => { const v = {}; el.querySelectorAll('[data-nt]').forEach((x) => { v[x.dataset.nt] = x.dataset.nt === 'mood' ? +x.value : x.value.trim(); }); v.at = Date.now();
    rfDoc().days[t] = v; persist('hub-reflect');
    if (v.change) { const tm = shiftIso(t, 1), L = thrDay(tm); if (!L.some((x) => x.t === v.change) && L.length < 3) { L.unshift({ t: v.change.slice(0, 80), done: false }); thrSet(tm, L); } }
    el.querySelector('#nt-msg').textContent = v.change ? 'Saved. “' + v.change.slice(0, 50) + '” is on tomorrow’s 3 things.' : 'Saved.'; }; };
