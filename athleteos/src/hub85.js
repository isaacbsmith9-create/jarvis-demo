// ===== hub85: every app = Overview (most important data) + 3–4 category boxes → sub-boxes → pages; hands-free Drive mode =====
// A node is { id, n: name, ic: icon key, k: [page ids or nodes], s: (D) => short stat }. Pages not listed fall into "More".
// Why to tap each tile: one line that says what is inside it and what you get from it.
const GT_WHY = {
  rec: 'Your recovery score and what to do today',
  brain: 'Notes and ideas you saved, and what you can do with them',
  cls: 'Your classes, grades and due work',
  coach: 'Ask the AI coach what to do next',
  day: 'Everything planned for today in one place',
  disc: 'Your daily habits and how many you finished',
  games: 'Games you played and how they went',
  goals: 'Your goals and the steps toward them',
  hist: 'Past logs you can look back through',
  ins: 'Patterns the Hub found in your data',
  iq: 'Basketball IQ drills and reps',
  lifting: 'Your lifts, sets and weights',
  load: 'How much training you have done lately',
  miss: 'Missions you are working on',
  money: 'Income and spending in one view',
  more: 'Everything else that does not fit above',
  pat: 'Repeating patterns across your days',
  plan: 'Your planned blocks for the week',
  plyos: 'Plyometric work for jumping and speed',
  proj: 'Projects you are moving forward',
  sched: 'Your schedule, hour by hour',
  skills: 'Skills you are building and how far along they are',
  todo: 'Tasks still to do',
  train: 'Workouts you log, and the shooting numbers',
  uni: 'Lessons and courses you are working through',
  wk: 'Your weekly and monthly review',
  year: 'Your year, from the journal and logs',
  train: 'Workouts you log, and the shooting numbers',
  food: 'What you ate and what is left for the day',
  sleep: 'Last night, and the time to go to bed tonight',
  rplan: 'When to sleep so you wake up rested',
  rsleep: 'Hours and quality of your sleep',
  rstrain: 'How hard your training load has been this week',
  rjournal: 'A short note on how you feel',
  rtrend: 'Whether recovery is going up or down',
  mobility: 'Short mobility routine to keep you loose',
  energy: 'Three quick energy check-ins a day',
  growth: 'Height, weight and other measurements over time',
  fuelperf: 'Which foods seem to help or hurt your training',
  big3: 'Your three must-do items this week',
  board: 'Drag your week into shape',
  report: 'Your grades and week in one place',
};
const GR_TREE = {
  gbb: [{ id: 'train', n: 'Training', ic: 'shooting', k: ['shoot', 'bdc', 'frbtc'], s: (D) => `${D.big} ${D.unit}` },
    { id: 'games', n: 'Games', ic: 'btc', k: ['gameday', 'game', 'gamelab', 'season'], s: (D) => (D.tiles[0][1] === '—' ? 'No games logged yet' : `Record ${D.tiles[0][1]}`) },
    { id: 'iq', n: 'Basketball IQ', ic: 'iq', k: ['iqhub', 'friq'], s: (D) => `${D.tiles[2][1]} IQ reps this week` }],
  gbody: [{ id: 'rec', n: 'Recovery', ic: 'recovery', k: ['recov', 'rsleep', 'rplan', 'rstrain', 'rjournal', 'rtrend', 'frrecovery'], s: (D) => (D.big === '—' ? 'Check in to see recovery' : `${D.big} recovery today`) },
    { id: 'train', n: 'Training', ic: 'athlete', k: ['workouts', 'lift', 'whistory', 'body', 'records', 'frathlete'], s: (D) => `${D.tiles[3][1]} training days this week` },
    { id: 'food', n: 'Food', ic: 'fuel', k: ['fuel', 'fuelweek', 'fuelplan', 'frmacro'], s: (D) => (D.tiles[2][1] === '—' ? 'Log a meal' : `${D.tiles[2][1]} kcal left today`) }],
  gschool: [{ id: 'cls', n: 'School', ic: 'student', k: ['frstudent', 'college'], s: () => 'Classes, grades, college' },
    { id: 'uni', n: 'University', ic: 'iq', k: ['univ', 'lpath', 'kreview', 'kstats'], s: (D) => `${D.tiles[1][1]} lessons in 30 days` },
    { id: 'brain', n: 'Second Brain', ic: 'brain', k: ['brain', 'blib', 'bask', 'bstat', 'notes', 'know', 'mlearn'], s: () => { const n = hubSafe(() => (doc('hub-brain')?.items || []).length, 0) + hubSafe(() => (ntDoc().list || []).length, 0); return n ? `${n} notes saved` : 'Capture your first note'; } }],
  glife: [{ id: 'day', n: 'Today', ic: 'today', k: ['today', 'nightly', 'routines', 'life'], s: (D) => (D.big === '—' ? 'Pick your 3 things' : `${D.big} of your 3 things`) },
    { id: 'plan', n: 'Plan', ic: 'calendar', k: [{ id: 'sched', n: 'Schedule', ic: 'calendar', k: ['planner', 'calendar', 'weekplan', 'week', 'frlife'] }, { id: 'todo', n: 'Tasks', ic: 'tasks', k: ['tasks', 'inbox', 'command', 'decide'] }], s: (D) => `${D.tiles[0][1]} tasks due` },
    { id: 'time', n: 'Time & focus', ic: 'mind', k: ['tdash', 'tanal', 'time', 'mfocus', 'mindos', 'mlab', 'mset'], s: (D) => (D.tiles[1][1] === '—' ? 'Start a timer' : `${D.tiles[1][1]} tracked today`) },
    { id: 'year', n: 'Journal & 365', ic: 'y365', k: ['y365', 'y365j', 'y365s', 'y365t', 'y365r', 'mref'], s: () => 'Your year, one day at a time' }],
  ggrow: [{ id: 'disc', n: 'Discipline', ic: 'goals', k: ['discipline', 'habits'], s: (D) => `${D.big} habits today` },
    { id: 'miss', n: 'Missions', ic: 'mission', k: ['mcdash', 'mclib', 'road', 'mcach'], s: (D) => `${D.tiles[1][1]} active · ${D.tiles[0][1]}` },
    { id: 'goals', n: 'Pillars & goals', ic: 'goals', k: ['growth', 'gassess', 'goals'], s: () => 'Discipline · knowledge · confidence · goals' },
    { id: 'ins', n: 'Insights', ic: 'intel', k: [{ id: 'wk', n: 'Weekly & monthly', ic: 'review', k: ['scorecard', 'review', 'report'] }, { id: 'pat', n: 'Patterns', ic: 'intel', k: ['lifeint', 'xapp', 'insights', 'lifeintel', 'graphs'] }, { id: 'hist', n: 'History', ic: 'calendar', k: ['history', 'timeline', 'lifeline'] }], s: (D) => (D.tiles[3][1] === '—' ? 'Life Scorecard every Sunday' : `Scorecard ${D.tiles[3][1]} last week`) }],
  gmoney: [{ id: 'money', n: 'Money', ic: 'money', k: ['money', 'moneyinc', 'moneyspend', 'moneygoals'], s: (D) => (D.big === '—' ? 'Log income or spending' : `${D.big} ${D.unit}`) },
    { id: 'proj', n: 'Projects', ic: 'projects', k: ['projects', 'mission', 'mcp', 'jprojects', 'plan'], s: (D) => `${D.tiles[2][1]} active projects` },
    { id: 'skills', n: 'Skills & people', ic: 'people', k: ['skills', 'ops', 'people'], s: () => 'Skills, ops and your network' }],
};
const GT_LBL = { shoot: 'Shooting log', bdc: 'Development Center', frbtc: 'Training Center', gameday: 'Game Day', game: 'Next game', gamelab: 'Games', season: 'Season', iqhub: 'IQ reps', friq: 'IQ Lab',
  recov: 'Recovery', rsleep: 'Sleep', rplan: 'Sleep plan', rstrain: 'Strain', rjournal: 'Journal', rtrend: 'Recovery trends', frrecovery: 'Recovery Lens', workouts: 'Workouts', lift: 'Strength', whistory: 'History', body: 'Body', records: 'Records', frathlete: 'Athlete OS', fuel: 'Food today', fuelweek: 'Food trends', fuelplan: 'Game fuel', frmacro: 'MacroLens',
  frstudent: 'Classes & grades', college: 'College', univ: 'Courses', lpath: 'Learning paths', kreview: 'Review cards', kstats: 'Retention', brain: 'Capture', blib: 'Brain library', bask: 'Ask your notes', bstat: 'Brain stats', notes: 'Notes', know: 'Knowledge library', mlearn: 'Flashcards',
  today: 'Today', nightly: 'Nightly check-in', routines: 'Routines', life: 'Life overview', planner: 'Day planner', calendar: 'Calendar', weekplan: 'Plan the week', week: 'Week', frlife: 'Gameplan', tasks: 'Tasks', inbox: 'Inbox', command: 'Deadlines', decide: 'Decisions',
  tdash: 'Time today', tanal: 'Time analytics', time: 'Forecast', mfocus: 'Focus', mindos: 'Mind', mlab: 'Mind lab', mset: 'Mindset', y365: 'Year', y365j: 'Journal', y365s: 'Life stats', y365t: 'Timeline', y365r: 'Reports', mref: 'Reflect',
  discipline: 'Discipline Engine', habits: 'Habits', mcdash: 'Mission Control', mclib: 'Challenges', road: '90-day roadmap', mcach: 'Achievements', growth: 'Four pillars', gassess: 'Monthly assessment', goals: 'Goals',
  scorecard: 'Life Scorecard', review: 'Weekly review', report: 'Monthly report', lifeint: 'Life Intelligence', xapp: 'Connections', insights: 'Insights', lifeintel: 'Patterns', graphs: 'Charts', history: 'History', timeline: 'Timeline', lifeline: 'Life timeline',
  money: 'Money', moneyinc: 'Income', moneyspend: 'Spending', moneygoals: 'Money goals', projects: 'Projects', mission: 'Ambitions', mcp: 'Project', jprojects: 'Workspaces', plan: 'Plan space', skills: 'Skills', ops: 'Ops', people: 'Network' };
const gt_lbl = (p) => GT_LBL[p] || HAPP_LBL[p] || hubSafe(() => nvLbl(p), p) || p;
const gt_svg = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths || APIC.home}</svg>`;
const gt_pic = (p) => gt_svg(H3_I[p] || APIC[p]);
const gt_nic = (n) => hubSafe(() => apIco(n.ic), '') || gt_svg(APIC[n.ic]);
// the live tree for a group: listed nodes (pages that exist) + "More" with anything unlisted
function gt_tree(gid) { const a = HubApps.get(gid); if (!a) return []; const P = new Set(a.pages.filter((p) => SUBS.hub.some((s) => s[0] === p) && p !== gid + 'd' && p !== gid + 'c')), used = new Set();
  const fix = (n) => { const k = n.k.map((x) => (typeof x === 'string' ? (P.has(x) ? (used.add(x), x) : null) : fix(x))).filter((x) => x && (typeof x === 'string' || x.k.length)); return { ...n, k }; };
  const T = (GR_TREE[gid] || []).map(fix).filter((n) => n.k.length), rest = [...P].filter((p) => !used.has(p)); if (rest.length) T.push({ id: 'more', n: 'More', ic: 'apps', k: rest, s: () => `${rest.length} more section${rest.length > 1 ? 's' : ''}` }); return T; }
const gt_pages = (n) => n.k.flatMap((x) => (typeof x === 'string' ? [x] : gt_pages(x)));
const gt_find = (gid, path) => { let L = gt_tree(gid), n = null; for (const id of path) { n = L.find((x) => typeof x !== 'string' && x.id === id); if (!n) return null; L = n.k; } return n; };
const gt_catOf = (gid, p) => gt_tree(gid).find((n) => gt_pages(n).includes(p));
let gt_path = { g: null, path: [] };

// Overview = hero + category boxes + next
gr_dash = function (el, g, D) { const T = gt_tree(g.id);
  el.innerHTML = `<section class="gr-hero" style="--c:${g.color}">${gr_ring(D.pct, g.color, D.big, D.unit)}<div class="gr-hx"><small>${esc(D.kicker)}</small><h2>${esc(D.title)}</h2><p>${esc(D.line)}</p>${D.cta ? `<button type="button" class="btn gr-cta" style="background:var(--c)!important;color:#141210!important;border:0!important" data-h3go="${D.cta[1]}">${esc(D.cta[0])}</button>` : ''}</div></section>
  <section class="gt-grid${T.length === 3 ? ' three' : ''}">${T.map((n) => { const st = hubSafe(() => n.s?.(D), '') || ''; return `<button type="button" class="gt-box" style="--c:${g.color}" data-gtgo="${g.id}|${n.id}"><span class="gt-ic">${gt_nic(n)}</span><b>${esc(n.n)}</b><i class="gt-why">${esc(GT_WHY[n.id] || '')}</i><small>${esc(String(st).replace(/^—\s*/, ''))}</small><em>${gt_pages(n).length} section${gt_pages(n).length > 1 ? 's' : ''} →</em></button>`; }).join('')}</section>
  ${D.next ? `<button type="button" class="gr-next" style="--c:${g.color}" data-h3go="${D.next[2]}"><small>Next</small><b>${esc(D.next[0])}</b><span>${esc(D.next[1])}</span><em>→</em></button>` : ''}`; };
// category page: breadcrumb + boxes (sub-categories or pages)
function gt_cat(el, g) { if (gt_path.g !== g.id || !gt_find(g.id, gt_path.path)) gt_path = { g: g.id, path: [gt_tree(g.id)[0]?.id].filter(Boolean) }; const n = gt_find(g.id, gt_path.path); if (!n) return gr_dash(el, g, GR_D[g.id]());
  const crumbs = [[g.name, ''], ...gt_path.path.map((id, i) => [gt_find(g.id, gt_path.path.slice(0, i + 1)).n, gt_path.path.slice(0, i + 1).join('/')])];
  el.innerHTML = `<nav class="gt-crumb" style="--c:${g.color}">${crumbs.map(([t, p], i) => (i < crumbs.length - 1 ? `<button type="button" data-gtcrumb="${g.id}|${p}">${esc(t)}</button><span>›</span>` : `<b>${esc(t)}</b>`)).join('')}</nav>
  <section class="gt-head" style="--c:${g.color}"><span class="gt-ic big">${gt_nic(n)}</span><div><h2>${esc(n.n)}</h2><p>${gt_pages(n).length} section${gt_pages(n).length > 1 ? 's' : ''}</p></div></section>
  <section class="gt-list">${n.k.map((x) => (typeof x === 'string' ? `<button type="button" class="gt-item" style="--c:${g.color}" data-h3go="${x}"><span class="gt-ic">${gt_pic(x)}</span><b>${esc(gt_lbl(x))}</b><em>›</em></button>` : `<button type="button" class="gt-item sub" style="--c:${g.color}" data-gtgo="${g.id}|${[...gt_path.path, x.id].join('/')}"><span class="gt-ic">${gt_nic(x)}</span><b>${esc(x.n)}</b><small>${x.k.length} sections</small><em>›</em></button>`)).join('')}</section>`; }
for (const g of GR_DEF) { const k = g.id + 'c'; SUBS.hub.push([k, g.name]); H3_I[k] = APIC[g.icon] || APIC.home; HAPP_LBL[k] = 'Category'; HUB[k] = (el) => gt_cat(el, g); const a = HubApps.get(g.id); if (a && !a.pages.includes(k)) a.pages.push(k); }
hubSafe(hubSyncApps);
document.addEventListener('click', (e) => { const b = e.target.closest('[data-gtgo],[data-gtcrumb]'); if (!b) return; e.preventDefault(); const [gid, p] = (b.dataset.gtgo || b.dataset.gtcrumb).split('|');
  if (b.dataset.gtcrumb != null && !p) return go('hub', gid + 'd'); gt_path = { g: gid, path: p.split('/') }; happOn = gid; go('hub', gid + 'c'); window.scrollTo(0, 0); });
// header tabs: Overview + the categories (the open one lights up), replacing the long tab row
{ const _r = render; render = function () { _r(); if (window.APP_MODE !== 'hub') return; hubSafe(() => { const a = HubApps.get(happOn); if (!a || !GR_TREE[a.id]) return; const nav = document.querySelector('#view-hub #vbody > .ap-h .ap-tabs'); if (!nav) return; const cur = h3Active();
  const catOn = cur === a.id + 'c' ? gt_path.path[0] : gt_catOf(a.id, cur)?.id;
  nav.innerHTML = `<button type="button" class="${cur === a.id + 'd' ? 'on' : ''}" data-h3go="${a.id}d">Overview</button>` + gt_tree(a.id).map((n) => `<button type="button" class="${n.id === catOn && cur !== a.id + 'd' ? 'on' : ''}" data-gtgo="${a.id}|${n.id}">${esc(n.n)}</button>`).join('');
  // on a page: a slim breadcrumb back to its category
  const vb = document.querySelector('#view-hub #vbody'), cat = gt_catOf(a.id, cur); if (cat && vb && !vb.querySelector('.gt-crumb')) vb.querySelector('.ap-h')?.insertAdjacentHTML('afterend', `<nav class="gt-crumb slim" style="--c:${a.color}"><button type="button" data-h3go="${a.id}d">${esc(a.name)}</button><span>›</span>${cat.n === gt_lbl(cur) ? `<b>${esc(cat.n)}</b>` : `<button type="button" data-gtgo="${a.id}|${cat.id}">${esc(cat.n)}</button><span>›</span><b>${esc(gt_lbl(cur))}</b>`}</nav>`); }); }; }

// ---------- Drive mode: a hands-free conversation with JARVIS or any Director ----------
let dm = { on: false, who: 'jarvis', st: 'idle', live: '', reply: '', q: '', idle: 0, lock: null, hist: [] };
const dm_dirs = () => (hubSafe(() => Ecosystem.dirx.live(), []) || []).filter((d) => d.status !== 'paused' && d.status !== 'archived');
const dm_name = () => (dm.who === 'jarvis' ? 'JARVIS' : dm_dirs().find((d) => d.id === dm.who)?.name || 'JARVIS');
function dm_draw() { let el = document.getElementById('dm'); if (!dm.on) { el?.remove(); return; } if (!el) { el = document.createElement('div'); el.id = 'dm'; document.body.appendChild(el); }
  const D = dm_dirs(), lbl = { idle: vxCan().listen ? 'Tap the orb to talk' : 'Type or use the keyboard mic', listening: 'Listening…', thinking: 'Thinking…', speaking: 'Talking…' }[dm.st];
  el.innerHTML = `<div class="dm-in"><div class="dm-top"><select id="dm-who" aria-label="Talk to"><option value="jarvis"${dm.who === 'jarvis' ? ' selected' : ''}>JARVIS</option>${D.map((d) => `<option value="${esc(d.id)}"${dm.who === d.id ? ' selected' : ''}>${esc(d.name)}</option>`).join('')}</select><button type="button" class="dm-x" data-dm="end">End</button></div>
    <button type="button" class="dm-orb ${dm.st}" data-dm="${dm.st === 'listening' ? 'stop' : 'talk'}" aria-label="${lbl}"><i></i><i></i></button>
    <p class="dm-st">${lbl}</p><p class="dm-live">${esc(dm.st === 'listening' ? dm.live : dm.q)}</p>${dm.reply ? `<p class="dm-rep">${esc(dm.reply)}</p>` : ''}
    <p class="dm-tip">Talking to <b>${esc(dm_name())}</b>. Say “switch to the Strength Director” or “talk to JARVIS” to change, and “end drive mode” to stop. Keep your eyes on the road: everything is spoken, so you never need to look at the screen.</p>
    ${vxCan().listen ? '' : '<p class="dm-warn">Hands-free listening isn’t available in the Claude phone app yet (it works in Chrome or Edge on a computer and the Claude desktop app). Tap the box and use your keyboard’s 🎤: answers are still spoken out loud. Only do this when you’re parked.</p><form id="dm-f"><input id="dm-q" placeholder="Tap, then use the keyboard 🎤" autocomplete="off" enterkeyhint="send"><button class="btn sm">Send</button></form>'}</div>`; }
function dm_speak(t, then) { dm.reply = t; dm.st = 'speaking'; dm_draw(); if (!vxCan().speak) { dm.st = 'idle'; dm_draw(); return setTimeout(() => then?.(), 400); }
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(t).replace(/[*#_`•]/g, '').slice(0, 1200)); u.rate = 1.02; u.onend = () => { if (dm.on) then?.(); }; u.onerror = () => { if (dm.on) then?.(); }; speechSynthesis.speak(u); } catch { then?.(); } }
function dm_listen() { if (!dm.on || dm.st === 'listening') return; if (!vxCan().listen) { dm.st = 'idle'; return dm_draw(); } dm.live = ''; dm.st = 'listening'; dm_draw(); try { speechSynthesis.cancel(); } catch {}
  vxListen((t, fin) => { dm.live = t; const el = document.querySelector('#dm .dm-live'); if (el) el.textContent = t; if (fin && t.trim()) { dm.st = 'thinking'; hubSafe(() => vxListen()); dm_got(t); } },
    () => { if (!dm.on || dm.st !== 'listening') return; if (dm.live.trim()) { dm.st = 'thinking'; return dm_got(dm.live); } dm.idle++; if (dm.idle < 3) { dm.st = 'idle'; setTimeout(dm_listen, 500); } else { dm.st = 'idle'; dm.idle = 0; dm_draw(); } }); setTimeout(() => { if (dm.on && dm.st === 'listening' && !vxOn) { dm.st = 'idle'; dm_draw(); } }, 1800); }
async function dm_got(raw) { const q = String(raw || '').trim(); dm.idle = 0; dm.q = q; dm.st = 'thinking'; dm_draw(); if (!q) return dm_listen();
  if (/^(stop|end|exit|quit|goodbye|bye)\b.*|end drive mode|stop drive mode/i.test(q)) { dm_speak('Drive mode off. Drive safe.', () => dm_end()); return; }
  const sw = q.match(/\b(?:switch to|talk to|let me talk to|put me through to|get me)\s+(?:the\s+|my\s+)?(.+?)\s*\.?$/i);
  if (sw) { const w = sw[1].toLowerCase().replace(/\s*director$/, ''); if (/^jarvis/.test(w)) { dm.who = 'jarvis'; return dm_speak('JARVIS here. Go ahead.', dm_listen); }
    const d = dm_dirs().find((x) => x.name.toLowerCase().includes(w) || w.split(/\s+/).some((y) => y.length > 3 && x.name.toLowerCase().includes(y))); if (d) { dm.who = d.id; return dm_speak(`${d.name} here. What's on your mind?`, dm_listen); } }
  let reply = ''; try { reply = dm.who === 'jarvis' ? await dm_jarvis(q) : await Ecosystem.dirx.talk(dm.who, q); } catch (e) { reply = hubSafe(() => aiError(e), '') || 'I couldn’t answer that one. Try again.'; }
  reply = String(reply || 'I don’t have an answer for that.').replace(/\*\*|__|[`#]/g, '').replace(/^\s*[-•*]\s+/gm, '').replace(/\s*\n+\s*/g, ' ').trim();
  dm.hist = [{ who: dm_name(), q, a: reply, at: Date.now() }, ...dm.hist].slice(0, 20); dm_speak(reply, dm_listen); }
async function dm_jarvis(q) { const t = q.replace(/^(?:hey |ok |okay )?jarvis[,:]?\s*/i, '');
  for (const [re, fn] of VJ_INTENTS) { const m = t.match(re); if (!m) continue; let r = null; try { r = fn(m, t); } catch { r = null; } if (!r) continue; if (r.changed) { hubSafe(() => vjRec(t, 'action', r.reply, true)); refresh(); } return r.reply + (r.nav ? ' I’ll leave that for when you’re stopped.' : ''); }
  if (!window.claude?.use) return 'Answering questions needs the Claude app. Logging commands still work.';
  const ctx = JSON.stringify(hubSafe(() => cchCtx(), {})).slice(0, 9000), H = dm.hist.slice(0, 4).reverse().map((h) => `You: ${h.q}\n${h.who}: ${h.a}`).join('\n');
  const r = await askAI(`You are JARVIS, the voice assistant in a 16-year-old basketball guard's personal Hub, talking OUT LOUD while they may be driving. 1–3 short spoken sentences, conversational, no lists or markdown, numbers in words where natural. Use only the data below; if it isn't there, say so. Never ask them to look at or tap the screen while driving.\nRecent:\n${H}\nDATA: ${ctx}\nToday: ${todayIso()}\nThey said: ${t}`);
  return String(r?.text || r || ''); }
async function dm_open(who) { dm = { ...dm, on: true, who: who || dm.who || 'jarvis', st: 'idle', reply: '', q: '', live: '' }; hubSafe(() => vjClose()); dm_draw();
  try { dm.lock = await navigator.wakeLock?.request('screen'); } catch {} dm_speak(`${dm_name()} here. I'm listening.`, dm_listen); }
function dm_end() { dm.on = false; try { speechSynthesis.cancel(); } catch {} if (vxOn) hubSafe(() => vxListen()); try { dm.lock?.release(); } catch {} dm.lock = null; dm_draw(); }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-dm]'); if (!b) return; const k = b.dataset.dm; if (k === 'open') return dm_open(b.dataset.who); if (k === 'end') { try { speechSynthesis.cancel(); } catch {} return dm_end(); } if (k === 'talk') { try { speechSynthesis.cancel(); } catch {} if (!vxCan().listen) return document.getElementById('dm-q')?.focus(); return dm_listen(); } if (k === 'stop') { if (vxOn) hubSafe(() => vxListen()); if (dm.live.trim()) dm_got(dm.live); else { dm.st = 'idle'; dm_draw(); } } });
document.addEventListener('change', (e) => { if (e.target.id !== 'dm-who') return; dm.who = e.target.value; dm_speak(`${dm_name()} here.`, dm_listen); });
document.addEventListener('submit', (e) => { if (e.target.id !== 'dm-f') return; e.preventDefault(); const i = document.getElementById('dm-q'), v = i.value.trim(); i.value = ''; i.blur(); if (v) dm_got(v); });
// entry points: JARVIS voice panel, JARVIS page, Directors HQ, Home, and by voice
{ const _d = vjDraw; vjDraw = function () { _d(); hubSafe(() => { const h = document.querySelector('#vj .vj-hd'); if (h && !h.querySelector('[data-dm]')) h.insertAdjacentHTML('beforeend', '<button type="button" class="btn sm dm-go" data-dm="open" data-who="jarvis">Drive mode</button>'); }); }; }
const dm_card = (who, title, sub) => `<section class="dm-card"><div><b>${esc(title)}</b><small>${esc(sub)}</small></div><button type="button" class="btn dm-go" data-dm="open" data-who="${esc(who)}">Start talking</button></section>`;
for (const p of ['aicoach', 'directors']) { const _p = HUB[p]; if (!_p) continue; HUB[p] = (el, ...a) => { _p(el, ...a); hubSafe(() => { const at = el.querySelector('.ap-h') || null; const html = p === 'directors' ? dm_card(dm_dirs()[0]?.id || 'jarvis', 'Talk to your Directors', 'Hands-free voice conversation. Pick any Director, switch by voice.') : dm_card('jarvis', 'Drive mode', 'Talk to JARVIS hands-free. It answers out loud and keeps listening.'); if (at) at.insertAdjacentHTML('afterend', html); else el.insertAdjacentHTML('afterbegin', html); }); }; }
hubSafe(() => { VJ_INTENTS.unshift([/\b(drive mode|driving mode|let'?s talk|conversation mode)\b/i, () => { setTimeout(() => dm_open('jarvis'), 600); return { reply: 'Starting drive mode.' }; }]); });
// Apps page: every original app by name (they live inside the 6 groups; nothing was removed)
{ const _l = HUB.applib; HUB.applib = (el) => { _l(el); hubSafe(() => { const P = HubApps.all().filter((x) => x.kind === 'part' && x.group && hubAppOn(x.group)); if (!P.length) return;
  const byG = GR_DEF.map((g) => [g, P.filter((x) => x.group === g.id)]).filter(([, L]) => L.length);
  el.querySelector('.gr-lib')?.insertAdjacentHTML('afterend', `<section class="card ga-all"><h3>All your apps</h3><p class="small muted">Everything you built is still here. Each app now lives inside one of the 6 groups above. Tap one to jump straight to it.</p>${byG.map(([g, L]) => `<div class="ga-g"><small style="color:${g.color}">${esc(g.name)}</small><div class="ga-row">${L.map((a) => `<button type="button" class="ga-a" style="--c:${a.color || g.color}" data-app-open="${a.id}"><span class="gr-ai">${apIco(a.icon)}</span><b>${esc(a.name)}</b></button>`).join('')}</div></div>`).join('')}</section>`); }); }; }
