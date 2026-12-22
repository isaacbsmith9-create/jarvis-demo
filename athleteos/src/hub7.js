// ===================== The Hub — v7: Body v2 (journal · tests · soreness map · load) =====================
//  · Behavior journal (doc "hub-journal" { days: { date: { key: true|false } } }, date = the day the behavior happened):
//    9 yes/no taps each morning about yesterday. "What moves your numbers" compares the NEXT morning's readiness, pulse
//    and sleep on yes days vs no days (needs 3+ of each). Correlation only, and the card says so.
//  · Body tests: reads/writes Athlete OS tests (aos-tests, same records and PRs) and body weight (core.weights).
//  · Soreness map: front + back figure; tap an area to set today's soreness (a little / sore / very / none). Writes the
//    same rl-body soreness records the check-in writes (source "hub-map"), so readiness, Recovery and Body all see it.
//    An area sore 4+ of the last 14 days is flagged.
//  · Training load: last 7 days of load vs the 28-day weekly average (acute:chronic). Needs 8+ training days in 28.
//    Over 1.5 → warning (Body + For you), 1.3–1.5 caution, 0.8–1.3 sweet spot, under 0.8 low.
const H7_B = [['late', 'Ate within 2 h of bed'], ['screens', 'Phone in bed'], ['ontime', 'In bed on time'], ['water', 'Hit water goal'], ['protein', 'Hit protein goal'], ['stretch', 'Stretched / mobility'], ['caffeine', 'Caffeine after 2 PM'], ['nap', 'Napped'], ['stress', 'Stressed']];
const h7J = () => doc('hub-journal') || (cache['hub-journal'] = { v: 1, days: {} });
const h7Yday = () => shiftIso(todayIso(), -1);
function h7Auto(d) { // pre-fill from logged data when we know it
  const o = {}; hubSafe(() => { const W = h2Hydro(d); if (W.have > 0) o.water = W.have >= W.G; });
  hubSafe(() => { const P = targets(d).protein; if (P && hasFood(d)) o.protein = (totalsOf(d).protein || 0) >= P; }); return o;
}
const h7Day = (d) => ({ ...h7Auto(d), ...(h7J().days?.[d] || {}) });
const h7Logged = (d) => Object.keys(h7J().days?.[d] || {}).length >= 3;
function h7Set(d, k, v) { const J = h7J(); J.days = { ...(J.days || {}) }; const x = { ...(J.days[d] || {}) }; if (x[k] === v) delete x[k]; else x[k] = v; J.days[d] = x; for (const q of Object.keys(J.days)) if (q < shiftIso(todayIso(), -200)) delete J.days[q]; persist('hub-journal'); h7Dirty = true; }
function h7Sheet(d = h7Yday()) {
  const D = h7Day(d), rows = () => H7_B.map(([k, l]) => `<li><span>${l}</span><div class="h7-yn"><button type="button" class="${D[k] === true ? 'on y' : ''}" data-h7j="${k}" data-v="1" data-d="${d}">Yes</button><button type="button" class="${D[k] === false ? 'on n' : ''}" data-h7j="${k}" data-v="0" data-d="${d}">No</button></div></li>`).join('');
  openSheet(`📓 ${d === h7Yday() ? 'Yesterday' : fmtDL(d)}`, `<p class="small muted" style="margin:0 0 8px">Quick taps about ${d === h7Yday() ? 'yesterday and last night' : 'that day'}. After 2–3 weeks the Hub shows which habits move your recovery.</p><ul class="h7-jl">${rows()}</ul><button type="button" class="btn primary" data-close style="width:100%;margin-top:12px">Done</button>`, () => {});
}
function h7Impact() {
  const J = h7J().days || {}, P = doc('hub-pulse')?.days || {}, N = doc('rl-sleep')?.nights || {}, out = [];
  const days = Object.keys(J).filter((d) => d < todayIso()).sort();
  for (const [k, l] of H7_B) {
    const Y = [], No = []; for (const d of days) { const v = h7Day(d)[k]; if (v == null) continue; const nx = shiftIso(d, 1), r = hubSafe(() => hpReady(nx), null); if (r == null) continue; (v ? Y : No).push({ r, p: P[nx]?.rhr ?? null, s: N[nx]?.asleepH ?? null }); }
    if (Y.length < 3 || No.length < 3) continue;
    const av = (a, f) => { const v = a.map(f).filter((x) => x != null); return v.length >= 2 ? v.reduce((s, x) => s + x, 0) / v.length : null; };
    const dr = av(Y, (x) => x.r) - av(No, (x) => x.r), dp = av(Y, (x) => x.p) != null && av(No, (x) => x.p) != null ? av(Y, (x) => x.p) - av(No, (x) => x.p) : null, ds = av(Y, (x) => x.s) != null && av(No, (x) => x.s) != null ? av(Y, (x) => x.s) - av(No, (x) => x.s) : null;
    out.push({ k, l, dr: Math.round(dr), dp: dp == null ? null : Math.round(dp), ds: ds == null ? null : r1(ds), ny: Y.length, nn: No.length });
  }
  return { rows: out.sort((a, b) => Math.abs(b.dr) - Math.abs(a.dr)), days: days.length };
}
function h7ImpactCard() {
  const I = h7Impact(), logged = Object.keys(h7J().days || {}).filter((d) => h7Logged(d)).length;
  return `<section class="card h7-imp"><div class="row" style="justify-content:space-between"><h3>🧪 What moves your numbers</h3><button type="button" class="btn sm${h7Logged(h7Yday()) ? '' : ' primary'}" data-h7="j">${h7Logged(h7Yday()) ? 'Edit yesterday' : 'Log yesterday'}</button></div>
    ${I.rows.length ? `<ul class="h7-il">${I.rows.slice(0, 6).map((x) => `<li><span>${esc(x.l)}</span><b class="${x.dr >= 3 ? 'up' : x.dr <= -3 ? 'dn' : ''}">${x.dr > 0 ? '+' : ''}${x.dr}</b><small>readiness next day${x.ds != null && Math.abs(x.ds) >= 0.3 ? ` · ${x.ds > 0 ? '+' : ''}${x.ds} h sleep` : ''}${x.dp != null && Math.abs(x.dp) >= 2 ? ` · pulse ${x.dp > 0 ? '+' : ''}${x.dp}` : ''} · ${x.ny} yes / ${x.nn} no</small></li>`).join('')}</ul><p class="tiny muted" style="margin:8px 0 0">Yes days vs no days, from your own logs. It shows a pattern, not proof of cause.</p>`
    : `<p class="small muted" style="margin:6px 0 0">${logged} day${logged === 1 ? '' : 's'} logged. Each habit needs at least 3 yes and 3 no days (with a check-in the next morning) before it shows up here. Usually 2–3 weeks.</p>`}</section>`;
}
// ---------- body tests ----------
const H7_T = ['vert', 'appvert', 'lane', 'sprint20', 'pushups'];
function h7TestsCard() {
  const tf = (t, v) => hubSafe(() => fmtVal(t, v), String(v)), rows = H7_T.map((id) => { const t = hubSafe(() => testById(id), null); if (!t) return ''; const rs = hubSafe(() => resultsOf(id), []) || [], last = rs[rs.length - 1], pr = hubSafe(() => prOf(id), null), first = rs[0];
    const ch = last && first && rs.length > 1 ? last.value - first.value : null, good = ch == null ? null : t.better === 'lower' ? ch < 0 : ch > 0;
    return `<li><button type="button" data-h7t="${id}"><span>${esc(t.name)}</span><b>${last ? tf(t, last.value) : '—'}</b><small>${last ? `${fmtD(last.date)}${pr && pr.id === last.id && rs.length > 1 ? ' · PR 🏆' : pr ? ` · PR ${tf(t, pr.value)}` : ''}${ch ? ` · <em class="${good ? 'up' : 'dn'}">${ch > 0 ? '+' : ''}${r1(ch)}</em>` : ''}` : 'tap to add'}</small></button></li>`; }).join('');
  const W = (core().weights || []).slice(-1)[0], all = doc('aos-tests')?.results || [], lastAny = all.map((r) => r.date).sort().slice(-1)[0], due = !lastAny || daysBetween(lastAny, todayIso()) >= 28;
  return `<section class="card h7-tests"><div class="row" style="justify-content:space-between"><h3>📏 Body tests</h3><a class="btn sm ghost" href="athlete.html#train-tests" data-ml>All tests →</a></div>
    ${due ? `<p class="small h7-due">🗓️ Test day is due${lastAny ? ` (last ${fmtD(lastAny)})` : ''}. Test once a month, same time of day, after a warm-up.</p>` : ''}
    <ul class="h7-tl">${rows}<li><button type="button" data-h7="w"><span>Body weight</span><b>${W ? W.lb + ' lb' : '—'}</b><small>${W ? fmtD(W.date) : 'tap to add'}</small></button></li></ul></section>`;
}
function h7Weight() {
  openSheet('Body weight', `<label>Weight (lb)<input id="h7-w" type="number" inputmode="decimal" step="0.1" placeholder="e.g. 155"></label><button type="button" class="btn primary" data-h7="wsave" style="width:100%;margin-top:10px">Save</button>`, () => {});
  setTimeout(() => document.getElementById('h7-w')?.focus(), 50);
}
// ---------- soreness map ----------
const H7_PTS = { front: [['shoulders', 30, 50], ['shoulders', 70, 50], ['hips', 34, 94], ['hips', 66, 94], ['groin', 50, 112], ['quads', 41, 136], ['quads', 59, 136], ['knees', 42, 164], ['knees', 58, 164], ['ankles', 42, 205], ['ankles', 58, 205]], back: [['shoulders', 30, 50], ['shoulders', 70, 50], ['lower-back', 50, 88], ['hamstrings', 41, 135], ['hamstrings', 59, 135], ['calves', 41, 182], ['calves', 59, 182]] };
const H7_FIG = '<circle cx="50" cy="20" r="11"/><path d="M36 36h28a8 8 0 0 1 8 8l4 46a4 4 0 0 1-8 1l-4-34v42l3 107a5 5 0 0 1-10 0l-7-96-7 96a5 5 0 0 1-10 0l3-107V57l-4 34a4 4 0 0 1-8-1l4-46a8 8 0 0 1 8-8z"/>';
function h7SoreDays(area, n = 14) { const t = todayIso(), s = new Set(); for (const r of doc('rl-body')?.records || []) if (r.area === area && r.kind === 'soreness' && (r.soreness || 0) >= 2 && r.date > shiftIso(t, -n) && r.date <= t) s.add(r.date); return s.size; }
function h7MapCard() {
  const now = Object.fromEntries(hubSafe(() => rvSore(todayIso()), []) || []), lv = (a) => now[a] || 0, col = (v) => (v >= 4 ? '#fb7185' : v >= 3 ? '#fb923c' : v >= 2 ? '#fbbf24' : 'rgba(140,160,255,.25)');
  const fig = (side) => `<svg viewBox="0 0 100 230" class="h7-fig" role="group" aria-label="${side} of body"><g class="h7-sil">${H7_FIG}</g>${H7_PTS[side].map(([a, x, y]) => `<g class="h7-pt" data-h7s="${a}" role="button" tabindex="0" aria-label="${esc((RV_AREAS.find((q) => q[0] === a) || [a, a])[1])}: ${['none', '', 'a little', 'sore', 'very sore'][lv(a)] || 'none'}"><circle cx="${x}" cy="${y}" r="7.5" fill="${col(lv(a))}" class="${lv(a) ? 'on' : ''}"/></g>`).join('')}<text x="50" y="227" text-anchor="middle" class="h3-ax">${side === 'front' ? 'FRONT' : 'BACK'}</text></svg>`;
  const rep = RV_AREAS.map(([a, l]) => [l, h7SoreDays(a)]).filter(([, n]) => n >= 4).sort((a, b) => b[1] - a[1]);
  const fixes = Object.keys(now).map((a) => [a, hubSafe(() => RV_FIX[a], '')]).filter(([, f]) => f);
  return `<section class="card h7-map"><div class="row" style="justify-content:space-between"><h3>🩹 Soreness map</h3><span class="tiny muted">tap to set today</span></div>
    <div class="h7-figs">${fig('front')}${fig('back')}</div>
    <div class="h7-leg"><span><i style="background:#fbbf24"></i>a little</span><span><i style="background:#fb923c"></i>sore</span><span><i style="background:#fb7185"></i>very</span></div>
    ${rep.length ? `<p class="small h7-due">⚠️ ${rep.map(([l, n]) => `<b>${esc(l)}</b> sore ${n} of the last 14 days`).join(' · ')}. If it keeps coming back, tell your trainer or coach.</p>` : ''}
    ${fixes.length ? `<ul class="h6-parts">${fixes.map(([a, f]) => `<li><span>${esc((RV_AREAS.find((q) => q[0] === a) || [a, a])[1])}</span><small style="text-align:right;max-width:65%">${esc(f)}</small></li>`).join('')}</ul>` : ''}</section>`;
}
function h7Sore(area) {
  const t = todayIso(), cur = Object.fromEntries(hubSafe(() => rvSore(t), []) || [])[area] || 0, nx = cur >= 4 ? 0 : cur >= 3 ? 4 : cur >= 2 ? 3 : 2;
  const B = doc('rl-body') || (cache['rl-body'] = { records: [] }); B.records = (B.records || []).filter((r) => !(r.date === t && r.area === area && r.kind === 'soreness'));
  if (nx) for (const side of ['L', 'R']) B.records.push({ id: uid('bm'), area, side, key: `${area}:${side}`, kind: 'soreness', soreness: nx, tightness: 0, discomfort: 0, mobility: null, notes: '', date: t, at: Date.now(), createdAt: Date.now(), updatedAt: Date.now(), source: 'hub-map' });
  persist('rl-body'); hubSafe(() => navigator.vibrate?.(10)); refresh();
}
// ---------- training load ----------
function h7Acwr() {
  const t = todayIso(), L = Array.from({ length: 28 }, (_, i) => hubSafe(() => h6Load(shiftIso(t, i - 27)).load, 0) || 0), acute = L.slice(-7).reduce((a, b) => a + b, 0), chronic = L.reduce((a, b) => a + b, 0) / 4, days = L.filter((x) => x > 0).length;
  if (days < 8 || chronic <= 0) return { ok: false, days };
  const r = Math.round(acute / chronic * 100) / 100, z = r > 1.5 ? ['spike', 'Spike: high injury risk', 'Big jump vs your normal. Cut extra conditioning and jumping for a few days, sleep more.'] : r > 1.3 ? ['caution', 'Caution', 'Building fast. Keep the next few days moderate.'] : r >= 0.8 ? ['good', 'Sweet spot', 'Load is steady. Keep it here.'] : ['low', 'Low', 'Lighter than usual. Fine for rest weeks; ease back in, don’t jump straight to max.'];
  return { ok: true, r, acute: Math.round(acute), chronic: Math.round(chronic), z, days };
}
function h7LoadCard() {
  const A = h7Acwr();
  if (!A.ok) return `<section class="card h7-load"><h3>📈 Training load</h3><p class="small muted" style="margin:6px 0 0">Needs about 3 weeks of logged training (${A.days} of 8 training days so far). Then it warns you when your load spikes.</p></section>`;
  const x = Math.min(100, A.r / 2 * 100);
  return `<section class="card h7-load ${A.z[0]}"><div class="row" style="justify-content:space-between"><h3>📈 Training load</h3><span class="tag">${A.z[1]}</span></div>
    <div class="h6-big"><b>${A.r.toFixed(2)}</b><div><span class="h7-gauge"><i class="lo"></i><i class="ok"></i><i class="ca"></i><i class="sp"></i><em style="left:${x}%"></em></span><small>this week vs your 4-week average</small></div></div>
    <p class="small" style="margin:6px 0 0">${A.z[2]}</p></section>`;
}
// ---------- wiring ----------
{ const _b = HUB.body; HUB.body = (el) => { _b(el); hubSafe(() => { const after = el.querySelectorAll('.h6-card'); const at = after[after.length - 1] || el.querySelector('.h5-sum'); at?.insertAdjacentHTML('afterend', h7LoadCard() + h7MapCard() + h7ImpactCard() + h7TestsCard()); }); }; }
{ const _i = HUB.insights; HUB.insights = (el) => { _i(el); hubSafe(() => el.querySelector('.h5-head')?.insertAdjacentHTML('afterend', h7ImpactCard())); }; }
{ const _d = h6Dials; h6Dials = function () { const h = _d(); return nowM() < 12 * 60 && !h7Logged(h7Yday()) ? h.replace(/(<button type="button" class="h6-pchip"[^]*?<\/button>)?$/, (m) => `<div class="h6-chips">${m || ''}<button type="button" class="h6-pchip j" data-h7="j">📓 Log yesterday · 9 taps</button></div>`) : h; }; }
{ const _m = ibMsgs; ibMsgs = function (t = todayIso()) { const M = _m(t); hubSafe(() => { const A = h7Acwr(); if (A.ok && A.r > 1.5 && nowM() >= 6 * 60) M.push({ id: 'load', at: 6 * 60 + 5, icon: '📈', title: 'Training load spike', text: `This week’s load is ${A.r.toFixed(2)}× your 4-week average.\n${A.z[2]}` }); }); return M.sort((a, b) => b.at - a.at); }; }
{ const _k = h4KItems; h4KItems = function () { const L = _k(); L.splice(2, 0, { ic: '📓', t: 'Log yesterday (journal)', s: 'Body', run: () => h7Sheet() }, { ic: '📏', t: 'Add a body test', s: 'Body', run: () => hubSafe(() => ACTIONS['add-test']({ dataset: {} })) }, { ic: '⚖️', t: 'Log body weight', s: 'Body', run: () => h7Weight() }); return L; }; }
document.addEventListener('click', (e) => {
  const j = e.target.closest('[data-h7j]'); if (j) { h7Set(j.dataset.d, j.dataset.h7j, j.dataset.v === '1'); const d = j.dataset.d, D = h7Day(d); j.closest('.h7-yn').querySelectorAll('button').forEach((b) => { const on = D[b.dataset.h7j] === (b.dataset.v === '1'); b.className = on ? `on ${b.dataset.v === '1' ? 'y' : 'n'}` : ''; }); return; }
  const s = e.target.closest('[data-h7s]'); if (s) return h7Sore(s.dataset.h7s);
  const t = e.target.closest('[data-h7t]'); if (t) return hubSafe(() => ACTIONS['add-test']({ dataset: { tid: t.dataset.h7t } }));
  const b = e.target.closest('[data-h7]'); if (!b) return; const k = b.dataset.h7;
  if (k === 'j') return h7Sheet();
  if (k === 'w') return h7Weight();
  if (k === 'wsave') { const v = Number(document.getElementById('h7-w')?.value); if (!(v > 50 && v < 500)) return toast('Enter your weight in pounds'); const c = core(), d = todayIso(); c.weights = [...(c.weights || []).filter((w) => w.date !== d), { date: d, lb: r1(v) }].sort((a, z) => a.date.localeCompare(z.date)); if (c.profile) c.profile.weightLb = r1(v); persist('core'); hubSafe(() => closeSheet()); toast(`Weight ${r1(v)} lb saved`); refresh(); }
});
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-h7s]')) { e.preventDefault(); h7Sore(e.target.closest('[data-h7s]').dataset.h7s); } });
let h7Dirty = false;
hubSafe(() => document.getElementById('sheet')?.addEventListener('close', () => { if (h7Dirty) { h7Dirty = false; setTimeout(() => refresh(), 30); } }));
window.Ecosystem = { ...(window.Ecosystem || {}), body2: { impact: h7Impact, acwr: h7Acwr, sore: h7Sore } };
