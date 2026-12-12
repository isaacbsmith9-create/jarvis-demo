// ===================== Hub: MacroLens reliability + Simple mode =====================
// 1. Rescue unsynced MacroLens food: when MacroLens can't save to the account, its bridge keeps a copy of each unsaved doc
//    in localStorage "mlpend:<doc id>" (same device). On load the Hub merges those day docs into the account copy (adds
//    meal items whose ids it doesn't have, keeps the higher water), saves, clears the copy and says how many came back.
// 2. One-tap usuals under the glance card: your MacroLens saved meals, your foods and most-logged recents (6), added to the
//    meal for the time of day; plus +16 oz water. Undo on the toast row.
// 3. Calorie nudge in 📬 For you from 7 PM: on practice / game / workout days under 80% of the calorie target → how much
//    more to eat and easy ways to get there.
// 4. Simple mode (default on, doc "hub-view" { simple }): Hub Today shows only For you, Tell the Hub, At a glance + usuals,
//    check-offs, and the cards that matter right now (morning check-in, busy day, game day, end of day, Sunday reset,
//    practice review, school-night check); everything else behind "Show everything".
const SM_KEEP = ['hub-head', 'h2-hero', 'ml-launch', 'h2-swap', 'wg-card', 'ib-card', 'th-card', 'us-row', 'ck-card', 'bd-card', 'bd-off', 'rd-card', 'sn-today', 'eod-card', 'sw-card', 'ap-card', 'snk-card', 'hsc-bar', 'sm-more'];
let smAll = false, usLast = null;
const smOn = () => doc('hub-view')?.simple !== false;
// ---------- rescue ----------
function mlRescue() {
  if (typeof dbReady !== 'undefined' && !dbReady) return 0; // wait until the account copy has loaded
  let keys = []; try { keys = Object.keys(localStorage).filter((k) => k.startsWith('mlpend:day-')); } catch { return 0; }
  let n = 0;
  for (const lk of keys) {
    const id = lk.slice(7); let loc = null; try { loc = JSON.parse(localStorage.getItem(lk)); } catch {}
    if (!loc) { try { localStorage.removeItem(lk); } catch {} continue; }
    const D = dayDoc(id.slice(4), true); let ch = false;
    for (const m of ['breakfast', 'lunch', 'dinner', 'snacks']) { const have = new Set((D[m] || []).map((x) => x.id)); for (const it of loc[m] || []) if (it?.id && !have.has(it.id)) { D[m] = [...(D[m] || []), it]; n++; ch = true; } }
    if ((Number(loc.water) || 0) > (Number(D.water) || 0)) { D.water = Number(loc.water); ch = true; }
    if (ch) persist(id);
    try { localStorage.removeItem(lk); } catch {}
  }
  return n;
}
// ---------- usuals ----------
function usList() {
  const C = doc('core') || {}, out = [], seen = new Set(), add = (name, items) => { const k = name.toLowerCase(); if (seen.has(k) || out.length >= 6) return; seen.add(k); out.push({ name, items }); };
  for (const m of C.meals || []) add(m.name, (m.items || []).map((x) => ({ ...x })));
  const cnt = {}; for (const r of C.recents || []) cnt[r.name] = (cnt[r.name] || 0) + 1;
  for (const f of C.custom || []) add(f.name, [{ ...f, servings: 1 }]);
  for (const r of [...(C.recents || [])].sort((a, b) => (cnt[b.name] || 0) - (cnt[a.name] || 0))) add(r.name, [{ ...r, servings: r.servings || 1 }]);
  return out;
}
const usShort = (s) => String(s).replace(/\s*\(.*?\)/g, '').replace(/^Beverly International /i, '').split(',')[0].slice(0, 26);
function usMeal() { const h = new Date().getHours(); return h < 10 ? 'breakfast' : h < 14 ? 'lunch' : h >= 17 && h < 21 ? 'dinner' : 'snacks'; }
function usAdd(i) {
  const U = usList()[i]; if (!U) return; const t = todayIso(), d = dayDoc(t, true), meal = usMeal(), ids = [];
  for (const x of U.items) { const id = 'h' + Date.now().toString(36) + ids.length; ids.push(id); const s = Number(x.servings) || 1; d[meal] = [...(d[meal] || []), { id, name: x.name, calories: Math.round((x.calories || 0) * s), protein: Math.round((x.protein || 0) * s), carbs: Math.round((x.carbs || 0) * s), fat: Math.round((x.fat || 0) * s), servings: 1, addedAt: Date.now(), source: 'hub' }]; }
  persist('day-' + t); usLast = { meal, ids, name: U.name, at: Date.now() }; refresh();
}
function usUndo() { if (!usLast) return; const t = todayIso(), d = dayDoc(t); if (d) { d[usLast.meal] = (d[usLast.meal] || []).filter((x) => !usLast.ids.includes(x.id)); persist('day-' + t); } usLast = null; refresh(); }
function usRow() {
  const L = usList(), recent = usLast && Date.now() - usLast.at < 20000;
  return `<div class="us-row">${recent ? `<div class="us-done">✓ Added ${esc(usShort(usLast.name))} to ${usLast.meal} <button type="button" class="btn sm ghost" data-us="undo">Undo</button></div>` : ''}
    <div class="us-chips">${L.map((u, i) => `<button type="button" class="chip" data-usi="${i}">＋ ${esc(usShort(u.name))}</button>`).join('')}<button type="button" class="chip" data-us="water">💧 +16 oz</button></div></div>`;
}
// ---------- calorie nudge ----------
function calNudge(t = todayIso()) {
  const T = hubSafe(() => totalsOf(t), {}) || {}, G = hubSafe(() => targets(t), {}) || {}, ex = dayDoc(t)?.exercise || [];
  if (!G.calories || !(ex.length || dayDoc(t)?.practice)) return null;
  const left = Math.round(G.calories - (T.calories || 0)); if (left < G.calories * 0.2) return null;
  const pl = Math.max(0, Math.round((G.protein || 0) - (T.protein || 0)));
  return `You’re ${left.toLocaleString()} cal under your target on a training day${pl > 10 ? ` (and ${pl} g protein short)` : ''}.\nEasy ways: Creami (379 cal, 33 g) · PB&J + milk (~550 cal) · rice + beef bowl (~800 cal) · Fairlife (150 cal, 30 g)\nUnder-eating on training days slows strength, speed and recovery.`;
}
// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => {
  const n = hubSafe(() => mlRescue(), 0); if (n) setTimeout(() => toast(`Recovered ${n} food${n > 1 ? 's' : ''} from MacroLens that hadn’t synced ✓`), 300);
  _t(el);
  hubSafe(() => { const h = el.querySelector('.h2-hero'); if (h) h.insertAdjacentHTML('beforeend', usRow()); else el.querySelector('.gl-card')?.insertAdjacentHTML('beforeend', usRow()); });
  hubSafe(() => {
    if (!smOn() || smAll) { if (smOn()) el.querySelector('.hub-head')?.parentElement.insertAdjacentHTML('beforeend', '<div class="sm-more"><button type="button" class="btn sm" data-sm="less">Simple view</button></div>'); return; }
    const host = el.querySelector('.hub-head')?.parentElement; if (!host) return; let hid = 0;
    for (const c of [...host.children]) { if (SM_KEEP.some((k) => c.classList.contains(k))) continue; if (!c.hidden) { c.hidden = true; hid++; } }
    if (hid) host.insertAdjacentHTML('beforeend', `<div class="sm-more"><button type="button" class="btn sm" data-sm="more">Show everything (${hid} more)</button><button type="button" class="btn sm ghost" data-sm="off">Always show everything</button></div>`);
  });
}; }
{ const _m = ibMsgs; ibMsgs = function (t = todayIso()) { const M = _m(t); try { if (nowM() >= 19 * 60) { const x = calNudge(t); if (x) M.push({ id: 'cal', at: 19 * 60 + 1, icon: '🍽', title: 'Eat more tonight', text: x }); } } catch {} return M.sort((a, b) => b.at - a.at); }; }
document.addEventListener('click', (e) => {
  const u = e.target.closest('[data-usi]'); if (u) return usAdd(+u.dataset.usi);
  const b = e.target.closest('[data-us]'); if (b) { if (b.dataset.us === 'undo') return usUndo(); if (b.dataset.us === 'water') return hubSafe(() => wtAdd(16)); }
  const s = e.target.closest('[data-sm]'); if (s) { const k = s.dataset.sm;
    if (k === 'more') { smAll = true; return refresh(); } if (k === 'less') { smAll = false; window.scrollTo(0, 0); return refresh(); }
    if (k === 'off') { cache['hub-view'] = { v: 1, simple: false }; persist('hub-view'); toast('Showing everything. Turn Simple view back on in ⚙︎ Customize.'); return refresh(); } }
  if (e.target.closest('#sm-toggle')) { const on = !smOn(); cache['hub-view'] = { v: 1, simple: on }; persist('hub-view'); smAll = false; toast(on ? 'Simple view on' : 'Showing everything'); return refresh(); }
});
// a switch in Customize
{ const _s = r4SheetHtml; r4SheetHtml = function () { return `<label class="r4-auto"><input type="checkbox" id="sm-toggle"${smOn() ? ' checked' : ''}> <span><b>Simple view</b><small>Only updates, Tell the Hub, at a glance and check-offs. The rest is one tap away.</small></span></label>` + _s(); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), usuals: usList, calNudge };
