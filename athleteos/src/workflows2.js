// ===================== Hub: workflows round 2 =====================
// 1. 🎯 Shot goal: weekly makes goal (doc "hub-shots" { goal }, default 1,000) vs makes logged Mon–Sun (day-*.exercise btc
//    makes). Card on Hub Today with pace ("~120 a day to get there") and a 2-field log (shots + makes → shooting workout).
// 2. 🛡️ Defense log with Owen: minutes, 1-on-1 stops out of possessions, optional slide-drill time → a workout named
//    "Defense with Owen" (counts for the defense habit) with def { stops, poss, slide }. History + best on the Season tab.
// 3. 🔥 Streak protection: from 7 PM, a "Don't break it" message in 📬 For you listing streaks still alive but not done
//    today (morning check-in, each habit, shooting days).
// 4. 🎬 Weekly film check: Season tab card — the last 2 game reviews' "fix" items as this week's film focus, "Watched my
//    film" check (doc "hub-film" { weeks: { <monday>: { watched } } }), on Sundays a reminder in 📬 For you.
const shDoc = () => doc('hub-shots') || (cache['hub-shots'] = { v: 1, goal: 1000 });
function shWeek(d = todayIso()) { const mon = mondayOf(d); let shots = 0, makes = 0, mAtt = 0; for (let i = 0; i < 7; i++) { const day = shiftIso(mon, i); makes += hubSafe(() => mkDay(day), 0) || 0; for (const w of dayDoc(day)?.exercise || []) { const a = hubSafe(() => mkAtt(w), 0) || 0; if (a) { shots += a; mAtt += hubSafe(() => mkEx(w), 0) || 0; } } } return { shots, makes, mon, pct: shots ? Math.round(mAtt / shots * 100) : null }; } // % only from sessions where shots were counted
function shCard() {
  const t = todayIso(), W = shWeek(t), goal = shDoc().goal || 1000, left = Math.max(0, goal - W.makes), days = 7 - ((parseIso(t).getDay() + 6) % 7), pct = Math.min(100, Math.round((W.makes / goal) * 100));
  return `<section class="card sh-card"><div class="row" style="justify-content:space-between"><h3>🎯 Makes this week</h3><button type="button" class="btn sm ghost" data-sh="goal">Goal ${goal.toLocaleString()}</button></div>
    <div class="wt-top" style="margin-top:4px"><span><b>${W.makes.toLocaleString()}</b> / ${goal.toLocaleString()}${W.pct != null ? ` · ${W.pct}% on ${W.shots} counted shots` : ''}</span><small class="${left ? 'muted' : 'wt-ok'}">${left ? `~${Math.ceil(left / days)} a day to get there` : 'Goal hit ✓'}</small></div>
    <div class="wt-bar sh-bar"><i style="width:${pct}%"></i></div>
    <form class="sh-f" id="sh-f"><input id="sh-a" type="number" min="1" max="2000" inputmode="numeric" placeholder="Shots" aria-label="Shots"><input id="sh-m" type="number" min="0" max="2000" inputmode="numeric" placeholder="Makes" aria-label="Makes"><button class="btn sm primary" type="submit">Log</button></form></section>`;
}
function shLog(a, m) {
  if (!(a > 0) || !(m >= 0) || m > a) return toast(m > a ? 'Makes can’t be more than shots' : 'Add shots and makes');
  hubSafe(() => addWorkout(todayIso(), { type: 'shooting', name: `Shooting · ${a} shots`, mins: Math.max(15, Math.round(a / 4)), int: 'moderate', source: 'hub', btc: { attempts: a, makes: m, shots: a, pct: Math.round((m / a) * 100) } }));
  toast(`Logged ${m}/${a} (${Math.round((m / a) * 100)}%)`); refresh();
}
// ---------- defense log ----------
function dfList() { const out = []; for (const k of Object.keys(cache).filter((k) => /^day-\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse()) for (const w of cache[k]?.exercise || []) if (w.def) out.push({ date: k.slice(4), ...w }); return out; }
function dfSheet() {
  openSheet('🛡️ Defense with Owen', `<div class="fields"><label>Minutes<input type="number" id="df-min" min="5" max="180" inputmode="numeric" value="35"></label><span></span>
    <label>1-on-1 stops<input type="number" id="df-s" min="0" max="50" inputmode="numeric" placeholder="e.g. 6"></label><label>out of possessions<input type="number" id="df-p" min="1" max="50" inputmode="numeric" placeholder="e.g. 10"></label>
    <label class="full">Slide drill time (sec, optional)<input type="number" id="df-sl" step="0.1" min="1" max="120" inputmode="decimal" placeholder="e.g. 24.5"></label>
    <label class="full">Notes<input id="df-n" maxlength="120" placeholder="e.g. Got beat on his left hand twice"></label></div>
    <div class="row"><button type="button" class="btn primary" id="df-save" style="flex:1">Save</button></div>`, (d) => {
    $('#df-save', d).addEventListener('click', () => {
      const n = (id) => { const v = $(id, d).value; return v === '' ? null : Number(v); }, s = n('#df-s'), p = n('#df-p'), mins = n('#df-min') || 35;
      if (s != null && p != null && s > p) return toast('Stops can’t be more than possessions');
      hubSafe(() => addWorkout(todayIso(), { type: 'skill', name: 'Defense with Owen', mins, int: 'hard', source: 'hub', notes: $('#df-n', d).value.trim(), def: { stops: s, poss: p, slide: n('#df-sl') } }));
      closeSheet(); toast(s != null && p ? `Defense logged · ${s}/${p} stops` : 'Defense logged 🛡️'); refresh();
    });
  });
}
function dfCard() {
  const L = dfList().slice(0, 6), st = L.filter((x) => x.def?.poss), sl = L.map((x) => x.def?.slide).filter((x) => x > 0);
  const pct = st.length ? Math.round((st.reduce((a, x) => a + x.def.stops, 0) / st.reduce((a, x) => a + x.def.poss, 0)) * 100) : null;
  return `<section class="card df-card"><div class="row" style="justify-content:space-between"><h3>🛡️ Defense with Owen</h3><button type="button" class="btn sm primary" data-df="log">＋ Log session</button></div>
    ${L.length ? `<p class="small" style="margin:4px 0 8px">${L.length} recent session${L.length > 1 ? 's' : ''}${pct != null ? ` · <b>${pct}%</b> stops` : ''}${sl.length ? ` · best slide <b>${Math.min(...sl)} s</b>` : ''}</p><ul class="sn-list">${L.map((x) => `<li style="border-left-color:#64748b"><div class="cc-rm"><b>${fmtD(x.date)} · ${x.mins} min${x.def?.poss ? ` · ${x.def.stops}/${x.def.poss} stops` : ''}${x.def?.slide ? ` · slide ${x.def.slide} s` : ''}</b>${x.notes ? `<small>${esc(x.notes)}</small>` : ''}</div></li>`).join('')}</ul>` : '<p class="small muted" style="margin:4px 0 0">Log each session: 1-on-1 stops and your slide-drill time. Watch the numbers climb.</p>'}</section>`;
}
// ---------- streaks ----------
function stkAtRisk(t = todayIso()) {
  const out = [], y = shiftIso(t, -1), run = (fn) => { let n = 0, d = y; while (n < 365 && fn(d)) { n++; d = shiftIso(d, -1); } return n; };
  const C = doc('rl-check')?.days || {}; if (!C[t]) { const n = run((d) => !!C[d]); if (n >= 2) out.push(`☀️ Morning check-in (${n} days)`); }
  for (const h of hbDoc().list || []) { if (hubSafe(() => hbDone(h, t), true)) continue; const n = run((d) => hubSafe(() => hbDone(h, d), false)); if (n >= 2) out.push(`${h.icon || '✅'} ${h.name} (${n} days)`); }
  const shot = (d) => (dayDoc(d)?.exercise || []).some((w) => w.btc || w.type === 'shooting'); if (!shot(t)) { const n = run(shot); if (n >= 2) out.push(`🏀 Shooting (${n} days in a row)`); }
  return out;
}
// ---------- film ----------
const flDoc = () => doc('hub-film') || (cache['hub-film'] = { v: 1, weeks: {} });
function flFocus() { return (hubSafe(() => snGames(), []) || []).filter((g) => g.review?.fix).slice(-2).reverse().map((g) => ({ opp: g.opp, fix: g.review.fix })); }
function flCard() {
  const mon = mondayOf(todayIso()), w = flDoc().weeks?.[mon] || {}, F = flFocus();
  return `<section class="card fl-card"><div class="row" style="justify-content:space-between"><h3>🎬 Film check</h3><button type="button" class="btn sm${w.watched ? '' : ' primary'}" data-fl="watched">${w.watched ? '✓ Watched this week' : 'Watched my film'}</button></div>
    ${F.length ? `<p class="small" style="margin:6px 0 4px">Watch for these (from your last reviews):</p><ul class="sn-sc">${F.map((x) => `<li>🔧 <b>${esc(x.fix)}</b> <span class="muted">· vs ${esc(x.opp || 'last game')}</span></li>`).join('')}</ul>` : '<p class="small muted" style="margin:6px 0 0">After each game, the review’s “what do I fix” shows up here as your film focus.</p>'}
    <p class="tiny muted" style="margin:8px 0 0">Then work on it in Training Center this week.</p></section>`;
}
// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => { const w = el.querySelector('.wt-card'); (w || el.querySelector('.hsc-bar') || el.querySelector('.hub-head'))?.insertAdjacentHTML('afterend', shCard()); }); }; }
{ const _s = HUB.season; HUB.season = (el) => { _s(el); hubSafe(() => { const c = el.querySelector('.sn-stats') || el.querySelector('.card:last-child'); c?.insertAdjacentHTML('afterend', flCard() + dfCard()); }); }; }
{ const _m = ibMsgs; ibMsgs = function (t = todayIso()) { const M = _m(t), n = nowM(); try {
  if (n >= 19 * 60) { const R = stkAtRisk(t); if (R.length) M.push({ id: 'streak', at: 19 * 60, icon: '🔥', title: 'Don’t break it', text: R.join('\n') + '\nStill time tonight.' }); }
  if (parseIso(t).getDay() === 0 && n >= 12 * 60 && !flDoc().weeks?.[mondayOf(t)]?.watched && flFocus().length) M.push({ id: 'film', at: 12 * 60, icon: '🎬', title: 'Weekly film check', text: `Watch your last game. Look for: ${flFocus().map((x) => x.fix).join(' · ')}` });
} catch {} return M.sort((a, b) => b.at - a.at); }; }
document.addEventListener('submit', (e) => { if (e.target.id !== 'sh-f') return; e.preventDefault(); shLog(Number($('#sh-a').value), Number($('#sh-m').value)); });
document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-sh]'); if (s) { openSheet('Weekly makes goal', `<div class="fields"><label class="full">Makes per week<input type="number" id="sh-g" min="50" max="10000" step="50" inputmode="numeric" value="${shDoc().goal || 1000}"></label></div><div class="row"><button type="button" class="btn primary" id="sh-gs" style="flex:1">Save</button></div>`, (d) => $('#sh-gs', d).addEventListener('click', () => { const g = Number($('#sh-g', d).value); if (!(g >= 50)) return toast('At least 50'); const D = shDoc(); D.goal = Math.round(g); persist('hub-shots'); closeSheet(); refresh(); })); return; }
  if (e.target.closest('[data-df]')) return dfSheet();
  if (e.target.closest('[data-fl]')) { const F = flDoc(), mon = mondayOf(todayIso()); F.weeks = { ...(F.weeks || {}), [mon]: { watched: !F.weeks?.[mon]?.watched } }; persist('hub-film'); return refresh(); }
});
RC_SC.defense = ['🛡️', 'Log defense', () => dfSheet()];
window.Ecosystem = { ...(window.Ecosystem || {}), shots: shWeek, streaks: stkAtRisk, defense: dfList };
