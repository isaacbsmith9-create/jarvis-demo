// ===================== Hub: Busy-day mode =====================
// A day is busy when there's a game / varsity sit on the calendar, or ≥ 4.5 h of practice, events and non-school blocks
// (sleep and school excluded). You can also turn it on or off for a day (doc "hub-busy" { days: { date: 'on'|'off' },
// done: { date: { key: true } } }). On a busy day Hub Today shows a "🔥 Busy day" card on top with only the must-dos
// (check-in, overdue / due today, Top 3, game prep with meal times, lights out) and hides the nice-to-have cards
// (templates, trends, why, plan week, habits, deadline radar, falling-through-the-cracks, score, actions, brief, sync)
// until "Show everything". "Push the rest to tomorrow" moves today's not-done focus / work-plan blocks for things not due
// until after tomorrow, and non-urgent Top 3 tasks, to tomorrow. Loads after round4 so it can hide after the layout runs.
const BD_HIDE = ['r2-tpl', 're-trend', 're-why', 'wp-card', 'hab-card', 'cc-today', 'ap-quiet', 'r2-score', 'ac', 'hb', 'sync-card'];
let bdAll = false;
const bdDoc = () => doc('hub-busy') || (cache['hub-busy'] = { v: 1, days: {}, done: {} });
function bdLoad(d) {
  const its = hubSafe(() => tdItems(d), []) || [];
  return its.filter((x) => x.type !== 'sleep' && x.type !== 'school' && !/^school\b/i.test(x.title || '')).reduce((s, x) => s + (x.mins || 30), 0);
}
function bdGame(d) { return (hubSafe(() => snSched(d, d), []) || []).find((s) => s.kind !== 'scout') || null; }
function bdAuto(d) { const g = bdGame(d), m = bdLoad(d); return g ? `${g.kind === 'sit' ? 'Varsity game' : 'Game'} ${g.home === 'away' ? '@' : 'vs'} ${g.opp}` : m >= 270 ? `${fmtDur(m)} scheduled` : null; }
function bdOn(d = todayIso()) { const o = bdDoc().days?.[d]; return o === 'on' ? true : o === 'off' ? false : !!bdAuto(d); }
function bdMust(d = todayIso()) {
  const out = [], g = bdGame(d);
  if (!hubSafe(() => rdDone(d), true)) out.push({ k: 'check', t: '20-second check-in', act: 'check' });
  const dueL = (hubSafe(() => ccRadar(), []) || []).filter((x) => x.due <= d).sort((a, b) => (b.due === d) - (a.due === d) || a.due.localeCompare(b.due));
  for (const x of dueL.slice(0, 3)) out.push({ k: 'due:' + x.key, t: `${x.due < d ? '🚨 ' : ''}${x.title}`, sub: x.due < d ? 'overdue' : 'due today', focus: x.key, done: false });
  if (dueL.length > 3) out.push({ k: 'more', t: `+${dueL.length - 3} more due`, sub: 'see them all in Command', act: 'cmd' });
  for (const x of (doc('gp-core')?.tasks || []).filter((y) => y.top === d && !y.done && !(y.due && y.due <= d))) out.push({ k: 'top:' + x.id, t: x.title, sub: 'Top 3' });
  if (g?.time) { const st = toMinT(g.time), jv = g.kind === 'jv+sit' ? st - 90 : st; // JV tips about 1.5 h before varsity
    out.push({ k: 'meal', t: `Real meal by ${fmtClock(ccHHMM(jv - 180))}`, sub: 'carbs + protein, 3 h before' });
    out.push({ k: 'snack', t: `Snack + water ${fmtClock(ccHHMM(jv - 75))}`, sub: 'banana, PB&J or granola bar' });
    out.push({ k: 'bag', t: 'Pack your bag', sub: 'shoes, socks, jersey, water, sleeves' });
    if (hubSafe(() => snTeam(g.key), null)) out.push({ k: 'scout', t: `Read scouting notes: ${g.opp}`, act: 'scout' });
    out.push({ k: 'log', t: 'After: log your box score + review', act: 'season' });
  }
  out.push({ k: 'bed', t: `Lights out by ${fmtClock(hubSafe(() => rvBed(d), '22:30'))}`, sub: 'busy days need the sleep' });
  const D = bdDoc().done?.[d] || {}; return out.map((x) => ({ ...x, done: !!D[x.k] || (x.k === 'check' && hubSafe(() => rdDone(d), false)) }));
}
function bdMovable(d = todayIso()) {
  const tm = shiftIso(d, 1), R = Object.fromEntries((hubSafe(() => ccRadar(), []) || []).map((x) => [x.key, x])), n = nowM();
  const blocks = (doc('gp-d-' + d)?.blocks || []).filter((b) => !b.done && b.type === 'focus' && toMinT(b.start) + (b.mins || 30) > n && (!b.for || !R[b.for] || R[b.for].due > tm));
  const tasks = (doc('gp-core')?.tasks || []).filter((x) => x.top === d && !x.done && !x.u && !(x.due && x.due <= tm));
  return { blocks, tasks };
}
function bdPush(d = todayIso()) {
  const tm = shiftIso(d, 1), { blocks, tasks } = bdMovable(d); if (!blocks.length && !tasks.length) return toast('Nothing to move');
  if (blocks.length) { const D = doc('gp-d-' + d); D.blocks = D.blocks.filter((b) => !blocks.includes(b)); persist('gp-d-' + d); const k = 'gp-d-' + tm, T = doc(k) || (cache[k] = { blocks: [], entries: [], night: { done: {}, completedAt: null } }); T.blocks = [...(T.blocks || []), ...blocks.map((b) => ({ ...b, src: b.src || 'Busy day' }))]; persist(k); }
  if (tasks.length) { for (const x of tasks) x.top = tm; persist('gp-core'); }
  hubSafe(() => saveBrief()); toast(`Moved ${blocks.length + tasks.length} thing${blocks.length + tasks.length > 1 ? 's' : ''} to tomorrow`); refresh();
}
function bdCard(d = todayIso()) {
  const on = bdOn(d), why = bdAuto(d), ov = bdDoc().days?.[d];
  if (!on && !why) return '';
  if (!on) return `<section class="card bd-off"><span class="small">Busy day detected (${esc(why)}), turned off.</span><button type="button" class="btn sm" data-bd="on">🔥 Busy-day mode</button></section>`;
  const L = bdMust(d), left = L.filter((x) => !x.done).length, mv = bdMovable(d), nmv = mv.blocks.length + mv.tasks.length;
  return `<section class="card bd-card"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h3>🔥 Busy day</h3><p class="small muted" style="margin:2px 0 0">${why ? esc(why) + ' · ' : ''}just the must-dos${left ? ` · ${left} left` : ' · all done ✓'}</p></div><button type="button" class="btn sm ghost" data-bd="off" aria-label="Turn busy-day mode off">${ov === 'on' || !why ? 'Turn off' : 'Not busy'}</button></div>
    <ul class="bd-list">${L.map((x) => `<li class="${x.done ? 'done' : ''}"><button type="button" class="bd-ck" data-bdck="${esc(x.k)}" aria-label="Done: ${esc(x.t)}">${x.done ? '✓' : ''}</button><div class="cc-rm"><b>${esc(x.t)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</div>${x.focus && !x.done ? `<button type="button" class="btn sm" data-cffoc="${esc(x.focus)}">▶</button>` : x.act === 'check' && !x.done ? '<button type="button" class="btn sm" data-rv="check">Go</button>' : x.act === 'cmd' ? '<button type="button" class="btn sm" data-bd="cmd">Open</button>' : x.act === 'scout' ? `<button type="button" class="btn sm" data-snscout="${esc(bdGame(d)?.key || '')}" data-name="${esc(bdGame(d)?.opp || '')}">Open</button>` : ''}</li>`).join('')}</ul>
    <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">${nmv ? `<button type="button" class="btn sm primary" data-bd="push">Push ${nmv} non-urgent thing${nmv > 1 ? 's' : ''} to tomorrow</button>` : ''}<button type="button" class="btn sm" data-bd="all">${bdAll ? 'Hide extras' : 'Show everything'}</button></div></section>`;
}
// ---------- wiring (outermost HUB.today wrapper: runs after the layout) ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => {
  const head = el.querySelector('.hub-head'); if (!head) return; head.insertAdjacentHTML('afterend', bdCard());
  if (bdOn() && !bdAll) for (const c of BD_HIDE) el.querySelectorAll('.' + c).forEach((x) => { if (x.closest('.hub-head')) return; x.hidden = true; });
}); }; }
{ const _bf = briefFor; briefFor = function (date) { const B = _bf(date); try { if (bdOn(date)) { B.lines.splice(1, 0, `🔥 Busy day${bdAuto(date) ? ` (${bdAuto(date)})` : ''}: must-dos only`); B.text = B.lines.join('\n'); } } catch {} return B; }; window.Ecosystem = { ...(window.Ecosystem || {}), brief: briefFor }; }
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-bdck]'); if (c) { const B = bdDoc(), t = todayIso(), k = c.dataset.bdck; B.done = { ...(B.done || {}), [t]: { ...(B.done?.[t] || {}) } }; if (B.done[t][k]) delete B.done[t][k]; else B.done[t][k] = true; for (const dd of Object.keys(B.done)) if (dd < shiftIso(t, -14)) delete B.done[dd]; persist('hub-busy'); return refresh(); }
  const b = e.target.closest('[data-bd]'); if (!b) return; const k = b.dataset.bd, B = bdDoc(), t = todayIso();
  if (k === 'on' || k === 'off') { B.days = { ...(B.days || {}), [t]: k }; persist('hub-busy'); bdAll = false; toast(k === 'on' ? 'Busy-day mode on: just the must-dos' : 'Busy-day mode off'); return refresh(); }
  if (k === 'push') return bdPush(t);
  if (k === 'all') { bdAll = !bdAll; return refresh(); }
  if (k === 'season') return go('hub', 'season');
  if (k === 'cmd') return go('hub', 'command');
});
RC_SC.busy = ['🔥', 'Busy day', () => { const B = bdDoc(), t = todayIso(); B.days = { ...(B.days || {}), [t]: bdOn(t) ? 'off' : 'on' }; persist('hub-busy'); go('hub', 'today'); }];
window.Ecosystem = { ...(window.Ecosystem || {}), busy: { on: bdOn, must: bdMust, auto: bdAuto, movable: bdMovable } };
