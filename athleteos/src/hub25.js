// ===================== "Right now": prompts at the top of the Hub =====================
// Asks for things right after they happen and suggests what to do with open time, from real data only:
//  · Morning: log last night's sleep (Recovery Lens) and morning pulse, if missing.
//  · Meals: at your meal check-in times (school days: breakfast 8:25 by default), if that meal isn't logged yet:
//    one-tap usual foods, "describe it" (Claude estimates macros), or open MacroLens.
//  · Water: at check-in times, if you're behind pace for your water target: +8 / +16 / +24 oz.
//  · Time blocks: a Gameplan block that just ended and isn't checked: Done / Not yet (opens Replan).
//  · Open time: if you're in a gap of 20+ minutes, the best-fitting task (or an unchecked habit) with "Start now".
//  · Evening: habits left today; plan tomorrow if it has no blocks.
// Only while the Hub is open (artifacts can't run in the background). Doc "hub-now": { cfg, done: { date: { id: at } } }.
const NW_DEF = { on: { sleep: true, meals: true, water: true, blocks: true, gap: true, evening: true }, meals: { breakfast: ['08:25', '09:45'], lunch: ['13:00', '13:00'], dinner: ['19:30', '19:30'] }, water: ['11:00', '15:00', '19:00'] };
const nwDoc = () => doc('hub-now') || (cache['hub-now'] = { v: 1, cfg: JSON.parse(JSON.stringify(NW_DEF)), done: {} });
const nwCfg = () => { const D = nwDoc(); D.cfg = D.cfg || JSON.parse(JSON.stringify(NW_DEF)); for (const k of Object.keys(NW_DEF)) if (D.cfg[k] == null) D.cfg[k] = JSON.parse(JSON.stringify(NW_DEF[k])); return D.cfg; };
const nwDone = (id) => !!nwDoc().done?.[todayIso()]?.[id];
let nwMore = false, nwGapSkip = 0, nwDesc = null;
function nwSchoolDay(d) { const w = parseIso(d).getDay(); return w > 0 && w < 6 && !hubSafe(() => wpHoliday(d), null); }
function nwList() {
  const t = todayIso(), n = nowM(), C = nwCfg(), out = [], add = (o) => { if (!nwDone(o.id)) out.push(o); }, D = dayDoc(t) || {};
  // morning
  if (C.on.sleep && n >= 5 * 60 && n < 12 * 60) {
    if (!(doc('rl-sleep')?.nights?.[t]) && !doc('rl-check')?.days?.[t]) add({ id: 'sleep', c: '#8b5cf6', ic: '😴', t: 'How did you sleep?', s: 'Log last night in Recovery Lens: it sets today’s readiness.', a: [['Log sleep', 'href:recovery.html'], ['Later', 'skip']] });
    if (hubSafe(() => h6Pulse(t).today, null) == null) add({ id: 'pulse', c: '#ef4444', ic: '❤️', t: 'Morning pulse', s: '30 seconds: count your pulse before getting up.', a: [['Enter pulse', 'pulse'], ['Skip today', 'skip']] });
  }
  // meals
  if (C.on.meals) for (const [m, [wk, we]] of Object.entries(C.meals)) { const at = toMinT(nwSchoolDay(t) ? wk : we), nx = { breakfast: 'lunch', lunch: 'dinner', dinner: null }[m], end = nx ? toMinT(nwSchoolDay(t) ? C.meals[nx][0] : C.meals[nx][1]) : 23 * 60;
    if (n >= at && n < end && !(D[m] || []).length) add({ id: 'meal:' + m, meal: m, c: '#22c55e', ic: { breakfast: '🍳', lunch: '🥪', dinner: '🍽️' }[m], t: `What did you eat for ${m}?`, s: 'Log it now while you remember.', kind: 'meal' }); }
  // water
  if (C.on.water) { const tg = hubSafe(() => targets(t).waterOz, null) || 100, have = Math.round(Number(D.water) || 0), times = C.water.map(toMinT).filter((x) => x <= n), last = times[times.length - 1];
    if (last != null) { const pace = Math.round(tg * Math.min(1, (n - 7 * 60) / (14 * 60))); if (have < pace - 8) add({ id: 'water:' + last, c: '#06b6d4', ic: '💧', t: `Water check: ${have} oz so far`, s: `About ${pace} oz by now keeps you on track for ${tg} oz.`, a: [['+8 oz', 'w:8'], ['+16 oz', 'w:16'], ['+24 oz', 'w:24']] }); } }
  // blocks that just ended
  if (C.on.blocks) { const B = (hubSafe(() => Ecosystem.planner.items(t), []) || []).filter((x) => x.kind === 'gp' && !x.repeat && !x.done && x.end <= n && x.end > n - 180).sort((a, b) => b.end - a.end)[0];
    if (B) add({ id: 'blk:' + B.id + ':' + B.st, c: hubSafe(() => gpType(B.type)[1], '#4f7dff'), ic: '⏱️', t: `Did you finish “${B.title}”?`, s: `${tdClock(B.st)}–${tdClock(B.end)}`, a: [['✓ Done', 'bdone:' + B.id], ['Not yet', 'replan']] }); }
  // open time
  if (C.on.gap && hubSafe(() => dpBounds(t).end, 0) > n) { const I = hubSafe(() => dpItems(t), []) || [], cur = I.find((x) => x.st <= n && n < x.end);
    if (!cur) { const nxt = I.find((x) => x.st > n), until = nxt ? nxt.st : hubSafe(() => dpBounds(t).end, n), gap = until - n;
      if (gap >= 20 && n >= hubSafe(() => dpBounds(t).start, 0) - 60) { const fit = (hubSafe(() => dpCands(t), []) || []).filter((x) => dpEst(x) <= gap), H = doc('hub-habits'), hl = (H?.list || []).filter((h) => !h.auto && !H.log?.[t]?.[h.id]), opts = [...fit.map((x) => ({ k: 'task', x, m: dpEst(x), l: x.title })), ...hl.map((h) => ({ k: 'habit', h, m: 15, l: `${h.icon || ''} ${h.name}`.trim() })), { k: 'free', m: Math.min(15, gap), l: '10-min stretch or mobility' }], o = opts[nwGapSkip % opts.length];
        add({ id: 'gap:' + (nxt ? nxt.st : 'end'), c: '#f59e0b', ic: '✨', t: `${fmtDur(gap)} free${nxt ? ` until ${nxt.title}` : ''}`, s: `Suggestion: ${o.l}${o.k === 'task' ? ` (${o.m} min${o.x.due ? `, due ${fmtD(o.x.due)}` : ''})` : ''}`, a: [['▶ Start now', `start:${o.k}:${encodeURIComponent(o.k === 'task' ? o.x.key : o.k === 'habit' ? o.h.id : '')}:${o.m}:${encodeURIComponent(o.l)}`], ['Something else', 'next']], noDismiss: true }); } } }
  // evening
  if (C.on.evening && n >= 20 * 60) { const H = doc('hub-habits'), hl = (H?.list || []).filter((h) => !h.auto && !H.log?.[t]?.[h.id]);
    if (hl.length) add({ id: 'habits', c: '#22c55e', ic: '✅', t: `${hl.length} habit${hl.length > 1 ? 's' : ''} left today`, s: 'Tap the ones you did.', a: hl.slice(0, 4).map((h) => [`${h.icon || '☐'} ${h.name}`, 'hab:' + h.id]) });
    if (!(doc('gp-d-' + shiftIso(t, 1))?.blocks || []).length) add({ id: 'tomorrow', c: '#3b82f6', ic: '🗓️', t: 'Plan tomorrow', s: 'Nothing blocked out yet. Two minutes now saves the morning.', a: [['Open tomorrow', 'tmr'], ['Later', 'skip']] }); }
  return out;
}
function nwMealHtml(p) {
  const U = (hubSafe(() => usList(), []) || []).slice(0, 4);
  return `<div class="nw-acts">${U.map((u, i) => `<button type="button" class="nw-b" data-nw="us:${i}">${esc(hubSafe(() => usShort(u.name), u.name))}</button>`).join('')}<button type="button" class="nw-b" data-nw="desc:${p.meal}">✍️ Describe it</button><a class="nw-b" href="macrolens.html" data-ml>MacroLens</a><button type="button" class="nw-b ghost" data-nw="skip">Skipped it</button></div>
    ${nwDesc === p.meal ? `<div class="nw-desc"><input id="nw-food" placeholder="e.g. 3 eggs, toast, glass of OJ"><button type="button" class="btn sm primary" data-nw="est:${p.meal}"${aiOn() ? '' : ' disabled'}>${aiOn() ? 'Log it' : 'Needs Claude'}</button></div>` : ''}`;
}
function nwCard(full) {
  const L = nwList(); if (!L.length) return '';
  const show = full || nwMore ? L : L.slice(0, 2), first = nowM() < 12 * 60 && !nwDoc().seen?.[todayIso()];
  return `<section class="nw" aria-label="Right now"><div class="nw-h"><b>${first ? '☀️ Start your day' : '⚡ Right now'}</b><span>${L.length}</span><button type="button" class="nw-cfg" data-nw="cfg" aria-label="Check-in settings">⚙</button></div>
    ${show.map((p) => `<div class="nw-i" style="--nc:${p.c}"><span class="nw-ic">${p.ic}</span><div class="nw-m"><b>${esc(p.t)}</b><small>${esc(p.s)}</small>${p.kind === 'meal' ? nwMealHtml(p) : `<div class="nw-acts">${(p.a || []).map(([l, k]) => k.startsWith('href:') ? `<a class="nw-b" href="${k.slice(5)}" data-ml>${esc(l)}</a>` : `<button type="button" class="nw-b${k === 'skip' ? ' ghost' : ''}" data-nw="${esc(k)}" data-id="${esc(p.id)}">${esc(l)}</button>`).join('')}</div>`}</div>${p.noDismiss ? '' : `<button type="button" class="nw-x" data-nw="skip" data-id="${esc(p.id)}" aria-label="Dismiss">✕</button>`}</div>`).join('')}
    ${L.length > show.length ? `<button type="button" class="nw-more" data-nw="more">+${L.length - show.length} more</button>` : ''}</section>`;
}
function nwMount() {
  if (window.APP_MODE !== 'hub' || state.view !== 'hub') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb) return;
  vb.querySelector(':scope > .nw')?.remove(); const h = nwCard(h3Active() === 'today'); if (!h) return;
  const anchor = vb.querySelector(':scope > .vb-qa') || vb.querySelector(':scope > .nv'); if (anchor) anchor.insertAdjacentHTML('afterend', h); else vb.insertAdjacentHTML('afterbegin', h);
}
function nwMark(id) { const D = nwDoc(), t = todayIso(); D.done = { [t]: { ...(D.done?.[t] || {}), [id]: Date.now() } }; persist('hub-now'); }
function nwSettings() {
  const C = nwCfg(), row = (k, l) => `<label class="j-ck"><input type="checkbox" data-nwon="${k}"${C.on[k] ? ' checked' : ''}> ${l}</label>`;
  openSheet('Check-in settings', `<div class="tk-form"><p class="small muted">These show at the top of the Hub while it’s open. Phones can’t get them while the app is closed.</p>
    ${row('sleep', 'Morning: sleep + pulse')}${row('meals', 'Meals')}${row('water', 'Water')}${row('blocks', 'Finished time blocks')}${row('gap', 'Open-time suggestions')}${row('evening', 'Evening: habits + plan tomorrow')}
    <h4 class="tk-g">Meal check-in times</h4>${Object.entries(C.meals).map(([m, [wk, we]]) => `<div class="tk-2"><label>${m[0].toUpperCase() + m.slice(1)} · school days<input type="time" data-nwm="${m}:0" value="${wk}"></label><label>Other days<input type="time" data-nwm="${m}:1" value="${we}"></label></div>`).join('')}
    <label>Water check times (comma separated)<input id="nw-wt" value="${C.water.join(', ')}"></label><button type="button" class="btn primary" data-nw="cfgsave">Save</button></div>`);
}
async function nwEstimate(meal) {
  const txt = document.getElementById('nw-food')?.value.trim(); if (!txt) return; const b = document.querySelector(`[data-nw="est:${meal}"]`); if (b) { b.disabled = true; b.textContent = 'Estimating…'; }
  try { const r = await askAI(`Estimate nutrition for what a teenage athlete ate for ${meal}. Use these saved foods' exact macros if mentioned: ${hubSafe(() => sfTxt(), '') || 'none'}. Food: ${txt}\nReturn JSON: {"items": [{"name": string, "calories": number, "protein": number, "carbs": number, "fat": number}]}`, true);
    const t = todayIso(), d = dayDoc(t, true); d[meal] = [...(d[meal] || []), ...(r.items || []).slice(0, 8).filter((x) => x?.name).map((x, i) => ({ id: 'nw' + Date.now().toString(36) + i, name: String(x.name).slice(0, 60), calories: Math.round(+x.calories || 0), protein: Math.round(+x.protein || 0), carbs: Math.round(+x.carbs || 0), fat: Math.round(+x.fat || 0), servings: 1, addedAt: Date.now(), source: 'hub', est: true }))]; persist('day-' + t); nwDesc = null; toast(`Logged ${meal} (estimated by Claude; adjust in MacroLens)`); }
  catch (e) { toast(hubSafe(() => aiError(e), 'Couldn’t estimate. Try MacroLens.')); }
  refresh();
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nw]'); if (!b) return; const k = b.dataset.nw, id = b.dataset.id || b.closest('.nw-i')?.querySelector('[data-id]')?.dataset.id;
  if (k === 'more') { nwMore = true; return nwMount(); }
  if (k === 'cfg') return nwSettings();
  if (k === 'cfgsave') { const C = nwCfg(); document.querySelectorAll('[data-nwon]').forEach((x) => { C.on[x.dataset.nwon] = x.checked; }); document.querySelectorAll('[data-nwm]').forEach((x) => { const [m, i] = x.dataset.nwm.split(':'); if (x.value) C.meals[m][+i] = x.value; }); const w = (document.getElementById('nw-wt')?.value || '').split(',').map((s) => s.trim()).filter((s) => /^\d{1,2}:\d{2}$/.test(s)).map((s) => s.padStart(5, '0')); if (w.length) C.water = w; persist('hub-now'); closeSheet(); toast('Saved'); return refresh(); }
  if (k === 'skip') { const mid = id || [...b.closest('.nw-i')?.querySelectorAll('[data-nw]') || []].map((x) => x.dataset.nw).find((x) => x.startsWith('desc:'))?.replace('desc:', 'meal:'); if (mid) nwMark(mid); return refresh(); }
  if (k.startsWith('w:')) { hubSafe(() => addWater(Number(k.slice(2)))); persist('day-' + todayIso()); toast(`+${k.slice(2)} oz`); return refresh(); }
  if (k === 'pulse') return hubSafe(() => h6PulseSheet());
  if (k.startsWith('us:')) { hubSafe(() => usAdd(Number(k.slice(3)))); toast('Logged'); return; }
  if (k.startsWith('desc:')) { nwDesc = k.slice(5); nwMount(); return setTimeout(() => document.getElementById('nw-food')?.focus(), 30); }
  if (k.startsWith('est:')) return nwEstimate(k.slice(4));
  if (k.startsWith('bdone:')) { const bk = 'gp-d-' + todayIso(), D = doc(bk), x = (D?.blocks || []).find((y) => y.id === k.slice(6)); if (x) { x.done = true; persist(bk); if (x.for) { const T = tkAll().find((y) => y.key === x.for); if (T && !T.done && T.src !== 'sl') hubSafe(() => tkToggle(T.key)); } } toast('Nice'); return refresh(); }
  if (k === 'replan') { go('hub', 'planner'); return setTimeout(() => hubSafe(() => dpReplanSheet()), 150); }
  if (k === 'next') { nwGapSkip++; return nwMount(); }
  if (k.startsWith('start:')) { const [, kind, ref, m, lbl] = k.split(':'), t = todayIso(), bk = 'gp-d-' + t, D = doc(bk) || (cache[bk] = { blocks: [] }), st = Math.ceil(nowM() / 5) * 5; D.blocks = [...(D.blocks || []), { id: uid('b'), title: decodeURIComponent(lbl).replace(/^[^A-Za-z0-9]+/, ''), start: dpHM(st), mins: Number(m), type: kind === 'task' ? 'focus' : kind === 'habit' ? 'life' : 'train', done: false, ...(kind === 'task' ? { for: decodeURIComponent(ref) } : {}), now: true }].sort((a, z) => a.start.localeCompare(z.start)); persist(bk); nwGapSkip = 0; toast(`Started: until ${tdClock(st + Number(m))}`); return refresh(); }
  if (k.startsWith('hab:')) { hubSafe(() => hbToggle(k.slice(4))); return refresh(); }
  if (k.startsWith('start:')) return;
  if (k === 'tmr') { dpDate = shiftIso(todayIso(), 1); return go('hub', 'planner'); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'nw-food') document.querySelector('[data-nw^="est:"]')?.click(); });
{ const _r = render; render = function () { _r(); hubSafe(() => nwMount()); hubSafe(() => { if (h3Active() === 'today' && nowM() < 12 * 60) { const D = nwDoc(), t = todayIso(); if (!D.seen?.[t]) setTimeout(() => { D.seen = { [t]: Date.now() }; persist('hub-now'); }, 4000); } }); }; }
setInterval(() => { if (document.hidden || state.view !== 'hub' || document.querySelector('dialog[open]') || document.activeElement?.matches?.('input,textarea')) return; hubSafe(() => nwMount()); }, 60000);
window.Ecosystem = { ...(window.Ecosystem || {}), now: { list: nwList, cfg: nwCfg } };
