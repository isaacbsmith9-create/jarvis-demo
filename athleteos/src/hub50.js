// ===================== JARVIS daily brief (Home) + Season dashboard (#train → Season) =====================
// Brief: rule-based from real data only (calendar/planner via dpItems, tasks via tkAll, weekly targets via weBy, food via mealCount).
// Season: JV season from aos-plan game/practice events; totals from day exercise logs (minutes, makes, sessions).
const jbHM = (m) => hubSafe(() => tdClock(m), '');
function jbBrief() { const t = todayIso(), n = nowM(), h = new Date().getHours(), its = (hubSafe(() => dpItems(t), []) || []).sort((a, b) => a.st - b.st);
  const games = its.filter((x) => /game/.test(x.type || '') && !/sit varsity/i.test(x.title)), prac = its.find((x) => /practice/.test(x.type || '') && !/leave|arrive|warm|visual/i.test(x.title)), arrive = its.find((x) => /^arrive/i.test(x.title));
  const next = its.find((x) => !x.done && x.st >= n - 5), tasks = (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done && x.due && x.due <= shiftIso(t, 2)).sort((a, b) => a.due.localeCompare(b.due));
  const T = weT() || {}, by = weBy(mondayOf(t)), dayI = daysBetween(mondayOf(t), t) + 1, behind = Object.entries(T).map(([k, v]) => ({ k, v, got: by[k] || 0, pace: v * dayI / 7 })).filter((x) => x.got < Math.floor(x.pace)).sort((a, b) => a.got / a.v - b.got / b.v);
  const today = games.length ? `🏀 <b>Game day</b>: ${esc(games[0].title)} at ${jbHM(games[0].st)}${arrive ? ` · arrive ${jbHM(arrive.st)}` : ''}` : prac ? `👥 ${esc(prac.title)} at ${jbHM(prac.st)}` : its.length ? `${its.length} things on your schedule` : 'Open day: nothing on the calendar';
  const due = (x) => (x.due < t ? 'overdue' : x.due === t ? 'due today' : x.due === shiftIso(t, 1) ? 'due tomorrow' : 'due ' + fmtD(x.due));
  const one = games.length ? `Follow the game-day plan${next ? `. Next: ${esc(next.title)} at ${jbHM(next.st)}` : ''}.` : tasks[0] ? `Finish “${esc(tasks[0].title)}” (${due(tasks[0])}).` : behind[0] ? `Get a ${esc(wlLbl(behind[0].k).toLowerCase())} session in (${behind[0].got}/${behind[0].v} this week).` : next ? `${esc(next.title)} at ${jbHM(next.st)}.` : 'You’re on track. Keep it rolling.';
  const chips = [...tasks.slice(0, 2).map((x) => `<span class="jb-c t">📚 ${esc(x.title)} · ${due(x)}</span>`), ...behind.slice(0, 3).map((x) => `<span class="jb-c">${wbIc(x.k)} ${esc(wlLbl(x.k).replace(' / speed', '').replace(' session', ''))} ${weN() ? `${x.got}/${x.v}` : `${x.got}/${x.v} min`}</span>`)];
  let night = ''; if (h >= 20) { const ex = (exList(t) || []).filter((x) => !/practice|game/.test(x.type || '')), mk = mkDay(t), meals = mealCount(t);
    night = `<div class="jb-night"><b>🌙 Tonight’s recap</b><span>${ex.length ? `🏋️ ${ex.length} workout${ex.length > 1 ? 's' : ''} · ${ex.reduce((a, x) => a + (+x.mins || 0), 0)} min` : '🏋️ No workout logged'} · ${mk ? `🎯 ${mk} makes · ` : ''}🍽️ ${meals} meal${meals === 1 ? '' : 's'} logged</span><div class="mo-acts sm"><button type="button" class="btn sm" data-wl="open">+ Log workout</button><button type="button" class="btn sm" data-h3go="plan">Plan tomorrow</button></div></div>`; }
  return `<section class="jb"><div class="jb-h"><span class="jb-av"></span><div><span class="jb-k">JARVIS · today in 10 seconds</span><p class="jb-today">${today}</p></div></div>
    <div class="jb-one"><small>THE ONE THING</small><b>${one}</b></div>
    ${chips.length ? `<div class="jb-row"><small>Behind on</small>${chips.join('')}</div>` : ''}${next && !games.length ? `<p class="jb-next">⏭️ Next up: <b>${esc(next.title)}</b> at ${jbHM(next.st)}</p>` : ''}${night}</section>`; }
{ const _h = hmHtml; hmHtml = function () { const s = _h(); return s.replace('<div class="hm-grid">', (hubSafe(jbBrief, '') || '') + '<div class="hm-grid">'); }; }

// ---------- Season dashboard ----------
function snSeason() { const P = doc('aos-plan')?.events || [], t = todayIso(), ev = P.filter((e) => e.date >= '2026-11-01' && e.date <= '2027-03-31');
  const games = ev.filter((e) => e.type === 'game' && !/sit varsity/i.test(e.title)).sort((a, b) => a.date.localeCompare(b.date)), start = [...ev.filter((e) => /practice|game/.test(e.type)).map((e) => e.date)].sort()[0] || '2026-11-01';
  const days = []; for (let d = start; d <= t; d = shiftIso(d, 1)) days.push(d);
  const own = (d) => (exList(d) || []).filter((x) => !/practice|game/.test(x.type || '')), mins = days.map((d) => (exList(d) || []).reduce((a, x) => a + (+x.mins || 0), 0));
  const weeks = []; for (let m = mondayOf(start); m <= t; m = shiftIso(m, 7)) { const ds = Array.from({ length: 7 }, (_, i) => shiftIso(m, i)).filter((d) => d >= start && d <= t); weeks.push({ m, mins: ds.reduce((a, d) => a + mins[days.indexOf(d)], 0), mk: ds.reduce((a, d) => a + mkDay(d), 0), n: ds.reduce((a, d) => a + own(d).length, 0) }); }
  let st = 0, best = 0; for (const m of mins) { st = m > 0 ? st + 1 : 0; best = Math.max(best, st); } let cur = 0; for (let i = days.length - 1; i >= 0; i--) { if (mins[i] > 0) cur++; else if (days[i] !== t) break; }
  const byT = {}; for (const d of days) for (const x of own(d)) byT[x.type] = (byT[x.type] || 0) + (+x.mins || 0);
  return { start, t, games, played: games.filter((g) => g.date < t || (g.date === t && g.end && toMinT(g.end) <= nowM())), mins: mins.reduce((a, b) => a + b, 0), makes: days.reduce((a, d) => a + mkDay(d), 0), active: mins.filter(Boolean).length, days: days.length, sess: days.reduce((a, d) => a + own(d).length, 0), weeks, best, cur, byT, bestW: [...weeks].sort((a, b) => b.mins - a.mins)[0] }; }
function snHtml() { const S = snSeason(), G = doc('aos-games')?.games || [], hrs = (m) => (m / 60).toFixed(m >= 600 ? 0 : 1), mxW = Math.max(60, ...S.weeks.map((w) => w.mins)), mxM = Math.max(50, ...S.weeks.map((w) => w.mk)), tot = Object.values(S.byT).reduce((a, b) => a + b, 0) || 1;
  const big = (v, l, c) => `<div class="sn-b" style="--c:${c}"><b>${v}</b><small>${l}</small></div>`;
  return `<section class="sn-hero"><div class="sn-top"><span class="sn-live">● SEASON</span><span>JV 2026–27 · since ${fmtD(S.start)}</span></div><h1>Your season so far</h1>
      <div class="sn-bigs">${big(`${S.played.length}<em>/${S.games.length}</em>`, 'Games played', '#e9b949')}${big(hrs(S.mins), 'Hours trained', '#3fd69b')}${big(S.makes.toLocaleString(), 'Makes logged', '#f5c95a')}${big(`${S.active}<em>/${S.days}</em>`, 'Active days', '#5b8def')}</div></section>
    <div class="sn-strip">${big(S.sess, 'Own sessions', '#3fd69b')}${big(`${S.cur}🔥`, 'Current streak', '#f08a3c')}${big(S.best, 'Best streak (days)', '#e0b44c')}${big(S.bestW?.mins ? hrs(S.bestW.mins) + 'h' : '—', S.bestW?.mins ? 'Best week · ' + fmtD(S.bestW.m) : 'Best week', '#b98aa2')}</div>
    <section class="card"><div class="st-ch"><div><h3>⏱️ Hours per week</h3><small>Everything logged, practices included</small></div></div><div class="sn-bars">${S.weeks.map((w) => `<div class="sn-c${w.m === mondayOf(S.t) ? ' on' : ''}" title="Week of ${fmtD(w.m)}: ${hrs(w.mins)} h"><small>${w.mins ? hrs(w.mins) : ''}</small><i style="height:${w.mins / mxW * 100}%"></i><em>${w.m.slice(5).replace('-', '/')}</em></div>`).join('')}</div></section>
    <section class="card"><div class="st-ch"><div><h3>🎯 Makes per week</h3><small>${S.makes ? `${S.makes} total` : 'Log makes after shooting and they show up here'}</small></div></div><div class="sn-bars gold">${S.weeks.map((w) => `<div class="sn-c${w.m === mondayOf(S.t) ? ' on' : ''}"><small>${w.mk || ''}</small><i style="height:${w.mk / mxM * 100}%"></i><em>${w.m.slice(5).replace('-', '/')}</em></div>`).join('')}</div></section>
    ${Object.keys(S.byT).length ? `<section class="card"><h3>🧩 Where your own time went</h3><div class="sn-mix">${Object.entries(S.byT).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<i style="flex:${v};background:${trTypeC(k)}" title="${esc(wlLbl(k))}: ${hrs(v)} h"></i>`).join('')}</div><div class="tp-leg">${Object.entries(S.byT).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span><i style="background:${trTypeC(k)}"></i>${esc(wlLbl(k))} ${Math.round(v / tot * 100)}%</span>`).join('')}</div></section>` : ''}
    <section class="card"><h3>🏀 Schedule</h3><ul class="sn-g">${S.games.map((g) => { const done = S.played.includes(g), r = G.find((x) => x.date === g.date); return `<li class="${done ? 'p' : g.date === S.t ? 'now' : ''}"><span class="sn-d">${fmtD(g.date)}</span><b>${esc(g.title.replace(/^JV( \+ sit varsity)?:\s*/i, ''))}</b><em>${r ? `${r.pts ?? '?'} pts${r.rating ? ` · ${r.rating}/10` : ''}` : done ? 'played' : g.start ? jbHM(toMinT(g.start)) : 'TBD'}</em></li>`; }).join('')}</ul></section>`; }
SUBS.hub.push(['season', 'Season']); HUB.season = (el) => { el.innerHTML = snHtml(); };
hubSafe(() => { const L = NV_SEC.find((s) => s[0] === 'life'); if (L && !L[3].includes('season')) L[3].splice(L[3].indexOf('whistory') + 1, 0, 'season'); BN_IC.season = ['🏆', '#e9b949']; H3_I.season = '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/>';
  HAPPS.train.tabs.splice(1, 0, 'season'); HAPPS.train.pages = () => HAPPS.train.tabs.slice(); HAPP_LBL.season = 'Season';
  HM_T.splice(2, 0, ['season', '🏆', 'Season', 'wide', '#e9b949', () => { const S = snSeason(); return `${S.played.length}/${S.games.length} games · ${(S.mins / 60).toFixed(0)} h trained · ${S.makes} makes`; }]); });
// ---------- speed: data version + memo for heavy pure computations (recomputed only after a save, or each new minute) ----------
let hubDV = 0; { const _p = persist; persist = function (...a) { hubDV++; return _p.apply(this, a); }; }
const hubMemo = (fn) => { let k = null, v; return function (...a) { const key = hubDV + '|' + todayIso() + '|' + nowM() + '|' + JSON.stringify(a); if (key !== k) { v = fn.apply(this, a); k = key; } return v; }; };
engInsights = hubMemo(engInsights);
// ---------- quicker logging: ＋ menu leads with Workout · Add makes · Log meal · Check off ----------
function qkCheckSheet() { const t = todayIso(), its = (hubSafe(() => dpItems(t), []) || []).filter((x) => !x.done && (x.kind === 'cal' || x.kind === 'gp') && !/school|sleep/.test(x.type || '') && !/^(school|sleep)$/i.test(x.title)).sort((a, b) => a.st - b.st);
  const tasks = (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done && x.due && x.due <= shiftIso(t, 1)).slice(0, 8);
  openSheet('✓ Check off', its.length || tasks.length ? `${its.length ? `<p class="qk-h">Today’s schedule</p>${its.map((x) => `<button type="button" class="qk-r" data-qkc="${x.kind}|${esc(x.kind === 'cal' ? x.key : x.id)}"><i></i><span><b>${esc(x.title)}</b><small>${jbHM(x.st)}</small></span></button>`).join('')}` : ''}
    ${tasks.length ? `<p class="qk-h">Assignments & tasks</p>${tasks.map((x) => `<button type="button" class="qk-r" data-qkc="task|${esc(x.key)}"><i></i><span><b>${esc(x.title)}</b><small>${x.due < t ? 'overdue' : x.due === t ? 'due today' : 'due tomorrow'}</small></span></button>`).join('')}` : ''}
    <p class="tiny muted" style="margin:10px 0 0">Workouts you check off count toward your weekly targets automatically.</p>` : '<p>Nothing left to check off today. 🎉</p>', (s) => s.addEventListener('click', (e) => { const b = e.target.closest('[data-qkc]'); if (!b || b.classList.contains('ok')) return; const [k, ...r] = b.dataset.qkc.split('|'), id = r.join('|');
      if (k === 'cal') setChecked(t, id, true); else if (k === 'gp') { const K = 'gp-d-' + t, bb = (doc(K)?.blocks || []).find((x) => x.id === id); if (!bb) return toast('Open the Day Planner to check this one off'); bb.done = true; persist(K); } else hubSafe(() => tkToggle(id));
      b.classList.add('ok'); hubSafe(() => refresh()); }));
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-qk]'); if (!b) return; const k = b.dataset.qk; hubSafe(() => document.querySelector('.mi-pmenu, .mi-plus-menu')?.remove());
  if (k === 'check') return qkCheckSheet();
  if (k === 'makes') { const t = todayIso(), x = [...(exList(t) || [])].reverse().find((y) => y.type === 'shooting'); return x ? wlMakes(t, x.id) : wlSheet({ type: 'shooting', mins: 30 }); }
  if (k === 'meal') { go('hub', 'fuel'); setTimeout(() => { const i = document.getElementById('fu-food'); i?.focus(); }, 250); } });
hubSafe(() => { const add = [['🎯', 'Add makes', 'data-qk="makes"'], ['🍽️', 'Log meal', 'data-qk="meal"'], ['✓', 'Check off', 'data-qk="check"']]; const wi = MI_PLUS.findIndex((x) => /Workout/.test(x[1]));
  for (const a of add.reverse()) if (!MI_PLUS.some((x) => x[1] === a[1])) MI_PLUS.splice(wi + 1, 0, a);
  const ord = ['Workout', 'Add makes', 'Log meal', 'Check off', '+16 oz water']; MI_PLUS.sort((a, b) => ((ord.indexOf(a[1]) + 1) || 99) - ((ord.indexOf(b[1]) + 1) || 99)); });
// ---------- ShotCam → THE HUB: paste the code ShotCam copies ("SHOTCAM1:…"); each session becomes a shooting entry with makes/attempts ----------
function scDecode(txt) { const m = /SHOTCAM1:([A-Za-z0-9+/=]+)/.exec(txt || ''); if (!m) return null; try { const L = JSON.parse(decodeURIComponent(escape(atob(m[1])))); return Array.isArray(L) ? L : null; } catch (e) { return null; } }
function scImport(L) { let n = 0, skip = 0; const days = new Set();
  for (const s of L) { if (!s || !/^\d{4}-\d\d-\d\d$/.test(s.d || '') || !(s.a >= 0)) continue; const d = dayDoc(s.d, true), id = 'sc-' + String(s.id).slice(0, 40); d.exercise = d.exercise || [];
    if (d.exercise.some((x) => x.id === id)) { skip++; continue; }
    const z = {}; for (const [k, v] of Object.entries(s.z || {})) if (Array.isArray(v) && v.length === 2) z[String(k).slice(0, 10)] = [+v[0] || 0, +v[1] || 0];
    d.exercise.push({ id, type: 'shooting', name: `ShotCam · ${+s.m || 0}/${+s.a || 0}`, mins: Math.max(1, Math.min(300, +s.mins || 1)), time: /^\d\d:\d\d$/.test(s.tm || '') ? s.tm : null, int: 'moderate', made: +s.m || 0, att: +s.a || 0, source: 'shotcam', addedAt: Date.now(),
      sc: { z, best: +s.b || 0, longest: s.lg == null ? null : +s.lg, arc: s.arc == null ? null : +s.arc, lm: +s.lm || 0, la: +s.la || 0, drill: String(s.dr || 'free').slice(0, 12) } });
    days.add(s.d); n++; }
  for (const d of days) persist('day-' + d); return { n, skip }; }
function scSheet() { openSheet('🎯 Import from ShotCam', `<p class="small muted" style="margin:0 0 10px">In ShotCam, tap <b>Send to THE HUB</b>. It copies a code. Paste it here (press and hold → Paste).</p>
    <textarea id="sc-in" rows="4" placeholder="SHOTCAM1:…" style="width:100%;font:14px ui-monospace,monospace;border-radius:12px;padding:10px"></textarea>
    <button type="button" class="btn primary" id="sc-go" style="width:100%;margin-top:10px">Import</button><p class="tiny muted" id="sc-msg" style="margin:8px 0 0"></p>`, (d) => { const ta = d.querySelector('#sc-in');
    const run = () => { const L = scDecode(ta.value); if (!L) { d.querySelector('#sc-msg').textContent = 'That doesn’t look like a ShotCam code. It starts with SHOTCAM1:'; return; } const r = scImport(L); closeSheet(); toast(r.n ? `Imported ${r.n} ShotCam session${r.n > 1 ? 's' : ''}${r.skip ? ` (${r.skip} already here)` : ''}` : 'Already imported'); refresh(); };
    ta.addEventListener('paste', () => setTimeout(run, 50)); d.querySelector('#sc-go').addEventListener('click', run); setTimeout(() => ta.focus(), 200); }); }
function scRecent() { const out = []; for (let i = 0; i < 60; i++) { const d = shiftIso(todayIso(), -i); for (const x of exList(d) || []) if (x.source === 'shotcam') out.push({ d, ...x }); } return out; }
function scCard() { const L = scRecent(), last = L[0], wk = L.filter((x) => x.d >= mondayOf(todayIso())), m = wk.reduce((a, x) => a + (x.made || 0), 0), a = wk.reduce((a2, x) => a2 + (x.att || 0), 0);
  const ZN = { paint: 'Paint', midl: 'Left mid', midc: 'Middle mid', midr: 'Right mid', c3l: 'Left corner 3', c3r: 'Right corner 3', w3l: 'Left wing 3', w3r: 'Right wing 3', t3: 'Top 3' }, Z = {};
  for (const x of wk) for (const [k, [zm, za]] of Object.entries(x.sc?.z || {})) { Z[k] = Z[k] || [0, 0]; Z[k][0] += zm; Z[k][1] += za; }
  const zr = Object.entries(Z).filter(([, v]) => v[1]).sort((p, q) => q[1][1] - p[1][1]).slice(0, 5);
  return `<section class="card sc-card"><div class="st-ch"><div><h3>🎯 ShotCam</h3><small>${last ? `This week: ${m}/${a}${a ? ` · ${Math.round(m / a * 100)}%` : ''} · last session ${fmtD(last.d)} ${last.made}/${last.att}` : 'Track shots with your camera, then send them here'}</small></div><button type="button" class="btn sm primary" data-sc="import">Import</button></div>
    ${zr.length ? `<ul class="we-rows">${zr.map(([k, [zm, za]]) => `<li style="--c:${zm / za >= 0.5 ? '#3fd69b' : zm / za >= 0.35 ? '#f2b33d' : '#ef5a5a'}"><span class="we-l">${esc(ZN[k] || k)}</span><span class="we-b"><i style="width:${Math.round(zm / za * 100)}%"></i></span><b>${zm}<small>/${za}</small></b><em>${Math.round(zm / za * 100)}%</em></li>`).join('')}</ul>` : ''}
    ${last ? '' : `<p class="small" style="margin:8px 0 0"><a href="https://isaacbsmith9-create.github.io/jarvis-demo/shotcam/" target="_blank" rel="noopener">Open ShotCam ↗</a></p>`}</section>`; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-sc]'); if (b) scSheet(); });
{ const _w = wbPage; wbPage = function () { const h = _w(); return h.replace('<section class="card mk-card">', scCard() + '<section class="card mk-card">'); }; }
hubSafe(() => { MI_PLUS.splice(5, 0, ['🎯', 'ShotCam import', 'data-sc="import"']); });
hubSafe(() => { if ((window.__startHash || '').replace('#', '') === 'shotcam') { happOn = 'train'; state.sub.hub = 'workouts'; setTimeout(() => scSheet(), 1500); } });
// ---------- THE HUB → ShotCam: makes logged here (practice, gym, no camera) go to ShotCam so it can show your true totals ----------
// Code: HUB2SC1:<base64 JSON [{id, d, m, a, t, n}]> (last 60 days, entries with makes, ShotCam's own imports left out so nothing counts twice)
function hubToScPayload() { const out = []; for (let i = 0; i < 60; i++) { const d = shiftIso(todayIso(), -i); for (const x of exList(d) || []) { if (x.source === 'shotcam' || !(+x.made > 0)) continue;
    out.push({ id: 'hub-' + d + '-' + String(x.id || x.addedAt || out.length).slice(0, 30), d, m: +x.made, a: +x.att > 0 ? +x.att : null, t: x.type || 'other', n: String(x.name || wlLbl(x.type)).slice(0, 40) }); } } return out; }
async function hubToSc() { const P = hubToScPayload(); if (!P.length) return toast('No makes logged in THE HUB yet');
  const code = 'HUB2SC1:' + btoa(unescape(encodeURIComponent(JSON.stringify(P)))); let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (e) {}
  openSheet('📤 Send makes to ShotCam', `<p class="small" style="margin:0 0 10px">${P.length} entr${P.length === 1 ? 'y' : 'ies'} · ${P.reduce((a, x) => a + x.m, 0)} makes from the last 60 days (practice, gym, anything not filmed).</p>
    <p class="small muted" style="margin:0 0 10px">${ok ? '✅ Code copied.' : 'Copy this code:'} Open ShotCam, tap <b>Import from THE HUB</b> and paste it. Sending again later only adds what’s new.</p>
    <textarea readonly rows="3" style="width:100%;font:12px ui-monospace,monospace;border-radius:12px;padding:10px" onclick="this.select()">${esc(code)}</textarea>
    <a class="btn primary" style="width:100%;margin-top:10px;display:block;text-align:center" href="https://isaacbsmith9-create.github.io/jarvis-demo/shotcam/#hub" target="_blank" rel="noopener">Open ShotCam ↗</a>`); }
document.addEventListener('click', (e) => { if (e.target.closest('[data-sc2]')) hubToSc(); });
{ const _c = scCard; scCard = function () { return _c().replace('<button type="button" class="btn sm primary" data-sc="import">Import</button>', '<div class="mo-acts sm"><button type="button" class="btn sm" data-sc2="send">Send to ShotCam</button><button type="button" class="btn sm primary" data-sc="import">Import</button></div>'); }; }
