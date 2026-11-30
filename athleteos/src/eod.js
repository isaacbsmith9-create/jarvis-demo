// ===================== Hub: easy water · block check-offs · voice end of day =====================
// 1. 💧 Water strip on Hub Today: today's oz vs target (targets().water → core.targets.waterOz → 97), +8 / +16 / +32 and
//    undo, "behind pace" between wake and bed. Writes day-<date>.water like MacroLens.
// 2. ✅ "Did you do these?" on Hub Today: today's Gameplan blocks whose time has passed (not school, meal or sleep) and aren't
//    marked: ✓ = done (block.done, or rdone[id] for repeating blocks — same as Gameplan), ✗ = skipped (gp-d.skipped[id]),
//    "All done". Disappears when nothing is waiting.
// 3. 🎙 End of day (card from 7 PM, or the "End of day" shortcut): talk or type how the day went. Claude (or the quick-add
//    parser) turns it into food (with macro estimates), water, training, things done (today's blocks / Top 3 tasks /
//    habits) and tomorrow's Top 3; one checklist to confirm, then everything is saved where it belongs.
let eodOpen = false, eodMode = false, eodText = '', eodDraft = null, eodBusy = false;
const ED_SKIP = ['school', 'sleep'];
// ---------- water ----------
const wtGoal = (t = todayIso()) => Number(hubSafe(() => targets(t)?.water, null)) || Number(doc('core')?.targets?.waterOz) || 97;
function wtCard() {
  const t = todayIso(), have = Number(dayDoc(t)?.water) || 0, goal = wtGoal(t), pct = Math.min(100, Math.round((have / goal) * 100));
  const wake = toMinT(doc('gp-core')?.routine?.wake || '07:00'), bed = toMinT(doc('gp-core')?.routine?.bed || '22:30') + (toMinT(doc('gp-core')?.routine?.bed || '22:30') < wake ? 1440 : 0), n = nowM();
  const pace = n > wake ? Math.round(goal * Math.min(1, (n - wake) / Math.max(60, bed - wake))) : 0, behind = have < pace - 16;
  return `<section class="card wt-card"><div class="wt-top"><span>💧 <b>${have}</b> / ${goal} oz</span>${behind ? `<small class="wt-behind">${pace - have} oz behind pace</small>` : have >= goal ? '<small class="wt-ok">Goal hit ✓</small>' : ''}</div>
    <div class="wt-bar"><i style="width:${pct}%"></i></div>
    <div class="wt-btns">${[8, 16, 32].map((n) => `<button type="button" class="btn sm" data-wt="${n}">+${n}</button>`).join('')}<button type="button" class="btn sm ghost" data-wt="-8" aria-label="Undo 8 oz"${have ? '' : ' disabled'}>−8</button></div></section>`;
}
function wtAdd(n) { const t = todayIso(), d = dayDoc(t, true); d.water = Math.max(0, (Number(d.water) || 0) + n); persist('day-' + t); refresh(); }
// ---------- block check-offs ----------
function ckList(t = todayIso()) {
  const D = doc('gp-d-' + t), sk = D?.skipped || {}, n = nowM();
  return (hubSafe(() => gpBlocks(t), []) || []).filter((b) => !b.done && !sk[b.id] && !ED_SKIP.includes(b.type) && b.st <= n);
}
function ckMark(id, done, t = todayIso()) {
  const k = 'gp-d-' + t, D = doc(k) || (cache[k] = { blocks: [], entries: [], night: { done: {}, completedAt: null } });
  if (!done) { D.skipped = { ...(D.skipped || {}), [id]: true }; }
  else if (String(id).startsWith('r:')) { D.rdone = { ...(D.rdone || {}), [id.slice(2)]: true }; }
  else { const b = (D.blocks || []).find((x) => x.id === id); if (b) b.done = true; }
  persist(k);
}
function ckCard() {
  const L = ckList(); if (!L.length) return '';
  return `<section class="card ck-card"><div class="row" style="justify-content:space-between"><h3>✅ Check off your blocks</h3>${L.length > 1 ? '<button type="button" class="btn sm primary" data-ck="all">✓ All done</button>' : ''}</div>
    <ul class="ck-list">${L.slice(0, 6).map((b) => `<li><div class="cc-rm"><b>${esc(b.title)}</b><small>${tdClock(b.st)} · ${b.mins} min</small></div><button type="button" class="btn sm ck-y" data-ck="y" data-id="${esc(b.id)}" aria-label="Did it: ${esc(b.title)}">✓</button><button type="button" class="btn sm ghost" data-ck="n" data-id="${esc(b.id)}" aria-label="Skipped: ${esc(b.title)}">✗</button></li>`).join('')}</ul></section>`;
}
// School blocks check themselves off once school is over (you were there).
function ckAutoSchool(t = todayIso()) { const k = 'gp-d-' + t, D = doc(k), n = nowM(); if (!D?.blocks) return; let ch = false; for (const b of D.blocks) if (!b.done && b.type === 'school' && toMinT(b.start) + (Number(b.mins) || 60) <= n) { b.done = true; ch = true; } if (ch) persist(k); }
// ---------- voice end of day ----------
function eodCtx() {
  const t = todayIso(), C = doc('gp-core');
  return { blocks: (hubSafe(() => gpBlocks(t), []) || []).filter((b) => !b.done && !ED_SKIP.includes(b.type)).map((b) => ({ k: 'b:' + b.id, title: b.title })),
    tasks: (C?.tasks || []).filter((x) => !x.done).map((x) => ({ k: 't:' + x.id, title: x.title })),
    habits: (hbDoc().list || []).filter((h) => !h.auto && !hbDone(h, t)).map((h) => ({ k: 'h:' + h.id, title: h.name })) };
}
const edNorm = (s) => String(s || '').toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function edMatch(str, X) { const n = edNorm(str); if (!n) return null; const all = [...X.blocks, ...X.tasks, ...X.habits]; return all.find((x) => edNorm(x.title) === n) || all.find((x) => { const a = edNorm(x.title); return a.length > 3 && (n.includes(a) || a.includes(n)); }) || null; }
async function eodParse(text) {
  const X = eodCtx(), out = [];
  if (aiOn()) {
    try {
      const r = await askAI(`A high-school basketball player is telling you how his day went. Turn it into things to log.
His open items today — blocks: ${X.blocks.map((x) => x.title).join(' | ') || 'none'}; tasks: ${X.tasks.map((x) => x.title).join(' | ') || 'none'}; habits: ${X.habits.map((x) => x.title).join(' | ') || 'none'}.
His saved foods (use these exact macros when he mentions one): ${hubSafe(() => sfTxt(), '') || 'none'}.
Text: """${text}"""
Reply JSON only: {"food":[{"meal":"breakfast|lunch|dinner|snacks","name":"","calories":0,"protein":0,"carbs":0,"fat":0}],"water_oz":0,"training":[{"name":"","type":"shooting|skill|lift|practice|conditioning|recovery","mins":0,"shots":null,"made":null}],"done":["exact title from his open items that he says he finished"],"tomorrow":["short task for tomorrow"]}
Estimate realistic macros for each food. Only list "done" items from his open items. Practice that's already on his calendar doesn't need to be in training.`, true);
      for (const f of r?.food || []) if (f?.name) out.push({ kind: 'food', meal: ['breakfast', 'lunch', 'dinner', 'snacks'].includes(f.meal) ? f.meal : 'snacks', title: String(f.name).slice(0, 80), calories: Math.round(+f.calories || 0), protein: Math.round(+f.protein || 0), carbs: Math.round(+f.carbs || 0), fat: Math.round(+f.fat || 0) });
      if (+r?.water_oz > 0) out.push({ kind: 'water', oz: Math.round(+r.water_oz), title: `${Math.round(+r.water_oz)} oz water` });
      for (const w of r?.training || []) if (w?.name && +w.mins > 0) out.push({ kind: 'train', title: String(w.name).slice(0, 60), type: w.type || 'skill', mins: Math.round(+w.mins), shots: w.shots ?? null, made: w.made ?? null });
      for (const d of r?.done || []) { const m = edMatch(d, X); if (m && !out.some((o) => o.k === m.k)) out.push({ kind: 'done', k: m.k, title: m.title }); }
      for (const t of (r?.tomorrow || []).slice(0, 3)) if (t) out.push({ kind: 'tomorrow', title: String(t).slice(0, 60) });
      if (out.length) return out.map((x) => ({ ...x, id: uid('ed'), on: true }));
    } catch (e) { toast(aiError(e)); }
  }
  for (const p of rvSplitLocal(text)) {
    const s = p.toLowerCase(), m = edMatch(p.replace(/\b(i|finished|did|done|got|my|the|with)\b/gi, ''), X);
    const wo = s.match(/(\d+)\s*(?:oz|ounces)/) || (/(?:water|bottles?)/.test(s) && s.match(/(\d+)\s*bottles?/));
    if (wo) { const oz = /bottle/.test(wo[0]) ? +wo[1] * 16 : +wo[1]; out.push({ kind: 'water', oz, title: `${oz} oz water` }); continue; }
    if (/\btomorrow\b/.test(s)) { out.push({ kind: 'tomorrow', title: capCap(p.replace(/\b(tomorrow|i need to|need to|i have to|have to)\b/gi, '').trim()) }); continue; }
    if (m && /\b(finished|did|done|got .* done|completed)\b/.test(s)) { out.push({ kind: 'done', k: m.k, title: m.title }); continue; }
    const g = capGuess(p);
    if (g.dest === 'food') out.push({ kind: 'food', meal: g.meal, title: g.title, calories: g.calories ?? 0, protein: g.protein ?? 0, carbs: g.carbs ?? 0, fat: g.fat ?? 0 });
    else if (g.dest === 'done') out.push({ kind: 'train', title: g.title, type: g.type, mins: g.mins, shots: g.shots ?? null, made: g.made ?? null });
    else if (m) out.push({ kind: 'done', k: m.k, title: m.title });
  }
  return out.map((x) => ({ ...x, id: uid('ed'), on: true }));
}
function eodSave() {
  const L = (eodDraft?.items || []).filter((x) => x.on); if (!L.length) return toast('Nothing selected');
  const t = todayIso(), tm = shiftIso(t, 1), d = dayDoc(t, true), C = r3Core(); let n = 0;
  for (const x of L) {
    if (x.kind === 'food') { d[x.meal] = [...(d[x.meal] || []), { id: 'h' + Date.now().toString(36) + n, name: x.title, calories: x.calories || Math.round(x.protein * 4 + x.carbs * 4 + x.fat * 9), protein: x.protein || 0, carbs: x.carbs || 0, fat: x.fat || 0, servings: 1, addedAt: Date.now(), source: 'hub' }]; }
    else if (x.kind === 'water') d.water = (Number(d.water) || 0) + x.oz;
    else if (x.kind === 'train') { const rec = { type: x.type, name: x.title, mins: x.mins, int: 'moderate', source: 'hub' }; if (x.type === 'shooting' && x.shots) rec.btc = { attempts: x.made != null ? x.shots : 0, makes: x.made ?? 0, shots: x.shots, pct: x.made != null ? Math.round((x.made / x.shots) * 100) : null }; hubSafe(() => addWorkout(t, rec)); }
    else if (x.kind === 'done') { const [k, id] = [x.k.slice(0, 1), x.k.slice(2)]; if (k === 'b') ckMark(id, true, t); else if (k === 't') { const tk = (C.tasks || []).find((y) => y.id === id); if (tk) tk.done = true; } else if (k === 'h') hubSafe(() => hbToggle(id, t)); }
    else if (x.kind === 'tomorrow') { const ex = (C.tasks || []).find((y) => !y.done && edNorm(y.title) === edNorm(x.title)); if (ex) ex.top = tm; else C.tasks = [...(C.tasks || []), { id: uid('t'), title: x.title, u: false, i: true, due: '', done: false, top: tm, created: Date.now() }]; }
    n++;
  }
  persist('day-' + t); persist('gp-core'); eodDraft = null; eodText = ''; eodOpen = false; hubSafe(() => saveBrief());
  toast(`Logged ${n} thing${n > 1 ? 's' : ''}. Nice day.`); refresh();
}
const ED_K = { food: ['🍗', 'Food'], water: ['💧', 'Water'], train: ['🏋️', 'Training'], done: ['✅', 'Done'], tomorrow: ['🌅', 'Tomorrow’s Top 3'] };
function eodCard() {
  const h = new Date().getHours(); if (!eodOpen && !(h >= 19 || h < 4) && !eodDraft) return '';
  const D = eodDraft;
  const box = `<section class="card eod-card"><h3>🎙 End of day</h3><p class="small muted" style="margin:2px 0 8px">Talk for 30 seconds: what you ate, water, training (shots and makes), what you finished, and what’s first tomorrow.</p>
    <textarea id="eod-in" rows="3" placeholder="Had chicken and rice for dinner, drank 3 bottles, shot 200 made 128, finished psych homework, did defense with Owen. Tomorrow LearnSmart and Spanish review.">${esc(D?.raw || eodText)}</textarea>
    <div class="row" style="gap:8px;margin-top:8px;justify-content:flex-end"><button type="button" class="btn${r1Mic && eodMode ? ' cap-mic on' : ''}" data-eod="mic">${r1Mic && eodMode ? '■ Stop' : '🎤 Talk'}</button><button type="button" class="btn primary" data-eod="go"${eodBusy ? ' disabled' : ''}>${eodBusy ? 'Sorting…' : 'Log it'}</button></div>`;
  if (!D?.items) return box + '</section>';
  const groups = Object.keys(ED_K).map((k) => [k, D.items.filter((x) => x.kind === k)]).filter(([, v]) => v.length);
  return box + `${groups.length ? groups.map(([k, v]) => `<h4 class="cc-h">${ED_K[k][0]} ${ED_K[k][1]}</h4><ul class="cc-items">${v.map((x) => `<li class="cc-i ${x.on ? '' : 'off'}"><input type="checkbox" data-edon="${x.id}"${x.on ? ' checked' : ''} aria-label="Include"><span class="eod-t">${esc(x.title)}${x.kind === 'food' ? ` <small class="muted">${x.meal} · ${x.protein} g protein · ${x.calories} cal</small>` : x.kind === 'train' ? ` <small class="muted">${x.mins} min${x.shots ? ` · ${x.made != null ? x.made + '/' : ''}${x.shots} shots` : ''}</small>` : ''}</span></li>`).join('')}</ul>`).join('') : '<p class="small muted">Couldn’t find anything to log. Try naming foods, minutes or shots.</p>'}
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:10px"><button type="button" class="btn sm" data-eod="clear">Cancel</button><button type="button" class="btn primary" data-eod="save"${D.items.length ? '' : ' disabled'}>Save all</button></div></section>`;
}
async function eodGo() {
  eodMode = false; const raw = ($('#eod-in')?.value || eodText || '').trim(); eodText = raw; if (!raw) return toast('Say or type something first');
  eodBusy = true; eodDraft = { raw }; refresh(); const items = await eodParse(raw); eodBusy = false; eodDraft = { raw, items }; refresh();
}
// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => {
  const at = el.querySelector('.hsc-bar') || el.querySelector('.hub-head');
  ckAutoSchool(); const e = eodCard(), c = ckCard(), w = wtCard();
  at?.insertAdjacentHTML('afterend', e + c + w);
}); }; }
{ const _say = r1Say; r1Say = function (t) { if (!eodMode) return _say(t); eodText = [r1Base, t].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); const ta = $('#eod-in'); if (ta) ta.value = eodText; }; }
document.addEventListener('input', (e) => { if (e.target.id === 'eod-in') eodText = e.target.value; });
document.addEventListener('click', (e) => {
  const w = e.target.closest('[data-wt]'); if (w) return wtAdd(+w.dataset.wt);
  const c = e.target.closest('[data-ck]'); if (c) { const k = c.dataset.ck; if (k === 'all') { for (const b of ckList()) ckMark(b.id, true); toast('All checked off ✓'); } else { ckMark(c.dataset.id, k === 'y'); } return refresh(); }
  const b = e.target.closest('[data-eod]'); if (!b) return; const k = b.dataset.eod;
  if (k === 'go') return eodGo();
  if (k === 'save') return eodSave();
  if (k === 'clear') { eodDraft = null; eodText = ''; return refresh(); }
  if (k === 'mic') { if (r1Mic) { r1MicTap(); return; } eodMode = true; eodText = $('#eod-in')?.value || ''; r1MicTap(); r1Base = eodText; }
});
document.addEventListener('change', (e) => { const on = e.target.closest?.('[data-edon]'); if (on && eodDraft?.items) { const x = eodDraft.items.find((y) => y.id === on.dataset.edon); if (x) x.on = on.checked; refresh(); } });
RC_SC.eod = ['🎙', 'End of day', () => { eodOpen = true; go('hub', 'today'); setTimeout(() => { document.querySelector('.eod-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 60); }];
RC_SC.water = ['💧', '+16 oz water', () => wtAdd(16)];
window.Ecosystem = { ...(window.Ecosystem || {}), eod: { parse: eodParse, ctx: eodCtx }, checkoffs: ckList };
