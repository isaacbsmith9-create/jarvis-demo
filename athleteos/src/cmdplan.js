// ===================== Hub: Command Center, Round 2: auto-placed work blocks + nudges =====================
// "🗓 Plan my work" (Command tab radar, Due soon card) finds open time before each deadline that isn't scheduled yet
// and proposes Gameplan blocks: around calendar events + Gameplan blocks (tdItems), after school + lunch on weekdays (12:15 PM; school ends 11:45)
// or from 9 AM on weekends/holidays, until 30 min before lights out, 10-min buffer around everything, at most 2 h of
// placed work a day, chunks of ≤60 min (long items split across days). Overdue / due-today items go first, today.
// Saved as gp-d-<date> blocks { type 'focus', src 'Work plan', for: '<radar key>' }. A radar item counts as scheduled
// when a not-done block for it (by `for` or same title) exists from today to its due date.
// Nudges: doc "hub-nudge" { date, at, text, items } — overdue + due today/tomorrow, each with its planned time or
// "not planned". Written with the morning brief; read by the 3:3x PM "Hub due-tomorrow nudge" push.
let cpDraft = null;
const CP_CAP = 120, CP_BUF = 10;
const cpRound = (m) => Math.ceil(m / 15) * 15;
const cpFree = (d) => { const w = parseIso(d).getDay(); return w === 0 || w === 6 || !!hubSafe(() => wpHoliday(d), null); };
function cpScheduled(x) {
  const t = todayIso(), last = x.due > t ? x.due : t, n = ccNormT(x.title);
  for (let d = t; d <= last; d = shiftIso(d, 1)) {
    const b = (doc('gp-d-' + d)?.blocks || []).find((b) => !b.done && (b.for === x.key || ccNormT(b.title) === n));
    if (b) return { date: d, start: b.start };
  }
  return null;
}
function cpPlan() {
  const t = todayIso(), now = nowM(), bed = ccMin(r3Bed()) || 22 * 60 + 30, end = bed - 30, used = {}, placed = {}, out = [], miss = [];
  const items = ccRadar().filter((x) => x.bucket !== 'later' && !cpScheduled(x));
  for (const x of items) {
    let left = Math.max(15, Math.min(240, Number(x.est) || (x.type === 'exam' ? 60 : 30)));
    const last = x.due > t ? shiftIso(x.due, -1) : t, parts = [];
    for (let d = t; d <= last && left > 0; d = shiftIso(d, 1)) {
      const base = cpFree(d) ? 9 * 60 : 12 * 60 + 15, from = d === t ? Math.max(base, cpRound(now + 15)) : base;
      const busy = [...(hubSafe(() => tdItems(d), []) || []).filter((i) => i.st != null).map((i) => [i.st - CP_BUF, i.st + (i.mins || 30) + CP_BUF]), ...(placed[d] || [])].sort((a, b) => a[0] - b[0]);
      let s = from;
      while (left > 0 && (used[d] || 0) < CP_CAP) {
        const chunk = Math.min(left, 60, CP_CAP - (used[d] || 0)); if (chunk < 15) break;
        const hit = busy.find(([a, b]) => s < b && a < s + chunk);
        if (hit) { s = cpRound(hit[1]); continue; }
        if (s + chunk > end) break;
        parts.push({ id: uid('cp'), on: true, key: x.key, title: x.title, date: d, start: ccHHMM(s), mins: chunk, due: x.due, bucket: x.bucket });
        (placed[d] = placed[d] || []).push([s - CP_BUF, s + chunk + CP_BUF]); busy.push([s - CP_BUF, s + chunk + CP_BUF]); busy.sort((a, b) => a[0] - b[0]);
        used[d] = (used[d] || 0) + chunk; left -= chunk; s += chunk + CP_BUF;
      }
    }
    if (parts.length > 1) parts.forEach((p, i) => { p.title = `${x.title} (${i + 1}/${parts.length})`; });
    out.push(...parts); if (left > 0) miss.push({ title: x.title, left, due: x.due });
  }
  return { items: out, miss };
}
function cpSave() {
  const L = (cpDraft?.items || []).filter((x) => x.on); if (!L.length) return toast('Nothing selected');
  const touched = new Set();
  for (const x of L) { const k = 'gp-d-' + x.date, D = doc(k) || (cache[k] = { blocks: [], entries: [], night: { done: {}, completedAt: null } }); D.blocks = D.blocks || []; D.blocks.push({ id: uid('b'), title: x.title, start: x.start, mins: x.mins, type: 'focus', done: false, src: 'Work plan', for: x.key }); touched.add(k); }
  for (const k of touched) persist(k);
  cpDraft = null; hubSafe(() => saveBrief()); toast(`Added ${L.length} work block${L.length > 1 ? 's' : ''} to Gameplan`); refresh();
}
function cpHtml() {
  if (!cpDraft) return '';
  const { items, miss } = cpDraft;
  if (!items.length && !miss.length) return `<section class="card cc-prev cp-card"><h3>🗓 Work plan</h3><p class="small muted">Everything due this week already has time blocked. Nice.</p><div class="row" style="justify-content:flex-end"><button type="button" class="btn sm" data-cp="close">OK</button></div></section>`;
  const days = [...new Set(items.map((x) => x.date))].sort();
  return `<section class="card cc-prev cp-card"><div class="row" style="justify-content:space-between"><h3>🗓 Work plan</h3><span class="tag">${items.filter((x) => x.on).length} blocks</span></div>
    <p class="small muted" style="margin:2px 0 6px">Open time before each deadline, around practice, games and your plans. Change any time, then add.</p>
    ${days.map((d) => `<h4 class="cc-h">${ccDayLbl(d)}</h4><ul class="cc-items">${items.filter((x) => x.date === d).map((x) => `<li class="cc-i ${x.on ? '' : 'off'}"><input type="checkbox" data-cpon="${x.id}"${x.on ? ' checked' : ''} aria-label="Include">
      <span class="cc-k block">${x.mins} min</span><b class="cp-t">${esc(x.title)}</b><div class="cc-dt"><input type="time" data-cpf="start" data-id="${x.id}" value="${x.start}" aria-label="Start"><small class="muted">due ${x.bucket === 'overdue' ? 'already' : ccDayLbl(x.due)}</small></div></li>`).join('')}</ul>`).join('')}
    ${miss.length ? `<p class="small cc-cf" style="margin:8px 0 0">⚠️ No room before the deadline: ${miss.map((m) => `${esc(m.title)} (${m.left} min short)`).join(' · ')}. Free up time or ask for an extension.</p>` : ''}
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:10px"><button type="button" class="btn sm" data-cp="close">Cancel</button><button type="button" class="btn primary" data-cp="save"${items.length ? '' : ' disabled'}>Add to Gameplan</button></div></section>`;
}
function cpOpen() { cpDraft = cpPlan(); go('hub', 'command'); setTimeout(() => document.querySelector('.cp-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); }
// ---------- nudges ----------
function cpNudge(date = todayIso()) {
  const tm = shiftIso(date, 1), L = ccRadar().filter((x) => x.due <= tm);
  const one = (x) => { const s = cpScheduled(x); return `${x.title}${s ? ` (planned ${s.date === date ? '' : ccDayLbl(s.date) + ' '}${fmtClock(s.start)})` : ' (not planned)'}`; };
  const od = L.filter((x) => x.due < date), td = L.filter((x) => x.due === date), tmL = L.filter((x) => x.due === tm);
  const lines = [od.length && `🚨 Overdue: ${od.map(one).join(' · ')}`, td.length && `📌 Due today: ${td.map(one).join(' · ')}`, tmL.length && `⏰ Due tomorrow: ${tmL.map(one).join(' · ')}`].filter(Boolean);
  return { v: 1, date, at: Date.now(), items: L.map((x) => ({ title: x.title, due: x.due, planned: cpScheduled(x) })), text: lines.length ? lines.join('\n') : '✅ Nothing due tomorrow that isn’t done.' };
}
function cpSaveNudge() { const N = cpNudge(), cur = doc('hub-nudge'); if (cur && cur.date === N.date && cur.text === N.text) return; cache['hub-nudge'] = N; persist('hub-nudge'); }
// ---------- wiring ----------
{ const _sb = saveBrief; saveBrief = function () { _sb(); hubSafe(() => cpSaveNudge()); }; }
{ const _row = ccRow; ccRow = (x) => { const h = _row(x), s = cpScheduled(x), tag = s ? `<span class="cp-tag on">🗓 ${s.date === todayIso() ? '' : ccDayLbl(s.date) + ' '}${fmtClock(s.start)}</span>` : x.bucket === 'later' ? '' : '<span class="cp-tag">Not planned</span>'; return h.replace('</small></div>', `</small>${tag}</div>`); }; }
const cpBtn = () => ccRadar().some((x) => x.bucket !== 'later' && !cpScheduled(x)) ? '<button type="button" class="btn sm primary" data-cp="plan">🗓 Plan my work</button>' : '';
{ const _c = HUB.command; HUB.command = (el) => { _c(el); hubSafe(() => { const h = [...el.querySelectorAll('h3')].find((x) => /Deadline radar/.test(x.textContent)); if (h) { h.outerHTML = `<div class="row" style="justify-content:space-between">${h.outerHTML}${cpBtn()}</div>`; const card = [...el.querySelectorAll('.card')].find((c) => /Deadline radar/.test(c.textContent)); card?.insertAdjacentHTML('beforebegin', cpHtml()); } }); }; }
{ const _tc = ccTodayCard; ccTodayCard = () => { const h = _tc(); return h && cpBtn() ? h.replace('<button type="button" class="btn sm ghost" data-ccgo>', `${cpBtn().replace('btn sm primary', 'btn sm')}<button type="button" class="btn sm ghost" data-ccgo>`) : h; }; }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cp]'); if (!b) return; const k = b.dataset.cp;
  if (k === 'plan') return cpOpen();
  if (k === 'save') return cpSave();
  if (k === 'close') { cpDraft = null; refresh(); }
});
document.addEventListener('change', (e) => {
  const on = e.target.closest?.('[data-cpon]'); if (on && cpDraft) { const x = cpDraft.items.find((y) => y.id === on.dataset.cpon); if (x) x.on = on.checked; return refresh(); }
  const f = e.target.closest?.('[data-cpf]'); if (f && cpDraft) { const x = cpDraft.items.find((y) => y.id === f.dataset.id); if (x && f.value) x.start = f.value; }
});
RC_SC.workplan = ['🗓', 'Plan my work', () => cpOpen()];
window.Ecosystem = { ...(window.Ecosystem || {}), workplan: cpPlan, nudge: cpNudge };
