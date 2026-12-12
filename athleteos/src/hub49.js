// ===================== Workout engine extras: heatmap · history · rest-day logic · training rings · 8-week chart =====================
const trTypeC = (k) => (WB_SEED.find((s) => s.type === k) || {}).c || hubSafe(() => tmTypeC(k), '#8a97b0');
const trMins = (d, skipTeam) => (dayDoc(d)?.exercise || []).filter((x) => !skipTeam || !/practice|game/.test(x.type || '')).reduce((a, x) => a + (+x.mins || 0), 0);
// ---------- 1 · heatmap: 12 weeks, one square a day ----------
function trHeat() { const t = todayIso(), start = shiftIso(mondayOf(t), -7 * 11), days = Array.from({ length: 84 }, (_, i) => shiftIso(start, i)), M = days.map((d) => (d > t ? null : trMins(d))), mx = Math.max(60, ...M.filter((x) => x != null));
  let streak = 0; for (let i = days.indexOf(t); i >= 0; i--) { if (M[i] > 0) streak++; else if (days[i] !== t) break; }
  const act = M.filter((x) => x > 0).length, lvl = (m) => (m == null ? 'f' : !m ? 0 : m < mx * 0.25 ? 1 : m < mx * 0.5 ? 2 : m < mx * 0.75 ? 3 : 4);
  return `<section class="card tr-heat"><div class="st-ch"><div><h3>🗓️ Training calendar</h3><small>Last 12 weeks · ${act} active days · ${streak ? `🔥 ${streak}-day streak` : 'no current streak'}</small></div></div>
    <div class="th-wrap"><div class="th-dows">${['M', '', 'W', '', 'F', '', 'S'].map((x) => `<span>${x}</span>`).join('')}</div><div class="th-grid">${days.map((d, i) => `<i class="l${lvl(M[i])}${d === t ? ' now' : ''}" title="${fmtD(d)}: ${M[i] ?? 0} min"></i>`).join('')}</div></div>
    <div class="th-leg"><span>Less</span>${[0, 1, 2, 3, 4].map((l) => `<i class="l${l}"></i>`).join('')}<span>More</span><span class="th-max">darkest = ${mx}+ min</span></div></section>`; }
// ---------- 2 · 8-week progress: minutes per type, stacked, vs total target ----------
function trProg() { const T = weT(); if (!T) return ''; const ks = Object.keys(T).filter((k) => T[k] > 0), tot = ks.reduce((a, k) => a + T[k], 0), mon = mondayOf(todayIso()), wk = Array.from({ length: 8 }, (_, i) => shiftIso(mon, -7 * (7 - i))), W = wk.map((m) => weBy(m));
  const sums = W.map((by) => ks.reduce((a, k) => a + (by[k] || 0), 0)), mx = Math.max(tot, ...sums, 1);
  return `<section class="card tr-prog"><div class="st-ch"><div><h3>📈 8 weeks vs targets</h3><small>Target types only · dashed line = weekly target (${weU(tot)})</small></div></div>
    <div class="tp-chart"><s style="bottom:calc(31px + (100% - 31px) * ${(tot / mx).toFixed(3)})"></s>${wk.map((m, i) => `<div class="tp-col${m === mon ? ' on' : ''}" title="${fmtD(m)}: ${weU(sums[i])}"><div class="tp-stk" style="height:${sums[i] / mx * 100}%">${ks.map((k) => (W[i][k] ? `<i style="flex:${W[i][k]};background:${trTypeC(k)}"></i>` : '')).join('')}</div><small>${sums[i] ? sums[i] : '—'}</small><em>${m.slice(5).replace('-', '/')}</em></div>`).join('')}</div>
    <div class="tp-leg">${ks.map((k) => `<span><i style="background:${trTypeC(k)}"></i>${esc(wlLbl(k))}</span>`).join('')}</div></section>`; }
// ---------- 3 · history page ----------
let trF = 'all';
function trHistory() { const t = todayIso(), out = []; for (let i = 0; i < 120; i++) { const d = shiftIso(t, -i); for (const x of dayDoc(d)?.exercise || []) out.push({ d, ...x }); }
  const L = out.filter((x) => trF === 'all' || (trF === 'team' ? /practice|game/.test(x.type) : x.type === trF)), types = [...new Set(out.map((x) => x.type))], byM = {};
  for (const x of L) (byM[x.d.slice(0, 7)] = byM[x.d.slice(0, 7)] || []).push(x);
  return `<section class="hub-head"><p class="h5-kick">Workout engine</p><h1>Workout history</h1><p class="hub-sum">Every logged session, last 4 months. ${out.length} sessions · ${fmtDur(out.reduce((a, x) => a + (+x.mins || 0), 0))}.</p></section>
    <div class="th-chips"><button type="button" class="chip${trF === 'all' ? ' on' : ''}" data-trf="all">All</button>${types.filter((k) => !/practice|game/.test(k)).map((k) => `<button type="button" class="chip${trF === k ? ' on' : ''}" data-trf="${k}">${wbIc(k)} ${esc(wlLbl(k))}</button>`).join('')}<button type="button" class="chip${trF === 'team' ? ' on' : ''}" data-trf="team">👥 Practice & games</button></div>
    ${Object.keys(byM).length ? Object.entries(byM).map(([m, xs]) => { const by = {}; for (const x of xs) by[x.type] = (by[x.type] || 0) + (+x.mins || 0); return `<section class="card th-month"><div class="st-ch"><h3>${parseIso(m + '-01').toLocaleString('en', { month: 'long', year: 'numeric' })}</h3><small>${xs.length} session${xs.length === 1 ? "" : "s"} · ${fmtDur(xs.reduce((a, x) => a + (+x.mins || 0), 0))}</small></div>
      <div class="tp-leg">${Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span><i style="background:${trTypeC(k)}"></i>${esc(wlLbl(k))} ${fmtDur(v)}</span>`).join('')}</div>
      <ul class="mo-list">${xs.map((x) => `<li><span class="mo-ri">${wbIc(x.type)}</span><span class="mo-rt"><b>${esc(x.name || wlLbl(x.type))}</b><small>${fmtD(x.d)} · ${esc(wlLbl(x.type))} · ${x.int || 'moderate'}${x.made ? ` · 🎯 ${x.made} makes${x.att ? ` / ${x.att}` : ''}` : ''}${x.note ? ' · ' + esc(x.note) : ''}</small></span><b>${x.mins} min</b></li>`).join('')}</ul></section>`; }).join('') : '<section class="card"><p class="small muted">Nothing logged for this filter yet.</p></section>'}`; }
SUBS.hub.push(['whistory', 'History']); HUB.whistory = (el) => { el.innerHTML = trHistory(); };
hubSafe(() => { const L = NV_SEC.find((s) => s[0] === 'life'); if (L && !L[3].includes('whistory')) L[3].splice(L[3].indexOf('workouts') + 1, 0, 'whistory'); BN_IC.whistory = ['📜', '#8a97b0']; H3_I.whistory = '<path d="M4 6h16M4 12h16M4 18h10"/>'; });
document.addEventListener('click', (e) => { const c = e.target.closest('[data-trf]'); if (c) { trF = c.dataset.trf; refresh(); } });
// ---------- 4 · rest-day logic ----------
function trRest(d = todayIso()) { const why = []; const A = hubSafe(() => h7Acwr(), null); if (A?.ok && A.r > 1.3) why.push(`training load ${A.r}× your normal`);
  const S = (hubSafe(() => rvSore(d), []) || []); if (S.some(([, v]) => v >= 4)) why.push(`${S.filter(([, v]) => v >= 4).map(([a]) => a).join(', ')} very sore`); else if (S.filter(([, v]) => v >= 3).length >= 3) why.push(`sore in ${S.filter(([, v]) => v >= 3).length} areas`);
  const rd = hubSafe(() => hpReady(d), null); if (rd != null && rd < 45) why.push(`readiness ${rd}`); return why; }
{ const _p = wePropose; wePropose = function (monArg) { const P = _p(monArg), t = todayIso(); if (monArg && monArg > t) return P; const why = trRest(t); if (!why.length) return P; const tm = shiftIso(t, 1), A = hubSafe(() => h7Acwr(), null), heavy = A?.ok && A.r > 1.5;
  const flag = (d) => d === t || (heavy && d === tm); const dropped = P.out.filter((x) => flag(x.d) && WE_HARD.has(x.type));
  P.out = P.out.filter((x) => !(flag(x.d) && WE_HARD.has(x.type))).map((x) => (flag(x.d) && x.mins > 20 && x.type !== 'recovery' ? { ...x, mins: 20, why: 'recovery day: light' } : x));
  if (!P.out.some((x) => x.d === t && x.type === 'recovery')) { const W = weTpl('recovery'); const B = dpBounds(t), busy = (hubSafe(() => dpItems(t), []) || []).map((x) => [x.st, x.end]), g = hubSafe(() => dpGaps(busy, Math.max(B.start, Math.ceil((nowM() + 20) / 15) * 15), B.end, 20), []) || [], st = hubSafe(() => dpPlace(g, 20, 10), null);
    if (st != null) P.out.unshift({ d: t, st, mins: 20, type: 'recovery', name: W ? W.name : 'Yoga / mobility', wb: W?.id || null, why: 'recovery day' }); }
  P.rest = { why, dropped: dropped.length }; return P; }; }
{ const _c = weCard; weCard = function () { const h = _c(), why = trRest(); return why.length && weT() ? h.replace('<ul class="we-rows">', `<div class="tr-rest">🧘 <b>Recovery day suggested</b>: ${esc(why.join(' · '))}. Plan my week keeps today light (mobility, easy shooting) and skips lifting, plyos and conditioning.</div><ul class="we-rows">`) : h; }; }
// ---------- 5 · training rings on Today ----------
function trRings() { const T = weT(); if (!T) return ''; const mon = mondayOf(todayIso()), by = weBy(mon), ks = Object.keys(T).filter((k) => T[k] > 0); if (!ks.length) return '';
  const all = Math.round(ks.reduce((a, k) => a + Math.min(1, (by[k] || 0) / T[k]), 0) / ks.length * 100), rest = trRest();
  return `<section class="card tr-rings"><div class="st-ch"><div><h3>🎯 Training rings</h3><small>This week · ${all}% of targets${mkSum(mon) ? ` · 🎯 ${mkSum(mon)} makes` : ''}${rest.length ? ' · 🧘 recovery day suggested' : ''}</small></div><button type="button" class="btn sm" data-h3go="workouts">Workouts</button></div>
    <div class="tr-row">${ks.map((k) => { const p = Math.min(100, Math.round((by[k] || 0) / T[k] * 100)); return `<button type="button" class="tr-r" data-h3go="workouts" style="--c:${trTypeC(k)};--p:${p}"><span class="tr-ring"><b>${wbIc(k)}</b></span><small>${esc(wlLbl(k).replace(' / mobility', '').replace(' / speed', ''))}</small><em>${by[k] || 0}/${T[k]}</em></button>`; }).join('')}</div></section>`; }
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub' || h3Active() !== 'today') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb) return; vb.querySelectorAll('.tr-rings').forEach((x) => x.remove()); const h = trRings(); if (!h) return;
  const a = vb.querySelector('.st-row'); a ? a.insertAdjacentHTML('afterend', h) : (vb.querySelector('.td-main') || vb).insertAdjacentHTML('afterbegin', h); }); }; }
// Workouts page: rings-style summary lives in the targets card; add heatmap + 8-week chart + history link at the bottom
{ const _w = wbPage; wbPage = function () { return _w() + mkCard() + trProg() + trHeat() + `<button type="button" class="btn" data-h3go="whistory" style="width:100%;margin-top:12px">📜 Full workout history</button>`; }; }
// ---------- easy to find: Training app (#train; #training is the old Training Center) + Home tile ----------
hubSafe(() => {
  HM_T.splice(1, 0, ['workouts', '🏋️', 'Training', 'wide', '#3fd69b', () => { const T = weT(), by = weBy(mondayOf(todayIso())), R = wbDoc().run, W = R && wbGet(R.id);
    if (W) return `▶ ${W.name} in progress`; if (!T) return 'Workouts, targets, history: set your weekly targets'; const ks = Object.keys(T), pct = Math.round(ks.reduce((a, k) => a + Math.min(1, (by[k] || 0) / T[k]), 0) / ks.length * 100); const mk = mkSum(mondayOf(todayIso())); return `${pct}% of this week’s targets${mk ? ` · 🎯 ${mk} makes` : ''} · ${trMins(todayIso(), true)} min today`; }]);
  HAPPS.train = { name: 'Training', sub: 'Workouts · targets · history', ic: '🏋️', c: '#3fd69b', home: 'workouts', tabs: ['workouts', 'whistory', 'body'], pages: () => ['workouts', 'whistory', 'body'] };
  Object.assign(HAPP_LBL, { workouts: 'Workouts', whistory: 'History', body: 'Body' });
  const h = (window.__startHash || '').replace('#', ''); if (h === 'train') { happOn = 'train'; state.sub.hub = 'workouts'; } });

// ---------- makes: per day this week (any logged entry with made: shooting sessions and practices) ----------
// One makes counter for the whole Hub: workout `made` (logger, voice, ShotCam), older `btc.makes` (Shot goal logger), and the
// post-practice prompt (day.post[event].makes) when that practice/game has no makes on its workout entry (no double counting).
const mkEx = (x) => +x.made || +x.btc?.makes || 0, mkAtt = (x) => +x.att || +x.btc?.attempts || +x.btc?.shots || 0;
function mkDay(d) { const D = dayDoc(d) || {}, ex = D.exercise || [], n = ex.reduce((a, x) => a + mkEx(x), 0); let p = 0;
  for (const [k, v] of Object.entries(D.post || {})) { const mk = +v?.makes || 0; if (!mk) continue; const id = String(k).replace(/^e:/, ''), hit = ex.find((x) => String(x.autoFrom || x.id || '').includes(id)) || (/practice|game/.test(v.type || '') ? ex.find((x) => x.type === v.type) : null); if (!hit || !mkEx(hit)) p += mk; }
  return n + p; }
const mkSum = (mon) => Array.from({ length: 7 }, (_, i) => mkDay(shiftIso(mon, i))).reduce((a, b) => a + b, 0);
function mkCard() { const t = todayIso(), mon = mondayOf(t), days = Array.from({ length: 7 }, (_, i) => shiftIso(mon, i)), M = days.map(mkDay), tot = M.reduce((a, b) => a + b, 0), last = mkSum(shiftIso(mon, -7)), mx = Math.max(50, ...M);
  const own = days.reduce((a, d) => a + (exList(d) || []).filter((x) => x.type === 'shooting').reduce((s, x) => s + (+x.made || 0), 0), 0);
  return `<section class="card mk-card"><div class="st-ch"><div><h3>🎯 Makes this week</h3><small>${tot ? `${tot} makes · ${own} on your own, ${tot - own} at practice/other${last ? ` · last week ${last}` : ''}` : 'No makes logged yet. Log a shooting session and it asks.'}</small></div><b class="mk-tot">${tot}</b></div>
    <div class="mk-bars">${days.map((d, i) => `<div class="mk-c${d === t ? ' on' : ''}" title="${fmtD(d)}: ${M[i]} makes"><small>${M[i] || ''}</small><i style="height:${M[i] / mx * 100}%"></i><em>${'MTWTFSS'[i]}</em></div>`).join('')}</div></section>`; }
