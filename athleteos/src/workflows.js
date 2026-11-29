// ===================== Hub: workflows round 1 =====================
// 1. Sunday reset (Hub Today on Sundays from noon, or the "Sunday reset" shortcut): 4 steps —
//    last week in numbers (daily score avg, training min, focus/study min, sleep avg, check-ins, shots/makes, tasks done,
//    still overdue) → brain-dump the week (Command) → Plan my work → 3 goals for the week. Goals live in doc
//    "hub-weekgoals" { weeks: { <monday>: [{ t, done }] } } and show as a "🎯 This week" card all week.
//    The summary is saved to doc "hub-weekreview" { week, at, text } for the Sunday 7 PM "Week in review" push.
// 2. After-practice log: a practice auto-logged today (roundc) without a review → "🏀 How was practice?" — what you worked
//    on (chips) + effort 1–10 → saved on that workout (focus[], rpe) and its intensity.
// 3. School-night check (Sun–Thu from 8 PM): what's due tomorrow and not done (▶ focus / Done), bag / clothes / charger,
//    lights-out time. Hides when everything is checked (hub-busy.done style: doc "hub-night" { date: { key: true } }).
let swStep = 0, swGoalsDraft = null;
const swMon = (d = todayIso()) => mondayOf(d);
const swGoals = (mon = swMon()) => doc('hub-weekgoals')?.weeks?.[mon] || [];
function swStats(end = shiftIso(swMon(), -1)) {
  const days = Array.from({ length: 7 }, (_, i) => shiftIso(end, i - 6)), S = doc('hub-score')?.days || {}, N = doc('rl-sleep')?.nights || {}, C = doc('rl-check')?.days || {};
  const sc = days.map((d) => S[d]?.score).filter((x) => x != null), sl = days.map((d) => N[d]?.asleepH).filter((x) => x > 0);
  let shots = 0, makes = 0, tr = 0; for (const d of days) { tr += hubSafe(() => trainingOf(d).mins, 0) || 0; for (const w of dayDoc(d)?.exercise || []) if (w.btc) { shots += w.btc.attempts || w.btc.shots || 0; makes += w.btc.makes || 0; } }
  const focus = (doc('hub-focus')?.log || []).filter((l) => l.date >= days[0] && l.date <= end).reduce((s, l) => s + l.mins, 0);
  const done = (doc('gp-core')?.tasks || []).filter((x) => x.done && x.created && isoDate(new Date(x.created)) >= shiftIso(days[0], -14)).length;
  const od = (hubSafe(() => ccRadar(), []) || []).filter((x) => x.bucket === 'overdue');
  return { from: days[0], to: end, score: sc.length ? Math.round(sc.reduce((a, b) => a + b, 0) / sc.length) : null, train: tr, focus, sleep: sl.length ? r1(sl.reduce((a, b) => a + b, 0) / sl.length) : null, checks: days.filter((d) => C[d]).length, shots, makes, done, overdue: od.map((x) => x.title) };
}
function swText(s) {
  return [`📊 Week of ${fmtD(s.from)}–${fmtD(s.to)}`, `Score ${s.score ?? '—'} avg · ${fmtDur(s.train)} training · ${fmtDur(s.focus)} studying`, `💤 ${s.sleep ?? '—'} h sleep avg · ☀️ ${s.checks}/7 check-ins`, s.shots ? `🏀 ${s.makes}/${s.shots} shots (${Math.round((s.makes / s.shots) * 100)}%)` : '🏀 No shots logged', s.overdue.length ? `🚨 Still overdue: ${s.overdue.slice(0, 3).join(' · ')}` : '✅ Nothing overdue'].join('\n');
}
function swSaveReview() { const t = todayIso(), end = parseIso(t).getDay() === 0 ? t : shiftIso(swMon(), -1), s = swStats(end), mon = swMon(end), cur = doc('hub-weekreview'), text = swText(s); if (cur?.week === mon && cur.text === text) return; cache['hub-weekreview'] = { v: 1, week: mon, at: Date.now(), text }; persist('hub-weekreview'); }
function swCard() {
  const t = todayIso(), dow = parseIso(t).getDay(), h = new Date().getHours(), mon = shiftIso(t, 1), next = swGoals(mon);
  if (!swStep && !(dow === 0 && h >= 12 && !next.length && !(doc('hub-weekgoals')?.later || []).includes(mon))) return '';
  const step = swStep || 1, s = swStats(shiftIso(swMon(t === mon ? t : shiftIso(t, 1)), -1));
  let body = '';
  if (step === 1) body = `<div class="sw-grid">${[['Score avg', s.score ?? '—'], ['Training', fmtDur(s.train)], ['Studying', fmtDur(s.focus)], ['Sleep avg', s.sleep != null ? s.sleep + ' h' : '—'], ['Check-ins', `${s.checks}/7`], ['Shots', s.shots ? `${s.makes}/${s.shots}` : '—']].map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>${s.overdue.length ? `<p class="small" style="margin:8px 0 0">🚨 Still overdue: ${s.overdue.slice(0, 3).map(esc).join(' · ')}</p>` : '<p class="small" style="margin:8px 0 0">✅ Nothing overdue. Clean week.</p>'}`;
  else if (step === 2) body = `<p class="small" style="margin:0 0 8px">Dump everything for this week: homework, tests, games, plans, anything on your mind.</p><button type="button" class="btn primary" data-sw="dump">🧠 Open Brain dump</button>`;
  else if (step === 3) body = `<p class="small" style="margin:0 0 8px">Find time for every deadline around practice and games.</p><button type="button" class="btn primary" data-sw="plan">🗓 Plan my work</button>`;
  else { const G = swGoalsDraft || (swGoalsDraft = next.length ? next.map((g) => g.t) : ['', '', '']); body = `<p class="small" style="margin:0 0 8px">3 goals for this week. Make them measurable.</p>${G.map((g, i) => `<input class="sw-g" data-swg="${i}" maxlength="70" value="${esc(g)}" placeholder="${['e.g. 1,000 makes', 'e.g. Turn in everything on time', 'e.g. Defense with Owen 4×'][i]}">`).join('')}`; }
  return `<section class="card sw-card"><div class="row" style="justify-content:space-between"><h3>🔄 Sunday reset</h3><span class="tiny muted">${step}/4</span></div>
    <div class="rd-steps">${['Last week', 'Dump', 'Plan', 'Goals'].map((x, i) => `<span class="${i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}">${x}</span>`).join('')}</div>${body}
    <div class="row" style="justify-content:space-between;margin-top:10px">${step > 1 ? '<button type="button" class="btn sm" data-sw="back">← Back</button>' : '<button type="button" class="btn sm ghost" data-sw="later">Later</button>'}<button type="button" class="btn primary sm" data-sw="${step < 4 ? 'next' : 'finish'}">${step < 4 ? 'Next →' : 'Done ✓'}</button></div></section>`;
}
function swGoalsCard() {
  const G = swGoals(); if (!G.length) return '';
  return `<section class="card wg-card"><h3>🎯 This week</h3><ul class="wg-list">${G.map((g, i) => `<li class="${g.done ? 'done' : ''}"><button type="button" class="bd-ck" data-wg="${i}" aria-label="Done: ${esc(g.t)}">${g.done ? '✓' : ''}</button><span>${esc(g.t)}</span></li>`).join('')}</ul></section>`;
}
// ---------- after-practice log ----------
const AP_FOCUS = ['Shooting', 'Handles', 'Defense', 'Finishing', 'Conditioning', 'Plays / team', 'Scrimmage', 'Film'];
let apPick = [], apRpe = null;
function apCard() {
  const t = todayIso(), w = (dayDoc(t)?.exercise || []).find((x) => x.source === 'auto-calendar' && x.type === 'practice' && !x.reviewed); if (!w) return '';
  return `<section class="card ap-card"><h3>🏀 How was practice?</h3><p class="small muted" style="margin:2px 0 8px">${esc(w.name)} · ${w.mins} min. 10 seconds.</p>
    <p class="rd-l">What did you work on?</p><div class="hab-add">${AP_FOCUS.map((f) => `<button type="button" class="chip${apPick.includes(f) ? ' on' : ''}" data-apf="${esc(f)}">${f}</button>`).join('')}</div>
    <p class="rd-l">Effort (1–10)</p><div class="rd-pick ap-rpe">${Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `<button type="button" class="${apRpe === n ? 'on' : ''}" data-aprpe="${n}">${n}</button>`).join('')}</div>
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:10px"><button type="button" class="btn sm ghost" data-ap="skip" data-key="${esc(w.autoFrom || w.id)}">Skip</button><button type="button" class="btn sm primary" data-ap="save" data-key="${esc(w.autoFrom || w.id)}">Save</button></div></section>`;
}
function apSave(key, skip) {
  const t = todayIso(), d = dayDoc(t, true), w = (d.exercise || []).find((x) => (x.autoFrom || x.id) === key); if (!w) return;
  for (const x of d.exercise || []) if (x.source === 'auto-calendar' && x.type === 'practice') x.reviewed = true; if (!skip) { if (!apRpe) return toast('Pick an effort'); w.focus = apPick; w.rpe = apRpe; w.int = apRpe >= 8 ? 'hard' : apRpe <= 4 ? 'light' : 'moderate'; w.kcal = hubSafe(() => exBurn(w.type, w.mins, w.int), w.kcal); }
  persist('day-' + t); apPick = []; apRpe = null; toast(skip ? 'Skipped' : 'Practice logged'); refresh();
}
// ---------- school-night check ----------
const snkDoc = () => doc('hub-night') || (cache['hub-night'] = { v: 1, days: {} });
function snkCard() {
  const t = todayIso(), dow = parseIso(t).getDay(), h = new Date().getHours(); if (!(dow >= 0 && dow <= 4 && h >= 20)) return '';
  const tm = shiftIso(t, 1); if (hubSafe(() => wpHoliday(tm), null)) return '';
  const due = (hubSafe(() => ccRadar(), []) || []).filter((x) => x.due <= tm), D = snkDoc().days?.[t] || {};
  const ck = [['bag', 'Backpack packed'], ['clothes', 'Clothes + practice gear out'], ['charge', 'Phone + laptop charging']];
  const left = due.length + ck.filter(([k]) => !D[k]).length; if (!left) return '';
  return `<section class="card snk-card"><h3>📚 School-night check</h3>${due.length ? `<p class="small" style="margin:4px 0 6px">Due tomorrow or late, not done:</p><ul class="bd-list">${due.slice(0, 4).map((x) => `<li><div class="cc-rm"><b>${esc(x.title)}</b><small>${x.bucket === 'overdue' ? 'overdue' : x.due === t ? 'due today' : 'due tomorrow'}${x.est ? ` · ~${x.est} min` : ''}</small></div><button type="button" class="btn sm" data-cffoc="${esc(x.key)}">▶</button><button type="button" class="btn sm" data-ccdone="${esc(x.key)}">Done</button></li>`).join('')}</ul>` : '<p class="small" style="margin:4px 0 6px">✅ Nothing due tomorrow.</p>'}
    <ul class="bd-list">${ck.map(([k, l]) => `<li class="${D[k] ? 'done' : ''}"><button type="button" class="bd-ck" data-snk="${k}">${D[k] ? '✓' : ''}</button><div class="cc-rm"><b>${l}</b></div></li>`).join('')}</ul>
    <p class="small" style="margin:8px 0 0">🌙 Lights out by <b>${fmtClock(hubSafe(() => rvBed(t), '22:30'))}</b></p></section>`;
}
// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => { const at = el.querySelector('.hsc-bar') || el.querySelector('.hub-head'); at?.insertAdjacentHTML('afterend', swCard() + snkCard() + apCard() + swGoalsCard()); swSaveReview(); }); }; }
document.addEventListener('input', (e) => { const g = e.target.closest?.('[data-swg]'); if (g && swGoalsDraft) swGoalsDraft[+g.dataset.swg] = g.value; });
document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-sw]'); if (s) { const k = s.dataset.sw;
    if (k === 'next') { swStep = (swStep || 1) + 1; return refresh(); } if (k === 'back') { swStep = Math.max(1, (swStep || 1) - 1); return refresh(); }
    if (k === 'later') { swStep = 0; const W = doc('hub-weekgoals') || (cache['hub-weekgoals'] = { v: 1, weeks: {} }); W.later = [...(W.later || []), shiftIso(todayIso(), 1)].slice(-8); persist('hub-weekgoals'); toast('Open it from the Sunday reset shortcut any time'); return refresh(); }
    if (k === 'dump') { swStep = 3; return go('hub', 'command'); } if (k === 'plan') { swStep = 4; return hubSafe(() => cpOpen()); }
    if (k === 'finish') { const G = (swGoalsDraft || []).map((x) => x.trim()).filter(Boolean).slice(0, 3); const d = parseIso(todayIso()).getDay(), mon = d === 0 ? shiftIso(todayIso(), 1) : swMon(); const W = doc('hub-weekgoals') || (cache['hub-weekgoals'] = { v: 1, weeks: {} }); W.weeks = { ...(W.weeks || {}), [mon]: G.map((t) => ({ t, done: false })) }; for (const k2 of Object.keys(W.weeks)) if (k2 < shiftIso(mon, -84)) delete W.weeks[k2]; persist('hub-weekgoals'); swStep = 0; swGoalsDraft = null; toast('Week set. Go get it.'); return refresh(); } }
  const g = e.target.closest('[data-wg]'); if (g) { const W = doc('hub-weekgoals'), mon = swMon(), L = W?.weeks?.[mon]; if (L?.[+g.dataset.wg]) { L[+g.dataset.wg].done = !L[+g.dataset.wg].done; persist('hub-weekgoals'); refresh(); } return; }
  const f = e.target.closest('[data-apf]'); if (f) { const k = f.dataset.apf; apPick = apPick.includes(k) ? apPick.filter((x) => x !== k) : [...apPick, k]; return refresh(); }
  const r = e.target.closest('[data-aprpe]'); if (r) { apRpe = +r.dataset.aprpe; return refresh(); }
  const a = e.target.closest('[data-ap]'); if (a) return apSave(a.dataset.key, a.dataset.ap === 'skip');
  const n = e.target.closest('[data-snk]'); if (n) { const N = snkDoc(), t = todayIso(); N.days = { ...(N.days || {}), [t]: { ...(N.days?.[t] || {}) } }; N.days[t][n.dataset.snk] = !N.days[t][n.dataset.snk]; for (const d of Object.keys(N.days)) if (d < shiftIso(t, -14)) delete N.days[d]; persist('hub-night'); return refresh(); }
});
RC_SC.reset = ['🔄', 'Sunday reset', () => { swStep = 1; go('hub', 'today'); }];
window.Ecosystem = { ...(window.Ecosystem || {}), week: { stats: swStats, text: swText, goals: swGoals } };
