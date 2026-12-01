// ===================== Hub: "Tell the Hub" — one box for everything =====================
// At the top of Hub Today (under 📬 For you) and the "Tell the Hub" shortcut: talk or type anything, any time. Claude turns
// it into one checklist across every app; nothing saves until "Save all":
//   food (macros; saved foods use their exact numbers) · water · training (shots/makes) · check-in (sleep, energy,
//   soreness, mood) · done (today's open blocks / tasks / habits) · new calendar events (optional weekly repeat) ·
//   schedule changes to existing events (new time, or canceled — repeating events change just that day) ·
//   deadlines and tasks (classes → Student Lens) · tomorrow's Top 3.
// Saving reuses the End of day (eod.js) and Brain dump (cmdcenter.js) savers, so data lands exactly where those put it.
// Without Claude: End of day's rule-based parser + Brain dump's rule-based parser.
let thOpen = false, thMode = false, thText = '', thDraft = null, thBusy = false;
function thEvents() {
  const t = todayIso(), out = [];
  for (let i = -1; i <= 14; i++) { const d = shiftIso(t, i); for (const x of hubSafe(() => itemsOn(d), []) || []) if (x.ev) out.push({ id: x.ev.id, date: d, start: x.time || '', title: x.title, recur: !!x.recur }); }
  return out;
}
async function thParse(text) {
  const t = todayIso(), X = eodCtx(), EV = thEvents(), classes = (doc('life-school')?.classes || []).map((c) => c.name).join(', ');
  if (aiOn()) {
    try {
      const r = await askAI(`Today is ${DOW[parseIso(t).getDay()]} ${t}, now ${tdClock(nowM())}. A high-school basketball player is telling his Hub what happened and what's coming. Turn it into things to log. Only include what he actually said.
His open items today — blocks: ${X.blocks.map((x) => x.title).join(' | ') || 'none'}; tasks: ${X.tasks.map((x) => x.title).join(' | ') || 'none'}; habits: ${X.habits.map((x) => x.title).join(' | ') || 'none'}.
His saved foods (use these exact macros when he names one): ${hubSafe(() => sfTxt(), '') || 'none'}.
His classes: ${classes || 'unknown'}.
His calendar (id|date|start|title): ${EV.slice(0, 60).map((e) => `${e.id}|${e.date}|${e.start}|${e.title}`).join('; ') || 'empty'}.
Text: """${text}"""
Reply JSON only:
{"food":[{"meal":"breakfast|lunch|dinner|snacks","name":"","calories":0,"protein":0,"carbs":0,"fat":0}],
"water_oz":0,
"training":[{"name":"","type":"shooting|skill|lift|practice|conditioning|recovery","mins":0,"shots":null,"made":null}],
"checkin":{"sleepH":null,"energy":null,"sore":null,"mood":null},
"done":["exact title from his open items he says he finished"],
"events":[{"title":"","type":"practice|game|lift|film|personal|other","date":"YYYY-MM-DD","start":"HH:MM","end":"HH:MM","repeat_days":[],"repeat_until":null}],
"changes":[{"id":"calendar id","date":"YYYY-MM-DD","start":"HH:MM","end":"HH:MM","cancel":false}],
"tasks":[{"title":"","due":"YYYY-MM-DD or null","cls":"class name or empty","est":30}],
"tomorrow":["short task for tomorrow's Top 3"]}
Rules: estimate realistic macros. energy/sore/mood are 1-5. repeat_days use 0=Sun..6=Sat. Use "changes" (with the calendar id) when he moves or cancels something already on his calendar, "events" only for new things. Weekday names mean the next such date. Practice already on the calendar that happened needs no training entry.`, true);
      const out = [];
      for (const f of r?.food || []) if (f?.name) out.push({ kind: 'food', meal: ['breakfast', 'lunch', 'dinner', 'snacks'].includes(f.meal) ? f.meal : 'snacks', title: String(f.name).slice(0, 80), calories: Math.round(+f.calories || 0), protein: Math.round(+f.protein || 0), carbs: Math.round(+f.carbs || 0), fat: Math.round(+f.fat || 0) });
      if (+r?.water_oz > 0) out.push({ kind: 'water', oz: Math.round(+r.water_oz), title: `${Math.round(+r.water_oz)} oz water` });
      for (const w of r?.training || []) if (w?.name && +w.mins > 0) out.push({ kind: 'train', title: String(w.name).slice(0, 60), type: w.type || 'skill', mins: Math.round(+w.mins), shots: w.shots ?? null, made: w.made ?? null });
      const ci = r?.checkin || {}; if ([ci.sleepH, ci.energy, ci.sore, ci.mood].some((v) => v != null)) out.push({ kind: 'checkin', title: [ci.sleepH != null && `Slept ${ci.sleepH} h`, ci.energy != null && `energy ${ci.energy}/5`, ci.sore != null && `soreness ${ci.sore}/5`, ci.mood != null && `mood ${ci.mood}/5`].filter(Boolean).join(' · '), ci });
      for (const d of r?.done || []) { const m = edMatch(d, X); if (m && !out.some((o) => o.k === m.k)) out.push({ kind: 'done', k: m.k, title: m.title }); }
      for (const e of r?.events || []) if (e?.title && e.date) out.push({ ...ccNorm({ kind: 'event', title: e.title, date: e.date, start: e.start, end: e.end, type: e.type }), repeat: (e.repeat_days || []).filter((n) => n >= 0 && n <= 6), until: /^\d{4}-\d{2}-\d{2}$/.test(e.repeat_until || '') ? e.repeat_until : null });
      for (const c of r?.changes || []) { const ev = (doc('aos-plan')?.events || []).find((x) => x.id === c.id); if (!ev) continue; out.push({ kind: 'change', evId: ev.id, date: c.date || ev.date, start: c.start || '', end: c.end || '', cancel: !!c.cancel, title: `${ev.title} · ${ccDayLbl(c.date || ev.date)}: ${c.cancel ? 'canceled' : `${c.start ? fmtClock(c.start) : ''}${c.end ? '–' + fmtClock(c.end) : ''}`}` }); }
      for (const k of r?.tasks || []) if (k?.title) out.push(ccNorm({ kind: 'task', title: k.title, due: k.due, cls: k.cls, est: k.est }));
      for (const x of (r?.tomorrow || []).slice(0, 3)) if (x) out.push({ kind: 'tomorrow', title: String(x).slice(0, 60) });
      if (out.length) return out.map((x) => ({ id: x.id || uid('th'), on: x.on ?? true, ...x }));
    } catch (e) { toast(aiError(e)); }
  }
  const a = await eodParse(text), b = await ccParse(text);
  const out = [...a, ...b.filter((x) => x.kind !== 'task' || !a.some((y) => edNorm(y.title) === edNorm(x.title)))];
  return out.map((x) => ({ id: x.id || uid('th'), on: x.on ?? true, ...x }));
}
function thSave() {
  const L = (thDraft?.items || []).filter((x) => x.on); if (!L.length) return toast('Nothing selected');
  const t = todayIso(); let n = 0;
  const E = L.filter((x) => ['food', 'water', 'train', 'done', 'tomorrow'].includes(x.kind)); if (E.length) { eodDraft = { items: E }; eodSave(); n += E.length; }
  const C = L.filter((x) => ['event', 'task', 'block'].includes(x.kind));
  if (C.length) {
    const P = doc('aos-plan') || (cache['aos-plan'] = { events: [], routines: [], checks: {} }), before = new Set((P.events || []).map((e) => e.id));
    ccDraft = { items: C }; ccSave(); n += C.length;
    for (const x of C.filter((y) => y.kind === 'event' && y.repeat?.length)) { const e = (doc('aos-plan')?.events || []).find((v) => !before.has(v.id) && v.title === x.title && v.date === x.date); if (e) { e.recur = { days: x.repeat, ...(x.until ? { until: x.until } : {}) }; } }
    persist('aos-plan');
  }
  const P = doc('aos-plan');
  for (const x of L.filter((y) => y.kind === 'change')) {
    const e = P?.events?.find((v) => v.id === x.evId); if (!e) continue;
    if (e.recur) { e.skip = [...new Set([...(e.skip || []), x.date])]; if (!x.cancel) { const s = x.start || e.start, en = x.end || (s && e.mins ? addMin(s, e.mins) : e.end); P.events.push({ ...e, id: uid('e'), date: x.date, start: s, end: en, mins: s && en ? Math.max(15, toMinT(en) - toMinT(s)) : e.mins, recur: null, skip: [], notes: (e.notes ? e.notes + ' · ' : '') + 'Changed for this day' }); } }
    else if (x.cancel) P.events = P.events.filter((v) => v.id !== e.id);
    else { const s = x.start || e.start, en = x.end || (s && e.mins ? addMin(s, e.mins) : e.end); Object.assign(e, { date: x.date || e.date, start: s, end: en, mins: s && en ? Math.max(15, toMinT(en) - toMinT(s)) : e.mins }); }
    n++;
  }
  if (L.some((y) => y.kind === 'change')) persist('aos-plan');
  const ci = L.find((y) => y.kind === 'checkin')?.ci;
  if (ci) {
    const C2 = doc('rl-check') || (cache['rl-check'] = { days: {} }); C2.days = C2.days || {}; C2.days[t] = { ...(C2.days[t] || {}), ...(ci.energy != null ? { energy: +ci.energy } : {}), ...(ci.sore != null ? { sore: +ci.sore } : {}), ...(ci.mood != null ? { mood: +ci.mood } : {}), at: Date.now(), createdAt: C2.days[t]?.createdAt || Date.now(), source: 'hub' }; persist('rl-check');
    if (ci.sleepH > 0) { const S = doc('rl-sleep') || (cache['rl-sleep'] = { nights: {} }); S.nights = S.nights || {}; S.nights[t] = { ...(S.nights[t] || {}), asleepH: +ci.sleepH, source: S.nights[t]?.source || 'Hub' }; persist('rl-sleep'); }
    const d = dayDoc(t, true); d.feel = { ...(d.feel || {}), ...(ci.sleepH > 0 ? { sleepH: +ci.sleepH } : {}), ...(ci.energy != null ? { energy: +ci.energy } : {}), ...(ci.sore != null ? { sore: +ci.sore } : {}) }; persist('day-' + t); n++;
  }
  thDraft = null; thText = ''; thOpen = false; hubSafe(() => saveBrief());
  toast(`Saved ${n} thing${n === 1 ? '' : 's'} across your apps ✓`); refresh();
}
const TH_K = { food: ['🍗', 'Food'], water: ['💧', 'Water'], train: ['🏋️', 'Training'], checkin: ['☀️', 'Check-in'], done: ['✅', 'Done'], change: ['🔁', 'Schedule changes'], event: ['📅', 'New on your calendar'], block: ['🧱', 'Gameplan blocks'], task: ['📌', 'To-dos and deadlines'], tomorrow: ['🌅', 'Tomorrow’s Top 3'] };
function thSub(x) {
  if (x.kind === 'food') return `${x.meal} · ${x.protein} g protein · ${x.calories} cal`;
  if (x.kind === 'train') return `${x.mins} min${x.shots ? ` · ${x.made != null ? x.made + '/' : ''}${x.shots} shots` : ''}`;
  if (x.kind === 'event' || x.kind === 'block') return `${ccDayLbl(x.date)}${x.start ? ' · ' + fmtClock(x.start) : ''}${x.end ? '–' + fmtClock(x.end) : ''}${x.repeat?.length ? ` · every ${x.repeat.map((d) => DOW[d]).join('/')}${x.until ? ' until ' + fmtD(x.until) : ''}` : ''}${x.dup ? ' · already on your calendar' : ''}`;
  if (x.kind === 'task') return `${x.due ? 'due ' + ccDayLbl(x.due) : 'no due date'}${x.clsId ? ' · Student Lens' : ''}${x.dup ? ' · already on your list' : ''}`;
  return '';
}
function thCard() {
  const D = thDraft;
  const box = `<section class="card th-card"><div class="row" style="justify-content:space-between"><h3>🎙 Tell the Hub</h3>${D?.items ? '' : '<span class="tiny muted">food · workouts · schedule · homework</span>'}</div>
    <textarea id="th-in" rows="${thOpen || D ? 3 : 2}" placeholder="“Had rice and beef for lunch, 2 bottles of water, shot 200 made 115, practice Thursday moved to 12:45, bio quiz Friday”">${esc(D?.raw || thText)}</textarea>
    <div class="row" style="gap:8px;margin-top:8px;justify-content:flex-end"><button type="button" class="btn${r1Mic && thMode ? ' cap-mic on' : ''}" data-th="mic">${r1Mic && thMode ? '■ Stop' : '🎤 Talk'}</button><button type="button" class="btn primary" data-th="go"${thBusy ? ' disabled' : ''}>${thBusy ? 'Sorting…' : 'Go'}</button></div>`;
  if (!D?.items) return box + '</section>';
  const groups = Object.keys(TH_K).map((k) => [k, D.items.filter((x) => x.kind === k)]).filter(([, v]) => v.length);
  return box + `${groups.length ? groups.map(([k, v]) => `<h4 class="cc-h">${TH_K[k][0]} ${TH_K[k][1]}</h4><ul class="cc-items">${v.map((x) => `<li class="cc-i ${x.on ? '' : 'off'}"><input type="checkbox" data-thon="${x.id}"${x.on ? ' checked' : ''} aria-label="Include"><span class="eod-t">${esc(x.title)}${thSub(x) ? ` <small class="muted">${esc(thSub(x))}</small>` : ''}</span></li>`).join('')}</ul>`).join('') : '<p class="small muted">Couldn’t find anything to save. Try naming foods, times, days or minutes.</p>'}
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:10px"><button type="button" class="btn sm" data-th="clear">Cancel</button><button type="button" class="btn primary" data-th="save"${D.items.length ? '' : ' disabled'}>Save all</button></div></section>`;
}
async function thGo() {
  thMode = false; const raw = ($('#th-in')?.value || thText || '').trim(); thText = raw; if (!raw) return toast('Say or type something first');
  thBusy = true; thDraft = { raw }; refresh(); const items = await thParse(raw); thBusy = false; thDraft = { raw, items }; refresh();
}
// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => { const at = el.querySelector('.ib-card') || el.querySelector('.hub-head'); at?.insertAdjacentHTML('afterend', thCard()); }); }; }
{ const _say = r1Say; r1Say = function (t) { if (!thMode) return _say(t); thText = [r1Base, t].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); const ta = $('#th-in'); if (ta) ta.value = thText; }; }
document.addEventListener('input', (e) => { if (e.target.id === 'th-in') thText = e.target.value; });
document.addEventListener('focusin', (e) => { if (e.target.id === 'th-in') thOpen = true; });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-th]'); if (!b) return; const k = b.dataset.th;
  if (k === 'go') return thGo();
  if (k === 'save') return thSave();
  if (k === 'clear') { thDraft = null; thText = ''; return refresh(); }
  if (k === 'mic') { if (r1Mic) { r1MicTap(); return; } thMode = true; thText = $('#th-in')?.value || ''; r1MicTap(); r1Base = thText; }
});
document.addEventListener('change', (e) => { const on = e.target.closest?.('[data-thon]'); if (on && thDraft?.items) { const x = thDraft.items.find((y) => y.id === on.dataset.thon); if (x) x.on = on.checked; refresh(); } });
RC_SC.tell = ['🎙', 'Tell the Hub', () => { thOpen = true; go('hub', 'today'); setTimeout(() => { const i = $('#th-in'); i?.scrollIntoView({ block: 'center', behavior: 'smooth' }); i?.focus(); }, 80); }];
window.Ecosystem = { ...(window.Ecosystem || {}), tell: { parse: thParse } };
