// ===== hub122: Flow home — the Hub opens on the mode for the time of day, with 3–4 cards and the apps for that mode.
// Everything else (every tab and every card the Hub had) is behind "All tools", which shows the previous home unchanged.
// Modes come from start times the person can edit (doc hub-flow). Only real data is shown; empty states say what is missing.
const F27 = { mode: null, all: false, edit: false };
const F27_DEV_KEY = 'hub-device';
const f27Device = () => { try { const v = localStorage.getItem(F27_DEV_KEY); if (v === 'phone' || v === 'computer') return v; } catch {} return matchMedia('(pointer: coarse)').matches ? 'phone' : 'computer'; };
const F27_MODES = [['morning', 'Morning', '6:30 AM'], ['school', 'School', '8:00 AM'], ['training', 'Training', '3:30 PM'], ['evening', 'Evening', '7:00 PM'], ['winddown', 'Wind down', '9:30 PM']];
const f27Cfg = () => { const d = doc('hub-flow') || (cache['hub-flow'] = { v: 1, starts: {}, links: {} }); d.starts = d.starts || {}; d.links = d.links || {}; return d; };
const f27Start = (id) => { const s = f27Cfg().starts[id]; const def = { morning: '06:30', school: '08:00', training: '15:30', evening: '19:00', winddown: '21:30' }[id]; return s || def; };
const f27Mins = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const f27Hm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return `${h % 12 || 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`; };
// Current mode = the last one whose start time has passed today; before the morning start it is Wind down.
const f27ModeNow = () => { const n = nowM(); let cur = 'winddown'; for (const [id] of F27_MODES) { if (f27Mins(f27Start(id)) <= n) cur = id; } return cur; };
const f27Card = (title, body, foot = '') => `<article class="f27-c"><h3>${title}</h3>${body}${foot}</article>`;
const f27Btn = (label, attrs = '') => `<button type="button" class="f27-b" ${attrs}>${label}</button>`;
const f27Empty = (t) => `<p class="f27-e">${t}</p>`;
const f27Go = (label, href) => `<a class="f27-b" href="${href}" target="_top">${label}</a>`;

// ----- the year in weeks (also used on the 2027 Goals page) -----
const f27Year = (y = 2027) => {
  const day = 864e5, now = new Date(), t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()), start = new Date(y, 0, 1), end = new Date(y + 1, 0, 1);
  const passed = t0 < start ? 0 : Math.min(52, Math.floor((t0 - start) / (7 * day))), inYear = t0 >= start && t0 < end;
  const cells = Array.from({ length: 52 }, (_, i) => `<i class="${i < passed ? 'on' : inYear && i === passed ? 'cur' : ''}" title="Week ${i + 1}"></i>`).join('');
  const left = Math.ceil((start - t0) / day);
  const sub = t0 < start ? `Starts in ${left} day${left === 1 ? '' : 's'}` : `Week ${Math.min(52, passed + 1)} of 52 · ${Math.round(Math.min(1, (t0 - start) / (end - start)) * 100)}% of the year`;
  return `<section class="f27-yw" aria-label="${y} in weeks"><div class="f27-yh"><b>${y} in weeks</b><span>${sub}</span></div><div class="f27-g52">${cells}</div></section>`;
};

// ----- cards per mode: each reads real Hub data; a null value is shown as "not logged" -----
const f27Sched = (t, n = 4) => { const L = (dpItems(t) || []).slice(0, n); return L.length ? `<ul class="f27-l">${L.map((x) => `<li><span>${f27Hm(x.st)}</span><b class="${x.done ? 'dn' : ''}">${esc(x.title)}</b></li>`).join('')}</ul>` : f27Empty('Nothing on the calendar yet.'); };
const f27Top3 = (t) => { const L = (dpItems(t) || []).filter((x) => !x.done).slice(0, 3); return L.length ? `<ol class="f27-l num">${L.map((x) => `<li><b>${esc(x.title)}</b><small>${f27Hm(x.st)}</small></li>`).join('')}</ol>` : f27Empty('Nothing set for today yet.'); };
const f27Meals = (t) => { const D = dayDoc(t) || {}; const k = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner']]; return k.map(([x, l]) => `<span class="f27-pill ${(D[x] || []).length ? 'on' : ''}">${l}${(D[x] || []).length ? ' ✓' : ''}</span>`).join(''); };
const f27Habits = (t) => { const L = hbDoc().list || []; if (!L.length) return null; return { done: L.filter((h) => deDone(h, t)).length, total: L.length }; };
const f27Shots = (t) => { const W = shWeek(t), g = shDoc().goal; return { makes: W.makes, shots: W.shots, goal: g }; };
const f27Due = (t, days = 7) => { const L = (doc('life-school')?.items || []).filter((x) => !x.done && x.due && x.due >= t && x.due <= shiftIso(t, days)).sort((a, b) => a.due.localeCompare(b.due)); return L; };
const f27Mode = {
  morning(t) { const S = sc_hours(t), sc = sc_score(t); return [
    f27Card('Sleep', S == null ? f27Empty('Not logged yet. Check in on Recovery.') : `<div class="f27-big">${sc_dur(S)}</div><p class="f27-s">${sc != null ? `Score ${sc}` : 'Score not ready'}</p>`, f27Btn('Recovery', 'data-h3go="rplan"')),
    f27Card('Top 3 for today', f27Top3(t)),
    f27Card('Today', f27Sched(t)),
    f27Card('Breakfast', `<div class="f27-pills">${f27Meals(t)}</div>`, f27Go('Log breakfast in MacroLens', 'macrolens.html')) ]; },
  school(t) { const D = f27Due(t, 7), ex = D.filter((x) => x.type === 'exam' || x.type === 'quiz')[0]; return [
    f27Card('Due this week', D.length ? `<ul class="f27-l">${D.slice(0, 5).map((x) => `<li><span>${fmtD(x.due)}</span><b>${esc(x.title)}</b></li>`).join('')}</ul>` : f27Empty('Nothing due in the next 7 days.')),
    f27Card('Next test', ex ? `<div class="f27-big">${fmtD(ex.due)}</div><p class="f27-s">${esc(ex.title)}</p>` : f27Empty('No test or quiz on the list.')),
    f27Card('Study timer', f27Empty('Start a timed study block.'), f27Btn('Open the timer', 'data-h3go="tdash"')),
    f27Card('Student Lens', f27Empty('Classes, grades and assignments.'), f27Go('Open Student Lens', 'student.html')) ]; },
  training(t) { const W = f27Shots(t), R = rb_recOf(t), rv = R == null ? null : typeof R === 'number' ? R : R.score ?? null; return [
    f27Card("Today's workout", f27Sched(t, 3), f27Btn('Open workouts', 'data-h3go="workouts"')),
    f27Card('Shooting goal', W.goal ? `<div class="f27-big">${W.makes}<small> / ${W.goal} made</small></div><p class="f27-s">${W.shots} shots this week</p>` : `<div class="f27-big">${W.makes || '—'}</div><p class="f27-s">made this week</p>`),
    f27Card('Recovery', rv == null ? f27Empty('Not checked in yet today.') : `<div class="f27-big">${Math.round(rv)}</div><p class="f27-s">readiness</p>`, f27Btn('Open recovery', 'data-h3go="rplan"')),
    f27Card('Basketball', f27Empty('Your Basketball work is on the Hoops widget and in Training.'), f27Go('Training Center', 'btc.html')) ]; },
  evening(t) { const H = f27Habits(t); return [
    f27Card('Food log', `<div class="f27-pills">${f27Meals(t)}</div>`, f27Go('Finish in MacroLens', 'macrolens.html')),
    f27Card('Homework', (() => { const D = f27Due(t, 1); return D.length ? `<ul class="f27-l">${D.map((x) => `<li><b>${esc(x.title)}</b></li>`).join('')}</ul>` : f27Empty('Nothing due tomorrow.'); })(), f27Go('Student Lens', 'student.html')),
    f27Card('Habit check-offs', H ? `<div class="f27-big">${H.done}<small> / ${H.total}</small></div>` : f27Empty('No habits set up yet.'), f27Btn('Check off habits', 'data-h3go="habits"')) ]; },
  winddown(t) { const T = sc_tonight(t), tm = shiftIso(t, 1); return [
    f27Card('Lights out', `<div class="f27-big">${sc_clk(T.lights)}</div><p class="f27-s">Sleep target</p>`, f27Btn('Sleep coach', 'data-h3go="sleep"')),
    f27Card("Tomorrow's top 3", (() => { const L = (dpItems(tm) || []).slice(0, 3); return L.length ? `<ol class="f27-l num">${L.map((x) => `<li><b>${esc(x.title)}</b><small>${f27Hm(x.st)}</small></li>`).join('')}</ol>` : f27Empty('Nothing planned for tomorrow yet.'); })()),
    f27Card('Quick journal', f27Empty('Write one line about today.'), f27Btn('Open journal', 'data-h3go="y365j"')) ]; },
};

// ----- the Flow home -----
const f27Css = () => { if (document.getElementById('f27-css')) return; const s = document.createElement('style'); s.id = 'f27-css'; s.textContent = `
.f27{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;width:100%;max-width:760px;margin:0 auto;padding:4px 0 120px;color:var(--fg);box-sizing:border-box}
.f27>*{min-width:0;max-width:100%}
.f27 *{box-sizing:border-box}
.f27-top{display:flex;flex-direction:column;gap:6px;padding:6px 2px 0}
.f27-k{margin:0;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.f27-top h1{margin:0;font-size:28px;line-height:1.15;font-weight:600}
.f27-top p{margin:0;color:var(--muted);font-size:14px}
.f27-chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin-top:6px}
.f27-chips::-webkit-scrollbar{display:none}
.f27-chip{flex:none}
.f27-chip{border:1px solid var(--line);background:transparent;color:var(--muted);border-radius:99px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer;min-height:32px}
.f27-chip.on{background:var(--accent-soft);color:var(--fg);border-color:var(--accent)}
.f27-cards{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0}
@media (min-width:600px){.f27-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
.f27-c{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:6px;min-width:0}
.f27-c h3{margin:0;font-size:13px;font-weight:600;color:var(--muted);letter-spacing:.02em}
.f27-big{font-size:24px;font-weight:600;line-height:1.1;font-variant-numeric:tabular-nums}
.f27-big small{font-size:15px;color:var(--muted);font-weight:500}
.f27-s{margin:0;color:var(--muted);font-size:13px}
.f27-e{margin:0;color:var(--muted);font-size:14px;line-height:1.4}
.f27-l{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.f27-l li{display:flex;gap:10px;align-items:baseline;min-width:0;font-size:14px}
.f27-l li span{color:var(--muted);font-variant-numeric:tabular-nums;min-width:70px;flex:none;font-size:13px}
.f27-l li b{font-weight:500;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.f27-l li b.dn{text-decoration:line-through;color:var(--muted)}
.f27-l.num{padding-left:0;counter-reset:n}
.f27-l.num li{display:flex;flex-direction:column;gap:0}
.f27-l.num li small{color:var(--muted);font-size:12px}
.f27-pills{display:flex;gap:6px;flex-wrap:wrap}
.f27-pill{border:1px solid var(--line);border-radius:99px;padding:4px 10px;font-size:13px;color:var(--muted)}
.f27-pill.on{color:var(--fg);border-color:var(--accent)}
.f27-b{align-self:flex-start;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);border-radius:12px;padding:9px 14px;font:inherit;font-size:14px;cursor:pointer;min-height:36px;text-decoration:none;display:inline-flex;align-items:center}
.f27-b.pri{background:var(--accent);color:#1b1708;border-color:var(--accent)}
.f27-apps{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0}
.f27-apps::-webkit-scrollbar{display:none}
.f27-apps .f27-b{flex:0 1 auto;border-radius:99px;padding:8px 14px;font-size:13px;min-height:34px}
.f27-yw{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:10px 12px;display:grid;gap:8px}
.f27-yh{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:14px}
.f27-yh span{color:var(--muted);font-size:13px}
.f27-g52{display:grid;grid-template-columns:repeat(26,1fr);gap:3px}
.f27-g52 i{display:block;aspect-ratio:1;border-radius:4px;background:var(--line)}
.f27-g52 i.on{background:var(--accent)}
.f27-g52 i.cur{outline:2px solid var(--accent);outline-offset:1px}
.f27-foot{display:flex;gap:8px;flex-wrap:wrap;justify-content:space-between;align-items:center}
.f27-edit{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:16px;display:grid;gap:10px}
.f27-edit label{display:grid;gap:4px;font-size:13px;color:var(--muted)}
.f27-edit input{font:inherit;font-size:15px;padding:9px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);min-width:0;width:100%}
.f27-computer{max-width:1120px}
.f27-computer .f27-cards{grid-template-columns:repeat(3,minmax(0,1fr))}
.f27-c{min-width:0;overflow-wrap:anywhere}
.f27-g52{min-width:0}
.f27-computer .f27-apps{flex-wrap:wrap;overflow:visible}
.f27-why{margin:0;color:var(--muted);font-size:12px;line-height:1.4}
.f27-allbar{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 2px}
`; document.head.appendChild(s); };

const f27Head = (mode, t) => { const m = F27_MODES.find((x) => x[0] === mode) || F27_MODES[0], now = new Date();
  const hr = now.getHours(), greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
  return `<header class="f27-top"><p class="f27-k">${now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</p><h1>${mode === 'winddown' ? 'Wind down' : m[1]}</h1><p>${greet}. ${m[1]} starts at ${f27Hm(f27Mins(f27Start(mode)))}</p>
  <div class="f27-chips" role="tablist" aria-label="Mode">${F27_MODES.map(([id, name]) => `<button type="button" class="f27-chip ${id === mode ? 'on' : ''}" data-f27mode="${id}" aria-selected="${id === mode}">${name}</button>`).join('')}</div></header>`; };

const f27Apps = (cfg) => `<p class="f27-why">MacroLens: log food · Training Center: plan practice · Week calendar: see your days · Widgets: put them on your home screen</p><section class="f27-apps" aria-label="Apps for this mode">
  ${f27Go('MacroLens', 'macrolens.html')}${f27Go('Training Center', 'btc.html')}
  ${cfg.links.spanish ? `<a class="f27-b" href="${esc(cfg.links.spanish)}" target="_top">Spanish app</a>` : f27Btn('Add Spanish link', 'data-f27edit="1"')}${f27Btn('Week calendar', 'data-h3go="wcal"')}${f27Btn('Widgets', 'data-h3go="widget"')}</section>`;

const f27Edit = (cfg) => `<section class="f27-edit"><b>Mode start times</b>
  ${F27_MODES.map(([id, name]) => `<label>${name}<input type="time" data-f27t="${id}" value="${f27Start(id)}"></label>`).join('')}
  <label>Spanish app link (Charla, from your Claude account)<input type="url" data-f27spanish value="${esc(cfg.links.spanish || '')}" placeholder="https://…"></label>
  <div class="f27-foot"><button type="button" class="f27-b pri" data-f27save="1">Save</button><button type="button" class="f27-b" data-f27cancel="1">Cancel</button></div></section>`;

function f27Bind(el) {
  el.querySelectorAll('[data-f27mode]').forEach((b) => b.onclick = () => { F27.mode = b.dataset.f27mode; HUB.home(el); });
  el.querySelectorAll('[data-f27edit]').forEach((b) => b.onclick = () => { F27.edit = true; HUB.home(el); });
  el.querySelectorAll('[data-f27cancel]').forEach((b) => b.onclick = () => { F27.edit = false; HUB.home(el); });
  el.querySelectorAll('[data-f27save]').forEach((b) => b.onclick = () => { const C = f27Cfg(); el.querySelectorAll('[data-f27t]').forEach((i) => { if (i.value) C.starts[i.dataset.f27t] = i.value; }); const sp = el.querySelector('[data-f27spanish]'); C.links.spanish = sp && /^https:\/\//.test(sp.value.trim()) ? sp.value.trim() : ''; persist('hub-flow'); F27.edit = false; HUB.home(el); });
  el.querySelectorAll('[data-f27all]').forEach((b) => b.onclick = () => { F27.all = true; HUB.home(el); });
  el.querySelectorAll('[data-f27dev]').forEach((b) => b.onclick = () => { try { localStorage.setItem(F27_DEV_KEY, b.dataset.f27dev); } catch {} HUB.home(el); });
  el.querySelectorAll('[data-f27back]').forEach((b) => b.onclick = () => { F27.all = false; HUB.home(el); });
  el.querySelectorAll('[data-f27hub]').forEach((b) => b.onclick = () => { f27SetView('hub'); HUB.home(el); });
}

const f27View = () => { try { return localStorage.getItem('hub-view') === 'flow' ? 'flow' : 'hub'; } catch { return 'hub'; } };
const f27SetView = (v) => { try { localStorage.setItem('hub-view', v); } catch {} };
// The bright Hub home stays the default; the flow view is one tap away.
const f27HubTop = (el) => {
  const n = hubSafe(() => (typeof wcEvents === 'function' ? wcEvents(todayIso()).length : 0), 0);
  const watched = !!((doc('hub-film') || { days: {} }).days || {})[todayIso()];
  const bar = `<div class="f27-allbar" style="margin:4px 0 10px"><button type="button" class="f27-b pri" data-f27flow="1">Flow view</button><button type="button" class="f27-b" data-f27film="${watched ? 'no' : 'yes'}">Watched college basketball today: ${watched ? 'Yes' : 'No'}</button><button type="button" class="f27-b" data-f27cal="1">Week calendar · ${n} today</button><button type="button" class="f27-b" data-h2open="1">New home (preview)</button></div>`;
  el.insertAdjacentHTML('afterbegin', bar);
  el.querySelectorAll('[data-f27flow]').forEach((b) => b.onclick = () => { f27SetView('flow'); F27.all = false; HUB.home(el); });
  el.querySelectorAll('[data-f27cal]').forEach((b) => b.onclick = () => { go('hub', 'wcal'); });
  el.querySelectorAll('[data-f27film]').forEach((b) => b.onclick = () => { const D = doc('hub-film') || (cache['hub-film'] = { v: 1, days: {} }); D.days = { ...(D.days || {}), [todayIso()]: b.dataset.f27film === 'yes' }; persist('hub-film'); HUB.home(el); });
  el.querySelectorAll('[data-h2open]').forEach((b) => b.onclick = () => { go('hub', 'home2'); });
};
const f27Home = (el) => {
  f27Css();
  if (f27View() === 'hub') { HUB.allTools(el); f27HubTop(el); return; }
  if (F27.all) { HUB.allTools(el); el.insertAdjacentHTML('afterbegin', `<div class="f27-allbar"><button type="button" class="f27-b pri" data-f27back="1">← Flow home</button><span class="f27-s">Every tab and card is here.</span></div>`); f27Bind(el); return; }
  const t = todayIso(), mode = F27.mode || f27ModeNow(), cfg = f27Cfg();
  const cards = (hubSafe(() => f27Mode[mode](t), []) || []).join('');
  const sunday = new Date().getDay() === 0 ? `<section class="f27-c"><h3>Sunday letter</h3><p class="f27-s">Your weekly note is ready to write.</p>${f27Btn('Write the letter', 'data-h3go="letter"')}</section>` : '';
  const dev = f27Device();
  el.innerHTML = `<div class="f27 ${dev === 'computer' ? 'f27-computer' : ''}">${f27Head(mode, t)}<div class="f27-chips" aria-label="Layout"><button type="button" class="f27-chip" data-f27dev="${dev === 'phone' ? 'computer' : 'phone'}">${dev === 'phone' ? 'Switch to computer layout' : 'Switch to phone layout'}</button></div>${F27.edit ? f27Edit(cfg) : ''}
    <div class="f27-cards">${cards}${sunday}</div>
    <p class="f27-why"><button type="button" class="f27-b" data-f27hub="1">Back to the Hub home</button></p>
    ${f27Apps(cfg)}${f27Year(2027)}
    <div class="f27-foot"><button type="button" class="f27-b" data-f27edit="1">Edit times</button><button type="button" class="f27-b" data-f27all="1">All tools</button></div></div>`;
  f27Bind(el);
};

// Keep the existing home (every card and override so far) as "All tools"; the new Flow home replaces the default view.
HUB.allTools = HUB.home;
HUB.home = f27Home;
// Nav: the Hub's Overview tab still goes to the Flow home.
