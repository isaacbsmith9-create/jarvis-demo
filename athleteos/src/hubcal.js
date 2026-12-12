// ===================== Hub: Calendar (month · week · day, add anywhere, drag to move) =====================
// Hub → Calendar tab (direct link "#calendar"). One calendar of everything: calendar events (aos-plan, incl. repeating),
// Gameplan blocks (gp-d-<date>.blocks + gp-core.repeats; sleep blocks hidden) and deadlines (ccRadar, all-day chips).
// Month: tap a day → that day. Week (Mon–Sun) and Day: time grid 6 AM–midnight; tap empty time → add there; tap an item →
// edit / delete (repeating: skip this day or delete all); press-and-hold (touch) or drag (mouse) a one-off event or
// Gameplan block to move it to another time/day (15-min snap). Repeating items move by editing.
// Saves: events → aos-plan.events (same fields as Brain dump); "Homework / focus block" → gp-d-<date>.blocks (src 'Calendar').
SUBS.hub.splice(1, 0, ['calendar', 'Calendar']);
let hcView = 'week', hcDate = null, hcDrag = null, hcCur = null;
const HC_H0 = 6, HC_H1 = 24; let HC_PX = 0.8; // px per minute (1.1 on desktop)
const HC_TYPES = [['practice', 'Practice'], ['game', 'Game'], ['lift', 'Lift'], ['shooting', 'Shooting'], ['skill', 'Skill workout'], ['conditioning', 'Conditioning'], ['recovery', 'Recovery'], ['film', 'Film / scouting'], ['personal', 'Personal'], ['testing', 'Testing'], ['block', 'Homework / focus block (Gameplan)']];
const hcD = () => hcDate || todayIso();
function hcDue() { const m = {}; for (const x of hubSafe(() => ccRadar(), []) || []) (m[x.due] = m[x.due] || []).push(x); return m; }
function hcItems(d, due) {
  const its = hubSafe(() => itemsOn(d), []) || [], out = [];
  for (const x of its) out.push({ src: x.ev ? 'ev' : 'other', id: x.ev?.id || x.key, title: x.title, st: x.time ? toMinT(x.time) : null, mins: x.mins || 60, color: evType(x.type)[2], recur: !!x.recur, done: hubSafe(() => isChecked(d, x.key), false) });
  for (const b of hubSafe(() => gpBlocks(d, its), []) || []) if (b.type !== 'sleep') out.push({ src: 'gp', id: b.id, title: b.title, st: b.st, mins: b.mins, color: hubSafe(() => gpType(b.type)[1], '#22c55e'), recur: !!b.repeat, done: !!b.done });
  for (const x of (due || hcDue())[d] || []) out.push({ src: 'due', id: x.key, title: x.title, st: null, color: '#ef4444', due: true });
  return out.sort((a, b) => (a.st ?? -1) - (b.st ?? -1));
}
const hcLbl = (m) => tdClock(m);
const hcShort = (t) => String(t || '').replace(/^JV \+ sit varsity:\s*/i, '').replace(/^vs\.?\s+/i, 'vs ').replace(/^at\s+/i, '@ ').replace(/\s*\((time TBD|maybe)\)/i, '');
function hcLanes(list) { // side-by-side when overlapping
  const L = list.filter((x) => x.st != null), ends = [];
  for (const x of L) { let i = ends.findIndex((e) => e <= x.st); if (i < 0) { i = ends.length; ends.push(0); } ends[i] = x.st + x.mins; x.lane = i; }
  for (const x of L) x.lanes = Math.max(1, ...L.filter((y) => y.st < x.st + x.mins && x.st < y.st + y.mins).map((y) => y.lane + 1));
  return L;
}
function hcCol(d, due, showHead) {
  const all = hcItems(d, due), timed = hcLanes(all), allDay = all.filter((x) => x.st == null), t = todayIso(), n = nowM();
  const ev = (x) => { const top = (Math.max(x.st, HC_H0 * 60) - HC_H0 * 60) * HC_PX, h = Math.max(18, Math.min(x.mins, HC_H1 * 60 - x.st) * HC_PX), w = 100 / x.lanes;
    return `<button type="button" class="hc-ev${x.done ? ' done' : ''}${x.recur ? ' rep' : ''}" data-hcsrc="${x.src}" data-hcid="${esc(x.id)}" data-date="${d}" data-st="${x.st}" data-mins="${x.mins}" style="top:${top}px;height:${h}px;left:${x.lane * w}%;width:${w}%;--c:${x.color}"><b>${esc(hcShort(x.title))}</b>${h > 30 ? `<small>${hcLbl(x.st)}${x.recur ? ' ↻' : ''}</small>` : ''}</button>`; };
  return `<div class="hc-colw">${showHead ? `<button type="button" class="hc-dh${d === t ? ' on' : ''}" data-hcday="${d}"><small>${DOW[parseIso(d).getDay()]}</small><b>${parseIso(d).getDate()}</b></button>` : ''}
    <div class="hc-ad">${allDay.map((x) => `<button type="button" class="hc-chip${x.due ? ' due' : ''}" data-hcsrc="${x.src}" data-hcid="${esc(x.id)}" data-date="${d}" style="--c:${x.color}">${x.due ? '📌 ' : ''}${esc(x.title)}</button>`).join('')}</div>
    <div class="hc-col" data-date="${d}" style="height:${(HC_H1 - HC_H0) * 60 * HC_PX}px">${timed.map(ev).join('')}${d === t && n >= HC_H0 * 60 ? `<i class="hc-now" style="top:${(n - HC_H0 * 60) * HC_PX}px"></i>` : ''}</div></div>`;
}
function hcGrid(days) {
  const due = hcDue(), hrs = Array.from({ length: HC_H1 - HC_H0 }, (_, i) => HC_H0 + i);
  return `<div class="hc-scroll"><div class="hc-grid${days.length > 1 ? ' wk' : ''}" style="--n:${days.length};--hpx:${HC_PX}">
    <div class="hc-hrs"><div class="hc-dh sp"></div><div class="hc-ad sp"></div><div class="hc-hl" style="height:${(HC_H1 - HC_H0) * 60 * HC_PX}px">${hrs.map((h) => `<span style="top:${(h - HC_H0) * 60 * HC_PX}px">${h % 12 || 12}${h < 12 ? 'a' : 'p'}</span>`).join('')}</div></div>
    ${days.map((d) => hcCol(d, due, days.length > 1)).join('')}</div></div>`;
}
function hcMonth() {
  const d = hcD(), first = d.slice(0, 8) + '01', start = mondayOf(first), due = hcDue(), t = todayIso(), mo = d.slice(5, 7);
  const cells = Array.from({ length: 42 }, (_, i) => shiftIso(start, i)); while (cells.length > 35 && cells[cells.length - 7].slice(5, 7) !== mo) cells.splice(-7);
  return `<div class="hc-mon"><div class="hc-mh">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((x) => `<span>${x}</span>`).join('')}</div><div class="hc-mg">${cells.map((c) => { const L = hcItems(c, due); return `<button type="button" class="hc-mc${c.slice(5, 7) !== mo ? ' out' : ''}${c === t ? ' on' : ''}" data-hcday="${c}"><b>${parseIso(c).getDate()}</b>${L.slice(0, 3).map((x) => `<i style="--c:${x.color}">${esc(hcShort(x.title))}</i>`).join('')}${L.length > 3 ? `<small>+${L.length - 3}</small>` : ''}</button>`; }).join('')}</div></div>`;
}
function hcTitle() { const d = hcD(), p = parseIso(d); if (hcView === 'month') return `${MON[p.getMonth()]} ${p.getFullYear()}`; if (hcView === 'day') return `${DOW[p.getDay()]} ${fmtD(d)}`; const m = mondayOf(d); return `${fmtD(m)} – ${fmtD(shiftIso(m, 6))}`; }
HUB.calendar = (el) => {
  const d = hcD(), body = hcView === 'month' ? hcMonth() : hcView === 'day' ? hcGrid([d]) : hcGrid(Array.from({ length: 7 }, (_, i) => shiftIso(mondayOf(d), i)));
  el.innerHTML = `<section class="hub-head"><h1>Calendar</h1></section>
    <div class="hc-bar"><div class="hc-seg" role="tablist">${[['month', 'Month'], ['week', 'Week'], ['day', 'Day']].map(([k, l]) => `<button type="button" role="tab" aria-selected="${hcView === k}" class="${hcView === k ? 'on' : ''}" data-hcv="${k}">${l}</button>`).join('')}</div>
      <div class="hc-nav"><button type="button" class="btn sm" data-hcnav="-1" aria-label="Previous">‹</button><button type="button" class="btn sm" data-hcnav="0">Today</button><button type="button" class="btn sm" data-hcnav="1" aria-label="Next">›</button></div></div>
    <div class="row" style="justify-content:space-between;margin:4px 0 8px"><h3 class="hc-t">${hcTitle()}</h3><button type="button" class="btn sm primary" data-hcadd>＋ Add</button></div>
    ${body}<p class="tiny muted" style="margin:8px 0 0">${hcView === 'month' ? 'Tap a day to open it.' : 'Tap an empty time to add · tap an item to edit · press and hold to drag it. ↻ = repeating (edit to move).'}</p>`;
  if (hcView !== 'month') { const s = el.querySelector('.hc-scroll'), first = hcItems(d).find((x) => x.st != null); if (s) setTimeout(() => { s.scrollTop = Math.max(0, ((first ? Math.min(first.st, 15 * 60) : 15 * 60) - HC_H0 * 60 - 30) * HC_PX); }, 0); }
};
// ---------- add / edit ----------
function hcEvent(id) { return (doc('aos-plan')?.events || []).find((e) => e.id === id); }
function hcBlock(date, id) { return (doc('gp-d-' + date)?.blocks || []).find((b) => b.id === id); }
function hcSheet(o = {}) {
  const ed = o.ev || o.bl, isBl = !!o.bl || o.type === 'block', rec = !!o.ev?.recur, date = o.date || hcD();
  const st = o.ev?.start || o.bl?.start || o.start || '', en = o.ev ? (o.ev.end || (o.ev.start && o.ev.mins ? addMin(o.ev.start, o.ev.mins) : '')) : o.bl ? addMin(o.bl.start, o.bl.mins || 60) : o.start ? addMin(o.start, 60) : '';
  const wd = parseIso(date).getDay(), days = o.ev?.recur?.days || [wd];
  openSheet(ed ? 'Edit' : 'Add to calendar', `<div class="fields">
    <label class="full">What<input id="hc-ti" maxlength="70" value="${esc(ed?.title || '')}" placeholder="e.g. Practice, Dentist, Psych homework"></label>
    <label class="full">Type<select id="hc-ty"${ed ? ' disabled' : ''}>${HC_TYPES.map(([k, l]) => `<option value="${k}"${(isBl ? 'block' : o.ev?.type || o.type || 'personal') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label${rec ? ' hidden' : ''}>Date<input type="date" id="hc-da" value="${date}"></label><span></span>
    <label>Start<input type="time" id="hc-st" value="${st}"></label><label>End<input type="time" id="hc-en" value="${en}"></label>
    <div class="full hc-rep" id="hc-repw"${isBl ? ' hidden' : ''}><label class="hc-ck"><input type="checkbox" id="hc-rp"${rec ? ' checked' : ''}> Repeats every week on</label><div class="hab-add">${DOW.map((n, i) => `<button type="button" class="chip${days.includes(i) ? ' on' : ''}" data-hcwd="${i}">${n}</button>`).join('')}</div></div>
    <label class="full">Notes<input id="hc-no" maxlength="160" value="${esc(o.ev?.notes || '')}"></label></div>
    <div class="row" style="gap:8px;margin-top:6px">${ed ? (rec ? '<button type="button" class="btn danger sm" data-hcdel="skip">Skip this day</button><button type="button" class="btn danger sm" data-hcdel="all">Delete all</button>' : '<button type="button" class="btn danger sm" data-hcdel="one">Delete</button>') : ''}${o.bl ? `<button type="button" class="btn sm" data-hcdone>${o.bl.done ? 'Undo done' : '✓ Done'}</button>` : ''}<button type="button" class="btn primary" id="hc-sv" style="flex:1">Save</button></div>`, (d) => {
    hcCur = o;
  });
}
function hcSave(o, d) {
  const v = (id) => d.querySelector(id)?.value || '', title = v('#hc-ti').trim(), type = v('#hc-ty'), date = v('#hc-da') || o.date || hcD(), s = v('#hc-st'), e = v('#hc-en');
  if (!title) return toast('Add a name first');
  const mins = s && e ? (toMinT(e) - toMinT(s) > 0 ? toMinT(e) - toMinT(s) : null) : s ? 60 : null;
  if (o.bl || (!o.ev && type === 'block')) {
    if (!s) return toast('Blocks need a start time');
    if (o.bl) { const D = doc('gp-d-' + o.date); D.blocks = D.blocks.filter((b) => b.id !== o.bl.id); persist('gp-d-' + o.date); }
    const k = 'gp-d-' + date, D = doc(k) || (cache[k] = { blocks: [], entries: [], night: { done: {}, completedAt: null } }); D.blocks = D.blocks || [];
    D.blocks.push({ ...(o.bl || {}), id: o.bl?.id || uid('b'), title, start: s, mins: mins || 60, type: o.bl?.type || 'focus', done: !!o.bl?.done, src: o.bl?.src || 'Calendar' }); persist(k);
  } else {
    const P = doc('aos-plan') || (cache['aos-plan'] = { events: [], routines: [], checks: {} }); P.events = P.events || [];
    const rp = d.querySelector('#hc-rp')?.checked, days = [...d.querySelectorAll('[data-hcwd].on')].map((b) => +b.dataset.hcwd);
    const rec = { ...(o.ev || {}), id: o.ev?.id || uid('e'), title, type: o.ev?.type || type, date: o.ev?.recur ? o.ev.date : date, start: s || null, end: e || null, mins, notes: v('#hc-no'), recur: rp && days.length ? { ...(o.ev?.recur || {}), days } : null, skip: o.ev?.skip || [], remind: o.ev?.remind || 0 };
    P.events = [...P.events.filter((x) => x.id !== rec.id), rec]; persist('aos-plan');
  }
  closeSheet(); hubSafe(() => saveBrief()); toast('Saved'); refresh();
}
function hcDelete(o, how) {
  if (o.bl) { const D = doc('gp-d-' + o.date); D.blocks = D.blocks.filter((b) => b.id !== o.bl.id); persist('gp-d-' + o.date); }
  else { const P = doc('aos-plan'); if (how === 'skip') { const e = P.events.find((x) => x.id === o.ev.id); e.skip = [...new Set([...(e.skip || []), o.date])]; } else P.events = P.events.filter((x) => x.id !== o.ev.id); persist('aos-plan'); }
  closeSheet(); toast(how === 'skip' ? 'Skipped for that day' : 'Deleted'); refresh();
}
function hcOpenItem(src, id, date) {
  if (src === 'ev') { const ev = hcEvent(id); if (ev) hcSheet({ ev, date }); return; }
  if (src === 'gp') { if (String(id).startsWith('r:')) return toast('Repeating Gameplan block: change it in Gameplan'); const bl = hcBlock(date, id); if (bl) hcSheet({ bl, date }); return; }
  if (src === 'due') { go('hub', 'command'); return; }
  toast('Open Athlete OS → Train to change this one');
}
// ---------- drag to move ----------
function hcMove(src, id, from, to, st) {
  const start = ccHHMM(Math.max(0, Math.min(23 * 60 + 45, st)));
  if (src === 'ev') { const e = hcEvent(id); if (!e || e.recur) return; const m = e.mins || (e.end && e.start ? toMinT(e.end) - toMinT(e.start) : 60); e.date = to; e.start = start; if (e.end) e.end = addMin(start, m); persist('aos-plan'); }
  else if (src === 'gp') { const b = hcBlock(from, id); if (!b) return; const D = doc('gp-d-' + from); D.blocks = D.blocks.filter((x) => x.id !== id); persist('gp-d-' + from); const k = 'gp-d-' + to, T = doc(k) || (cache[k] = { blocks: [], entries: [], night: { done: {}, completedAt: null } }); T.blocks = [...(T.blocks || []), { ...b, start }]; persist(k); }
  toast(`Moved to ${to === from ? '' : ccDayLbl(to) + ' '}${fmtClock(start)}`); refresh();
}
document.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.hc-ev'); if (!b || e.button > 0) return;
  const src = b.dataset.hcsrc, movable = (src === 'ev' || src === 'gp') && !b.classList.contains('rep');
  hcDrag = { b, offY: e.clientY - b.getBoundingClientRect().top, x: e.clientX, y: e.clientY, on: false, movable, id: e.pointerId, src, hcid: b.dataset.hcid, from: b.dataset.date, st: +b.dataset.st };
  if (movable) hcDrag.t = setTimeout(() => { if (hcDrag && !hcDrag.cancel) { hcDrag.on = true; b.classList.add('drag'); hubSafe(() => navigator.vibrate?.(15)); } }, e.pointerType === 'mouse' ? 0 : 320);
});
document.addEventListener('pointermove', (e) => {
  if (!hcDrag) return; const dx = e.clientX - hcDrag.x, dy = e.clientY - hcDrag.y;
  if (!hcDrag.on) { if (Math.hypot(dx, dy) > 8) { hcDrag.cancel = true; clearTimeout(hcDrag.t); } return; }
  e.preventDefault(); hcDrag.moved = Math.hypot(dx, dy) > 4; hcDrag.b.style.transform = `translate(${dx}px,${dy}px)`;
}, { passive: false });
document.addEventListener('touchmove', (e) => { if (hcDrag?.on) e.preventDefault(); }, { passive: false });
document.addEventListener('pointerup', (e) => {
  const D = hcDrag; hcDrag = null; if (!D) return; clearTimeout(D.t);
  if (D.on && D.moved) {
    D.b.style.visibility = 'hidden'; const col = document.elementFromPoint(e.clientX, e.clientY)?.closest('.hc-col'); D.b.style.visibility = '';
    D.b.style.transform = ''; D.b.classList.remove('drag'); D.suppress = true;
    if (!col) return refresh(); const r = col.getBoundingClientRect(), st = Math.round(((e.clientY - D.offY - r.top) / HC_PX + HC_H0 * 60) / 15) * 15;
    hcMove(D.src, D.hcid, D.from, col.dataset.date, st); window.__hcSuppress = Date.now(); return;
  }
  if (D.on) { D.b.style.transform = ''; D.b.classList.remove('drag'); }
});
document.addEventListener('pointercancel', () => { if (hcDrag) { clearTimeout(hcDrag.t); hcDrag.b.style.transform = ''; hcDrag.b.classList.remove('drag'); hcDrag = null; } });
document.addEventListener('change', (e) => { if (e.target.id === 'hc-da' && e.target.value && !document.querySelector('#hc-rp')?.checked) { const w = parseIso(e.target.value).getDay(); document.querySelectorAll('[data-hcwd]').forEach((b) => b.classList.toggle('on', +b.dataset.hcwd === w)); } if (e.target.id === 'hc-ty') { const w = document.querySelector('#hc-repw'); if (w) w.hidden = e.target.value === 'block'; } });
document.addEventListener('click', (e) => {
  if (hcCur?.bl && e.target.closest('[data-hcdone]')) { const D = doc('gp-d-' + hcCur.date), b = D?.blocks?.find((x) => x.id === hcCur.bl.id); if (b) { b.done = !b.done; persist('gp-d-' + hcCur.date); toast(b.done ? 'Done ✓' : 'Marked not done'); } closeSheet(); return refresh(); }
  if (hcCur && e.target.closest('#hc-sv, [data-hcwd], [data-hcdel]')) { const d = e.target.closest('#hc-sv, [data-hcwd], [data-hcdel]').closest('.sheet, [role=dialog]') || document;
    const w = e.target.closest('[data-hcwd]'); if (w) { w.classList.toggle('on'); const c = document.querySelector('#hc-rp'); if (c) c.checked = true; return; }
    const x = e.target.closest('[data-hcdel]'); if (x) return hcDelete(hcCur, x.dataset.hcdel);
    return hcSave(hcCur, d.querySelector ? d : document); }
  if (window.__hcSuppress && Date.now() - window.__hcSuppress < 400) return;
  const v = e.target.closest('[data-hcv]'); if (v) { hcView = v.dataset.hcv; return refresh(); }
  const n = e.target.closest('[data-hcnav]'); if (n) { const k = +n.dataset.hcnav; hcDate = !k ? null : hcView === 'month' ? (() => { const p = parseIso(hcD()); p.setDate(1); p.setMonth(p.getMonth() + k); return isoDate(p); })() : shiftIso(hcD(), k * (hcView === 'week' ? 7 : 1)); return refresh(); }
  const dy = e.target.closest('[data-hcday]'); if (dy) { hcDate = dy.dataset.hcday; hcView = 'day'; return refresh(); }
  if (e.target.closest('[data-hcadd]')) return hcSheet({ date: hcD() });
  const it = e.target.closest('[data-hcsrc]'); if (it) return hcOpenItem(it.dataset.hcsrc, it.dataset.hcid, it.dataset.date);
  const col = e.target.closest('.hc-col'); if (col) { const r = col.getBoundingClientRect(), st = Math.floor(((e.clientY - r.top) / HC_PX + HC_H0 * 60) / 30) * 30; return hcSheet({ date: col.dataset.date, start: ccHHMM(st) }); }
});
RC_SC.calendar = ['📅', 'Calendar', () => go('hub', 'calendar')];
AP_LIST.unshift({ id: 'calendar', hash: 'calendar', href: '#hub-calendar', emoji: '📅', short: 'Calendar' });
AP_UNIT.calendar = 'today';
{ const _l = apLive; apLive = function () { const m = _l(); m.calendar = { id: 'calendar', big: hcItems(todayIso()).filter((x) => x.st != null).length, unit: 'today' }; return m; }; }
EV_APPS.calendar = EV_APPS.calendar || { name: 'Calendar', color: '#0ea5e9', href: null };
window.Ecosystem = { ...(window.Ecosystem || {}), calendar: { items: hcItems, move: hcMove } };
