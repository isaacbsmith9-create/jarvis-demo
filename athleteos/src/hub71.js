// ===== HUB 2.0: the Personal Super App =====
// Layers: Hub shell (this file) · Applications (registry manifests) · JARVIS · Director HQ · shared data (one db, owners per doc).
// Register a new app: HubApps.register({ id, name, kind:'app', icon, color, desc, version, home, tabs, pages, full, owns, reads, directors, events }).
// Nothing here deletes or migrates data. Full standalone apps (MacroLens, Recovery Lens, Student Lens, Training Center, Gameplan,
// Athlete OS, IQ Lab) already live in this artifact and share the database; they open inside the shell (frame pages).

const HubApps = { list: [], register(m) { const i = this.list.findIndex((x) => x.id === m.id); if (i >= 0) this.list[i] = { ...this.list[i], ...m }; else this.list.push({ kind: 'app', version: '1.0', tabs: [], pages: [], owns: [], reads: [], directors: [], events: [], ...m }); return m.id; },
  get(id) { return this.list.find((x) => x.id === id); }, apps() { return this.list.filter((x) => x.kind === 'app' && hubAppOn(x.id)); }, all() { return this.list; },
  of(page) { return (this.list.find((x) => x.pages.includes(page)) || this.list[0])?.id; } };
const apsDoc = () => doc('hub-apps2') || (cache['hub-apps2'] = { v: 1, off: [], last: {}, home: { hide: [] } });
const hubAppOn = (id) => !(apsDoc().off || []).includes(id);
const DIR = { coord: 'Chief Coordinator', bball: 'Basketball Development Director', strength: 'Strength & Conditioning Director', recovery: 'Recovery & Performance Director', nutrition: 'Nutrition Director', academic: 'Academic Director', mind: 'Mental Performance Director', life: 'Life & Time Director', money: 'Money Director' };

// --- system destinations (always in the main nav) ---
HubApps.register({ id: 'home', kind: 'system', name: 'Home', icon: 'home', color: '#c9a45c', home: 'home', pages: ['home', 'search', 'events'], tabs: [], desc: 'Command center' });
HubApps.register({ id: 'applib', kind: 'system', name: 'Apps', icon: 'apps', color: '#9a958c', home: 'applib', pages: ['applib'], desc: 'Application library' });
HubApps.register({ id: 'jarvis', kind: 'system', name: 'JARVIS', icon: 'jarvis', color: '#8a93d6', home: 'aicoach', tabs: ['aicoach', 'cc', 'jbrief', 'jrecs', 'events'], pages: ['aicoach', 'cc', 'jbrief', 'jrecs', 'dxassign', 'ask', 'jintel', 'jactivity', 'activity'], desc: 'Your AI: coach chat, command center, briefings, recommendations' });
HubApps.register({ id: 'directors', kind: 'system', name: 'Directors', icon: 'directors', color: '#a49cc4', home: 'directors', tabs: ['directors', 'jdirs', 'meetings', 'decisions'], pages: ['directors', 'jdirs', 'create', 'meetings', 'decisions'], desc: 'Director Headquarters' });
HubApps.register({ id: 'settings', kind: 'system', name: 'Settings', icon: 'settings', color: '#9a958c', home: 'settings', tabs: ['settings', 'automations'], pages: ['settings', 'automations', 'widget', 'apps', 'ecosystem'], desc: 'Profile, apps, permissions, automations, data, system' });
// --- applications ---
HubApps.register({ id: 'life', name: 'Life OS', icon: 'life', color: '#c9a45c', home: 'today', version: '2.0', full: 'gameplan.html',
  tabs: ['today', 'planner', 'tasks', 'habits', 'nightly'], pages: ['today', 'nightly', 'planner', 'calendar', 'weekplan', 'week', 'tasks', 'inbox', 'command', 'decide', 'habits', 'routines', 'goals', 'life', 'frlife'],
  owns: ['gp-core', 'gp-d-*', 'hub-three', 'hub-reflect', 'hub-habits', 'hub-routines', 'hub-weekgoals', 'hub-planner', 'hub-capture'], reads: ['day-*', 'aos-goals'], directors: [DIR.life, DIR.coord], events: ['task.completed', 'checkin.saved', 'priorities.updated'],
  desc: 'Your day, calendar, tasks, habits, goals, routines and the nightly check-in.' });
HubApps.register({ id: 'macro', name: 'Macro Lens', icon: 'fuel', color: '#7fae6a', home: 'fuel', version: '2.0', full: 'macrolens.html',
  tabs: ['fuel', 'fuelweek', 'fuelplan', 'frmacro'], pages: ['fuel', 'fuelweek', 'fuelplan', 'frmacro'], owns: ['day-*.meals', 'hub-grocery'], reads: ['rl-*', 'day-*.exercise'], directors: [DIR.nutrition, DIR.recovery], events: ['meal.logged', 'water.logged'],
  desc: 'The one place nutrition is recorded: meals, macros, water, trends and game-day fuel.' });
HubApps.register({ id: 'athlete', name: 'Athlete OS', icon: 'athlete', color: '#5fae8f', home: 'workouts', version: '2.0', full: 'athlete.html',
  tabs: ['workouts', 'whistory', 'body', 'records'], pages: ['workouts', 'whistory', 'body', 'records', 'frathlete'], owns: ['day-*.exercise', 'aos-tests', 'aos-plan', 'aos-body', 'aos-goals'], reads: ['rl-*', 'day-*.meals'], directors: [DIR.strength, DIR.bball, DIR.recovery], events: ['workout.logged'],
  desc: 'Training load, workouts, history, body and test records.' });
HubApps.register({ id: 'recovery', name: 'Recovery Lens', icon: 'recovery', color: '#6f9fc4', home: 'recov', version: '2.0', full: 'recovery.html',
  tabs: ['recov', 'frrecovery'], pages: ['recov', 'frrecovery'], owns: ['rl', 'rl-*', 'day-*.feel'], reads: ['day-*.exercise', 'day-*.meals'], directors: [DIR.recovery, DIR.strength], events: ['recovery.updated'],
  desc: 'Sleep, soreness, energy and readiness from your check-ins. No wearable data unless you add it.' });
HubApps.register({ id: 'student', name: 'Student Lens', icon: 'student', color: '#8b86c9', home: 'frstudent', version: '2.0', full: 'student.html',
  tabs: ['frstudent'], pages: ['frstudent'], owns: ['life-school', 'sl-*'], reads: ['gp-core'], directors: [DIR.academic, DIR.life], events: ['school.updated'],
  desc: 'Classes, assignments, grades, GPA, exams and study sessions.' });
HubApps.register({ id: 'iq', name: 'Basketball IQ Lab', icon: 'iq', color: '#a48ad0', home: 'iqhub', version: '2.0', full: 'iqlab.html',
  tabs: ['iqhub', 'friq'], pages: ['iqhub', 'friq'], owns: ['iq-*', 'hub-iq'], reads: ['aos-games'], directors: [DIR.bball], events: ['iq.session'],
  desc: 'Film room, IQ analyzer, Court Vision simulator, coverages and reads.' });
HubApps.register({ id: 'btc', name: 'Training Center', icon: 'btc', color: '#d08a5a', home: 'shoot', version: '2.0', full: 'btc.html',
  tabs: ['shoot', 'gamelab', 'season', 'frbtc'], pages: ['shoot', 'gamelab', 'game', 'season', 'frbtc'], owns: ['hub-shots', 'aos-shots', 'aos-games', 'hub-film', 'btc-*', 'tc-*'], reads: ['day-*.exercise'], directors: [DIR.bball, DIR.strength], events: ['shots.logged', 'game.logged'],
  desc: 'Basketball workouts, shooting, games and film, skill progression.' });
HubApps.register({ id: 'projects', name: 'Projects OS', icon: 'projects', color: '#c97b6b', home: 'projects', version: '2.0',
  tabs: ['projects', 'mission', 'skills', 'time'], pages: ['projects', 'mission', 'mcp', 'jprojects', 'plan', 'skills', 'time', 'ops', 'people'], owns: ['hub-projects', 'hub-skills', 'hub-time', 'hub-ops', 'hub-people'], reads: ['gp-core'], directors: [DIR.coord, DIR.life], events: ['project.updated'],
  desc: 'Projects, missions, milestones, skills, time and the people who help.' });
HubApps.register({ id: 'intel', name: 'Life Intelligence', icon: 'intel', color: '#b7a26a', home: 'review', version: '2.0',
  tabs: ['review', 'insights', 'graphs', 'report'], pages: ['review', 'insights', 'graphs', 'report', 'history', 'lifeintel', 'timeline', 'lifeline'], owns: ['hub-reviews', 'hub-insights'], reads: ['*'], directors: [DIR.coord], events: [],
  desc: 'Weekly and monthly reviews, trends and how training, sleep, food and time relate.' });
HubApps.register({ id: 'money', name: 'Money', icon: 'money', color: '#6aa88a', home: 'money', tabs: ['money', 'moneyinc', 'moneyspend', 'moneygoals'], pages: ['money', 'moneyinc', 'moneyspend', 'moneygoals'], owns: ['hub-money'], directors: [DIR.money], events: [], desc: 'Jobs, income, spending and money goals.' });
HubApps.register({ id: 'mind', name: 'MIND OS', icon: 'mind', color: '#8fb8ac', home: 'mindos', tabs: ['mindos', 'mfocus', 'mlearn', 'mref'], pages: ['mindos', 'mlab', 'mfocus', 'mlearn', 'mset', 'mref', 'know', 'notes'], owns: ['aos-mind', 'hub-focus', 'hub-notes'], directors: [DIR.mind], events: [], desc: 'Focus, learning, mindset, reflection and notes.' });

Object.assign(APIC, {
  apps: APIC.home, settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  directors: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 19a4 4 0 0 1 6 0"/>',
  life: APIC.today, athlete: APIC.workouts, recovery: APIC.checkin, student: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v5c2.5 2 8.5 2 11 0v-5M21.5 9v5"/>',
  btc: APIC.shooting, projects: '<rect x="3.5" y="6" width="17" height="13.5" rx="2.5"/><path d="M8.5 6V4.5h7V6M3.5 12h17"/>', intel: APIC.review,
});

// sync the registry into the shell (HAPPS drives the app header; AP7 drives page → app)
function hubSyncApps() { for (const k of Object.keys(HAPPS)) delete HAPPS[k]; AP7.length = 0;
  for (const a of HubApps.all()) { AP7.push([a.id, a.name, a.color, a.home, a.tabs, a.pages]); HAPPS[a.id] = { name: a.name, sub: a.desc || '', c: a.color, home: (apsDoc().last || {})[a.id] && a.pages.includes(apsDoc().last[a.id]) && a.kind === 'app' ? apsDoc().last[a.id] : a.home, tabs: a.tabs.length ? a.tabs : [a.home], pages: () => a.pages, ic: apIco(a.icon) }; } }
hubSafe(() => { hubSyncApps(); Object.assign(HAPP_LBL, { recov: 'Recovery', 'frmacro': 'Full app', 'frathlete': 'Full app', 'frrecovery': 'Full app', 'frstudent': 'Student Lens', 'friq': 'IQ Lab', 'frbtc': 'Full app', 'frlife': 'Gameplan', events: 'Activity', applib: 'Apps', settings: 'Settings', automations: 'Automations', nightly: 'Check-in', shoot: 'Shooting', season: 'Season', projects: 'Projects', review: 'Weekly' });
  const h = (window.__startHash || '').replace('#', '').toLowerCase(), A = { macros: 'macro', fuel: 'macro', train: 'athlete', workouts: 'athlete', shooting: 'btc', training: 'btc', school: 'student', checkin: 'life', today: 'life', plan: 'life', cmd: 'jarvis', mind: 'mind', review: 'intel', recovery: 'recovery' }[h] || (HubApps.get(h) ? h : null);
  if (A) { happOn = A; state.sub.hub = HAPPS[A].home; } });

// remember the last-opened section of each app
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub' || !happOn) return; const a = HubApps.get(happOn), p = h3Active(); if (a?.kind === 'app' && a.pages.includes(p) && apsDoc().last[a.id] !== p) { apsDoc().last[a.id] = p; HAPPS[a.id].home = p; apsSave(); } }); }; }
let apsT = null; const apsSave = () => { clearTimeout(apsT); apsT = setTimeout(() => persist('hub-apps2'), 1500); };

// ---------- shell: 5-destination nav (phone dock / computer rail) + right context panel ----------
const AP_SHORT = { recovery: 'Recovery', student: 'Student', iq: 'IQ Lab', btc: 'Training', projects: 'Projects', intel: 'Insights' };
const NAV5 = [['home', 'Home'], ['y27', '2027'], ['gplan', 'Plan'], ['g27', 'Goals'], ['day27', 'Track'], ['applib', 'Apps']];
const NAV_SUB = { y27: 'y27', g27: 'goals', day27: 'log' }; // Goals and Track are pages of the Hub, not apps
const RAIL5 = ['home', 'applib', 'jarvis', 'directors', 'settings'];
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub') return; const cur = h3Active(), a = HubApps.get(happOn) || HubApps.get('home'), sys = (a.kind === 'system' || NAV5.some(([k]) => k === a.id)) ? a.id : 'applib';
  document.documentElement.style.setProperty('--apc', a.color); document.documentElement.classList.toggle('ap-home', cur === 'home');
  const tab = document.querySelector('.h3-tab'); if (tab) tab.innerHTML = NAV5.map(([k, l]) => { const on = NAV_SUB[k] ? cur === k : (k === 'home' ? cur === 'home' : k === sys && cur !== 'home'); const ic = NAV_SUB[k] ? NAV_SUB[k] : HubApps.get(k).icon; return NAV_SUB[k] ? `<button type="button" class="${on ? 'on' : ''}" data-goto="${k}">${apIco(ic)}<span>${l}</span></button>` : `<button type="button" class="${on ? 'on' : ''}" data-nav5="${k}">${apIco(ic)}<span>${l}</span></button>`; }).join('');
  const side = document.querySelector('.h3-side nav'); if (side) { const row = (x) => { const on = x.id === a.id && cur !== 'home', b = hubSafe(() => apBadge2(x.id), 0);
      return `<button type="button" class="ap-rl${on ? ' on' : ''}" style="--c:${x.color}" data-app-open="${x.id}"><i>${apIco(x.icon)}</i><span>${esc(x.name)}</span>${b ? `<em>${b}</em>` : ''}</button>${on && x.pages.length > 1 ? `<div class="ap-sub">${x.pages.filter((p) => SUBS.hub.some((s) => s[0] === p)).map((p) => `<button type="button" class="${p === cur ? 'on' : ''}" data-h3go="${p}">${esc(HAPP_LBL[p] || nvLbl(p))}</button>`).join('')}</div>` : ''}`; };
    side.innerHTML = `<div class="ap-rail">${RAIL5.map((k) => row(HubApps.get(k))).join('')}<small class="ap-rh">Applications</small>${HubApps.apps().map(row).join('')}</div>`; }
  const hd = document.querySelector('#view-hub #vbody > .ap-h'); if (hd) { hd.style.setProperty('--c', a.color); const back = hd.querySelector('.ap-back'); if (back) back.outerHTML = `<button type="button" class="ap-back" data-nav5="${a.kind === 'app' ? 'applib' : 'home'}">${apIco(a.kind === 'app' ? 'apps' : 'home')}<span>${a.kind === 'app' ? 'Apps' : 'Home'}</span></button>`;
    const ic = hd.querySelector('.ap-ic'); if (ic) ic.innerHTML = apIco(a.icon); hd.querySelector('.ap-id small')?.remove(); const nav = hd.querySelector('.ap-tabs'); if (nav) { if (a.pages.length < 2) nav.remove(); else nav.innerHTML = a.pages.filter((p) => SUBS.hub.some((s) => s[0] === p)).map((p) => `<button type="button" class="${p === cur ? 'on' : ''}" data-h3go="${p}">${esc(HAPP_LBL[p] || nvLbl(p))}</button>`).join(''); }
    if (!hd.querySelector('.ap-tools')) hd.insertAdjacentHTML('beforeend', `<div class="ap-tools">${a.full && !FR_PAGES.has(cur) && !(a.tabs || []).includes("fr" + a.id) ? `<button type="button" class="btn sm ghost" data-h3go="fr${a.id}">Full app</button>` : ''}<button type="button" class="icon-btn" data-aplog title="Log (L)" aria-label="Log">${apIco('log')}</button><button type="button" class="icon-btn" data-nav5="search" title="Search" aria-label="Search">${apIco('search')}</button></div>`); }
  const brand = document.querySelector('.h3-brand b'); if (brand) brand.textContent = cur === 'home' ? 'The Hub' : a.name;
  apCtx(); }); }; }
document.addEventListener('click', (e) => { const n = e.target.closest('[data-nav5]'); if (!n) return; e.preventDefault(); e.stopImmediatePropagation(); const k = n.dataset.nav5;
  if (k === 'search') return go('hub', 'search'); if (k === 'home') return happExit(); happOpen(k); }, true);
document.addEventListener('click', (e) => { if (e.target.closest('[data-apsearch]')) { e.preventDefault(); e.stopImmediatePropagation(); go('hub', 'search'); } }, true);
function apBadge2(id) { const t = todayIso(); if (id === 'life') return (apBadge('tasks') || 0) + (apBadge('checkin') || 0); if (id === 'jarvis') return apBadge('jarvis'); if (id === 'directors') return ((doc('aos-directors') || {}).recs || []).filter((r) => r.status === 'new' && r.director).length ? 0 : 0; return 0; }
// computer: right context panel on wide screens (3 things, next up, recent activity)
const apWide = matchMedia('(min-width: 1400px)'); apWide.addEventListener?.('change', () => hubSafe(apCtx));
function apCtx() { let el = document.getElementById('ap-ctx'); if (window.APP_MODE !== 'hub' || state.view !== 'hub' || !apWide.matches) { el?.remove(); document.documentElement.classList.remove('ap-ctx-on'); return; }
  if (!el) { el = document.createElement('aside'); el.id = 'ap-ctx'; el.setAttribute('aria-label', 'Context'); document.body.appendChild(el); } document.documentElement.classList.add('ap-ctx-on');
  const t = todayIso(), n = nowM(), nx = (hubSafe(() => dpItems(t), []) || []).filter((x) => !x.done && x.end > n).slice(0, 3), ev = hubSafe(() => HubEvents.recent(5), []) || [];
  el.innerHTML = `${h3Active() === 'home' ? '' : thrCard(t)}<section class="ctx-s"><h4>Next up</h4>${nx.length ? nx.map((x) => `<p class="small"><b>${esc(tdClock(x.st))}</b> ${esc(x.title)}</p>`).join('') : '<p class="small muted">Nothing else scheduled today.</p>'}</section>
    <section class="ctx-s"><h4>Recent activity</h4>${ev.length ? ev.map(evRow).join('') : '<p class="small muted">Activity shows up here as you log things.</p>'}</section>
    <section class="ctx-s"><h4>Ask JARVIS</h4><form class="ctx-ask" data-askj><input name="q" placeholder="Ask anything…" autocomplete="off"><button class="btn sm">Ask</button></form></section>`; }
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-askj]'); if (!f) return; e.preventDefault(); const q = f.q.value.trim(); if (!q) return; hubSafe(() => vjOpenPanel(false)); setTimeout(() => hubSafe(() => vjHandle(q)), 150); f.reset(); });

// ---------- full apps inside the shell (same database; save before, reload after) ----------
async function hubResync() { try { await flush(); if (!remote) return; const snap = await remote.get(); for (const d of snap.docs) { if (!d.exists || pending.has(d.id)) continue; cache[d.id] = JSON.parse(JSON.stringify(d.data())); } } catch {} }
let frOpen = null; const FR_PAGES = new Set(HubApps.all().filter((x) => x.full).map((x) => 'fr' + x.id));
for (const a of HubApps.all().filter((x) => x.full)) { const k = 'fr' + a.id; SUBS.hub.push([k, a.name]); H3_I[k] = APIC[a.icon] || APIC.home;
  HUB[k] = (el) => { el.innerHTML = `<div class="fr-w"><p class="tiny muted fr-n">${esc(a.name)} is running inside the Hub. It saves to the same data, and the Hub reloads it when you leave. <a href="${a.full}" target="_top">Open full screen</a></p><iframe class="fr" title="${esc(a.name)}" src="about:blank" data-src="${a.full}"></iframe></div>`;
    const f = el.querySelector('iframe'); frOpen = k; flush().finally(() => { f.src = f.dataset.src; }); }; }
{ const _r = render; render = function () { const was = frOpen; _r(); hubSafe(() => { if (was && h3Active() !== was) { frOpen = null; hubResync().then(() => refresh()); } }); }; }

// ---------- Applications (library) ----------
SUBS.hub.push(['applib', 'Applications']); H3_I.applib = APIC.home;
HUB.applib = (el) => { const A = HubApps.all().filter((x) => x.kind === 'app');
  el.innerHTML = `<section class="hub-head"><h1>Applications</h1><p class="hub-sum">${A.filter((x) => hubAppOn(x.id)).length} apps on · they all share one set of your data</p></section>
  <div class="al-grid">${A.map((a) => { const on = hubAppOn(a.id); return `<article class="al-c${on ? '' : ' off'}" style="--c:${a.color}"><header><span class="al-i">${apIco(a.icon)}</span><div><b>${esc(a.name)}</b><small>${on ? 'On' : 'Off'}</small></div></header><p class="small">${esc(a.desc || '')}</p>
    <details><summary class="tiny">What it can see</summary><p class="tiny muted"><b>Owns:</b> ${esc(a.owns.join(', ') || '—')}<br><b>Reads:</b> ${esc(a.reads.join(', ') || '—')}<br><b>Directors with access:</b> ${esc(a.directors.join(', ') || '—')}<br><b>Sends events:</b> ${esc(a.events.join(', ') || '—')}</p></details>
    <div class="al-b">${on ? `<button type="button" class="btn sm" data-app-open="${a.id}">Open</button>` : ''}${a.full && on ? `<button type="button" class="btn sm ghost" data-h3go="fr${a.id}">Full app</button>` : ''}<button type="button" class="btn sm ghost" data-alt="${a.id}">${on ? 'Turn off' : 'Turn on'}</button></div></article>`; }).join('')}</div>
  <p class="tiny muted">Turning an app off only hides it. Its data stays saved.</p>`; };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-alt]'); if (!b) return; const D = apsDoc(), id = b.dataset.alt; D.off = hubAppOn(id) ? [...(D.off || []), id] : (D.off || []).filter((x) => x !== id); persist('hub-apps2'); HubEvents.emit('app.toggled', { app: 'settings', title: `${HubApps.get(id).name} turned ${hubAppOn(id) ? 'on' : 'off'}` }); refresh(); });

// ---------- Home command center ----------
const HOME_SEC = [['today', 'Today'], ['apps', 'Applications'], ['jarvis', 'JARVIS'], ['directors', 'Director activity'], ['life', 'Life overview'], ['upcoming', 'Upcoming'], ['activity', 'Recent activity']];
HUB.home = (el) => { const t = todayIso(), S = apScore(t), hide = new Set(apsDoc().home?.hide || []), dd = parseIso(t);
  const recs = ((doc('aos-directors') || {}).recs || []).filter((r) => r.status === 'new' || r.status === 'reviewed').slice(0, 3);
  const up = []; for (let i = 0; i < 7 && up.length < 5; i++) { const d = shiftIso(t, i); for (const x of hubSafe(() => itemsOn(d), []) || []) { if (i === 0 && x.end && x.end < nowM()) continue; up.push([d, x]); } }
  const tasks = hubSafe(() => tkAll().filter((x) => !x.done && x.due && x.due <= t), []) || [];
  const rv = hubSafe(() => recoveryInputs(t), {}) || {}, ev = HubEvents.recent(6);
  const sec = { today: `<section class="hc hc-today">${thrCard(t)}${tasks.length ? `<p class="small"><b>${tasks.length} task${tasks.length > 1 ? 's' : ''} due or late:</b> ${tasks.slice(0, 3).map((x) => esc(x.title || x.t || '')).join(' · ')} <button type="button" class="linkish" data-h3go="tasks">Open</button></p>` : ''}</section>`,
    apps: `<section class="hc"><div class="hc-h"><h3>Applications</h3><button type="button" class="linkish" data-nav5="applib">Manage</button></div><div class="aph-grid">${HubApps.apps().map((a) => `<button type="button" class="aph-a" style="--c:${a.color}" data-app-open="${a.id}"><span class="aph-i">${apIco(a.icon)}</span><span class="aph-l">${esc(AP_SHORT[a.id] || a.name)}</span></button>`).join('')}</div></section>`,
    jarvis: `<section class="hc"><div class="hc-h"><h3>JARVIS</h3><button type="button" class="linkish" data-nav5="jarvis">Open</button></div><form class="ctx-ask" data-askj><input name="q" placeholder="Ask JARVIS: “give me my weekly review”, “open Macro Lens”…" autocomplete="off"><button class="btn sm">Ask</button></form><div class="hc-q">${['Give me my weekly review', 'Compare my nutrition and training this week', 'What should I do next?'].map((q) => `<button type="button" class="chip" data-askq="${esc(q)}">${esc(q)}</button>`).join('')}</div></section>`,
    directors: `<section class="hc"><div class="hc-h"><h3>Director activity</h3><button type="button" class="linkish" data-nav5="directors">Headquarters</button></div>${recs.length ? recs.map((r) => `<p class="small"><b>${esc(r.director || 'Director')}:</b> ${esc(r.title || r.text || '')}</p>`).join('') : '<p class="small muted">No open recommendations.</p>'}</section>`,
    life: `<section class="hc"><h3>Life overview · this week</h3><div class="xsb-k hc-k">${[[`${S.makes.toLocaleString()}`, `of ${S.goal.toLocaleString()} makes`, 'btc'], [`${S.work}/${S.days}`, 'training days', 'athlete'], [`${S.prot}/${S.days}`, 'protein days', 'macro'], [rv.sleepH != null ? `${rv.sleepH} h` : '—', rv.sleepH != null ? 'sleep last night' : 'no sleep logged today', 'recovery'], [`${S.thr}/${S.thrN || 3}`, '3 things done today', 'life']].map(([v, l, a]) => `<button type="button" class="hc-m" data-app-open="${a}" style="--c:${HubApps.get(a).color}"><b>${esc(v)}</b><span>${esc(l)}</span></button>`).join('')}</div></section>`,
    upcoming: `<section class="hc"><h3>Upcoming</h3>${up.length ? up.map(([d, x]) => `<p class="small hc-up"><b>${d === t ? 'Today' : esc(DOW[parseIso(d).getDay()].slice(0, 3))} ${x.st != null ? esc(tdClock(x.st)) : ''}</b> ${esc(x.title || x.name || '')}</p>`).join('') : '<p class="small muted">Nothing on the calendar in the next 7 days.</p>'}</section>`,
    activity: `<section class="hc"><div class="hc-h"><h3>Recent activity</h3><button type="button" class="linkish" data-h3go="events">All activity</button></div>${ev.length ? ev.map(evRow).join('') : '<p class="small muted">As you log meals, workouts, makes and check-ins, they show up here.</p>'}</section>` };
  el.innerHTML = `<section class="aph"><header class="aph-h"><div><small>${esc(DOW[dd.getDay()])}</small><h1>${esc(MON[dd.getMonth()])} ${dd.getDate()}</h1></div><div class="aph-tools"><button type="button" class="btn sm ghost" data-nav5="search">${apIco('search')} Search</button><button type="button" class="btn sm ghost" data-aplog>${apIco('log')} Log</button><button type="button" class="btn sm ghost" data-hmcust>Customize</button></div></header>
    <div class="hc-grid">${HOME_SEC.filter(([k]) => !hide.has(k)).map(([k]) => sec[k]).join('')}</div></section>`; };
document.addEventListener('click', (e) => { const q = e.target.closest('[data-askq]'); if (q) { hubSafe(() => vjOpenPanel(false)); setTimeout(() => hubSafe(() => vjHandle(q.dataset.askq)), 150); return; }
  if (e.target.closest('[data-hmcust]')) { const hide = new Set(apsDoc().home?.hide || []); openSheet('Customize Home', `<p class="small muted">Pick what Home shows.</p>${HOME_SEC.map(([k, l]) => `<label class="sk-ck"><input type="checkbox" data-hms="${k}" ${hide.has(k) ? '' : 'checked'}> ${esc(l)}</label>`).join('')}<button type="button" class="btn" id="hm-go" style="width:100%;margin-top:10px">Save</button>`); }
  if (e.target.closest('#hm-go')) { apsDoc().home = { hide: [...document.querySelectorAll('[data-hms]')].filter((c) => !c.checked).map((c) => c.dataset.hms) }; persist('hub-apps2'); closeSheet(); refresh(); } });

// ---------- Recovery Lens summary (measured = from your check-ins) ----------
SUBS.hub.push(['recov', 'Recovery']); H3_I.recov = APIC.checkin;
HUB.recov = (el) => { const t = todayIso(), D = Array.from({ length: 14 }, (_, i) => shiftIso(t, -13 + i)), R = D.map((d) => [d, hubSafe(() => recoveryInputs(d), {}) || {}, dayDoc(d)?.feel || {}]);
  const sl = R.map(([, r]) => r.sleepH).filter((x) => x != null), avg = (L) => (L.length ? Math.round(L.reduce((a, b) => a + b, 0) / L.length * 10) / 10 : null), last = R[R.length - 1], rdy = hubSafe(() => hpReady(t), null);
  const so = R.map(([, r, f]) => r.sore ?? f.sore).filter((x) => x != null), en = R.map(([, r, f]) => r.energy ?? f.energy).filter((x) => x != null);
  el.innerHTML = `<section class="xsb"><div class="xsb-k"><div><small>Readiness today</small><b>${rdy ?? '—'}</b><span>${rdy == null ? 'do the morning check-in' : 'from your check-in'}</span></div><div><small>Sleep last night</small><b>${last[1].sleepH ?? '—'}${last[1].sleepH != null ? '<em> h</em>' : ''}</b><span>14-day avg ${avg(sl) ?? '—'} h</span></div><div><small>Soreness · 14 d</small><b>${avg(so) ?? '—'}</b><span>${so.length} days logged</span></div><div><small>Energy · 14 d</small><b>${avg(en) ?? '—'}</b><span>${en.length} days logged</span></div></div></section>
    <section class="card"><h3>Sleep · last 14 days</h3>${sl.length ? `<svg viewBox="0 0 320 120" class="xsb-ch">${R.map(([d, r], i) => { const h = r.sleepH != null ? Math.round(r.sleepH / 11 * 96) : 0; return `<rect x="${i * 22 + 4}" y="${100 - h}" width="16" height="${Math.max(h, 1)}" rx="3" fill="${r.sleepH != null ? (r.sleepH >= 8 ? '#6f9fc4' : 'color-mix(in srgb,#6f9fc4 50%,transparent)') : 'rgba(239,233,222,.08)'}"><title>${d}: ${r.sleepH ?? 'not logged'}</title></rect><text x="${i * 22 + 12}" y="114" text-anchor="middle">${+d.slice(8)}</text>`; }).join('')}<line x1="0" x2="320" y1="${100 - Math.round(8 / 11 * 96)}" y2="${100 - Math.round(8 / 11 * 96)}" stroke="currentColor" stroke-dasharray="4 4" opacity=".35"/></svg><p class="tiny muted">Dashed line = 8 h. Only nights you logged are shown; nothing is estimated.</p>` : '<p class="small muted">No sleep logged yet. The morning check-in records it.</p>'}
      <div class="lg-r" style="margin-top:8px"><button type="button" class="btn sm" data-act="checkin">Morning check-in</button><button type="button" class="btn sm ghost" data-h3go="frrecovery">Open Recovery Lens</button></div></section>`; };

// ---------- Settings ----------
SUBS.hub.push(['settings', 'Settings']); H3_I.settings = APIC.settings;
HUB.settings = (el) => { const P = core()?.profile || {}, keys = Object.keys(cache), bytes = keys.reduce((a, k) => a + (JSON.stringify(cache[k]) || '').length, 0), V = hubSafe(() => vjDoc(), {}) || {}, rules = (doc('hub-auto')?.rules || []);
  el.innerHTML = `<section class="hub-head"><h1>Settings</h1></section><div class="st-grid">
  <section class="card"><h3>Profile</h3><p class="small">${esc(P.name || 'No name set')}${P.position ? ' · ' + esc(P.position) : ''}${P.level ? ' · ' + esc(P.level) : ''}</p><p class="tiny muted">Edit your athlete profile in Athlete OS.</p><button type="button" class="btn sm ghost" data-app-open="athlete">Athlete OS</button></section>
  <section class="card"><h3>Applications</h3><p class="small">${HubApps.apps().length} of ${HubApps.all().filter((x) => x.kind === 'app').length} on.</p><button type="button" class="btn sm ghost" data-nav5="applib">Manage applications</button></section>
  <section class="card"><h3>Permissions</h3><p class="tiny muted">Which Directors may read each app’s data. Directors propose; you approve anything that changes your plans.</p><div class="st-t">${HubApps.all().filter((x) => x.kind === 'app').map((a) => `<p class="tiny"><b>${esc(a.name)}</b> → ${esc(a.directors.join(', ') || '—')}</p>`).join('')}</div></section>
  <section class="card"><h3>JARVIS</h3><label class="sk-ck"><input type="checkbox" data-stv="talk" ${V.talk ? 'checked' : ''}> Speak replies out loud</label><label class="sk-ck"><input type="checkbox" data-stv="convo" ${V.convo ? 'checked' : ''}> Keep listening after a reply</label><p class="tiny muted">Voice uses this device’s speech recognition. Shortcut: Ctrl/Cmd + Shift + J.</p></section>
  <section class="card"><h3>Automations</h3><p class="small">${rules.length} rule${rules.length === 1 ? '' : 's'} · ${rules.filter((r) => r.on !== false && r.enabled !== false).length} on</p><button type="button" class="btn sm ghost" data-h3go="automations">Manage automations</button></section>
  <section class="card"><h3>Notifications</h3><p class="small muted">The Hub can’t push to your phone by itself. Phone check-ins (9 PM daily, Sunday review) run as Claude scheduled tasks. Ask Claude to turn them on.</p></section>
  <section class="card"><h3>Data</h3><p class="small">${keys.length} records saved · ${(bytes / 1024).toFixed(0)} KB · ${HubEvents.count()} events logged</p><p class="tiny muted">Everything lives in your Claude account’s database for this artifact. Only you can see it.</p></section>
  <section class="card"><h3>System health</h3><p class="small">Sync: <b>${esc(document.getElementById('sync')?.textContent || 'unknown')}</b></p><p class="small">Pending saves: ${pending.size}</p><p class="small">Voice: ${hubSafe(() => (vxCan().listen ? 'available' : 'not available on this device'), 'unknown')}</p></section>
  <section class="card"><h3>Version</h3><p class="small">THE HUB 2.0 · Super App shell</p><p class="tiny muted">Apps: ${HubApps.all().filter((x) => x.kind === 'app').map((a) => `${esc(a.name)} ${esc(a.version)}`).join(' · ')}</p></section></div>`; };
document.addEventListener('change', (e) => { const v = e.target.closest('[data-stv]'); if (!v) return; const D = vjDoc(); D[v.dataset.stv] = v.checked; persist('hub-voice'); });
