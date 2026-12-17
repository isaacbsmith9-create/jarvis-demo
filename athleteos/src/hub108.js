// ===================== Hub · Planning 2 + Routines 2.5 + sharper time labels =====================
// One-day changes without breaking the repeating plan:
//   aos-plan.events[].skip  (already honored by occursOn)    · one event, one day off
//   aos-plan.routines[].skip [date] / .at {date: 'HH:MM'}   · a routine skipped or moved for one day
//   gp-core.repeats[].skip  (already honored by gpBlocks)    · a repeating Gameplan block off for one day
// Moving a repeating thing for one day = skip that day + a one-day copy at the new time.

// ---------- routine skip / move for one day ----------
hubSafe(() => { const _rs = routineScheduled; routineScheduled = function (r, date) { if ((r.skip || []).includes(date)) return false; return _rs(r, date); }; });
hubSafe(() => { const _io = itemsOn; itemsOn = function (date) { const L = _io(date); let moved = false; const out = L.map((x) => { const at = x.routine?.at?.[date]; if (at && at !== x.time) { moved = true; return { ...x, time: at, movedFrom: x.time }; } return x; }); return moved ? out.sort((a, b) => (a.time || '99').localeCompare(b.time || '99')) : out; }; });
const p8_rtStart = (r, d) => r.at?.[d] || r.start;

// ---------- helpers ----------
const p8_hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const p8_dur = (m) => hubSafe(() => dy_dur(m), m + 'm');
const p8_clk = (m) => hubSafe(() => tdClock(m), p8_hm(m));
const p8_dayName = (d) => { const t = todayIso(); return d === t ? 'Today' : d === shiftIso(t, 1) ? 'Tomorrow' : d === shiftIso(t, -1) ? 'Yesterday' : `${DOW[parseIso(d).getDay()]} ${fmtD(d)}`; };
/** What a planner row is, and what you can do to it. */
function p8_what(x, d) {
  if (x.kind === 'gp') { if (x.repeat) { const rid = String(x.id).slice(2), R = (doc('gp-core')?.repeats || []).find((r) => r.id === rid); return { src: 'repeat', rid, R, recur: true, del: false }; }
    return { src: 'block', del: true, recur: false }; }
  const k = x.key || '';
  if (k.startsWith('e:')) { const E = (plan().events || []).find((e) => e.id === k.slice(2)); return { src: 'event', E, recur: !!E?.recur, del: true }; }
  if (k.startsWith('rt:')) { const R = (plan().routines || []).find((r) => r.id === k.slice(3)); return { src: 'routine', R, recur: true, del: false }; }
  return { src: 'other', recur: false, del: false };
}
function p8_color(x) { if (x.kind === 'gp') return hubSafe(() => gpType(x.type)[1], '#7c5cff'); if (x.type === 'routine') { const R = (plan().routines || []).find((r) => 'rt:' + r.id === x.key); return R ? rcat(R.cat)[2] : '#ffc23d'; } return hubSafe(() => evType(x.type)[2], '#4f7dff'); }
function p8_kind(x) { if (x.kind === 'gp') return x.repeat ? 'Every week' : (hubSafe(() => gpType(x.type)[0], 'Block')); if (x.type === 'routine') { const R = (plan().routines || []).find((r) => 'rt:' + r.id === x.key); return R ? `${rcat(R.cat)[1]} routine` : 'Routine'; } const w = p8_what(x); return `${hubSafe(() => evType(x.type)[1], 'Event')}${w.recur ? ' · repeats' : ''}`; }
const p8_find = (d, ref) => (hubSafe(() => dpItems(d), []) || []).find((x) => (x.kind === 'gp' ? 'b:' + x.id : x.key) === ref);
const p8_ref = (x) => (x.kind === 'gp' ? 'b:' + x.id : x.key);

// ---------- actions ----------
function p8_done(d, x) {
  if (x.kind === 'gp') { const k = 'gp-d-' + d, D = doc(k) || (cache[k] = { blocks: [] });
    if (x.repeat) { D.rdone = { ...(D.rdone || {}), [String(x.id).slice(2)]: !x.done }; } else { const b = (D.blocks || []).find((y) => y.id === x.id); if (!b) return; b.done = !b.done; if (b.done && b.for) { const T = tkAll().find((y) => y.key === b.for); if (T && !T.done && T.src !== 'sl') hubSafe(() => tkToggle(T.key)); } }
    persist(k); return; }
  setChecked(d, x.key, !isChecked(d, x.key));
}
function p8_skip(d, x) { const w = p8_what(x);
  if (w.src === 'event' && w.E) { w.E.skip = [...new Set([...(w.E.skip || []), d])]; persist('aos-plan'); }
  else if (w.src === 'routine' && w.R) { w.R.skip = [...new Set([...(w.R.skip || []), d])]; persist('aos-plan'); }
  else if (w.src === 'repeat' && w.R) { w.R.skip = [...new Set([...(w.R.skip || []), d])]; persist('gp-core'); }
  else return false; return true; }
function p8_unskip(d, kind, id) { const L = kind === 'repeat' ? (doc('gp-core')?.repeats || []) : kind === 'routine' ? (plan().routines || []) : (plan().events || []), o = L.find((y) => y.id === id); if (!o) return; o.skip = (o.skip || []).filter((z) => z !== d); persist(kind === 'repeat' ? 'gp-core' : 'aos-plan'); }
function p8_delete(d, x) { const w = p8_what(x);
  if (w.src === 'event' && w.E && !w.E.recur) { plan().events = plan().events.filter((e) => e.id !== w.E.id); persist('aos-plan'); return true; }
  if (w.src === 'block') { const k = 'gp-d-' + d, D = doc(k); if (!D) return false; D.blocks = (D.blocks || []).filter((b) => b.id !== x.id); persist(k); return true; }
  return false; }
function p8_deleteSeries(x) { const w = p8_what(x); if (w.src === 'event' && w.E) { plan().events = plan().events.filter((e) => e.id !== w.E.id); persist('aos-plan'); return true; } if (w.src === 'repeat' && w.R) { const C = doc('gp-core'); C.repeats = C.repeats.filter((r) => r.id !== w.rid); persist('gp-core'); return true; } return false; }
/** Move to a new start (and optionally title/length) for this day only. */
function p8_move(d, x, hhmm, mins, title) { const w = p8_what(x), m = Math.max(5, Number(mins) || x.mins || 30), ttl = (title || x.title).trim() || x.title;
  if (w.src === 'routine' && w.R) { w.R.at = { ...(w.R.at || {}), [d]: hhmm }; if (w.R.at[d] === w.R.start) delete w.R.at[d]; persist('aos-plan'); return; }
  if (w.src === 'event' && w.E) { if (!w.E.recur) { Object.assign(w.E, { start: hhmm, mins: m, title: ttl }); if (w.E.end || w.E.mins) w.E.end = addMin(hhmm, m); persist('aos-plan'); return; }
    w.E.skip = [...new Set([...(w.E.skip || []), d])]; plan().events.push({ id: uid('e'), date: d, start: hhmm, end: addMin(hhmm, m), mins: m, title: ttl, type: w.E.type, notes: w.E.notes || '', remind: w.E.remind ?? null, from: w.E.id }); persist('aos-plan'); return; }
  const k = 'gp-d-' + d, D = doc(k) || (cache[k] = { blocks: [] }); D.blocks = D.blocks || [];
  if (w.src === 'repeat' && w.R) { w.R.skip = [...new Set([...(w.R.skip || []), d])]; persist('gp-core'); D.blocks.push({ id: uid('b'), title: ttl, start: hhmm, mins: m, type: w.R.type || 'life', done: false, fixed: true }); }
  else { const b = D.blocks.find((y) => y.id === x.id); if (!b) return; Object.assign(b, { start: hhmm, mins: m, title: ttl }); }
  D.blocks.sort((a, z) => a.start.localeCompare(z.start)); persist(k); }

function p8_menu(d, ref) {
  const x = p8_find(d, ref); if (!x) return toast('That item changed. Refreshing.'), refresh();
  const w = p8_what(x), c = p8_color(x), day = p8_dayName(d).toLowerCase(), done = !!x.done;
  openSheet(x.title, `<div class="p8-sh" style="--c:${c}">
    <div class="p8-sh-h"><span>${esc(p8_kind(x))}</span><b>${esc(p8_clk(x.st))} – ${esc(p8_clk(x.end))}</b><small>${p8_dur(x.mins)} · ${esc(p8_dayName(d))}${x.movedFrom ? ` · moved from ${esc(fmtClock(x.movedFrom))}` : ''}</small></div>
    <div class="p8-acts">
      <button type="button" class="p8-act" data-p8a="done" data-ref="${esc(ref)}" data-d="${d}"><i>✓</i><b>${done ? 'Mark not done' : 'Mark done'}</b></button>
      ${w.recur ? `<button type="button" class="p8-act" data-p8a="skip" data-ref="${esc(ref)}" data-d="${d}"><i>⏭</i><b>Skip ${esc(day)}</b><small>Still on the other days</small></button>` : ''}
      ${w.del ? `<button type="button" class="p8-act warn" data-p8a="del" data-ref="${esc(ref)}" data-d="${d}"><i>🗑</i><b>Delete</b><small>${w.src === 'event' && w.recur ? 'Just ' + esc(day) : 'Gone from your plan'}</small></button>` : ''}
    </div>
    <div class="p8-mv"><h4>Change it${w.recur ? ` for ${esc(day)} only` : ''}</h4>
      ${w.src === 'routine' ? '' : `<label>Name<input id="p8-t" maxlength="80" value="${esc(x.title)}"></label>`}
      <div class="p8-2"><label>Start<input id="p8-s" type="time" value="${p8_hm(x.st)}"></label>${w.src === 'routine' ? '' : `<label>Minutes<input id="p8-m" type="number" min="5" step="5" value="${x.mins}"></label>`}</div>
      <div class="p8-nudge">${[-30, -15, 15, 30, 60].map((n) => `<button type="button" class="chip sm" data-p8n="${n}">${n > 0 ? '+' : '−'}${Math.abs(n)}m</button>`).join('')}</div>
      <button type="button" class="btn primary" data-p8a="move" data-ref="${esc(ref)}" data-d="${d}" style="width:100%">Save change</button></div>
    ${w.src === 'event' && w.recur ? `<button type="button" class="linkish tiny p8-series" data-p8a="series" data-ref="${esc(ref)}" data-d="${d}">Delete every repeat of “${esc(x.title)}”</button>` : w.src === 'repeat' ? `<button type="button" class="linkish tiny p8-series" data-p8a="series" data-ref="${esc(ref)}" data-d="${d}">Stop this weekly block for good</button>` : w.src === 'routine' ? `<button type="button" class="linkish tiny p8-series" data-act="routine" data-id="${esc(w.R?.id || '')}">Edit the routine’s steps and days</button>` : ''}
  </div>`);
}

// ---------- Planning page ----------
let p8_open = false;
HUB.planner = (el) => {
  const d = dpD(), t = todayIso(), I = hubSafe(() => dpItems(d), []) || [], now = d === t ? nowM() : -1, B = dpBounds(d), wake = hubSafe(() => dy_wake(d), 7 * 60 + 30) ?? 450;
  const from = d === t ? Math.max(wake, Math.ceil(nowM() / 5) * 5) : Math.min(wake, I[0]?.st ?? wake), to = Math.max(B.end, ...I.map((x) => x.end));
  const gaps = dpGaps(I.map((x) => [x.st, x.end]), from, to, 30), free = gaps.reduce((a, g) => a + g[1] - g[0], 0), doneN = I.filter((x) => x.done).length;
  const cands = hubSafe(() => dpCands(d), []) || [], iss = hubSafe(() => dpIssues(d), { missed: [], conflicts: [], over: [] }), nIss = iss.missed.length + iss.conflicts.length + iss.over.length;
  const nxt = I.find((x) => x.end > (now < 0 ? -1 : now)), cur = now >= 0 ? I.find((x) => now >= x.st && now < x.end) : null;
  // skipped today (so a mistake is one tap to undo)
  const skipped = [...(plan().events || []).filter((e) => (e.skip || []).includes(d)).map((e) => ['event', e.id, e.title]), ...(plan().routines || []).filter((r) => (r.skip || []).includes(d)).map((r) => ['routine', r.id, r.name]), ...(doc('gp-core')?.repeats || []).filter((r) => (r.skip || []).includes(d) && !(doc('gp-d-' + d)?.blocks || []).some((b) => b.title === r.title)).map((r) => ['repeat', r.id, r.title])].filter((s) => !(plan().events || []).some((e) => e.from === s[1] && e.date === d));
  const strip = Array.from({ length: 7 }, (_, i) => shiftIso(t, i - 1)).map((x) => { const n = (hubSafe(() => dpItems(x), []) || []).length; return `<button type="button" class="p8-day${x === d ? ' on' : ''}${x === t ? ' td' : ''}" data-p8day="${x}"><small>${x === t ? 'Today' : DOW[parseIso(x).getDay()]}</small><b>${parseIso(x).getDate()}</b><i>${'•'.repeat(Math.min(4, n)) || '·'}</i></button>`; }).join('');
  const row = (x) => { const c = p8_color(x), past = now >= 0 && x.end <= now, on = now >= x.st && now < x.end, w = p8_what(x), ref = p8_ref(x);
    return `<li class="p8-it${x.done ? ' done' : ''}${past ? ' past' : ''}${on ? ' now' : ''}" style="--c:${c}">
      <time><b>${esc(p8_clk(x.st).replace(/ (AM|PM)$/, ''))}</b><small>${p8_clk(x.st).slice(-2)}</small></time>
      <div class="p8-card" data-p8m="${esc(ref)}" role="button" tabindex="0">
        <div class="p8-m"><span class="p8-k">${esc(p8_kind(x))}${on ? ' · <em>now</em>' : ''}</span><b>${esc(x.title)}</b><small>${esc(p8_clk(x.st))} – ${esc(p8_clk(x.end))} · ${p8_dur(x.mins)}${x.movedFrom ? ` · <em>moved from ${esc(fmtClock(x.movedFrom))}</em>` : ''}${x.task ? ' · task' : ''}</small>${on ? `<i class="p8-prog"><i style="width:${Math.min(100, (now - x.st) / Math.max(1, x.mins) * 100)}%"></i></i>` : ''}</div>
        <div class="p8-b">${w.src !== 'other' ? `<button type="button" class="p8-ck${x.done ? ' on' : ''}" data-p8a="done" data-ref="${esc(ref)}" data-d="${d}" aria-label="Done: ${esc(x.title)}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></button>` : ''}<button type="button" class="p8-more" data-p8m="${esc(ref)}" aria-label="Change ${esc(x.title)}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg></button></div></div></li>`; };
  const gapRow = (g) => `<li class="p8-gap"><time></time><button type="button" data-dp="new" data-st="${g[0]}"><b>${p8_dur(g[1] - g[0])} open</b><small>${esc(p8_clk(g[0]))} – ${esc(p8_clk(g[1]))}</small><span>＋ Add</span></button></li>`;
  const tl = []; let gi = 0; for (const x of I) { while (gi < gaps.length && gaps[gi][0] <= x.st) tl.push(gapRow(gaps[gi++])); if (now >= 0 && !tl.some((s) => s.includes('p8-nowl')) && x.st > now && !cur) tl.push(`<li class="p8-nowl"><time>${esc(p8_clk(now))}</time><span>Now</span></li>`); tl.push(row(x)); } while (gi < gaps.length) tl.push(gapRow(gaps[gi++]));
  const pct = I.length ? doneN / I.length : 0, C = 2 * Math.PI * 26;
  el.innerHTML = `<section class="p8-hero">
      <div class="p8-hr"><div><small class="p8-kick">Planning · ${esc(hubSafe(() => fmtDL(d), d))}</small><h1>${esc(p8_dayName(d))}</h1>
        <p>${I.length ? `${I.length} thing${I.length > 1 ? 's' : ''} · ${p8_dur(free)} open${nxt ? ` · ${cur ? 'now' : 'next'}: <b>${esc(nxt.title)}</b> ${cur ? '' : esc(p8_clk(nxt.st))}` : ''}` : 'Nothing planned yet'}</p></div>
        <div class="p8-ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26"/><circle class="v" cx="32" cy="32" r="26" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}"/></svg><b>${doneN}<small>/${I.length}</small></b></div></div>
      <div class="p8-days">${strip}</div></section>
    <form class="p8-add" data-p8add="${d}"><input name="t" maxlength="80" placeholder="Add to ${esc(p8_dayName(d).toLowerCase())}… “shoot 4pm 45m”" autocomplete="off"><input name="s" type="time" aria-label="Start"><button type="submit" class="btn primary">Add</button></form>
    ${nIss ? `<section class="p8-alert"><div><b>Plan needs a tweak</b><small>${[iss.missed.length && `${iss.missed.length} missed`, iss.conflicts.length && `${iss.conflicts.length} overlapping`, iss.over.length && `${iss.over.length} past bedtime`].filter(Boolean).join(' · ')}</small></div><button type="button" class="btn sm primary" data-dp="replan">Fix it</button></section>` : ''}
    <ol class="p8-tl">${tl.join('') || `<li class="p8-empty"><b>Clear day</b><span>Add something above, or fill it with tasks that are due.</span></li>`}</ol>
    ${skipped.length ? `<section class="p8-skips"><small>Skipped ${esc(p8_dayName(d).toLowerCase())}</small>${skipped.map(([k, id, n]) => `<button type="button" class="chip sm" data-p8un="${k}|${id}" title="Put it back">${esc(n)} ↺</button>`).join('')}</section>` : ''}
    <section class="card p8-tasks"><div class="p8-th"><h3>Fit in your work</h3>${cands.length ? `<button type="button" class="btn sm primary" data-dp="auto">✦ Auto-fit ${Math.min(8, cands.length)}</button>` : ''}</div>
      ${cands.length ? cands.slice(0, p8_open ? 12 : 4).map((x) => `<div class="p8-task"><div><b>${esc(x.title)}</b><small>${hubSafe(() => dpEst(x), 30)} min${x.est ? '' : ' (est.)'}${x.due ? ' · ' + (x.due < t ? '<em>overdue</em>' : 'due ' + esc(fmtD(x.due))) : ''}${x.pri === 'high' ? ' · high' : ''}</small></div><button type="button" class="btn sm" data-dp="sched" data-key="${esc(x.key)}">Place</button></div>`).join('') + (cands.length > 4 && !p8_open ? `<button type="button" class="linkish tiny" data-p8open>Show ${cands.length - 4} more</button>` : '') : '<p class="small muted">Everything due soon already has a time.</p>'}
      <div class="p8-foot"><button type="button" class="btn sm" data-dp="new">＋ Time block</button>${d === t ? '<button type="button" class="btn sm" data-dp="replan">↻ Replan rest of today</button>' : ''}<button type="button" class="btn sm" data-h3go="calendar">Calendar</button></div></section>`;
};

// natural-ish quick add: "shoot 4pm 45m", "lift at 6:30 1h", "call grandma 7"
function p8_parse(s, fallback) { let txt = ' ' + s + ' ', st = null, mins = null;
  const dm = txt.match(/\s(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins)\b/i); if (dm) { mins = Math.round(parseFloat(dm[1]) * (/^h/i.test(dm[2]) ? 60 : 1)); txt = txt.replace(dm[0], ' '); }
  const tm = txt.match(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?(?=\s)/i); if (tm) { let h = +tm[1]; const m = +(tm[2] || 0), ap = (tm[3] || '').toLowerCase(); if (ap.startsWith('p') && h < 12) h += 12; else if (ap.startsWith('a') && h === 12) h = 0; else if (!ap && h >= 1 && h <= 9) h += 12; if (h < 24 && m < 60) { st = h * 60 + m; txt = txt.replace(tm[0], ' '); } }
  return { title: txt.replace(/\s+/g, ' ').trim(), st: st ?? fallback, mins: mins || 30 }; }

document.addEventListener('submit', (e) => { const f = e.target.closest('[data-p8add]'); if (!f) return; e.preventDefault(); const d = f.dataset.p8add, raw = f.t.value.trim(); if (!raw) return f.t.focus();
  const tv = f.s.value, P = p8_parse(raw, null); let st = tv ? toMinT(tv) : P.st; if (st == null) { const g = dpGaps((dpItems(d) || []).map((x) => [x.st, x.end]), dpFrom(d), dpBounds(d).end, P.mins)[0]; st = g ? g[0] : dpFrom(d); }
  const k = 'gp-d-' + d, D = doc(k) || (cache[k] = { blocks: [] }); D.blocks = D.blocks || []; D.blocks.push({ id: uid('b'), title: P.title || raw, start: p8_hm(st), mins: P.mins, type: /shoot|lift|work ?out|run|train|ball|hoop|gym|yoga/i.test(raw) ? 'train' : /study|homework|hw|read|essay|test|exam|quiz/i.test(raw) ? 'focus' : /eat|lunch|dinner|breakfast|snack/i.test(raw) ? 'meal' : 'life', done: false, src: 'Quick add' });
  D.blocks.sort((a, z) => a.start.localeCompare(z.start)); persist(k); toast(`${P.title || raw} · ${p8_clk(st)}`); refresh(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('.p8-card')) { e.preventDefault(); p8_menu(dpD(), e.target.dataset.p8m); } });
document.addEventListener('click', (e) => {
  const day = e.target.closest('[data-p8day]'); if (day) { dpDate = day.dataset.p8day === todayIso() ? null : day.dataset.p8day; return refresh(); }
  if (e.target.closest('[data-p8open]')) { p8_open = true; return refresh(); }
  const un = e.target.closest('[data-p8un]'); if (un) { const [k, id] = un.dataset.p8un.split('|'); p8_unskip(un.dataset.d || dpD(), k, id); toast('Back on the plan'); return refresh(); }
  const n = e.target.closest('[data-p8n]'); if (n) { const s = document.getElementById('p8-s'); if (s?.value) s.value = p8_hm(Math.max(0, Math.min(1435, toMinT(s.value) + Number(n.dataset.p8n)))); return; }
  const a = e.target.closest('[data-p8a]');
  if (a) { e.stopPropagation(); const d = a.dataset.d || dpD(), x = p8_find(d, a.dataset.ref); if (!x) return refresh(); const k = a.dataset.p8a, inSheet = !!a.closest('#sheet');
    if (k === 'done') { p8_done(d, x); if (inSheet) closeSheet(); return refresh(); }
    if (k === 'skip') { if (p8_skip(d, x)) toast(`Skipped ${p8_dayName(d).toLowerCase()}: ${x.title}`); closeSheet(); return refresh(); }
    if (k === 'del') { if (p8_delete(d, x)) toast(`Deleted: ${x.title}`); else if (p8_skip(d, x)) toast(`Removed from ${p8_dayName(d).toLowerCase()}`); closeSheet(); return refresh(); }
    if (k === 'series') { closeSheet(); return setTimeout(() => confirmSheet(`Delete every repeat of “${x.title}”? Past days stay in your history.`, 'Delete all', () => { if (p8_deleteSeries(x)) toast('Deleted'); refresh(); }), 60); }
    if (k === 'move') { const s = document.getElementById('p8-s')?.value; if (!/^\d{2}:\d{2}$/.test(s || '')) return toast('Pick a time'); p8_move(d, x, s, document.getElementById('p8-m')?.value, document.getElementById('p8-t')?.value); closeSheet(); toast(`${x.title} → ${fmtClock(s)}`); return refresh(); }
    return; }
  const m = e.target.closest('[data-p8m]'); if (m && !e.target.closest('[data-p8a]')) { const host = m.closest('[data-p8d]'); return p8_menu(host ? host.dataset.p8d : dpD(), m.dataset.p8m); }
});

// ---------- Tonight view: tomorrow's list becomes tappable, and the school time comes from your calendar ----------
function p8_mini(d) { const I = hubSafe(() => dpItems(d), []) || []; if (!I.length) return '';
  return `<div class="card p8-mini" data-p8d="${d}"><div class="p8-mini-h"><div><small>${esc(p8_dayName(d))}</small><h3>${I.length} thing${I.length > 1 ? 's' : ''} lined up</h3></div><button type="button" class="btn sm" data-dyplan="${d}">Plan it</button></div>
    <ol>${I.map((x) => `<li style="--c:${p8_color(x)}"><button type="button" data-p8m="${esc(p8_ref(x))}"><time>${esc(p8_clk(x.st))}</time><span><b>${esc(x.title)}</b><small>${esc(p8_kind(x))} · ${p8_dur(x.mins)}${x.movedFrom ? ' · moved' : ''}</small></span><i>⋯</i></button></li>`).join('')}</ol><p class="tiny muted">Tap anything to move, skip or delete it.</p></div>`; }
hubSafe(() => { if (typeof dy_night !== 'function') return; const _n = dy_night; dy_night = function (t) { let h = _n(t); const tm = shiftIso(t, 1);
  h = h.replace(/<div class="card dy-cal">[\s\S]*?<\/ul><\/div>/, () => p8_mini(tm));
  const sc = (hubSafe(() => itemsOn(tm), []) || []).find((x) => /school/i.test(x.title) && x.time); if (sc) h = h.replace(/School tomorrow at [^<·]+/, `School tomorrow at ${fmtClock(sc.time)} `);
  return h; }; });

// ---------- Routines page ----------
const P8_PLAY = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>', P8_EDIT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
const P8_RT_IC = { morning: '☀️', pre: '⚡', post: '🧊', pregame: '🏀', postgame: '🌙', evening: '🌙', recovery: '🫧' };
function p8_nextRoutine() { const t = todayIso(), n = nowM();
  for (let i = 0; i < 7; i++) { const d = shiftIso(t, i), L = (hubSafe(() => routinesOn(d), []) || []).filter((r) => p8_rtStart(r, d)).sort((a, b) => p8_rtStart(a, d).localeCompare(p8_rtStart(b, d)));
    for (const r of L) { if (i === 0 && (routineComplete(d, r.id) || toMinT(p8_rtStart(r, d)) + routineMins(r) + 60 < n)) continue; return { r, d }; } }
  return null; }
HUB.routines = (el) => {
  const t = todayIso(), all = hubSafe(() => routines(), []) || [], N = rtNight(), have = new Set(all.map((r) => r.cat)), sug = RT_SUG.filter(([c]) => !have.has(c)), nx = p8_nextRoutine();
  const ring = (p, c, s = 64) => { const r = s / 2 - 6, C = 2 * Math.PI * r; return `<svg class="p8-rr" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}" aria-hidden="true"><circle cx="${s / 2}" cy="${s / 2}" r="${r}"/><circle class="v" cx="${s / 2}" cy="${s / 2}" r="${r}" style="stroke:${c}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - p)).toFixed(1)}"/></svg>`; };
  let hero = '';
  if (nx) { const { r, d } = nx, c = rcat(r.cat)[2], st = p8_rtStart(r, d), dn = d === t ? stepsDone(t, r) : 0, moved = r.at?.[d] && r.at[d] !== r.start, mins = routineMins(r), live = d === t && toMinT(st) <= nowM() + 30;
    let acc = toMinT(st); const steps = r.steps.map((s, i) => { const at = acc; acc += Number(s.mins) || 0; const ok = d === t && (routineState(t, r.id)?.done || [])[i]; return `<li class="${ok ? 'ok' : ''}"><time>${esc(p8_clk(at))}</time><b>${esc(s.title)}</b><small>${s.mins}m</small></li>`; }).join('');
    hero = `<section class="p8-rh" style="--rc:${c}"><div class="p8-rh-glow"></div>
      <div class="p8-rh-top"><span class="p8-rh-k">${esc(p8_dayName(d))} · ${esc(fmtClock(st))}${moved ? ` <em>moved from ${esc(fmtClock(r.start))}</em>` : ''}</span>
        <div class="p8-rh-m"><div><small>${P8_RT_IC[r.cat] || '▶'} ${esc(rcat(r.cat)[1])} · ${r.steps.length} steps · ${mins} min</small><h2>${esc(r.name)}</h2><p>Done by ${esc(p8_clk(toMinT(st) + mins))}</p></div>
        <div class="p8-rh-ring">${ring(r.steps.length ? dn / r.steps.length : 0, c, 76)}<b>${dn}<small>/${r.steps.length}</small></b></div></div></div>
      <ol class="p8-rh-steps">${steps}</ol>
      <div class="p8-rh-a">${d === t ? `<button type="button" class="btn primary" data-act="run-routine" data-id="${r.id}" data-date="${t}">▶ ${dn ? 'Continue' : live ? 'Start now' : 'Start early'}</button>` : ''}
        <button type="button" class="btn" data-p8rt="time" data-id="${r.id}" data-d="${d}">🕒 Change time</button><button type="button" class="btn" data-p8rt="skip" data-id="${r.id}" data-d="${d}">⏭ Skip ${esc(p8_dayName(d).toLowerCase())}</button>${moved ? `<button type="button" class="btn ghost" data-p8rt="reset" data-id="${r.id}" data-d="${d}">↺ Back to ${esc(fmtClock(r.start))}</button>` : ''}</div></section>`; }
  const week = Array.from({ length: 7 }, (_, i) => shiftIso(t, i)), card = (r) => { const c = rcat(r.cat)[2], S = hubSafe(() => routineStats(r), {}) || {}, on = (hubSafe(() => routinesOn(t), []) || []).some((x) => x.id === r.id), dn = on ? stepsDone(t, r) : 0;
    return `<article class="p8-rc${r.paused ? ' off' : ''}" style="--rc:${c}"><div class="p8-rc-ic">${P8_RT_IC[r.cat] || '▶'}</div>
      <div class="p8-rc-m"><small>${esc(rcat(r.cat)[1])}${r.start ? ' · ' + esc(fmtClock(r.start)) : ''} · ${routineMins(r)} min</small><b>${esc(r.name)}${r.paused ? ' <span class="tag">paused</span>' : ''}</b>
        <div class="p8-wk">${week.map((d) => { const s = hubSafe(() => routineScheduled(r, d), false), ok = s && d <= t && routineComplete(d, r.id); return `<i class="${s ? 'on' : ''}${ok ? ' ok' : ''}${(r.skip || []).includes(d) ? ' sk' : ''}" title="${esc(p8_dayName(d))}">${'SMTWTFS'[parseIso(d).getDay()]}</i>`; }).join('')}</div>
        <span class="p8-rc-s">${S.streak ? `🔥 ${S.streak} streak · ` : ''}${S.pct != null ? `${Math.round(S.pct * 100)}% last 4 wks` : r.when === 'game' ? 'Shows up on game days' : r.when === 'training' ? 'Shows up on training days' : 'New'}</span></div>
      <div class="p8-rc-r">${on ? `<div class="p8-rc-ring">${ring(r.steps.length ? dn / r.steps.length : 0, c, 46)}<b>${dn}</b></div>` : ''}<div class="p8-rc-a">${on ? `<button type="button" class="p8-ib" data-act="run-routine" data-id="${r.id}" data-date="${t}" aria-label="Start ${esc(r.name)}">${P8_PLAY}</button>` : ''}<button type="button" class="p8-ib" data-act="routine" data-id="${r.id}" aria-label="Edit ${esc(r.name)}">${P8_EDIT}</button></div></div></article>`; };
  const nMin = N.steps.reduce((a, s) => a + rtNightMins(s), 0);
  el.innerHTML = `<section class="p8-rt-head"><small class="p8-kick">Life OS</small><h1>Routines</h1><p>Your autopilot. Run one and every step checks itself off.</p></section>
    ${hero}
    <h3 class="p8-sec">All routines</h3>
    <div class="p8-rcs">${all.map(card).join('')}
      <article class="p8-rc" style="--rc:#8b5cf6"><div class="p8-rc-ic">🌙</div><div class="p8-rc-m"><small>Night · bed ${esc(fmtClock(doc('gp-core')?.routine?.bed || '22:30'))}${nMin ? ` · ${nMin} min` : ''}</small><b>Night routine</b><span class="p8-rc-s">${N.steps.length ? `${N.done}/${N.steps.length} tonight${rtNightStreak() ? ` · 🔥 ${rtNightStreak()}` : ''}` : 'No steps yet: add them in Gameplan'}</span></div>
        <div class="p8-rc-r"><div class="p8-rc-a">${N.steps.length ? '<button type="button" class="p8-ib" data-rt2="night" aria-label="Start night routine">${P8_PLAY}</button>' : ''}<a class="p8-ib" href="gameplan.html" data-ml aria-label="Edit night routine">${P8_EDIT}</a></div></div></article></div>
    <div class="p8-rt-foot"><button type="button" class="btn primary" data-act="routine">＋ New routine</button>${sug.map(([c, l]) => `<button type="button" class="chip" style="--rc:${rcat(c)[2]}" data-rt2="add" data-c="${c}">${P8_RT_IC[c] || ''} ${esc(l)}</button>`).join('')}</div>`;
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-p8rt]'); if (!b) return; const r = (plan().routines || []).find((x) => x.id === b.dataset.id), d = b.dataset.d; if (!r) return;
  if (b.dataset.p8rt === 'skip') { r.skip = [...new Set([...(r.skip || []), d])]; persist('aos-plan'); toast(`${r.name} skipped ${p8_dayName(d).toLowerCase()}`); return refresh(); }
  if (b.dataset.p8rt === 'reset') { if (r.at) delete r.at[d]; persist('aos-plan'); return refresh(); }
  const st = p8_rtStart(r, d); openSheet(`${r.name} · ${p8_dayName(d)}`, `<div class="p8-sh" style="--c:${rcat(r.cat)[2]}"><p class="small muted">Only ${esc(p8_dayName(d).toLowerCase())} changes. Your usual time stays ${esc(fmtClock(r.start))}.</p><div class="p8-2"><label>Start<input id="p8-rs" type="time" value="${st}"></label></div><div class="p8-nudge">${[30, 60, 90].map((n) => `<button type="button" class="chip sm" data-p8rs="${n}">+${n >= 60 ? n / 60 + 'h' : n + 'm'}</button>`).join('')}</div><button type="button" class="btn primary" data-p8rsave="${r.id}|${d}" style="width:100%">Save</button></div>`); });
document.addEventListener('click', (e) => { const n = e.target.closest('[data-p8rs]'); if (n) { const s = document.getElementById('p8-rs'); if (s?.value) s.value = p8_hm(Math.min(1435, toMinT(s.value) + Number(n.dataset.p8rs))); return; }
  const sv = e.target.closest('[data-p8rsave]'); if (!sv) return; const [id, d] = sv.dataset.p8rsave.split('|'), r = (plan().routines || []).find((x) => x.id === id), v = document.getElementById('p8-rs')?.value; if (!r || !/^\d{2}:\d{2}$/.test(v || '')) return; r.at = { ...(r.at || {}) }; if (v === r.start) delete r.at[d]; else r.at[d] = v; persist('aos-plan'); closeSheet(); toast(`${r.name} → ${fmtClock(v)} ${p8_dayName(d).toLowerCase()}`); refresh(); });

// ---------- "What was this time?" — specific choices first, Other last ----------
hubSafe(() => { for (const [k, l, c] of [['phone', 'Scrolling / phone', '#ff6b8a'], ['travel', 'Driving', '#94a3b8'], ['fun', 'TV & games', '#b07ad6'], ['recovery', 'Rest & naps', '#6fae8c'], ['ready', 'Getting ready', '#5fb3b3'], ['chores', 'Chores & errands', '#b5a56a']]) { const ex = TI_DOMS.find((d) => d[0] === k); if (ex) { ex[1] = l; ex[2] = ex[2] || c; } else TI_DOMS.splice(TI_DOMS.length - 1, 0, [k, l, c]); TI_C[k] = TI_C[k] && TI_C[k] !== '#6b7280' ? TI_C[k] : c; TI_L[k] = l; } });
const P8_GAP = [['phone', '📱', 'Scrolling'], ['travel', '🚗', 'Driving'], ['meals', '🍽️', 'Eating'], ['ready', '🚿', 'Getting ready'], ['fun', '🎮', 'TV & games'], ['social', '👥', 'Family & friends'], ['recovery', '😴', 'Rest & naps'], ['school', '📚', 'School & study'], ['basketball', '🏀', 'Basketball'], ['training', '🏋️', 'Training'], ['chores', '🧺', 'Chores & errands'], ['projects', '🛠️', 'Projects']];
function p8_gapGuess(d, s, en) { const I = hubSafe(() => dpItems(d), []) || [], near = I.filter((x) => Math.abs(x.end - s) <= 15 || Math.abs(x.st - en) <= 15), len = en - s, sm = s % 1440, G = [];
  if (near.some((x) => /practice|game|school|gym|lift|workout|away|@|at |drive|ride|church|store/i.test(x.title) || ['game', 'practice', 'lift', 'school'].includes(x.type)) && len <= 60) G.push('travel');
  if ((sm >= 690 && sm <= 810) || (sm >= 1050 && sm <= 1170)) G.push('meals'); if (sm < 600 && len <= 45) G.push('ready');
  const last = (hubSafe(() => tiDoc().manual, []) || []).filter((m) => m.src === 'gap').slice(-30), cnt = {}; for (const m of last) cnt[m.dom] = (cnt[m.dom] || 0) + m.mins; const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]; if (top && !G.includes(top[0]) && top[0] !== 'other') G.push(top[0]);
  if (!G.includes('phone')) G.push('phone'); return G.slice(0, 3); }
window.addEventListener('click', (e) => { const b = e.target.closest('[data-dygap]'); if (!b) return; e.stopPropagation(); e.preventDefault(); const [d, s, en] = b.dataset.dygap.split('|').map((v, i) => (i ? +v : v)), G = p8_gapGuess(d, s, en);
  openSheet(`${p8_clk(s)} – ${p8_clk(en)}`, `<div class="p8-gp"><p class="small muted">What was this ${p8_dur(en - s)}? Honest answers make the time charts useful.</p>
    <div class="p8-gp-top">${G.map((k) => { const o = P8_GAP.find((x) => x[0] === k); return o ? `<button type="button" class="p8-gp-b big" data-p8gap="${d}|${s}|${en}|${k}" style="--c:${TI_C[k] || '#6b7280'}"><i>${o[1]}</i><b>${o[2]}</b><small>Likely</small></button>` : ''; }).join('')}</div>
    <div class="p8-gp-grid">${P8_GAP.filter((o) => !G.includes(o[0])).map(([k, ic, l]) => `<button type="button" class="p8-gp-b" data-p8gap="${d}|${s}|${en}|${k}" style="--c:${TI_C[k] || '#6b7280'}"><i>${ic}</i><b>${l}</b></button>`).join('')}</div>
    <div class="p8-gp-split"><label>Only part of it? Minutes<input id="p8-gm" type="number" min="5" max="${en - s}" step="5" value="${en - s}"></label><input id="dy-note" placeholder="Note (optional)" maxlength="60"></div>
    <button type="button" class="linkish tiny" data-p8gap="${d}|${s}|${en}|other">Something else (Other)</button></div>`); }, true);
document.addEventListener('click', (e) => { const c = e.target.closest('[data-p8gap]'); if (!c) return; const [d, s0, en0, k] = c.dataset.p8gap.split('|'), s = +s0, en = +en0, m = Math.max(5, Math.min(en - s, Number(document.getElementById('p8-gm')?.value) || en - s));
  tiDoc().manual.push({ id: uid('tm'), d, st: p8_hm(s), mins: m, dom: k, note: document.getElementById('dy-note')?.value.trim() || null, src: 'gap' }); persist('hub-time'); closeSheet(); toast(`${p8_dur(m)} named: ${TI_L[k] || k}${m < en - s ? ` · ${p8_dur(en - s - m)} still open` : ''}`); refresh(); });
