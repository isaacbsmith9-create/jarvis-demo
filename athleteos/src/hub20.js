// ===================== Hub 4.0 · Phase 3 — Adaptive Daily Planner (sub "planner") =====================
// Not a second calendar: it reads the same day the Calendar shows (calendar events + Gameplan blocks) and writes only
// Gameplan day blocks (doc "gp-d-<date>"). Fixed = calendar events, repeating routine blocks, and blocks typed
// school / practice / sleep or flagged fixed. Everything else is flexible.
// Time blocks may carry: for (task key, same link "Plan my work" uses), fixed, auto, early. Replanning only ever
// proposes changes to flexible blocks; nothing is applied until you approve. Doc "hub-planner" { log: [{ at, date, kind, changes }] }.
const DP_FIXED_T = ['school', 'practice', 'sleep'];
const dpHM = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const dpR5 = (m) => Math.ceil(m / 5) * 5;
const dpPDoc = () => doc('hub-planner') || (cache['hub-planner'] = { v: 1, log: [] });
let dpDate = null, dpProp = null;
const dpD = () => dpDate || todayIso();
function dpBounds(d) { const wd = parseIso(d).getDay(), bed = toMinT(hubSafe(() => h6Need(d).bed, '22:00') || '22:00') - 30, base = wd > 0 && wd < 6 && !hubSafe(() => wpHoliday(d), null) ? 15 * 60 : 9 * 60; return { start: base, end: Math.max(base + 60, bed) }; }
function dpItems(d) {
  const its = hubSafe(() => itemsOn(d), []) || [], T = tkAll(), out = [];
  for (const x of its) if (x.time) { const st = toMinT(x.time), mins = x.mins || (x.end ? Math.max(15, toMinT(x.end) - st) : 30); out.push({ kind: 'cal', key: x.key, st, mins, end: st + mins, title: x.title, type: x.type, fixed: true, done: hubSafe(() => isChecked(d, x.key), false), src: 'Calendar' }); }
  for (const b of hubSafe(() => gpBlocks(d, its), []) || []) { if (b.type === 'sleep') continue; const tk = b.for ? T.find((t) => t.key === b.for) : null; out.push({ kind: 'gp', id: b.id, st: b.st, mins: b.mins, end: b.st + b.mins, title: b.title, type: b.type, fixed: !!(b.repeat || b.fixed || DP_FIXED_T.includes(b.type)), repeat: !!b.repeat, done: !!b.done, src: b.repeat ? 'Routine' : 'Gameplan', task: tk, pri: tk?.pri || null, proj: tk?.proj ? (pjDoc().list || []).find((p) => p.id === tk.proj) : null }); }
  return out.sort((a, b) => a.st - b.st);
}
function dpGaps(busy, from, to, min = 15) { const B = busy.map((x) => [x[0], x[1]]).sort((a, b) => a[0] - b[0]), out = []; let cur = from; for (const [s, e] of B) { if (e <= cur) continue; if (s - cur >= min) out.push([cur, s]); cur = Math.max(cur, e); if (cur >= to) break; } if (to - cur >= min) out.push([cur, to]); return out.filter((g) => g[1] - g[0] >= min); }
function dpPlace(gaps, mins, buf = 10) { for (const g of gaps) { const s = dpR5(g[0]), need = mins + buf; if (g[1] - s >= mins) { g[0] = s + need; return s; } } return null; }
const DP_PRI = { high: 3, medium: 2, low: 1 };
function dpCands(d) {
  const t = todayIso(), sched = new Set(); for (let i = -1; i <= 7; i++) for (const b of doc('gp-d-' + shiftIso(t, i))?.blocks || []) if (b.for && !b.done) sched.add(b.for);
  return tkAll().filter((x) => !x.done && !sched.has(x.key) && ((x.due && x.due <= shiftIso(d, 1)) || x.top === d || (x.pri === 'high' && x.due && x.due <= shiftIso(d, 3))))
    .map((x) => ({ x, r: x.top === d ? 0 : x.due === d ? (x.pri === 'high' ? 1 : 2) : x.due && x.due < d ? (x.pri === 'high' ? 3 : 4) : 5 })).sort((a, b) => a.r - b.r || (DP_PRI[b.x.pri] || 2) - (DP_PRI[a.x.pri] || 2) || (a.x.due || '9').localeCompare(b.x.due || '9')).map((o) => o.x);
}
const dpEst = (x) => Math.max(15, Math.min(90, Number(x.est) || (['exam', 'test'].includes(x.type) ? 60 : 30)));
function dpFrom(d) { const b = dpBounds(d); return d === todayIso() ? Math.max(b.start, dpR5(nowM() + 5)) : b.start; }
// ---------- auto-schedule ----------
function dpAuto(d) {
  const I = dpItems(d), B = dpBounds(d), gaps = dpGaps(I.map((x) => [x.st - 10, x.end + 10]), dpFrom(d), B.end), out = [];
  let miss = 0; for (const x of dpCands(d).slice(0, 8)) { const m = dpEst(x), s = dpPlace(gaps, m); if (s == null) { miss++; continue; } out.push({ kind: 'add', key: x.key, title: x.title, date: d, to: s, mins: m, pri: x.pri, why: x.top === d ? 'Top 3 today' : x.due && x.due < todayIso() ? 'Overdue' : x.due === d ? 'Due today' : x.due ? `Due ${fmtD(x.due)}` : 'High priority', on: true }); }
  out.miss = miss; return out;
}
// ---------- issues + adaptive replanning ----------
function dpIssues(d) {
  if (d !== todayIso()) return { missed: [], conflicts: [], over: [] };
  const I = dpItems(d), now = nowM(), B = dpBounds(d), flex = I.filter((x) => x.kind === 'gp' && !x.fixed && !x.done), fixed = I.filter((x) => x.fixed);
  const missed = flex.filter((x) => x.end <= now), conflicts = flex.filter((x) => x.end > now && (fixed.some((f) => f.st < x.end && x.st < f.end) || flex.some((y) => y !== x && y.st < x.st && x.st < y.end && y.end > now))), over = flex.filter((x) => x.end > B.end + 30 && !missed.includes(x) && !conflicts.includes(x));
  return { missed, conflicts, over };
}
function dpReplan(d, o = {}) {
  const I = dpItems(d), now = nowM(), B = dpBounds(d), limit = o.until != null ? Math.min(o.until, B.end) : B.end, from = Math.max(dpFrom(d), dpR5(now + (o.lost || 0)));
  const fixed = I.filter((x) => x.fixed || x.kind === 'cal'), flex = I.filter((x) => x.kind === 'gp' && !x.fixed && !x.done), iss = dpIssues(d);
  const move = new Set([...iss.missed, ...iss.conflicts, ...flex.filter((x) => x.end > limit && x.st >= now - 5)]);
  if (o.lost) for (const x of flex) if (x.st >= now && x.st < from) move.add(x);
  if (o.pull) for (const x of flex) if (x.st > now) move.add(x);
  for (const x of [...move]) if (x.st <= now && x.end > now) move.delete(x);
  const keep = flex.filter((x) => !move.has(x) && x.end > now), busy = [...fixed.map((x) => [x.st - 10, x.end + 10]), ...keep.map((x) => [x.st - 5, x.end + 5])];
  const gaps = dpGaps(busy, from, limit), tm = shiftIso(d, 1), TI = dpItems(tm), tg = dpGaps(TI.map((x) => [x.st - 10, x.end + 10]), dpBounds(tm).start, dpBounds(tm).end), out = [];
  const order = [...move].sort((a, b) => (DP_PRI[b.pri] || 2) - (DP_PRI[a.pri] || 2) || a.st - b.st);
  for (const x of order) { const s = dpPlace(gaps, x.mins, 5); const why = iss.missed.includes(x) ? 'Missed' : iss.conflicts.includes(x) ? 'Overlaps another commitment' : o.pull ? 'Pulled earlier' : 'Doesn’t fit before your cutoff';
    if (s != null) { if (s !== x.st) out.push({ kind: 'move', id: x.id, title: x.title, date: d, from: x.st, to: s, mins: x.mins, why, on: true }); }
    else { const s2 = dpPlace(tg, x.mins); out.push(s2 != null ? { kind: 'tomorrow', id: x.id, title: x.title, date: d, from: x.st, to: s2, mins: x.mins, why: `${why}; no room left today`, on: true } : { kind: 'drop', id: x.id, title: x.title, date: d, from: x.st, mins: x.mins, why: `${why}; no room today or tomorrow`, on: true }); } }
  return out;
}
function dpApply(list, kind) {
  const changes = [];
  for (const p of list.filter((x) => x.on)) {
    if (p.kind === 'add') { const k = 'gp-d-' + p.date, D = doc(k) || (cache[k] = { blocks: [] }); D.blocks = [...(D.blocks || []), { id: uid('b'), title: p.title, start: dpHM(p.to), mins: p.mins, type: 'focus', done: false, for: p.key, auto: true }]; persist(k); changes.push(`Added ${p.title} at ${tdClock(p.to)}`); continue; }
    const k = 'gp-d-' + p.date, D = doc(k), b = (D?.blocks || []).find((x) => x.id === p.id); if (!b) continue;
    if (p.kind === 'move') { b.start = dpHM(p.to); b.missed = false; changes.push(`Moved ${p.title} ${tdClock(p.from)} → ${tdClock(p.to)}`); }
    else if (p.kind === 'tomorrow') { D.blocks = D.blocks.filter((x) => x.id !== p.id); const k2 = 'gp-d-' + shiftIso(p.date, 1), D2 = doc(k2) || (cache[k2] = { blocks: [] }); D2.blocks = [...(D2.blocks || []), { ...b, start: dpHM(p.to), done: false, missed: false }]; persist(k2); changes.push(`Moved ${p.title} to tomorrow ${tdClock(p.to)}`); }
    else if (p.kind === 'drop') { D.blocks = D.blocks.filter((x) => x.id !== p.id); changes.push(`Unscheduled ${p.title} (the task stays on your list)`); }
    D.blocks.sort((a, c) => (a.start || '').localeCompare(c.start || '')); persist(k);
  }
  if (changes.length) { const L = dpPDoc(); L.log = [{ at: Date.now(), date: list[0]?.date || dpD(), kind, changes }, ...(L.log || [])].slice(0, 60); persist('hub-planner'); hubSafe(() => saveBrief()); }
  return changes.length;
}
function dpPropSheet(title, list, kind, note) {
  dpProp = { list, kind };
  if (!list.length) return toast(kind === 'auto' ? 'Nothing to schedule, or no open time left' : 'Your plan already fits. Nothing to change.');
  const lbl = (p) => p.kind === 'add' ? `${tdClock(p.to)}–${tdClock(p.to + p.mins)}` : p.kind === 'move' ? `${tdClock(p.from)} → <b>${tdClock(p.to)}</b>` : p.kind === 'tomorrow' ? `${tdClock(p.from)} → <b>tomorrow ${tdClock(p.to)}</b>` : `${tdClock(p.from)} → <b>unscheduled</b>`;
  openSheet(title, `<div class="dp-prop"><p class="small muted">${esc(note || 'Review each change. Fixed commitments (calendar events, school, practice, routine) are never moved.')}</p><ul>${list.map((p, i) => `<li class="k-${p.kind}"><input type="checkbox" data-dpi="${i}" checked aria-label="Apply"><div><b>${esc(p.title)}</b><small>${lbl(p)} · ${p.mins} min · ${esc(p.why)}</small></div></li>`).join('')}</ul>
    <div class="row" style="gap:8px"><button type="button" class="btn" data-close>Cancel</button><button type="button" class="btn primary" data-dp="apply" style="flex:1">Apply selected</button></div></div>`);
}
function dpReplanSheet() {
  const d = dpD(), iss = dpIssues(d), n = iss.missed.length + iss.conflicts.length + iss.over.length;
  openSheet('Replan my day', `<div class="tk-form"><p class="small">${n ? `Found: ${[iss.missed.length && `${iss.missed.length} missed`, iss.conflicts.length && `${iss.conflicts.length} overlapping`, iss.over.length && `${iss.over.length} running past bedtime`].filter(Boolean).join(', ')}.` : 'Nothing is broken right now. Tell the Hub what changed:'}</p>
    <label>I’m done for the day at (optional)<input id="dp-until" type="time"></label><label>I lost time (minutes, optional)<input id="dp-lost" type="number" min="0" step="5" placeholder="e.g. 30"></label>
    <label class="j-ck"><input type="checkbox" id="dp-pull"> Pull later work earlier into open time</label>
    <button type="button" class="btn primary" data-dp="replango">Suggest a new plan</button><p class="tiny muted">Suggestions only. Nothing changes until you approve.</p></div>`);
}
// ---------- page ----------
HUB.planner = (el) => {
  const d = dpD(), t = todayIso(), I = dpItems(d), now = d === t ? nowM() : -1, B = dpBounds(d), iss = dpIssues(d), nIss = iss.missed.length + iss.conflicts.length + iss.over.length;
  const free = dpGaps(I.map((x) => [x.st, x.end]), dpFrom(d), B.end, 15).reduce((a, g) => a + g[1] - g[0], 0), flex = I.filter((x) => !x.fixed), doneN = I.filter((x) => x.done).length;
  const prio = hubSafe(() => hxPriorities(), []).slice(0, 3), cands = dpCands(d), od = tkAll().filter((x) => !x.done && x.due && x.due < t), up = [1, 2, 3].flatMap((i) => dpItems(shiftIso(d, i)).filter((x) => x.fixed).map((x) => ({ ...x, d: shiftIso(d, i) }))).slice(0, 6);
  const recs = d === t ? [...(hubSafe(() => xcInsights(), []) || []).filter((x) => /today/i.test(x.title)).map((x) => x.title), ...(hubSafe(() => hxSignals(), []) || []).filter((s) => s.kind === 'recommendation').slice(0, 2).map((s) => s.title)].slice(0, 3) : [];
  const gapsNow = dpGaps(I.map((x) => [x.st, x.end]), dpFrom(d), B.end, 20);
  const row = (x) => { const cur = now >= x.st && now < x.end, miss = x.id && iss.missed.some((y) => y.id === x.id), conf = x.id && iss.conflicts.some((y) => y.id === x.id);
    return `<li class="dp-b${x.fixed ? ' fx' : ''}${x.done ? ' done' : ''}${cur ? ' cur' : ''}${miss ? ' miss' : ''}${conf ? ' conf' : ''}" style="--c:${x.kind === 'cal' ? hubSafe(() => evType(x.type)[2], '#4f7dff') : hubSafe(() => gpType(x.type)[1], '#7c5cff')}">
      <div class="dp-tm"><b>${tdClock(x.st)}</b><small>${tdClock(x.end)}</small></div>
      ${x.kind === 'gp' && !x.repeat ? `<button type="button" class="hx-ck${x.done ? ' on' : ''}" data-dp="done" data-id="${x.id}" aria-label="Done: ${esc(x.title)}"></button>` : `<span class="dp-lock" title="${x.repeat ? 'Routine block: edit in Gameplan' : 'Calendar event'}">${x.fixed ? '🔒' : ''}</span>`}
      <div class="dp-m"><b>${esc(x.title)}</b><small>${x.mins} min · ${x.fixed ? 'Fixed' : 'Flexible'} · ${x.src}${x.pri ? ` · ${x.pri}` : ''}${x.proj ? ` · 📁 ${esc(x.proj.name)}` : ''}${miss ? ' · <em>missed</em>' : ''}${conf ? ' · <em>overlaps</em>' : ''}</small></div>
      <div class="dp-a">${cur && x.kind === 'gp' && !x.done ? `<button type="button" class="btn sm" data-dp="long" data-id="${x.id}">Running long</button>` : ''}${x.kind === 'gp' && !x.repeat ? `<button type="button" class="btn sm ghost" data-dp="edit" data-id="${x.id}" aria-label="Edit block">Edit</button>` : ''}</div></li>`; };
  const gapRow = (g) => `<li class="dp-gap"><span>${tdClock(g[0])}</span><small>${g[1] - g[0]} min open</small><button type="button" class="btn sm ghost" data-dp="new" data-st="${g[0]}">＋ Block</button></li>`;
  const timeline = []; let gi = 0; for (const x of I) { while (gi < gapsNow.length && gapsNow[gi][0] <= x.st) timeline.push(gapRow(gapsNow[gi++])); timeline.push(row(x)); } while (gi < gapsNow.length) timeline.push(gapRow(gapsNow[gi++]));
  el.innerHTML = `<section class="hub-head h5-head dp-head"><div><p class="h5-kick">🗓️ PLAN</p><h1>Day Planner</h1><p class="hub-sum">Your calendar and time blocks in one plan. Fixed commitments stay put; flexible work adapts.</p></div>
      <div class="dp-dn"><button type="button" class="icon-btn" data-dp="day" data-n="-1" aria-label="Previous day">‹</button><b>${d === t ? 'Today' : d === shiftIso(t, 1) ? 'Tomorrow' : fmtDL(d)}</b><button type="button" class="icon-btn" data-dp="day" data-n="1" aria-label="Next day">›</button></div></section>
    <div class="x-kp">${[['Open time', fmtDur(free), d === t ? 'left today' : 'in the day'], ['Flexible', fmtDur(flex.reduce((a, x) => a + x.mins, 0)), `${flex.length} blocks`], ['Fixed', `${I.filter((x) => x.fixed).length}`, 'commitments'], ['Done', `${doneN}/${I.length}`, 'blocks']].map(([l, v, s]) => `<div><small>${l}</small><b>${v}</b><span>${s}</span></div>`).join('')}</div>
    ${nIss ? `<section class="card dp-alert"><div><b>Your plan needs a change</b><small>${[iss.missed.length && `${iss.missed.length} block${iss.missed.length > 1 ? 's' : ''} missed`, iss.conflicts.length && `${iss.conflicts.length} overlapping a commitment`, iss.over.length && `${iss.over.length} past bedtime`].filter(Boolean).join(' · ')}</small></div><button type="button" class="btn primary sm" data-dp="replan">Replan</button></section>` : ''}
    <div class="dp-g"><section class="card dp-tl"><div class="card-head"><h3>Schedule</h3><div class="row">${d === t ? '<button type="button" class="btn sm" data-dp="replan">↻ Replan my day</button>' : ''}<button type="button" class="btn sm primary" data-dp="auto"${cands.length ? '' : ' disabled'}>✦ Auto-schedule</button></div></div>
        ${I.length || gapsNow.length ? `<ul class="dp-l">${timeline.join('')}</ul>` : '<div class="hx-empty"><b>Nothing scheduled</b><span>Auto-schedule your tasks into open time, or add a block.</span></div>'}
        <button type="button" class="btn sm" data-dp="new">＋ Add time block</button>${dpPDoc().log?.[0] && dpPDoc().log[0].date === d ? `<p class="tiny muted" style="margin-top:8px">Last change ${hxAgo(dpPDoc().log[0].at)}: ${esc(dpPDoc().log[0].changes.slice(0, 2).join('; '))}</p>` : ''}</section>
      <div class="dp-side">
        <section class="card"><h3>Top 3</h3>${prio.length ? prio.map((x) => `<div class="li"><div><div class="t">${esc(x.title)}</div><div class="s">${esc(x.cat || '')}${x.due ? ' · due ' + fmtD(x.due) : ''}</div></div>${x.key && !cands.every((c) => c.key !== x.key) ? `<button type="button" class="btn sm ghost" data-dp="sched" data-key="${esc(x.key)}">Schedule</button>` : ''}</div>`).join('') : '<p class="small muted">No priorities set.</p>'}</section>
        <section class="card"><h3>Remaining tasks · ${cands.length}</h3>${cands.length ? cands.slice(0, 6).map((x) => `<div class="li"><div><div class="t">${esc(x.title)}</div><div class="s">${dpEst(x)} min${x.est ? '' : ' (est.)'}${x.due ? ' · ' + (x.due < t ? 'overdue' : 'due ' + fmtD(x.due)) : ''}${x.pri === 'high' ? ' · high' : ''}</div></div><button type="button" class="btn sm ghost" data-dp="sched" data-key="${esc(x.key)}">Schedule</button></div>`).join('') : '<p class="small muted">Everything due soon has a time block.</p>'}</section>
        ${od.length ? `<section class="card"><h3>Overdue · ${od.length}</h3>${od.slice(0, 4).map((x) => `<div class="li"><div><div class="t">${esc(x.title)}</div><div class="s">due ${fmtD(x.due)}</div></div></div>`).join('')}</section>` : ''}
        <section class="card"><h3>Upcoming commitments</h3>${up.length ? up.map((x) => `<div class="li"><div><div class="t">${esc(x.title)}</div><div class="s">${fmtDL(x.d)} · ${tdClock(x.st)}</div></div></div>`).join('') : '<p class="small muted">No fixed commitments in the next 3 days.</p>'}</section>
        ${recs.length ? `<section class="card"><h3>Recommendations</h3><ul class="dx-ul">${recs.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></section>` : ''}
      </div></div>`;
};
function dpBlockSheet(b, st) {
  const d = dpD(), T = tkAll().filter((x) => !x.done).slice(0, 60), g = st != null ? Number(st) : dpGaps(dpItems(d).map((x) => [x.st, x.end]), dpFrom(d), dpBounds(d).end)[0]?.[0] ?? dpFrom(d);
  openSheet(b ? 'Edit time block' : 'New time block', `<div class="tk-form"><label>What<input id="dpb-t" value="${esc(b?.title || '')}"></label><div class="tk-2"><label>Start<input id="dpb-s" type="time" value="${b?.start || dpHM(g)}"></label><label>Minutes<input id="dpb-m" type="number" min="5" step="5" value="${b?.mins || 30}"></label></div>
    <div class="tk-2"><label>Type<select id="dpb-y">${Object.entries(GP_TYPES).filter(([k]) => k !== 'sleep').map(([k, [l]]) => `<option value="${k}"${(b?.type || 'focus') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Linked task<select id="dpb-k"><option value="">None</option>${T.map((x) => `<option value="${esc(x.key)}"${b?.for === x.key ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}</select></label></div>
    <label class="j-ck"><input type="checkbox" id="dpb-f"${b?.fixed ? ' checked' : ''}> Fixed (replanning never moves it)</label>
    <div class="row" style="gap:8px">${b ? `<button type="button" class="btn" data-dp="bdel" data-id="${b.id}">Delete</button>` : ''}<button type="button" class="btn primary" data-dp="bsave" data-id="${b?.id || ''}" style="flex:1">${b ? 'Save' : 'Add block'}</button></div></div>`);
  if (!b) setTimeout(() => { const k = document.getElementById('dpb-k'), tt = document.getElementById('dpb-t'); k?.addEventListener('change', () => { const x = T.find((y) => y.key === k.value); if (x && tt && !tt.value) tt.value = x.title; if (x) document.getElementById('dpb-m').value = dpEst(x); }); }, 50);
}
const dpBlk = (id) => { const k = 'gp-d-' + dpD(), D = doc(k); return { k, D, b: (D?.blocks || []).find((x) => x.id === id) }; };
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-dp]'); if (!c) return; const k = c.dataset.dp, d = dpD();
  if (k === 'day') { dpDate = shiftIso(d, Number(c.dataset.n)); if (dpDate === todayIso()) dpDate = null; return refresh(); }
  if (k === 'auto') { const L = dpAuto(d); return dpPropSheet('Auto-schedule', L, 'auto', `Proposed blocks for your most urgent unscheduled tasks, placed in open time with 10-minute buffers.${L.miss ? ` ${L.miss} more didn’t fit today.` : ''}`); }
  if (k === 'replan') return dpReplanSheet();
  if (k === 'replango') { const u = document.getElementById('dp-until')?.value, l = Number(document.getElementById('dp-lost')?.value) || 0, pull = !!document.getElementById('dp-pull')?.checked; closeSheet(); return setTimeout(() => dpPropSheet('New plan', dpReplan(d, { until: u ? toMinT(u) : null, lost: l, pull }), 'replan'), 60); }
  if (k === 'apply') { if (!dpProp) return; document.querySelectorAll('[data-dpi]').forEach((x) => { dpProp.list[Number(x.dataset.dpi)].on = x.checked; }); const n = dpApply(dpProp.list, dpProp.kind); dpProp = null; closeSheet(); toast(n ? `${n} change${n > 1 ? 's' : ''} applied` : 'Nothing changed'); return refresh(); }
  if (k === 'done') { const { k: dk, D, b } = dpBlk(c.dataset.id); if (!b) return; b.done = !b.done; const st = toMinT(b.start), now = nowM(); let early = false; if (b.done && d === todayIso() && now < st + (Number(b.mins) || 30) - 10 && now > st) { b.early = (st + Number(b.mins)) - now; b.mins = Math.max(5, now - st); early = true; } persist(dk);
    if (b.done && b.for) { const T = tkAll().find((x) => x.key === b.for); if (T && !T.done && T.src !== 'sl') hubSafe(() => tkToggle(T.key)); }
    refresh(); if (early) setTimeout(() => confirmSheet(`Finished ${b.early} min early. Pull your next flexible work earlier?`, 'Show me', () => setTimeout(() => dpPropSheet('Use the extra time', dpReplan(d, { pull: true }), 'replan'), 60)), 80); return; }
  if (k === 'long') { const { b } = dpBlk(c.dataset.id); if (!b) return; openSheet('Running long', `<div class="stack"><p class="small">How much longer will “${esc(b.title)}” take?</p><div class="row" style="gap:8px">${[15, 30, 45, 60].map((m) => `<button type="button" class="btn" data-dp="ext" data-id="${b.id}" data-m="${m}">+${m} min</button>`).join('')}</div><p class="tiny muted">Then the Hub suggests how to fit the rest of your day.</p></div>`); return; }
  if (k === 'ext') { const { k: dk, b } = dpBlk(c.dataset.id); if (!b) return; b.mins = (Number(b.mins) || 30) + Number(c.dataset.m); persist(dk); closeSheet(); refresh(); const st = toMinT(b.start), en = st + b.mins, hit = dpItems(d).filter((x) => x.fixed && x.st < en && st < x.end); return setTimeout(() => { const L = dpReplan(d, {}); if (!L.length && hit.length) return toast(`Heads up: “${b.title}” now runs into ${hit[0].title} at ${tdClock(hit[0].st)}`); dpPropSheet('Fit the rest of today', L, 'replan', `“${b.title}” now ends at ${tdClock(en)}.${hit.length ? ` It runs into ${hit[0].title} (fixed, not moved).` : ''} Here’s what would move.`); }, 80); }
  if (k === 'edit') { const { b } = dpBlk(c.dataset.id); if (b) dpBlockSheet(b); return; }
  if (k === 'new') return dpBlockSheet(null, c.dataset.st);
  if (k === 'sched') { const x = tkAll().find((y) => y.key === c.dataset.key); if (!x) return; dpBlockSheet(null); return setTimeout(() => { const t = document.getElementById('dpb-t'), kk = document.getElementById('dpb-k'), m = document.getElementById('dpb-m'); if (t) t.value = x.title; if (kk) kk.value = x.key; if (m) m.value = dpEst(x); }, 60); }
  if (k === 'bsave') { const v = (i) => document.getElementById(i)?.value ?? '', title = v('dpb-t').trim(), s = v('dpb-s'); if (!title || !/^\d{2}:\d{2}$/.test(s)) return toast('Add a title and start time'); const dk = 'gp-d-' + d, D = doc(dk) || (cache[dk] = { blocks: [] }); D.blocks = D.blocks || []; let b = D.blocks.find((x) => x.id === c.dataset.id);
    if (!b) { b = { id: uid('b'), done: false }; D.blocks.push(b); } Object.assign(b, { title, start: s, mins: Math.max(5, Number(v('dpb-m')) || 30), type: v('dpb-y') || 'focus', fixed: !!document.getElementById('dpb-f')?.checked, for: v('dpb-k') || undefined }); if (!b.for) delete b.for; D.blocks.sort((a, z) => a.start.localeCompare(z.start)); persist(dk); closeSheet(); toast('Saved'); return refresh(); }
  if (k === 'bdel') { const { k: dk, D } = dpBlk(c.dataset.id); if (!D) return; D.blocks = D.blocks.filter((x) => x.id !== c.dataset.id); persist(dk); closeSheet(); return refresh(); }
});
// ---------- routing + entry points ----------
SUBS.hub.push(['planner', 'Day Planner']); hubSafe(() => { H3_I.planner = '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M8 14h4M8 17h7"/>'; const g = H3_GROUPS.find((x) => x[0] === 'Plan'); if (g && !g[1].includes('planner')) g[1].splice(g[1].indexOf('inbox') + 1, 0, 'planner'); AD_CORE.splice(1, 0, ['planner', 'Day Planner', 'Time blocks that adapt when your day changes']); });
hubSafe(() => { const _k = h4KItems; h4KItems = function () { const L = _k(); L.splice(1, 0, { ic: '🗓️', t: 'Day Planner', s: 'Plan', run: () => go('hub', 'planner') }, { ic: '↻', t: 'Replan my day', s: 'Plan', run: () => { go('hub', 'planner'); setTimeout(() => dpReplanSheet(), 120); } }); return L; }; });
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => { const i = dpIssues(todayIso()), n = i.missed.length + i.conflicts.length; if (n) el.querySelector('.hub-head, .hx-hero')?.insertAdjacentHTML('afterend', `<button type="button" class="cp-nudge dp-nudge" data-h3go="planner">↻ ${n} time block${n > 1 ? 's' : ''} ${i.missed.length ? 'missed' : 'overlapping'}. Replan your day</button>`); }); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), planner: { items: dpItems, auto: dpAuto, issues: dpIssues, replan: dpReplan, apply: dpApply } };
