// ===================== Week template + sync cues =====================
// Days were only filled when someone planned them by hand, so the Day Planner looked empty. A week template is a set of
// Gameplan repeating blocks (gp-core.repeats — the format Gameplan, the Hub calendar, Day Planner and Today all read),
// so one template fills every day everywhere. The editor suggests rows from your last planned school day, your night
// routine (bed − wind-down) and breakfast; nothing is saved until you press Save. Tasks show where they're scheduled.
const DT_DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
let dtRows = null;
function dtSuggest() {
  const C = doc('gp-core') || {}, out = [], have = (t) => (C.repeats || []).some((r) => r.title.toLowerCase() === t.toLowerCase()) || out.some((r) => r.title.toLowerCase() === t.toLowerCase());
  const keys = Object.keys(cache).filter((k) => /^gp-d-\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse();
  const k = keys.find((k) => { const w = parseIso(k.slice(5)).getDay(); return w > 0 && w < 6 && (cache[k]?.blocks || []).some((b) => b.type === 'school'); });
  if (!(C.repeats || []).some((r) => /breakfast/i.test(r.title))) out.push({ title: 'Breakfast', start: '08:15', mins: 15, type: 'meal', days: [1, 2, 3, 4, 5], sug: 'Your school-day breakfast' });
  if (k) for (const b of (cache[k].blocks || []).filter((b) => ['school', 'meal'].includes(b.type) && !/\(due|today\)/i.test(b.title))) if (!have(b.title)) out.push({ title: b.title, start: b.start, mins: b.mins, type: b.type, days: [1, 2, 3, 4, 5], sug: `From ${fmtDL(k.slice(5))}` });
  const R = C.routine; if (R?.bed && R?.wind && !have('Wind down')) out.push({ title: 'Wind down (night routine)', start: dpHM(toMinT(R.bed) - Number(R.wind)), mins: Number(R.wind), type: 'life', days: [0, 1, 2, 3, 4, 5, 6], sug: `Bed ${fmtClock(R.bed)} from Gameplan` });
  return out;
}
function dtSheet() {
  const C = doc('gp-core') || {}; if (!dtRows) dtRows = [...(C.repeats || []).map((r) => ({ ...r, days: [...r.days] })), ...dtSuggest().map((r) => ({ ...r, id: null, on: false }))];
  const row = (r, i) => `<div class="dt-r${r.id ? '' : ' sug'}" data-dti="${i}">${r.id ? '' : `<label class="dt-on"><input type="checkbox" data-dtk="on"${r.on ? ' checked' : ''}> Add</label>`}
    <input class="dt-t" data-dtk="title" value="${esc(r.title)}" aria-label="Title"><input type="time" data-dtk="start" value="${r.start}" aria-label="Start"><input type="number" min="5" step="5" data-dtk="mins" value="${r.mins}" aria-label="Minutes">
    <select data-dtk="type" aria-label="Type">${Object.entries(GP_TYPES).filter(([k]) => k !== 'sleep').map(([k, [l]]) => `<option value="${k}"${r.type === k ? ' selected' : ''}>${l}</option>`).join('')}</select>
    <div class="dt-d">${DT_DAYS.map((d, w) => `<button type="button" class="${r.days.includes(w) ? 'on' : ''}" data-dtday="${w}">${d}</button>`).join('')}</div>
    ${r.sug ? `<small class="muted">${esc(r.sug)}</small>` : ''}${r.id ? `<button type="button" class="pj-x" data-dt="rm" aria-label="Remove">✕</button>` : ''}</div>`;
  openSheet('Week template', `<div class="dt"><p class="small muted">Blocks that repeat every week. They show in Gameplan, the Calendar, Day Planner and Today. Change one day only by editing that day in Gameplan.</p>
    ${dtRows.filter((r) => r.id).length ? `<h4 class="tk-g">Your template</h4>${dtRows.map((r, i) => (r.id ? row(r, i) : '')).join('')}` : ''}
    ${dtRows.some((r) => !r.id) ? `<h4 class="tk-g">Suggested · tick to add</h4>${dtRows.map((r, i) => (!r.id ? row(r, i) : '')).join('')}` : ''}
    <button type="button" class="btn sm" data-dt="add">＋ Add a block</button><button type="button" class="btn primary" data-dt="save" style="width:100%;margin-top:12px">Save template</button></div>`);
}
function dtRead() { document.querySelectorAll('.dt-r').forEach((el) => { const r = dtRows[Number(el.dataset.dti)]; if (!r) return; el.querySelectorAll('[data-dtk]').forEach((i) => { const k = i.dataset.dtk; r[k] = k === 'on' ? i.checked : k === 'mins' ? Math.max(5, Number(i.value) || 30) : i.value; }); }); }
document.addEventListener('click', (e) => {
  const d = e.target.closest('[data-dtday]'); if (d) { dtRead(); const r = dtRows[Number(d.closest('.dt-r').dataset.dti)], w = Number(d.dataset.dtday); r.days = r.days.includes(w) ? r.days.filter((x) => x !== w) : [...r.days, w].sort(); d.classList.toggle('on'); return; }
  const b = e.target.closest('[data-dt]'); if (!b) return; const k = b.dataset.dt;
  if (k === 'open') { dtRows = null; return dtSheet(); }
  if (k === 'add') { dtRead(); dtRows.push({ id: 'new', title: '', start: '16:00', mins: 30, type: 'life', days: [1, 2, 3, 4, 5] }); closeSheet(); return setTimeout(dtSheet, 50); }
  if (k === 'rm') { dtRead(); dtRows.splice(Number(b.closest('.dt-r').dataset.dti), 1); closeSheet(); return setTimeout(dtSheet, 50); }
  if (k === 'save') { dtRead(); const C = doc('gp-core'); if (!C) return toast('Open Gameplan once first'); const keep = dtRows.filter((r) => (r.id || r.on) && r.title.trim() && /^\d{2}:\d{2}$/.test(r.start) && r.days.length);
    const old = new Map((C.repeats || []).map((r) => [r.id, r]));
    C.repeats = keep.map((r) => ({ ...(old.get(r.id) || {}), id: r.id && r.id !== 'new' ? r.id : uid('rp'), title: r.title.trim(), start: r.start, mins: r.mins, type: r.type, days: r.days, from: old.get(r.id)?.from || todayIso(), skip: old.get(r.id)?.skip || [] }));
    // a one-day block with the same title and time already covers that day: skip the repeat there (no doubles)
    for (const r of C.repeats) for (const k2 of Object.keys(cache).filter((x) => /^gp-d-/.test(x) && x.slice(5) >= todayIso())) if (r.days.includes(parseIso(k2.slice(5)).getDay()) && (cache[k2]?.blocks || []).some((x) => x.type === r.type && toMinT(x.start) < toMinT(r.start) + r.mins && toMinT(r.start) < toMinT(x.start) + (Number(x.mins) || 30))) r.skip = [...new Set([...(r.skip || []), k2.slice(5)])];
    persist('gp-core'); dtRows = null; closeSheet(); toast(`Template saved: ${C.repeats.length} repeating block${C.repeats.length === 1 ? '' : 's'}`); return refresh(); }
});
// Day Planner: template button + empty-day prompt
{ const _p = HUB.planner; HUB.planner = (el) => { _p(el); hubSafe(() => {
  el.querySelector('.dp-tl .card-head .row')?.insertAdjacentHTML('afterbegin', '<button type="button" class="btn sm" data-dt="open">🔁 Week template</button>');
  const d = dpD(), I = dpItems(d), reps = (doc('gp-core')?.repeats || []).length;
  if (!reps || I.length < 3) el.querySelector('.x-kp')?.insertAdjacentHTML('afterend', `<section class="card dt-empty"><div><b>${!reps ? 'Make every day fill in automatically' : I.length ? 'This day is mostly empty' : 'Nothing planned yet'}</b><small>${reps ? 'Fill the open time with your due work, or add to your week template.' : 'Set up your normal week once (breakfast, school, lunch, dinner, wind-down) and every day fills in, in Gameplan, Calendar and here.'}</small></div><div class="row">${reps ? '' : '<button type="button" class="btn primary sm" data-dt="open">🔁 Set up my week</button>'}<button type="button" class="btn sm${reps ? ' primary' : ''}" data-dp="auto">✦ Fill with due work</button></div></section>`);
}); }; }
// Tasks: show where each task is scheduled (same Gameplan block the Planner and Calendar show)
{ const _tr = tkRow; tkRow = function (x) { const h = _tr(x); try { const s = hubSafe(() => cpScheduled(x), null); if (!s || x.done) return h; const lbl = `🗓 ${s.date === todayIso() ? 'Today' : DOW[parseIso(s.date).getDay()]} ${fmtClock(s.start)}`; return h.replace(/<\/li>\s*$/, `<span class="dt-sched" title="Scheduled in Gameplan">${lbl}</span></li>`); } catch { return h; } }; }
hubSafe(() => { const _k = h4KItems; h4KItems = function () { const L = _k(); L.splice(2, 0, { ic: '🔁', t: 'Week template', s: 'Plan', run: () => { dtRows = null; dtSheet(); } }); return L; }; });
