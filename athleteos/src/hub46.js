// ===================== Workout engine · Phase 2: library + run mode =====================
// Life → Workouts. Doc hub-wlib { list:[{id,name,type,c,drills:[{t,mins}]}], run:{id,at,done:[]}|null, stats:{id:{n,last}} }.
// Starter sessions are templates (edit or delete freely). Start → timer + drill checklist (survives leaving the page);
// Finish → logs through wlAdd (actual minutes, effort, note), so Training mix, Strain and Athlete OS see it.
// "Add to planner" puts it in today's (or tomorrow's) Day Planner; that block then asks to be logged like any workout block.
const WB_SEED = [
  { name: 'Ball handling', type: 'handles', c: '#e86a92', drills: [['Stationary pound series (low, mid, high)', 4], ['2-ball dribbling', 4], ['Crossover / between / behind combos', 4], ['Cone attacks: hesi, in-out, snatch-back', 5], ['Full-court change of pace', 3]] },
  { name: 'Finishing', type: 'finishing', c: '#f08a3c', drills: [['Mikan drill (both hands)', 3], ['Reverse layups', 3], ['Euro step + hop step', 4], ['Floaters off one foot', 4], ['Off-foot / contact finishes', 4], ['Free throws to finish (10)', 2]] },
  { name: 'Shooting', type: 'shooting', c: '#2bb7d9', drills: [['Form shooting close in', 5], ['Spot-up: 5 spots × 10', 10], ['Catch-and-shoot off movement', 6], ['Pull-ups off 1–2 dribbles', 6], ['Free throws (20)', 3]] },
  { name: 'Plyos', type: 'speed', c: '#9b7bff', drills: [['Warm-up skips + pogo hops', 4], ['Box jumps 4×4', 5], ['Broad jumps 3×5', 4], ['Lateral bounds 3×6 each', 4], ['Depth drops 3×4', 4], ['Sprint starts 6×10 yd', 4]] },
  { name: 'Yoga / mobility', type: 'recovery', c: '#3fd69b', drills: [['Breathing + cat-cow', 3], ['Hip flexor + pigeon', 5], ['Hamstrings + down dog', 5], ['Ankles + calves', 4], ['Spine twists + child’s pose', 3]] },
];
const wbDoc = () => { let D = doc('hub-wlib'); if (!D) { D = cache['hub-wlib'] = { list: WB_SEED.map((s, i) => ({ id: 'wb' + i, name: s.name, type: s.type, c: s.c, drills: s.drills.map(([t, mins]) => ({ t, mins })) })), run: null, stats: {} }; } return D; };
const wbSave = () => persist('hub-wlib');
const wbMins = (w) => w.drills.reduce((a, d) => a + (+d.mins || 0), 0);
const wbGet = (id) => wbDoc().list.find((w) => w.id === id);
const wbIc = (t) => (t === 'live' ? '🤼' : (WL_TYPES.find((x) => x[0] === t) || [0, '🏋️'])[1]);
const wbClock = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function wbRunHtml() { const D = wbDoc(), R = D.run, W = R && wbGet(R.id); if (!W) return ''; const done = R.done || [];
  return `<section class="wb-run" style="--c:${W.c}"><div class="wb-rh"><div><span class="mo-k">In progress</span><b>${wbIc(W.type)} ${esc(W.name)}</b></div><div class="wb-t" data-wbt="${R.at}">${wbClock(Date.now() - R.at)}</div></div>
    <ul class="wb-dl">${W.drills.map((d, i) => `<li><button type="button" class="rt-ck${done[i] ? ' on' : ''}" data-wbd="${i}" style="--rc:${W.c}"><i>${done[i] ? '✓' : ''}</i><span>${esc(d.t)}</span><em>${d.mins}′</em></button></li>`).join('')}</ul>
    <div class="wb-bar"><i style="width:${Math.round(done.filter(Boolean).length / W.drills.length * 100)}%"></i></div>
    <div class="wb-ra"><button type="button" class="btn primary" data-wb="finish">Finish &amp; log</button><button type="button" class="btn ghost" data-wb="cancel">Cancel</button></div></section>`; }
function wbPage() { const D = wbDoc(), S = D.stats || {};
  return `<section class="hub-head"><p class="h5-kick">Workout engine</p><h1>Workouts</h1><p class="hub-sum">Your go-to sessions. Start one to time it and check off drills; finishing logs it.</p></section>${wbRunHtml()}
    <div class="wb-grid">${D.list.map((w) => `<div class="wb-c" style="--c:${w.c}"><div class="wb-ch"><span class="wb-ic">${wbIc(w.type)}</span><span><b>${esc(w.name)}</b><small>${wbMins(w)} min · ${w.drills.length} drills${S[w.id] ? ` · done ${S[w.id].n}× · last ${fmtD(S[w.id].last)}` : ''}</small></span></div>
      <ol class="wb-ol">${w.drills.slice(0, 6).map((d) => `<li>${esc(d.t)} <em>${d.mins}′</em></li>`).join('')}</ol>
      <div class="wb-ca"><button type="button" class="btn sm primary" data-wb="start:${w.id}"${D.run ? ' disabled data-why="Finish the workout in progress first"' : ''}>▶ Start</button><button type="button" class="btn sm" data-wb="plan:${w.id}">+ Planner</button><button type="button" class="btn sm" data-wb="log:${w.id}">Log done</button><button type="button" class="btn sm ghost" data-wb="edit:${w.id}">Edit</button></div></div>`).join('')}
      <button type="button" class="wb-c wb-new" data-wb="new"><b>+ New workout</b><small>Name it, pick the type, list the drills</small></button></div>`; }
function wbEdit(id) { const D = wbDoc(), w = id ? wbGet(id) : { name: '', type: 'skill', c: '#5b8def', drills: [] };
  openSheet(id ? `Edit ${w.name}` : 'New workout', `<div class="fields"><label class="full">Name<input id="wb-n" value="${esc(w.name)}" placeholder="e.g. Pull-up shooting"></label><label class="full">Type<select id="wb-ty">${WL_TYPES.filter(([k]) => !/practice|game/.test(k)).map(([k, ic, l]) => `<option value="${k}"${k === w.type ? ' selected' : ''}>${ic} ${l}</option>`).join('')}</select></label>
    <label class="full">Drills: one per line, minutes at the end<textarea id="wb-d" rows="7" placeholder="Form shooting 5&#10;Spot-ups 5 spots 10&#10;Free throws 3">${esc(w.drills.map((d) => `${d.t} ${d.mins}`).join('\n'))}</textarea></label></div>
    <button type="button" class="btn primary" id="wb-go" style="width:100%">Save</button>${id ? '<button type="button" class="btn ghost" id="wb-del" style="width:100%;margin-top:6px">Remove workout</button>' : ''}`, (d) => {
    d.querySelector('#wb-go').addEventListener('click', () => { const name = d.querySelector('#wb-n').value.trim(); if (!name) return toast('Name it'); const drills = d.querySelector('#wb-d').value.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const m = l.match(/^(.*?)[\s\-–:]*(\d{1,3})\s*(?:m|min|mins|′|')?$/i); return m && m[1] ? { t: m[1].trim().slice(0, 60), mins: Math.min(120, +m[2]) } : { t: l.slice(0, 60), mins: 5 }; });
      if (!drills.length) return toast('Add at least one drill'); const type = d.querySelector('#wb-ty').value;
      if (id) Object.assign(w, { name: name.slice(0, 40), type, drills }); else D.list.push({ id: uid('wb'), name: name.slice(0, 40), type, c: ['#5b8def', '#e0b44c', '#3fd69b', '#e86a92', '#9b7bff'][D.list.length % 5], drills });
      wbSave(); closeSheet(); toast('Saved'); refresh(); });
    d.querySelector('#wb-del')?.addEventListener('click', () => { D.list = D.list.filter((x) => x.id !== id); if (D.run?.id === id) D.run = null; wbSave(); closeSheet(); refresh(); }); }); }
function wbPlan(id) { const w = wbGet(id), n = Math.ceil(nowM() / 15) * 15 + 15, def = n < 22 * 60 ? `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}` : '16:00';
  openSheet(`Plan ${w.name}`, `<div class="fields"><label>Day<select id="wp-day"><option value="0">Today</option><option value="1">Tomorrow</option></select></label><label>Start<input id="wp-t" type="time" value="${def}"></label></div><p class="small muted">${wbMins(w)} min. It shows in your Day Planner and asks to be logged when it ends.</p><button type="button" class="btn primary" id="wp-go" style="width:100%">Add to planner</button>`, (d) => d.querySelector('#wp-go').addEventListener('click', () => {
    const date = shiftIso(todayIso(), +d.querySelector('#wp-day').value), k = 'gp-d-' + date, P = doc(k) || (cache[k] = { blocks: [] }), st = d.querySelector('#wp-t').value || def;
    P.blocks = [...(P.blocks || []), { id: uid('b'), title: w.name, start: st, mins: wbMins(w), type: 'train', done: false, wb: w.id }]; persist(k); closeSheet(); toast(`${w.name} added ${date === todayIso() ? 'today' : 'tomorrow'} at ${tdClock(toMinT(st))}`); refresh(); })); }
function wbFinish() { const D = wbDoc(), R = D.run, W = R && wbGet(R.id); if (!W) return; const el = Math.round((Date.now() - R.at) / 60000), chk = W.drills.filter((_, i) => (R.done || [])[i]).reduce((a, d) => a + d.mins, 0), sug = el >= 5 ? el : chk || wbMins(W);
  openSheet(`Finish ${W.name}`, `<div class="fields"><label>Minutes<input id="wf-m" type="number" min="1" value="${sug}" inputmode="numeric"></label><label>Effort<select id="wf-i"><option value="light">Light</option><option value="moderate" selected>Moderate</option><option value="hard">Hard</option></select></label><label class="full">Note<input id="wf-n" placeholder="${W.type === 'shooting' ? 'e.g. 150 makes, 62%' : 'How it went'}"></label></div><p class="small muted">Timer: ${el} min · drills checked: ${(R.done || []).filter(Boolean).length}/${W.drills.length}</p><button type="button" class="btn primary" id="wf-go" style="width:100%">Log it</button>`, (d) => d.querySelector('#wf-go').addEventListener('click', () => {
    const m = +d.querySelector('#wf-m').value; if (!(m > 0)) return toast('Enter minutes'); const t = todayIso(), blk = (hubSafe(() => dpItems(t), []) || []).find((x) => x.title === W.name && !wlLogged(t, x.key || x.id));
    wlAdd(t, [{ type: W.type, mins: m, int: d.querySelector('#wf-i').value, note: d.querySelector('#wf-n').value.trim(), name: W.name }], blk ? 'blk:' + (blk.key || blk.id) : null);
    D.stats = D.stats || {}; D.stats[W.id] = { n: (D.stats[W.id]?.n || 0) + 1, last: t }; D.run = null; wbSave(); closeSheet(); toast(`Logged ${m} min ${W.name.toLowerCase()} 💪`); refresh(); })); }
document.addEventListener('click', (e) => { const dd = e.target.closest('[data-wbd]'); if (dd) { const R = wbDoc().run; if (!R) return; R.done = R.done || []; R.done[+dd.dataset.wbd] = !R.done[+dd.dataset.wbd]; wbSave(); return refresh(); }
  const b = e.target.closest('[data-wb]'); if (!b) return; const [k, id] = b.dataset.wb.split(':'), D = wbDoc();
  if (k === 'start') { D.run = { id, at: Date.now(), done: [] }; wbSave(); if (h3Active() !== 'workouts') go('hub', 'workouts'); else refresh(); return; }
  if (k === 'finish') return wbFinish(); if (k === 'cancel') { D.run = null; wbSave(); return refresh(); }
  if (k === 'edit') return wbEdit(id); if (k === 'new') return wbEdit(null); if (k === 'plan') return wbPlan(id);
  if (k === 'log') { const w = wbGet(id); return wlSheet({ type: w.type, mins: wbMins(w), name: w.name }); } });
setInterval(() => document.querySelectorAll('[data-wbt]').forEach((x) => { x.textContent = wbClock(Date.now() - +x.dataset.wbt); }), 1000);
// register: Life → Workouts (after Body), Home "Today" shows a running workout, Body links here
SUBS.hub.push(['workouts', 'Workouts']); HUB.workouts = (el) => { el.innerHTML = wbPage(); };
hubSafe(() => { const L = NV_SEC.find((s) => s[0] === 'life'); if (L && !L[3].includes('workouts')) L[3].splice(L[3].indexOf('body') + 1, 0, 'workouts'); BN_IC.workouts = ['🏋️', '#3fd69b']; H3_I.workouts = '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>'; });
{ const _r = render; render = function () { _r(); hubSafe(() => { const R = wbDoc().run, W = R && wbGet(R.id), cur = document.querySelector('.wb-pill'); if (!W || window.APP_MODE !== 'hub' || h3Active() === 'workouts') { cur?.remove(); return; } if (cur && cur.dataset.run === String(R.at)) return; cur?.remove();
  document.body.insertAdjacentHTML('beforeend', `<button type="button" class="wb-pill" data-run="${R.at}" data-h3go="workouts" style="--c:${W.c}">${wbIc(W.type)} ${esc(W.name)} · <span data-wbt="${R.at}">${wbClock(Date.now() - R.at)}</span></button>`); }); }; }
{ const _w = wlTodayHtml; wlTodayHtml = function () { return _w().replace('<button type="button" class="btn sm primary" data-wl="open">+ Log a workout</button>', '<span class="mo-acts sm"><button type="button" class="btn sm" data-h3go="workouts">Workouts</button><button type="button" class="btn sm primary" data-wl="open">+ Log</button></span>'); }; }
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE === 'hub' && state.view === 'hub' && h3Active() === 'workouts') { const k = () => document.querySelectorAll('#view-hub #vbody > .nw').forEach((x) => x.remove()); k(); setTimeout(k, 0); setTimeout(k, 150); } }); }; }
// Right now stays off focused pages (apps, launchers, logging pages); in the Focused layout it's Today-only.
{ const NW_OFF = /^(home|fuel|fuelweek|fuelplan|workouts|whistory|money|moneyinc|moneyspend|moneygoals|life|plan|insights)$/;
  const _m = nwMount; nwMount = function (...a) { const p = h3Active(); if (p && (NW_OFF.test(p) || (document.documentElement.classList.contains('hf') && p !== 'today'))) { document.querySelectorAll('#view-hub #vbody > .nw').forEach((x) => x.remove()); return; } return _m.apply(this, a); }; }
