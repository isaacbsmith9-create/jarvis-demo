// ===================== Hub 4.0 · Phase 1 — Cross-App Intelligence (upgrades the Ecosystem page, same sub "ecosystem") =====================
// Facts about the connection, stated honestly:
//  · All apps are pages of one artifact sharing one account database. The Hub reads the whole database when it opens
//    ("sync") and can re-read it on demand (xcResync). Nothing is copied: summaries read each app's own docs by reference.
//  · "Last sync" = the last time the Hub successfully read the database. "Last new data" = the last sync in which that
//    app's docs had changed (tracked by a size signature in doc "hub-xc"). "Freshness" = date of the newest record in it.
//  · Errors are real: database unreachable, saves failing, or an app's data failing to read (caught exception text).
// Connector interface (XC_CONN): { id, name, owns, keys(k) → bool, sig() → string, status() (hxAppStatus), summary() (HX_SUM) }.
// A future app connects by publishing docs into the same account database and adding one XC_CONN entry.
const XC = { loadedAt: null, err: null, busy: false, errs: {} };
{ const _cs = connectStore; connectStore = async function (cb) { try { await _cs(() => { XC.loadedAt = Date.now(); XC.err = null; hubSafe(() => xcTrack()); cb?.(); }); } catch (e) { XC.err = e?.message || 'Could not reach the account database'; throw e; } if (!dbReady && !XC.err && window.claude?.use) XC.err = 'Could not reach the account database (working from this device’s copy).'; }; }
const xcK = (pre) => (k) => pre.some((p) => (p.endsWith('*') ? k.startsWith(p.slice(0, -1)) : k === p));
const XC_CONN = [
  { id: 'ml', name: 'MacroLens', owns: 'Nutrition: meals, calories, protein, water, targets', keys: (k) => /^day-/.test(k) || k.startsWith('ml-') },
  { id: 'aos', name: 'Athlete OS', owns: 'Training, tests & PRs, games, basketball development', keys: xcK(['aos-*', 'core']) },
  { id: 'rl', name: 'Recovery Lens', owns: 'Readiness, sleep, check-ins, soreness', keys: xcK(['rl', 'rl-*']) },
  { id: 'school', name: 'Student Lens', owns: 'Classes, assignments, exams, grades', keys: xcK(['life-school', 'sl-data']) },
  { id: 'btc', name: 'Training Center', owns: 'Shooting and skill sessions', keys: xcK(['tc-app', 'btc-sig']) },
  { id: 'gp', name: 'Gameplan', owns: 'Tasks, Top 3, day blocks, routine', keys: xcK(['gp-*']) },
];
const xcDoc = () => doc('hub-xc') || (cache['hub-xc'] = { v: 1, apps: {} });
function xcSig(c) { let n = 0, b = 0; const t = todayIso(), lo = shiftIso(t, -21); for (const k of Object.keys(cache)) { if (!c.keys(k) || (/^day-/.test(k) && k.slice(4) < lo)) continue; n++; try { b += JSON.stringify(cache[k]).length; } catch {} } return n ? `${n}:${b}` : ''; }
function xcTrack() {
  const D = xcDoc(), now = Date.now(); D.apps = D.apps || {}; let ch = false;
  for (const c of XC_CONN) { const s = xcSig(c), a = D.apps[c.id] || (D.apps[c.id] = {}); if (s && a.sig !== s) { if (a.sig) a.changedAt = now; else a.firstAt = now; a.sig = s; ch = true; } a.checkedAt = now; }
  D.lastSync = now; persist('hub-xc');
}
async function xcResync() {
  if (XC.busy) return; if (!remote) { XC.err = 'Not connected to the account database. Open the Hub inside Claude while signed in.'; return refresh(); }
  XC.busy = true; refresh();
  try { await flush(); const snap = await remote.get(); for (const d of snap.docs) { if (!d.exists || pending.has(d.id)) continue; cache[d.id] = JSON.parse(JSON.stringify(d.data())); lsSet(d.id, cache[d.id]); } XC.loadedAt = Date.now(); XC.err = null; xcTrack(); setSync('synced'); toast('Re-synced with your account'); }
  catch (e) { XC.err = `Re-sync failed: ${e?.message || 'database unreachable'}`; setSync('error'); }
  XC.busy = false; refresh();
}
function xcStatus(c) {
  const s = hubSafe(() => hxAppStatus(c.id), null) || {}, a = xcDoc().apps?.[c.id] || {}, errs = [];
  let sum = []; try { sum = HX_SUM[c.id]?.() || []; } catch (e) { errs.push(`Couldn’t read ${c.name} data: ${e?.message || e}`); }
  if (c.id === 'ml' && hubSafe(() => hxPending(), 0)) errs.push(`${hxPending()} MacroLens save(s) still waiting on this device`);
  if (XC.err) errs.push(XC.err);
  const has = !!xcSig(c) || s.ok, age = s.age, fresh = !has ? 'none' : age == null ? 'unknown' : age <= 1 ? 'fresh' : age <= 7 ? 'stale' : 'old';
  const st = errs.length && !XC.err ? 'error' : !has ? 'nodata' : XC.loadedAt || dbReady ? 'connected' : 'local';
  return { s, a, sum, errs, has, fresh, st };
}
// ---------- cross-app insights (real data only) ----------
const XC_TRAIN = /train|practice|lift|game|workout|shoot|conditioning|plyo|gym|scrimmage/i;
function xcWeek() {
  const t = todayIso(), N = doc('rl-sleep')?.nights || {}, S = (doc('life-school')?.items || []).filter((x) => !x.done && x.due);
  return Array.from({ length: 7 }, (_, i) => { const d = shiftIso(t, i), it = hubSafe(() => tdItems(d), []) || [], tr = it.filter((x) => XC_TRAIN.test(`${x.type} ${x.title}`)), g = hubSafe(() => bdGame(d), null), sc = S.filter((x) => x.due === d), ex = sc.filter((x) => ['exam', 'test'].includes(x.type)), tk = tkAll().filter((x) => !x.done && x.due === d && x.src !== 'sl'), free = (hubSafe(() => hxFree(d, 30), []) || []).reduce((a, f) => a + f.mins, 0);
    const trMin = tr.reduce((a, x) => a + (x.mins || 0), 0), f = []; if (g) f.push(['game', `Game${g.opp ? ' vs ' + g.opp : ''}`]); if (trMin) f.push(['train', `${trMin} min training`]); if (ex.length) f.push(['exam', ex.map((x) => x.title).join(', ')]); else if (sc.length) f.push(['school', `${sc.length} school item${sc.length > 1 ? 's' : ''} due`]); if (tk.length) f.push(['task', `${tk.length} task${tk.length > 1 ? 's' : ''} due`]);
    return { d, g, trMin, ex, sc, tk, free, f, load: (g ? 2 : 0) + (trMin >= 60 ? 1 : 0) + ex.length * 2 + (sc.length - ex.length > 0 ? 1 : 0) + (tk.length >= 3 ? 1 : 0), sleep: N[shiftIso(d, -1)]?.asleepH ?? null }; });
}
function xcInsights() {
  const t = todayIso(), out = [], W = xcWeek(), add = (o) => { if (!out.some((x) => x.title === o.title)) out.push(o); };
  // 1. time budget: commitments vs open time this week
  const trMin = W.reduce((a, d) => a + d.trMin, 0), free = W.reduce((a, d) => a + d.free, 0), work = tkAll().filter((x) => !x.done && x.due && x.due >= t && x.due <= shiftIso(t, 6)).reduce((a, x) => a + (x.est || 30), 0);
  if (trMin || work) add({ apps: ['aos', 'school', 'gp'], kind: work > free * 0.7 ? 'recommendation' : 'metric', title: work > free * 0.7 ? `Dated work (${fmtDur(work)}) is more than 70% of your open time (${fmtDur(free)}) this week` : `${fmtDur(work)} of dated work vs ${fmtDur(free)} of open time this week`, why: [`Training on your calendar: ${fmtDur(trMin)} · Athlete OS / Gameplan`, `Tasks and school items due in 7 days (no estimate = 30 min) · Hub tasks + Student Lens`, `Open time = gaps of 30+ min between your calendar blocks`], act: work > free * 0.7 ? { sub: 'tasks', label: 'Review tasks' } : null });
  // 2. heavy days across areas
  for (const d of W.filter((x) => x.load >= 3).slice(0, 2)) add({ apps: [d.g || d.trMin ? 'aos' : null, d.sc.length ? 'school' : null, d.tk.length ? 'gp' : null].filter(Boolean), kind: 'pattern', title: `${d.d === t ? 'Today' : fmtDL(d.d)} is a demanding day across areas`, why: d.f.map((x) => x[1]), act: { sub: 'calendar', label: 'Open calendar' } });
  // 3. exams near games / heavy training
  for (const d of W.filter((x) => x.ex.length)) { const near = W.filter((y) => y.g && Math.abs(daysBetween(y.d, d.d)) <= 1)[0]; if (near) add({ apps: ['school', 'aos'], kind: 'pattern', title: `${d.ex[0].title} is ${near.d === d.d ? 'the same day as' : near.d < d.d ? 'the day after' : 'the day before'} a game`, why: [`Exam ${fmtDL(d.d)} · Student Lens`, `Game ${fmtDL(near.d)} · season schedule`], rec: 'Study earlier in the week so game night isn’t study night.', act: { sub: 'calendar', label: 'Plan study time' } }); }
  // 4. recovery as context for training today
  const rd = hubSafe(() => hpReady(t), null), pu = hubSafe(() => h6Pulse(t), null), A = hubSafe(() => h7Acwr(), null), trToday = W[0].trMin;
  if (trToday && (rd != null && rd < 55 || pu?.flag === 'high')) add({ apps: ['rl', 'aos'], kind: 'recommendation', title: `${fmtDur(trToday)} of training today with ${rd != null && rd < 55 ? `readiness ${rd}` : `pulse ${pu.diff} above normal`}`, why: [rd != null ? `Readiness ${rd} · Recovery Lens` : null, pu?.today ? `Morning pulse ${pu.today} (normal ${pu.base}) · Hub pulse` : null, `Training on today’s calendar · Athlete OS / Gameplan`].filter(Boolean), rec: 'Keep the skill work, cut extra conditioning or jumping.', act: { sub: 'body', label: 'Open Body' } });
  if (A?.ok && A.r > 1.3) add({ apps: ['aos', 'rl'], kind: 'metric', title: `Training load is ${A.r}× your 4-week normal`, why: [`Last 7 days ${A.acute} vs weekly average ${A.chronic} · Athlete OS`, A.z[2]], act: { sub: 'body', label: 'Open Body' } });
  // 5. nutrition as context for athletic objectives
  const objs = hubSafe(() => (doc('aos-directors')?.objectives || []).filter((o) => o.status === 'active' && ['vert', 'appvert', 'sprint20', 'lane', 'pushups', 'train_week'].includes(o.metric)), []) || [], days = Array.from({ length: 7 }, (_, i) => shiftIso(t, -i - 1)), trd = days.filter((d) => (hubSafe(() => trainingOf(d).mins, 0) || 0) > 0), fed = trd.filter((d) => hubSafe(() => hasFood(d), false));
  if (trd.length >= 2) { if (fed.length >= 2) { const avg = Math.round(fed.reduce((a, d) => a + (hubSafe(() => totalsOf(d).protein, 0) || 0), 0) / fed.length), tg = hubSafe(() => targets(t).protein, null); if (tg && avg < tg * 0.85) add({ apps: ['ml', 'aos'], kind: 'pattern', title: `Protein on training days averages ${avg} g vs your ${tg} g target`, why: [`${fed.length} training days with food logged (last 7) · MacroLens + Athlete OS`, objs.length ? `Active athletic objective: ${objs[0].title}` : 'Training days need more protein to recover'], rec: 'Add protein after training sessions.', act: null }); } else add({ apps: ['ml', 'aos'], kind: 'fact', title: `${trd.length} training days last week, ${fed.length} with food logged`, why: ['Fueling vs training can’t be checked without food logs · MacroLens', objs.length ? `Matters for: ${objs[0].title}` : 'Log a few training days in MacroLens'], act: null }); }
  // 6. sleep before demanding days
  const lowSleep = W.filter((d) => d.load >= 2 && d.sleep != null && d.sleep < (hubSafe(() => rvGoal(), 9) || 9) - 1.5 && d.d <= t);
  for (const d of lowSleep.slice(0, 1)) add({ apps: ['rl', 'aos', 'school'], kind: 'pattern', title: `Only ${d.sleep} h of sleep before a demanding day`, why: [`Night before ${fmtDL(d.d)} · Recovery Lens`, ...d.f.map((x) => x[1])], act: { sub: 'body', label: 'Sleep plan' } });
  // existing cross-area signals from the Hub 3.0 rules (kept, not duplicated)
  for (const s of (hubSafe(() => hxSignals(), []) || []).filter((s) => s.kind === 'pattern').slice(0, 4)) add({ apps: [], kind: s.kind, title: s.title, why: s.why || [], sig: s.id, act: null });
  return out.slice(0, 8);
}
// ---------- page ----------
const XC_KIND = { fact: 'Fact', metric: 'Metric', pattern: 'Pattern', recommendation: 'Recommendation' };
const XC_FRESH = { fresh: ['Fresh', 'ok'], stale: ['Stale', 'old'], old: ['Out of date', 'no'], none: ['No data', 'no'], unknown: ['Has data', 'ok'] };
const XC_ST = { connected: 'Connected', nodata: 'No data yet', error: 'Error', local: 'This device only' };
const xcApp = (id) => HX_APPS.find((a) => a.id === id) || { name: id, color: '#8993B2' };
HUB.ecosystem = (el) => {
  const sync = hxSyncState(), D = xcDoc(), W = xcWeek(), I = xcInsights(), t = todayIso(), max = Math.max(4, ...W.map((d) => d.load));
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">⌘ HUB 4.0</p><h1>Cross-App Intelligence</h1><p class="hub-sum">What your apps know, read straight from their own data, and how it connects. Each app stays the owner of its data.</p></section>
    <section class="card xc-sync"><div class="eco-st s-${sync}"><i></i><b>${{ synced: 'Account database: synced', loading: 'Account database: syncing…', error: 'Account database: a save didn’t go through', local: 'This device only (open inside Claude to sync)' }[sync] || sync}</b></div>
      <p class="small muted">Last sync ${XC.loadedAt ? hxAgo(XC.loadedAt) : D.lastSync ? hxAgo(D.lastSync) + ' (previous visit)' : 'not yet'} · the Hub reads every app’s data when it opens.</p>${XC.err ? `<p class="small xc-err">${esc(XC.err)}</p>` : ''}
      <button type="button" class="btn sm" data-xc="sync"${XC.busy ? ' disabled' : ''}>${XC.busy ? 'Syncing…' : '↻ Re-sync now'}</button></section>
    <section class="card"><div class="card-head"><div><h3>This week across apps</h3><span class="sub">Games and training (Athlete OS, Gameplan), school (Student Lens), tasks (Hub). Taller = more going on.</span></div></div>
      <div class="xc-wk">${W.map((d) => `<div class="xc-day${d.load >= 3 ? ' hot' : ''}${d.d === t ? ' now' : ''}"><div class="xc-bars" style="--h:${Math.round(d.load / max * 100)}%"><i></i></div><b>${d.d === t ? 'Today' : DOW[parseIso(d.d).getDay()]}</b><small>${d.free ? fmtDur(d.free) + ' free' : 'no gaps'}</small><div class="xc-tags">${d.f.map(([k, l]) => `<span class="xc-t t-${k}" title="${esc(l)}">${{ game: '🏀', train: '💪', exam: '📝', school: '📚', task: '☑️' }[k]}</span>`).join('')}</div></div>`).join('')}</div></section>
    <section class="card"><div class="card-head"><div><h3>Cross-app insights</h3><span class="sub">Only shown when the data supports them. Each one lists its sources.</span></div></div>
      ${I.length ? I.map((x, i) => `<div class="xc-in k-${x.kind}"><div class="xc-ih"><span class="hxs-k">${XC_KIND[x.kind] || x.kind}</span>${x.apps.map((a) => `<span class="xc-ap" style="--c:${xcApp(a).color}">${esc(xcApp(a).name)}</span>`).join('')}</div><b>${esc(x.title)}</b><ul>${x.why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>${x.rec ? `<p class="x-why">Suggestion: ${esc(x.rec)}</p>` : ''}${x.act ? `<button type="button" class="btn sm" data-h3go="${x.act.sub}">${esc(x.act.label)}</button>` : ''}</div>`).join('') : '<div class="hx-empty"><b>No cross-app insights right now</b><span>They appear when two apps’ data line up: a heavy week, an exam near a game, low readiness on a training day, fueling vs training.</span></div>'}</section>
    <h2 class="xc-h2">Connected apps</h2>
    <div class="eco-g">${XC_CONN.map((c) => { const a = xcApp(c.id), X = xcStatus(c), A = AP_LIST.find((x) => x.id === c.id), F = XC_FRESH[X.fresh];
      return `<section class="card eco-c xc-c" style="--ec:${a.color}"><div class="eco-h"><span class="ad-ic" style="--c:${a.color}"><svg viewBox="0 0 24 24" class="h3-ic" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${AD_SVG[c.id] || ''}</svg></span><div><b>${esc(c.name)}</b><small>${esc(c.owns)}</small></div>${A ? `<a class="btn sm" href="${A.href}" data-ml>Open</a>` : ''}</div>
        <dl class="xc-dl"><div><dt>Status</dt><dd class="xs-${X.st}">${XC_ST[X.st]}</dd></div><div><dt>Freshness</dt><dd class="eco-${F[1]}">${F[0]}${X.s.latest ? ` · ${X.s.age === 0 ? 'today' : X.s.age === 1 ? 'yesterday' : fmtD(X.s.latest)}` : ''}</dd></div><div><dt>Last sync</dt><dd>${XC.loadedAt ? hxAgo(XC.loadedAt) : '—'}</dd></div><div><dt>Last new data</dt><dd>${X.a.changedAt ? hxAgo(X.a.changedAt) : X.a.firstAt ? 'first seen ' + hxAgo(X.a.firstAt) : X.has ? 'not tracked yet' : '—'}</dd></div></dl>
        ${X.errs.length ? `<ul class="xc-errs">${X.errs.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
        <h4 class="tk-g">Summary</h4><ul class="eco-sum">${X.sum.map((x) => `<li>${esc(x)}</li>`).join('') || '<li class="muted">Nothing logged yet.</li>'}</ul>
        ${ecoAI[c.id] ? `<div class="eco-ai"><small>✦ Claude</small><p>${esc(ecoAI[c.id])}</p></div>` : ''}
        <details class="eco-d"><summary>Available information and limits</summary><p><b>The Hub reads:</b> ${esc(a.reads || '')}</p><p><b>The Hub can write:</b> ${esc(a.writes || '')}</p><p><b>Limits:</b> ${esc(a.limits || '')}</p><p class="tiny muted">Source data: ${(a.docs || []).map(esc).join(', ')}</p></details>
        ${aiOn() && X.has ? `<button type="button" class="btn sm ghost" data-eco="${c.id}"${ecoBusy ? ' disabled' : ''}>${ecoBusy === c.id ? 'Summarizing…' : '✦ AI summary'}</button>` : ''}</section>`; }).join('')}</div>
    <details class="card xc-arch"><summary><b>How connections work</b></summary><p class="small">All your apps are pages of one artifact and save to one account database. The Hub never copies their data: it reads each app’s own records when it opens (or when you re-sync) and builds summaries from them. Each app stays the owner of its data.</p>
      <p class="small"><b>One-way spots:</b> Student Lens publishes its data when you open it, and the Hub can’t edit it. Checking off a school item in the Hub hides it in the Hub only.</p><p class="small"><b>Adding a new app:</b> it saves its data into the same account database, and the Hub gets one connector entry (which records it owns, a change signature, status and a summary). An app without that isn’t shown as connected.</p></details>`;
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-xc]'); if (b && b.dataset.xc === 'sync') xcResync(); });
hubSafe(() => { const s = SUBS.hub.find((x) => x[0] === 'ecosystem'); if (s) s[1] = 'Cross-App Intelligence'; const a = AD_INTEL.find((x) => x[0] === 'ecosystem'); if (a) { a[1] = 'Cross-App Intelligence'; a[2] = 'How your apps’ data connects'; } });
window.Ecosystem = { ...(window.Ecosystem || {}), xc: { connectors: XC_CONN, status: (id) => xcStatus(XC_CONN.find((c) => c.id === id)), insights: xcInsights, week: xcWeek, resync: xcResync } };
