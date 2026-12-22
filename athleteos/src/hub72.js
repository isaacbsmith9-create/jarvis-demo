// ===== Shared infrastructure: events, Activity Center, universal search, JARVIS knows the apps =====
// HubEvents: one event log for the whole ecosystem (doc hub-events, newest 400). Every save is checked for real changes
// (new meal, new workout, water, check-ins, finished tasks, games, Director ideas…) and turned into an event with the
// owning app. Events carry a stable id, so the same change is never logged twice. Subscribers: HubEvents.on(type|'*', fn).
const HubEvents = (() => { const subs = {}; let tSave = null;
  const D = () => doc('hub-events') || (cache['hub-events'] = { v: 1, list: [] });
  const save = () => { clearTimeout(tSave); tSave = setTimeout(() => _persist('hub-events'), 2500); };
  return {
    emit(type, o = {}) { const L = D().list, id = o.id || `${type}:${Date.now()}`; if (L.some((e) => e.id === id)) return null;
      const e = { id, at: Date.now(), type, app: o.app || 'home', title: String(o.title || type).slice(0, 140), page: o.page || null, notify: o.notify || null, imp: o.imp || 1 };
      L.unshift(e); if (L.length > 400) L.length = 400; save();
      for (const f of [...(subs[type] || []), ...(subs['*'] || [])]) { try { f(e); } catch (err) { console.warn('event handler failed', type, err); } } return e; },
    on(type, f) { (subs[type] = subs[type] || []).push(f); }, recent(n = 20, f = {}) { return D().list.filter((e) => (!f.app || e.app === f.app) && (!f.type || e.type.startsWith(f.type))).slice(0, n); },
    count() { return D().list.length; } }; })();
const _persist = persist;
// what changed in this save? (compares with the last copy we saw; first sighting only sets the baseline)
const evSeen = {};
const evSnap = (k, v) => { if (k.startsWith('day-')) return { meals: MEALS.reduce((a, [m]) => a + ((v?.[m] || []).length), 0), ex: (v?.exercise || []).length, water: v?.water || 0, feel: !!v?.feel, mk: hubSafe(() => mkDay(k.slice(4)), 0) };
  if (k === 'gp-core') return { done: (v?.tasks || []).filter((x) => x.done).length, n: (v?.tasks || []).length }; if (k === 'aos-games') return { n: (v?.games || []).length };
  if (k === 'aos-directors') return { n: (v?.recs || []).length }; if (k === 'hub-reflect' || k === 'rl-check') return { n: Object.keys(v?.days || {}).length }; if (k === 'iq-results') return { n: JSON.stringify(v || {}).length };
  if (k === 'hub-projects') return { n: JSON.stringify(v || {}).length }; if (k === 'life-school') return { n: JSON.stringify(v || {}).length }; return null; };
function evFromSave(k) { const v = cache[k], s = hubSafe(() => evSnap(k, v), null); if (!s) return; const p = evSeen[k]; evSeen[k] = s; if (!p) return; const d = k.slice(4), lab = d === todayIso() ? 'today' : fmtD(d);
  if (k.startsWith('day-')) { if (s.meals > p.meals) { const L = MEALS.flatMap(([m]) => v[m] || []), last = L[L.length - 1]; HubEvents.emit('meal.logged', { id: `meal:${d}:${s.meals}`, app: 'macro', page: 'fuel', title: `Meal logged ${lab}${last?.name ? ': ' + last.name : ''}`, notify: DIR.nutrition }); }
    if (s.ex > p.ex) { const x = v.exercise[v.exercise.length - 1]; HubEvents.emit('workout.logged', { id: `wo:${d}:${s.ex}`, app: 'athlete', page: 'workouts', title: `Workout logged ${lab}: ${x?.name || x?.type || 'session'}${x?.mins ? ` · ${x.mins} min` : ''}`, notify: DIR.strength, imp: 2 }); }
    if (s.mk > p.mk) HubEvents.emit('shots.logged', { id: `mk:${d}:${s.mk}`, app: 'btc', page: 'shoot', title: `+${s.mk - p.mk} makes ${lab} (${s.mk} total)`, notify: DIR.bball });
    if (s.water > p.water) HubEvents.emit('water.logged', { id: `w:${d}:${s.water}`, app: 'macro', page: 'fuel', title: `Water ${s.water} oz ${lab}` });
    if (s.feel && !p.feel) HubEvents.emit('recovery.updated', { id: `feel:${d}`, app: 'recovery', page: 'recov', title: `Check-in saved ${lab}`, notify: DIR.recovery }); }
  if (k === 'gp-core' && s.done > p.done) { const x = [...(v.tasks || [])].filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0))[0]; HubEvents.emit('task.completed', { id: `task:${x?.id || s.done}:${s.done}`, app: 'life', page: 'tasks', title: `Task done: ${x?.title || x?.t || 'task'}`, imp: 2 }); }
  if (k === 'aos-games' && s.n > p.n) { const g = v.games[v.games.length - 1]; HubEvents.emit('game.logged', { id: `game:${g?.id || s.n}`, app: 'btc', page: 'gamelab', title: `Game logged${g?.opp ? ' vs ' + g.opp : ''}${g?.pts != null ? ` · ${g.pts} pts` : ''}`, notify: DIR.bball, imp: 3 }); }
  if (k === 'aos-directors' && s.n > p.n) { const r = v.recs[v.recs.length - 1]; HubEvents.emit('director.recommendation', { id: `rec:${r?.id || s.n}`, app: 'directors', page: 'jrecs', title: `${r?.director || 'Director'}: ${r?.title || 'new recommendation'}`, imp: 2 }); }
  if (k === 'hub-reflect' && s.n > p.n) HubEvents.emit('checkin.saved', { id: `night:${todayIso()}`, app: 'life', page: 'nightly', title: 'Nightly check-in saved', notify: DIR.coord });
  if (k === 'rl-check' && s.n > p.n) HubEvents.emit('recovery.updated', { id: `rl:${todayIso()}`, app: 'recovery', page: 'recov', title: 'Recovery check-in saved', notify: DIR.recovery });
  if (k === 'iq-results' && s.n > p.n) HubEvents.emit('iq.session', { id: `iq:${todayIso()}:${s.n}`, app: 'iq', page: 'iqhub', title: 'IQ Lab reps saved', notify: DIR.bball });
  if (k === 'hub-projects' && s.n !== p.n) HubEvents.emit('project.updated', { id: `pj:${Date.now() >> 16}`, app: 'projects', page: 'projects', title: 'Project updated' });
  if (k === 'life-school' && s.n !== p.n) HubEvents.emit('school.updated', { id: `sl:${Date.now() >> 16}`, app: 'student', page: 'frstudent', title: 'School records updated', notify: DIR.academic }); }
persist = function (key) { _persist(key); if (key !== 'hub-events') hubSafe(() => evFromSave(key)); };
// baseline of what exists now, so old data isn't reported as new
hubSafe(() => { for (const k of Object.keys(cache)) { const s = evSnap(k, cache[k]); if (s) evSeen[k] = s; } });
queueMicrotask(() => hubSafe(() => { for (const k of Object.keys(cache)) if (!evSeen[k]) { const s = evSnap(k, cache[k]); if (s) evSeen[k] = s; } }));
// after the database loads (or a full app inside the shell saves), re-baseline
{ const _rs = hubResync; hubResync = async function () { await _rs(); for (const k of Object.keys(cache)) hubSafe(() => evFromSave(k)); }; }
const evBase = () => { for (const k of Object.keys(cache)) { const s = hubSafe(() => evSnap(k, cache[k]), null); if (s) evSeen[k] = s; } };
{ const _cs = connectStore; connectStore = async function (onReady) { return _cs(() => { hubSafe(evBase); onReady?.(); }); }; }

// ---------- Activity Center ----------
const evApp = (id) => HubApps.get(id) || HubApps.get('home');
const evAgo = (ms) => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
function evRow(e) { const a = evApp(e.app); return `<button type="button" class="ev-r" style="--c:${a.color}" ${e.page ? `data-h3go="${e.page}"` : ''}><i>${apIco(a.icon)}</i><span><b>${esc(e.title)}</b><small>${esc(a.name)} · ${evAgo(e.at)}${e.notify ? ` · sent to ${esc(e.notify)}` : ''}</small></span></button>`; }
let evF = { app: '', type: '' };
SUBS.hub.push(['events', 'Activity']); H3_I.events = APIC.review;
HUB.events = (el) => { const L = HubEvents.recent(200, evF), types = [...new Set(HubEvents.recent(400).map((e) => e.type.split('.')[0]))];
  el.innerHTML = `<section class="hub-head"><h1>Activity</h1><p class="hub-sum">Everything that happens across your apps, newest first. Tap one to open it.</p></section>
    <div class="ev-f"><select data-evf="app"><option value="">All apps</option>${HubApps.all().map((a) => `<option value="${a.id}" ${evF.app === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
    <select data-evf="type"><option value="">All types</option>${types.map((t) => `<option value="${t}" ${evF.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
    <section class="card ev-l">${L.length ? L.map(evRow).join('') : '<p class="small muted">Nothing yet. Log a meal, workout, makes or a check-in and it shows up here.</p>'}</section>`; };
document.addEventListener('change', (e) => { const s = e.target.closest('[data-evf]'); if (!s) return; evF[s.dataset.evf] = s.value; refresh(); });

// ---------- Universal search ----------
// Searches apps, pages and records: tasks, goals, projects, notes, meals, workouts, games, check-ins, Director ideas, knowledge.
function hubSearch(q) { q = q.trim().toLowerCase(); if (q.length < 2) return []; const out = [], hit = (s) => String(s || '').toLowerCase().includes(q), add = (app, page, title, sub, score = 1) => out.push({ app, page, title: String(title).slice(0, 120), sub: sub || '', score });
  for (const a of HubApps.all()) if (hit(a.name) || hit(a.desc)) add(a.id, a.home, a.name, a.kind === 'app' ? 'Application' : 'Hub', 5);
  for (const [p, l] of SUBS.hub) if (hit(l) || hit(HAPP_LBL[p])) add(HubApps.of(p), p, HAPP_LBL[p] || l, 'Page', 4);
  for (const x of hubSafe(() => tkAll(), []) || []) if (hit(x.title || x.t) || hit(x.notes)) add('life', 'tasks', x.title || x.t, `Task${x.due ? ' · due ' + x.due : ''}${x.done ? ' · done' : ''}`, 3);
  const walk = (o, app, page, kind, depth = 0) => { if (!o || depth > 3) return; if (Array.isArray(o)) return o.forEach((x) => walk(x, app, page, kind, depth + 1)); if (typeof o !== 'object') return;
    const t = o.title || o.name || o.t || o.text || o.opp; if (t && typeof t === 'string' && (hit(t) || hit(o.note) || hit(o.notes) || hit(o.desc))) add(app, page, t, kind + (o.date ? ' · ' + o.date : o.due ? ' · ' + o.due : ''), 2);
    for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v, app, page, kind, depth + 1); };
  [['aos-goals', 'life', 'goals', 'Goal'], ['hub-projects', 'projects', 'projects', 'Project'], ['hub-notes', 'mind', 'notes', 'Note'], ['aos-games', 'btc', 'gamelab', 'Game'], ['aos-directors', 'directors', 'jrecs', 'Director'], ['hub-skills', 'projects', 'skills', 'Skill'], ['hub-people', 'projects', 'people', 'Person'], ['hub-know', 'mind', 'know', 'Knowledge'], ['hub-ops', 'projects', 'ops', 'Workflow'], ['hub-money', 'money', 'money', 'Money']].forEach(([k, a, p, kind]) => hubSafe(() => walk(doc(k), a, p, kind)));
  for (const [d, R] of Object.entries(doc('hub-reflect')?.days || {})) if (['well', 'didnt', 'learn', 'change'].some((k) => hit(R[k]))) add('life', 'nightly', `Check-in ${fmtD(d)}`, ['well', 'didnt', 'learn', 'change'].map((k) => R[k]).filter(hit)[0], 2);
  for (let i = 0; i < 60; i++) { const d = shiftIso(todayIso(), -i), D = dayDoc(d); if (!D) continue;
    for (const [m] of MEALS) for (const f of D[m] || []) if (hit(f.name)) add('macro', 'fuel', f.name, `Meal · ${fmtD(d)}${f.calories ? ` · ${f.calories} kcal` : ''}`, 1);
    for (const x of D.exercise || []) if (hit(x.name) || hit(x.type) || hit(x.note)) add('athlete', 'whistory', x.name || x.type, `Workout · ${fmtD(d)}${x.mins ? ` · ${x.mins} min` : ''}`, 1); }
  for (const e of HubEvents.recent(400)) if (hit(e.title)) add(e.app, e.page, e.title, 'Activity · ' + evAgo(e.at), 1);
  const seen = new Set(); return out.sort((a, b) => b.score - a.score).filter((r) => { const k = r.app + r.page + r.title; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 60); }
let srchQ = '';
SUBS.hub.push(['search', 'Search']); H3_I.search = APIC.search;
HUB.search = (el) => { el.innerHTML = `<section class="hub-head"><h1>Search</h1></section><input type="search" id="hs-q" class="hs-q" placeholder="Search apps, tasks, meals, workouts, games, notes, goals…" value="${esc(srchQ)}" autocomplete="off"><div id="hs-r" class="hs-r"></div>`;
  const q = el.querySelector('#hs-q'), draw = () => { srchQ = q.value; const R = hubSearch(q.value), by = {}; for (const r of R) (by[r.app] = by[r.app] || []).push(r);
    el.querySelector('#hs-r').innerHTML = q.value.trim().length < 2 ? '<p class="small muted">Type at least 2 letters.</p>' : !R.length ? '<p class="small muted">No matches.</p>' : Object.entries(by).map(([a, L]) => { const A = evApp(a); return `<section class="card"><h4 class="hs-h" style="--c:${A.color}">${apIco(A.icon)} ${esc(A.name)}</h4>${L.map((r) => `<button type="button" class="hs-i" data-h3go="${r.page}"><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></button>`).join('')}</section>`; }).join(''); };
  q.oninput = draw; draw(); setTimeout(() => q.focus(), 30); };

// ---------- JARVIS knows the ecosystem and where you are ----------
{ const _c = cchCtx; cchCtx = function () { const o = _c(); hubSafe(() => { const a = HubApps.get(happOn); o.hub = { currentApp: a ? a.name : 'Home', currentPage: h3Active(), apps: HubApps.apps().map((x) => ({ id: x.id, name: x.name, does: x.desc, owns: x.owns, directors: x.directors })), recentActivity: HubEvents.recent(12).map((e) => `${evAgo(e.at)}: ${e.title}`),
  rules: 'Each app owns its records. Propose changes; anything that changes plans needs the user’s approval.' }; }); return o; }; }
// voice / JARVIS: "open Macro Lens", "open recovery", "show my training load", "search for steak"
hubSafe(() => VJ_INTENTS.unshift(
  [/^(?:search(?: for)?|find)\s+(.+)$/i, (m) => { srchQ = m[1]; return { reply: `Searching for ${m[1]}.`, nav: 'search' }; }],
  [/^(?:open|go to|show(?: me)?|take me to|launch)\s+(?:the\s+|my\s+)?(.+?)(?:\s+app)?$/i, (m) => { const w = m[1].toLowerCase().replace(/[^a-z0-9 ]/g, '');
    const A = HubApps.all().find((a) => w === a.name.toLowerCase() || w.includes(a.name.toLowerCase()) || ({ macros: 'macro', nutrition: 'macro', food: 'macro', 'athlete os': 'athlete', recovery: 'recovery', sleep: 'recovery', school: 'student', grades: 'student', 'iq lab': 'iq', iq: 'iq', 'training center': 'btc', shooting: 'btc', 'game lab': 'btc', projects: 'projects', 'life os': 'life', intelligence: 'intel', 'weekly review': 'intel', settings: 'settings', applications: 'applib', apps: 'applib', directors: 'directors', 'director headquarters': 'directors', activity: 'home', money: 'money', mind: 'mind' })[w] === a.id);
    if (!A) return null; if (A.id === 'home' && /activity/.test(w)) return { reply: 'Opening Activity.', nav: 'events' }; return { reply: `Opening ${A.name}.`, nav: HAPPS[A.id]?.home || A.home }; }],
  [/training load/i, () => ({ reply: 'Opening Athlete OS training.', nav: 'workouts' })]));
