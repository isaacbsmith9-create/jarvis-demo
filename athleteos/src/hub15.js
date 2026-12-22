// ===================== Hub 3.0 — Activity center · Automations · Commands · Voice =====================
// Honest limits: automations run while a Hub page is open (on open, then every minute). An artifact has no background
// process, so nothing fires while every app is closed (your scheduled phone messages are separate and still work).
// Low-impact actions (notify, highlight in briefing, refresh briefing, weekly report) run automatically; anything that
// changes tasks, blocks or priorities waits in Activity for your approval.
// Docs: "hub-activity" { items: [{ id, at, kind, title, body, src, status new|read|saved|dismissed|done, action, key }] }
//       "hub-auto" { rules: [...], log: [...], snap: {...}, fired: { key: at }, hl: { date: [text] } }
// ---------- Activity center ----------
const hxAgo = (ms) => { const m = Math.round((Date.now() - ms) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
const acDoc = () => doc('hub-activity') || (cache['hub-activity'] = { v: 1, items: [] });
function acAdd(o) {
  const D = acDoc(); D.items = D.items || []; if (o.key && D.items.some((x) => x.key === o.key)) return null;
  const it = { id: uid('ac'), at: Date.now(), status: 'new', kind: o.kind || 'info', title: o.title, body: o.body || '', src: o.src || 'Hub', action: o.action || null, key: o.key || null }; D.items.push(it);
  D.items = D.items.filter((x) => x.status === 'saved' || x.at > Date.now() - 30 * 864e5).slice(-200); persist('hub-activity'); return it;
}
const acUnread = () => (acDoc().items || []).filter((x) => x.status === 'new' && !acStale(x)).length;
SUBS.hub.push(['activity', 'Activity'], ['automations', 'Automations']);
Object.assign(H3_I, { activity: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>', automations: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>' });
{ const g = H3_GROUPS.find((x) => x[0] === 'More'); if (g) g[1].splice(1, 0, 'activity', 'automations'); }
hubSafe(() => AD_INTEL.push(['activity', 'Activity', 'Reminders, approvals, automation results'], ['automations', 'Automations', 'Rules that organize things for you'], ['ecosystem', 'Ecosystem', 'What each app shares with the Hub']));
let acF = 'new';
HUB.activity = (el) => {
  const L = [...(acDoc().items || [])].reverse(), f = { new: (x) => !acStale(x) && (x.status === 'new' || (x.action && x.status !== 'done' && x.status !== 'dismissed')), saved: (x) => x.status === 'saved', all: (x) => x.status !== 'dismissed' }[acF], rows = L.filter(f);
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">⌘ MORE</p><h1>Activity</h1><p class="hub-sum">Reminders, approvals and what your automations did. Nothing here changes your data until you approve it.</p></section>
    <div class="tk-top"><nav class="tk-views">${[['new', 'Needs you'], ['saved', 'Saved'], ['all', 'All']].map(([k, l]) => `<button type="button" class="${acF === k ? 'on' : ''}" data-acf="${k}">${l}${k === 'new' && rows.length && acF === 'new' ? ` <i>${rows.length}</i>` : ''}</button>`).join('')}</nav>${L.some((x) => x.status === 'new') ? '<button type="button" class="btn sm" data-ac="readall">Mark all read</button>' : ''}</div>
    <section class="card">${rows.length ? `<ul class="ac-l">${rows.map((x) => `<li class="ac-i s-${x.status} k-${x.kind}"><span class="ac-ic">${{ approval: '✋', reminder: '⏰', automation: '⚙️', deadline: '📅', report: '📊', info: '💬' }[x.kind] || '💬'}</span><div class="ac-m"><b>${esc(x.title)}</b>${x.body ? `<p>${esc(x.body)}</p>` : ''}<small>${esc(x.src)} · ${hubSafe(() => hxAgo(x.at), '')}${x.status === 'done' ? ' · done ✓' : ''}</small>
      ${x.action && x.status !== 'done' && x.status !== 'dismissed' ? `<div class="ac-a"><button type="button" class="btn sm primary" data-ac="ok" data-id="${x.id}">${esc(auActLabel(x.action))}</button>${acTask(x) ? `<button type="button" class="btn sm" data-ac="did" data-id="${x.id}">✓ Already done</button>` : ''}<button type="button" class="btn sm" data-ac="no" data-id="${x.id}">Not now</button></div>` : ''}</div>
      <div class="ac-b"><button type="button" title="${x.status === 'saved' ? 'Unsave' : 'Save'}" data-ac="save" data-id="${x.id}">${x.status === 'saved' ? '★' : '☆'}</button><button type="button" title="Dismiss" data-ac="dis" data-id="${x.id}">✕</button></div></li>`).join('')}</ul>` : `<div class="hx-empty"><b>${acF === 'new' ? 'You’re all caught up' : 'Nothing here'}</b><span>Automations and reminders show up here.</span></div>`}</section>`;
};
function acBell() {
  const n = acUnread(), b = `<button type="button" class="ac-bell" data-h3go="activity" aria-label="Activity${n ? `, ${n} new` : ''}">${h3Ico('activity')}${n ? `<i>${n > 9 ? '9+' : n}</i>` : ''}</button>`;
  document.querySelectorAll('.ac-bell').forEach((x) => x.remove()); document.querySelector('.top-actions')?.insertAdjacentHTML('afterbegin', b);
}
// ---------- automation engine ----------
const AU_TRIG = {
  'task.created': ['A task is created', 'snapshot'], 'task.completed': ['A task is completed', 'snapshot'], 'deadline.soon': ['A deadline is coming up', 'state'], 'task.overdue': ['A high-priority task becomes overdue', 'state'],
  'event.added': ['A calendar event is added', 'snapshot'], 'goal.updated': ['A goal is updated', 'snapshot'], 'workout.logged': ['A workout is logged', 'snapshot'], 'checkin.recorded': ['A morning check-in is recorded', 'snapshot'],
  'game.tomorrow': ['A game is tomorrow', 'state'], 'review.due': ['The weekly review is due (Sunday)', 'state'], 'time.daily': ['Every day at a time', 'state'],
};
const AU_ACT = { notify: ['Add to Activity', 'auto'], highlight: ['Highlight in today’s briefing', 'auto'], briefing: ['Refresh the briefing', 'auto'], report: ['Post the weekly report', 'auto'], create_task: ['Create a task', 'approve'], suggest_block: ['Suggest a time block before it’s due', 'approve'], raise_priority: ['Raise its priority to High', 'approve'], reschedule: ['Suggest a new time', 'approve'], milestone: ['Add a milestone to a project', 'approve'], ai_review: ['Write the weekly review with Claude', 'approve'] };
const AU_TPL = [
  { tpl: 'game', name: 'Game tomorrow', desc: 'Highlight the game, surface recovery and fuel, suggest prep.', trigger: { type: 'game.tomorrow' }, acts: [{ type: 'highlight', mode: 'auto' }, { type: 'notify', mode: 'auto' }, { type: 'create_task', mode: 'approve', title: 'Pack bag + pre-game meal for {opp}' }] },
  { tpl: 'assign', name: 'Upcoming assignment', desc: 'When school work is due within 2 days: highlight it and suggest a work block.', trigger: { type: 'deadline.soon', days: 2 }, cond: { cat: 'school' }, acts: [{ type: 'highlight', mode: 'auto' }, { type: 'suggest_block', mode: 'approve' }] },
  { tpl: 'review', name: 'Weekly review', desc: 'Sunday 5 PM: compile the week, list unfinished priorities, offer Claude’s review.', trigger: { type: 'review.due', at: '17:00' }, acts: [{ type: 'report', mode: 'auto' }, { type: 'ai_review', mode: 'approve' }] },
  { tpl: 'missed', name: 'Missed priority', desc: 'When a high-priority task goes overdue: highlight it and suggest when to do it.', trigger: { type: 'task.overdue' }, acts: [{ type: 'highlight', mode: 'auto' }, { type: 'notify', mode: 'auto' }, { type: 'reschedule', mode: 'approve' }] },
  { tpl: 'checkin', name: 'Morning check-in reminder', desc: 'At 8:00, if there’s no check-in yet, remind me.', trigger: { type: 'time.daily', at: '08:00' }, cond: { noCheckin: true }, acts: [{ type: 'notify', mode: 'auto', title: 'Do your 20-second check-in and morning pulse' }] },
];
const auDoc = () => { const D = doc('hub-auto') || (cache['hub-auto'] = { v: 1, rules: AU_TPL.map((t) => ({ id: uid('au'), on: true, ...JSON.parse(JSON.stringify(t)) })), log: [], snap: null, fired: {}, hl: {} }); D.rules = D.rules || []; D.log = D.log || []; D.fired = D.fired || {}; D.hl = D.hl || {}; return D; };
const auFill = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
function auSnap() { const t = todayIso(), ex = []; for (let i = 0; i < 3; i++) for (const w of dayDoc(shiftIso(t, -i))?.exercise || []) ex.push(w.id); return { tasks: (tkCore().tasks || []).map((x) => x.id), doneAt: Math.max(0, ...(tkCore().tasks || []).map((x) => x.doneAt || 0)), events: (doc('aos-plan')?.events || []).map((e) => e.id), goals: JSON.stringify([doc('aos-goals')?.goals || [], doc('hub-weekgoals')?.weeks?.[mondayOf(t)] || []]).length + ':' + JSON.stringify(doc('aos-goals')?.goals || []).replace(/\s/g, '').length, ex, checks: Object.keys(doc('rl-check')?.days || {}) }; }
function auEvents(prev, cur) { // what changed since the last run → [{type, vars, key}]
  const t = todayIso(), n = nowM(), out = [], C = tkCore().tasks || [];
  if (prev) {
    for (const x of C.filter((y) => !prev.tasks.includes(y.id))) out.push({ type: 'task.created', vars: { title: x.title, cat: tkCatOf(x), pri: tkPri(x), id: x.id }, key: 'tc:' + x.id });
    for (const x of C.filter((y) => y.doneAt && y.doneAt > prev.doneAt)) out.push({ type: 'task.completed', vars: { title: x.title, cat: tkCatOf(x), pri: tkPri(x), id: x.id }, key: 'td:' + x.id + ':' + x.doneAt });
    for (const e of (doc('aos-plan')?.events || []).filter((y) => !prev.events.includes(y.id))) out.push({ type: 'event.added', vars: { title: e.title, date: e.date }, key: 'ev:' + e.id });
    if (prev.goals !== cur.goals) out.push({ type: 'goal.updated', vars: {}, key: 'gl:' + t + ':' + cur.goals });
    for (const id of cur.ex.filter((y) => !prev.ex.includes(y))) out.push({ type: 'workout.logged', vars: {}, key: 'wo:' + id });
    for (const d of cur.checks.filter((y) => !prev.checks.includes(y))) out.push({ type: 'checkin.recorded', vars: { date: d }, key: 'ci:' + d });
  }
  for (const x of tkAll().filter((y) => !y.done && y.due && y.due >= t)) out.push({ type: 'deadline.soon', vars: { title: x.title, due: x.due, cat: x.cat, pri: x.pri, key: x.key, days: daysBetween(t, x.due) }, key: 'dl:' + x.key + ':' + x.due });
  for (const x of tkAll().filter((y) => !y.done && y.due && y.due < t && y.pri === 'high')) out.push({ type: 'task.overdue', vars: { title: x.title, due: x.due, cat: x.cat, pri: x.pri, key: x.key }, key: 'od:' + x.key + ':' + x.due });
  const gm = (hubSafe(() => snSched(shiftIso(t, 1), shiftIso(t, 1)), []) || []).find((s) => s.kind !== 'scout'); if (gm) out.push({ type: 'game.tomorrow', vars: { opp: gm.opp, time: gm.time ? fmtClock(gm.time) : '', date: gm.date }, key: 'gm:' + gm.date });
  out.push({ type: 'review.due', vars: {}, key: 'rv:' + mondayOf(t), sunday: parseIso(t).getDay() === 0 });
  out.push({ type: 'time.daily', vars: {}, key: 'tm:' + t });
  return out.map((e) => ({ ...e, n }));
}
function auMatch(r, e) {
  const T = r.trigger || {}, c = r.cond || {}; if (T.type !== e.type) return false;
  if (e.type === 'deadline.soon' && e.vars.days > (Number(T.days) || 2)) return false;
  if ((e.type === 'review.due') && (!e.sunday || e.n < toMinT(T.at || '17:00'))) return false;
  if (e.type === 'time.daily' && (e.n < toMinT(T.at || '08:00') || e.n > toMinT(T.at || '08:00') + 240)) return false;
  if (c.cat && e.vars.cat && e.vars.cat !== c.cat) return false; if (c.pri && e.vars.pri && e.vars.pri !== c.pri) return false;
  if (c.noCheckin && hubSafe(() => rdDone(todayIso()), false)) return false;
  return true;
}
let auUsed = [];
function auPlan(r, a, e) { // turn a rule action into an executable action object
  const v = e.vars, t = todayIso();
  if (a.type === 'create_task') return { type: 'task', title: auFill(a.title || 'Follow up: {title}', v).slice(0, 90), due: e.type === 'game.tomorrow' ? t : v.due || '', category: e.type === 'game.tomorrow' ? 'basketball' : v.cat || 'personal', priority: 'medium' };
  if (a.type === 'suggest_block' || a.type === 'reschedule') { let d = t, f = null; for (let i = 0; i < 4 && !f; i++) { d = shiftIso(t, i); if (v.due && d > v.due && a.type === 'suggest_block') break; f = hxFree(d, 40).map((x) => { let st = x.st; for (const u of auUsed.filter((q) => q.d === d)) if (st < u.e && u.s < st + 40) st = u.e + 10; return { st, mins: x.st + x.mins - st }; }).find((x) => x.mins >= 40); } if (f) auUsed.push({ d, s: f.st, e: f.st + Math.min(60, f.mins) }); return f ? { type: 'block', title: (a.type === 'reschedule' ? 'Catch up: ' : 'Work on: ') + v.title, date: d, start: ccHHMM(f.st), mins: Math.min(60, f.mins) } : null; }
  if (a.type === 'raise_priority') return v.key?.startsWith('gp:') ? { type: 'priority', key: v.key, title: v.title } : null;
  if (a.type === 'milestone') return a.project ? { type: 'milestone', project: a.project, title: auFill(a.title || '{title}', v) } : null;
  if (a.type === 'ai_review') return { type: 'ai_review', mon: mondayOf(t) };
  return null;
}
function auExec(a) { // runs only from an approval tap (or for auto low-impact types)
  if (!a) return false;
  if (a.type === 'priority') { const x = (tkCore().tasks || []).find((y) => 'gp:' + y.id === a.key); if (!x) return false; x.u = true; x.i = true; persist('gp-core'); toast(`“${x.title}” is now High priority`); return true; }
  if (a.type === 'milestone') { const P = (pjDoc().list || []).find((p) => p.name.toLowerCase() === String(a.project).toLowerCase()); if (!P) { toast(`No project named “${a.project}”`); return false; } P.milestones = [...(P.milestones || []), { id: uid('m'), title: a.title, done: false }]; persist('hub-projects'); toast('Milestone added'); return true; }
  if (a.type === 'ai_review') { go('hub', 'review'); setTimeout(() => wrWrite(a.mon), 50); return true; }
  hxDo(a); return true;
}
let auActLabel = (a) => (a.type === 'priority' ? 'Make High priority' : a.type === 'milestone' ? 'Add milestone' : a.type === 'ai_review' ? 'Write review with Claude' : hxActLabel(a));
let auRunning = false, auLast = 0;
function auRun(force) {
  if (window.APP_MODE !== 'hub' || auRunning || (!force && Date.now() - auLast < 50000)) return; if (typeof dbReady !== 'undefined' && !dbReady && window.claude?.use) return;
  auRunning = true; auLast = Date.now();
  try {
    const D = auDoc(), cur = auSnap(), ev = auEvents(D.snap, cur), t = todayIso(); let changed = !D.snap; auUsed = [];
    for (const r of D.rules.filter((x) => x.on)) { let asks = 0; for (const e of ev) {
      if (!auMatch(r, e)) continue; const fk = r.id + '|' + e.key; if (D.fired[fk]) continue; D.fired[fk] = Date.now(); changed = true; const done = [];
      for (const a of r.acts || []) {
        const label = auFill(a.title || e.vars.title || r.name, e.vars);
        if (a.type === 'notify') { acAdd({ kind: e.type === 'deadline.soon' ? 'deadline' : 'automation', title: auFill(a.title || ({ 'game.tomorrow': 'Game tomorrow {opp} {time}', 'deadline.soon': '{title} is due {due}', 'task.overdue': '“{title}” is overdue', 'time.daily': r.name }[e.type] || r.name), e.vars), body: r.desc || '', src: `Automation · ${r.name}`, key: 'n|' + fk }); done.push('posted to Activity'); }
        else if (a.type === 'highlight') { const txt = { 'game.tomorrow': `🏀 Game tomorrow ${auFill('vs {opp} {time}', e.vars)}. Bed by ${fmtClock(hubSafe(() => h6Need(t).bed, '22:00'))}, protein ${hubSafe(() => targets(t).protein, '')} g, hydrate all day.`, 'deadline.soon': `📅 ${e.vars.title} due ${e.vars.days === 0 ? 'today' : e.vars.days === 1 ? 'tomorrow' : fmtDL(e.vars.due)}`, 'task.overdue': `⏰ Overdue high priority: ${e.vars.title}` }[e.type] || `⚙️ ${r.name}: ${label}`; D.hl[t] = [...new Set([...(D.hl[t] || []), txt])]; done.push('highlighted in briefing'); }
        else if (a.type === 'briefing') { hubSafe(() => saveBrief()); done.push('briefing refreshed'); }
        else if (a.type === 'report') { const W = wrStats(mondayOf(t)); acAdd({ kind: 'report', title: 'Your weekly review is ready', body: `${W.done.length} tasks done, ${W.missed.length} missed · ${fmtDur(W.S.train)} training · ${W.S.makes} makes · sleep ${W.S.sleepAvg != null ? r1(W.S.sleepAvg) + ' h' : '—'}. Unfinished: ${tkAll().filter((x) => !x.done && x.pri === 'high').slice(0, 3).map((x) => x.title).join(', ') || 'none high priority'}.`, src: `Automation · ${r.name}`, action: { type: 'open', sub: 'review' }, key: 'r|' + fk }); done.push('weekly report posted'); }
        else { if (asks >= 2) { done.push(`${AU_ACT[a.type]?.[0] || a.type}: skipped (2 suggestions per run max)`); continue; } const act = auPlan(r, a, e); if (act) { asks++; acAdd({ kind: 'approval', title: `${r.name}: ${auActLabel(act)}`, body: act.title || e.vars.title || '', src: `Automation · ${r.name}`, action: act, tkey: e.vars.key || null, key: 'a|' + fk + '|' + a.type }); done.push(`${AU_ACT[a.type]?.[0] || a.type} (waiting for you)`); } else done.push(`${AU_ACT[a.type]?.[0] || a.type}: no free time found`); }
      }
      D.log.push({ id: uid('lg'), at: Date.now(), rule: r.name, ruleId: r.id, event: e.type, what: auFill(e.vars.title || e.vars.opp || '', e.vars), did: done }); r.lastAt = Date.now();
    } }
    for (const k of Object.keys(D.fired)) if (D.fired[k] < Date.now() - 60 * 864e5) delete D.fired[k];
    for (const k of Object.keys(D.hl)) if (k < shiftIso(t, -3)) delete D.hl[k];
    D.log = D.log.slice(-150); D.snap = cur; if (changed || JSON.stringify(D.snap) !== JSON.stringify(cur)) persist('hub-auto');
  } catch (e) { console.error('automations', e); }
  auRunning = false; hubSafe(() => acBell());
}
// Highlights show at the top of today's briefing
{ const _b = hxBrief; hxBrief = function (free) { const h = _b(free), L = doc('hub-auto')?.hl?.[todayIso()] || []; return L.length ? h.replace('<div class="hx-bl">', `<div class="au-hl">${L.map((x) => `<p>${esc(x)}</p>`).join('')}<small>from your automations</small></div><div class="hx-bl">`) : h; }; }
// ---------- Automations page ----------
let auEdit = null;
HUB.automations = (el) => {
  const D = auDoc(), L = [...D.log].reverse().slice(0, 25);
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">⌘ MORE</p><h1>Automations</h1><p class="hub-sum">Rules that organize things for you. They run while the Hub is open (on open, then every minute). Changes to your tasks and schedule always wait for your OK in Activity.</p></section>
    <div class="tk-top"><span class="small muted">${D.rules.filter((r) => r.on).length} of ${D.rules.length} on</span><div class="row" style="gap:8px"><button type="button" class="btn sm" data-au="run">Run now</button><button type="button" class="btn primary" data-au="new">＋ New automation</button></div></div>
    <div class="au-g">${D.rules.map((r) => `<section class="card au-c${r.on ? '' : ' off'}"><div class="au-h"><div><b>${esc(r.name)}</b><small>${esc(AU_TRIG[r.trigger?.type]?.[0] || r.trigger?.type)}${r.trigger?.days ? ` · within ${r.trigger.days} days` : ''}${r.trigger?.at ? ` · ${fmtClock(r.trigger.at)}` : ''}${r.cond?.cat ? ` · ${r.cond.cat}` : ''}${r.cond?.pri ? ` · ${r.cond.pri}` : ''}</small></div><label class="au-sw"><input type="checkbox" data-au="toggle" data-id="${r.id}"${r.on ? ' checked' : ''} aria-label="${esc(r.name)} on"><i></i></label></div>
      ${r.desc ? `<p class="small muted" style="margin:6px 0 8px">${esc(r.desc)}</p>` : ''}<ul class="au-acts">${(r.acts || []).map((a) => `<li><span>${esc(AU_ACT[a.type]?.[0] || a.type)}</span><em class="${a.mode === 'auto' && AU_ACT[a.type]?.[1] === 'auto' ? 'auto' : 'ask'}">${a.mode === 'auto' && AU_ACT[a.type]?.[1] === 'auto' ? 'automatic' : 'asks you'}</em></li>`).join('')}</ul>
      <div class="row" style="justify-content:space-between;margin-top:8px"><small class="muted">${r.lastAt ? `Last ran ${hubSafe(() => hxAgo(r.lastAt), '')}` : 'Hasn’t run yet'}</small><span><button type="button" class="btn sm ghost" data-au="edit" data-id="${r.id}">Edit</button></span></div></section>`).join('')}</div>
    <section class="card"><h3>History</h3>${L.length ? `<ul class="hx-al">${L.map((x) => `<li><span class="hx-ai2">⚙️</span><div><b>${esc(x.rule)}${x.what ? ` · ${esc(x.what)}` : ''}</b><small>${esc(x.did.join(', ') || 'no action')} · ${hubSafe(() => hxAgo(x.at), '')}</small></div></li>`).join('')}</ul>` : '<p class="small muted">Nothing has run yet. Rules fire when their trigger happens while the Hub is open.</p>'}</section>`;
};
function auForm(r) {
  const T = r?.trigger || { type: 'deadline.soon', days: 2 }, c = r?.cond || {}, acts = Object.fromEntries((r?.acts || []).map((a) => [a.type, a]));
  const body = `<div class="tk-form"><label>Name<input id="au-n" value="${esc(r?.name || '')}" placeholder="e.g. Bio test prep"></label><label>Description<input id="au-d" value="${esc(r?.desc || '')}"></label>
    <div class="tk-2"><label>When<select id="au-t">${Object.entries(AU_TRIG).map(([k, [l]]) => `<option value="${k}"${T.type === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Days before / time<input id="au-p" value="${esc(T.at || T.days || '')}" placeholder="2 or 17:00"></label></div>
    <div class="tk-2"><label>Only category<select id="au-cat"><option value="">Any</option>${TK_CATS.map(([k, l]) => `<option value="${k}"${c.cat === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>Only priority<select id="au-pri"><option value="">Any</option>${['high', 'medium', 'low'].map((p) => `<option value="${p}"${c.pri === p ? ' selected' : ''}>${p}</option>`).join('')}</select></label></div>
    <label class="r4-auto"><input type="checkbox" id="au-nc"${c.noCheckin ? ' checked' : ''}> <span><b>Only if I haven’t checked in today</b></span></label>
    <p class="small muted" style="margin:4px 0 0">Then:</p><ul class="au-pick">${Object.entries(AU_ACT).map(([k, [l, m]]) => `<li><label><input type="checkbox" data-aua="${k}"${acts[k] ? ' checked' : ''}> ${l}</label><em class="${m === 'auto' ? 'auto' : 'ask'}">${m === 'auto' ? 'automatic' : 'asks you'}</em></li>`).join('')}</ul>
    <div class="tk-2"><label>Task / note text<input id="au-tt" value="${esc(acts.create_task?.title || acts.notify?.title || '')}" placeholder="Use {title}, {opp}, {due}"></label><label>Project (for milestones)<input id="au-pj" value="${esc(acts.milestone?.project || '')}"></label></div>
    <div class="row" style="gap:8px;margin-top:12px">${r ? `<button type="button" class="btn" data-au="del" data-id="${r.id}">Delete</button>` : ''}<button type="button" class="btn primary" data-au="save" data-id="${r?.id || ''}" style="flex:1">Save automation</button></div></div>`;
  (H3_DESK() ? h13Drawer : openSheet)(r ? 'Edit automation' : 'New automation', body, () => {});
}
function auSave(id) {
  const v = (k) => document.getElementById(k)?.value ?? '', name = v('au-n').trim(); if (!name) return toast('Name the automation');
  const type = v('au-t'), p = v('au-p').trim(), acts = [...document.querySelectorAll('[data-aua]:checked')].map((x) => ({ type: x.dataset.aua, mode: AU_ACT[x.dataset.aua][1], ...(x.dataset.aua === 'create_task' || x.dataset.aua === 'notify' ? { title: v('au-tt').trim() || undefined } : {}), ...(x.dataset.aua === 'milestone' ? { project: v('au-pj').trim(), title: v('au-tt').trim() || undefined } : {}) }));
  if (!acts.length) return toast('Pick at least one action');
  const D = auDoc(); let r = D.rules.find((x) => x.id === id); if (!r) { r = { id: uid('au'), on: true }; D.rules.push(r); }
  Object.assign(r, { name, desc: v('au-d').trim(), trigger: { type, ...(/^\d{1,2}:\d{2}$/.test(p) ? { at: p.padStart(5, '0') } : /^\d+$/.test(p) ? { days: Number(p) } : {}) }, cond: { cat: v('au-cat') || undefined, pri: v('au-pri') || undefined, noCheckin: document.getElementById('au-nc')?.checked || undefined }, acts });
  persist('hub-auto'); hubSafe(() => closeSheet()); h13Close(); toast('Automation saved'); refresh();
}
document.addEventListener('click', (e) => {
  const f = e.target.closest('[data-acf]'); if (f) { acF = f.dataset.acf; return refresh(); }
  const a = e.target.closest('[data-ac]'); if (a) { const D = acDoc(), x = (D.items || []).find((y) => y.id === a.dataset.id), k = a.dataset.ac;
    if (k === 'readall') { for (const y of D.items) if (y.status === 'new' && !y.action) y.status = 'read'; }
    else if (!x) return; else if (k === 'ok') { if (auExec(x.action)) x.status = 'done'; } else if (k === 'did') { const tk = acTask(x); if (tk && !tk.done) hubSafe(() => tkToggle(tk.key)); for (const y of D.items) if (y.status !== 'done' && acTask(y)?.key === tk?.key) y.status = 'dismissed'; toast(`Nice. “${tk?.title || 'Task'}” marked done`); } else if (k === 'no' || k === 'dis') x.status = 'dismissed'; else if (k === 'save') x.status = x.status === 'saved' ? 'read' : 'saved';
    persist('hub-activity'); return refresh(); }
  const u = e.target.closest('[data-au]'); if (u) { const k = u.dataset.au, D = auDoc();
    if (k === 'new') return auForm(null); if (k === 'edit') return auForm(D.rules.find((r) => r.id === u.dataset.id)); if (k === 'save') return auSave(u.dataset.id);
    if (k === 'del') { D.rules = D.rules.filter((r) => r.id !== u.dataset.id); persist('hub-auto'); hubSafe(() => closeSheet()); h13Close(); return refresh(); }
    if (k === 'run') { auRun(true); toast('Automations checked'); return refresh(); } }
});
document.addEventListener('change', (e) => { const t = e.target.closest?.('[data-au="toggle"]'); if (!t) return; const r = auDoc().rules.find((x) => x.id === t.dataset.id); if (r) { r.on = t.checked; persist('hub-auto'); toast(`${r.name} ${r.on ? 'on' : 'off'}`); refresh(); } });
// mark Activity read when you open it
{ const _a = HUB.activity; HUB.activity = (el) => { _a(el); setTimeout(() => hubSafe(() => { const D = acDoc(); let ch = false; for (const y of D.items || []) if (y.status === 'new' && !y.action) { y.status = 'read'; ch = true; } if (ch) persist('hub-activity'); acBell(); }), 1500); }; }
{ const _r = render; render = function () { _r(); if (window.APP_MODE !== 'hub') return; hubSafe(() => acBell()); setTimeout(() => auRun(), 300); }; }
setInterval(() => auRun(), 60000);

// ---------- natural-language commands (⌘K) ----------
const NL_DOW = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function nlDate(s) {
  const t = todayIso(), x = String(s || '').toLowerCase().trim(); if (!x) return null; if (/^today|tonight/.test(x)) return t; if (/^tomorrow|^tmrw/.test(x)) return shiftIso(t, 1);
  const m = x.match(/(next\s+)?(sun|mon|tue|wed|thu|fri|sat)[a-z]*/); if (m) { const want = NL_DOW.findIndex((d) => d.startsWith(m[2])), cur = parseIso(t).getDay(); let add = (want - cur + 7) % 7 || 7; if (m[1] && add < 7) add += 7; return shiftIso(t, add); }
  const d = x.match(/(\d{1,2})\/(\d{1,2})/); if (d) { const y = new Date().getFullYear(), iso = `${y}-${String(d[1]).padStart(2, '0')}-${String(d[2]).padStart(2, '0')}`; return iso < t ? `${y + 1}${iso.slice(4)}` : iso; }
  const mo = x.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})/); if (mo) { const y = new Date().getFullYear(), iso = `${y}-${String(MON.findIndex((q) => q.toLowerCase() === mo[1]) + 1).padStart(2, '0')}-${String(mo[2]).padStart(2, '0')}`; return iso < t ? `${y + 1}${iso.slice(4)}` : iso; }
  const inN = x.match(/in (\d+) days?/); if (inN) return shiftIso(t, Number(inN[1])); return null;
}
const NL_NAV = [[/basketball schedule|games?|season/, 'season'], [/goal/, 'goals'], [/task|to.?do/, 'tasks'], [/calendar|schedule/, 'calendar'], [/recover|sleep|body|pulse|strain/, 'body'], [/insight|chart|analytic|trend/, 'insights'], [/project/, 'projects'], [/note/, 'notes'], [/review/, 'review'], [/automation/, 'automations'], [/activity|notification|inbox/, 'activity'], [/habit/, 'habits'], [/life/, 'life'], [/ecosystem|apps? status|connection/, 'ecosystem'], [/apps?/, 'apps']];
function nlParse(q) {
  const s = q.trim(), low = s.toLowerCase();
  let m = s.match(/^(?:add|create|new|make)\s+(?:a\s+|an\s+)?(?:task\s*:?\s*)?(.+?)(?:\s+(?:due|by|on|for)\s+(.+))?$/i);
  if (m && !m[2]) { const tr = m[1].match(/^(.*?)\s+(today|tonight|tomorrow|tmrw|(?:next\s+)?(?:sun|mon|tue|wed|thu|fri|sat)[a-z]*|\d{1,2}\/\d{1,2}|in \d+ days?)$/i); if (tr && nlDate(tr[2])) m = [m[0], tr[1], tr[2]]; }
  if (m && !/^(?:a\s+|an\s+)?(?:new\s+)?(?:project|note)\b/i.test(m[1])) { const title = m[1].replace(/^(?:task|reminder)\s+(?:to\s+)?/i, '').trim(), due = nlDate(m[2] || ''); if (title) return { kind: 'task', title: title.charAt(0).toUpperCase() + title.slice(1), due: due || (m[2] ? null : ''), dueRaw: m[2] || '', cat: /assignment|homework|essay|quiz|test|exam|econ|bio|calc|spanish|psych|english|history|study|reading|lab/i.test(title) ? 'school' : /practice|shoot|workout|lift|game|film|handles/i.test(title) ? 'basketball' : 'personal' }; }
  m = s.match(/^(?:create|new|start|add)\s+(?:a\s+)?(?:new\s+)?project\s*:?\s*(.*)$/i); if (m) return { kind: 'project', name: m[1].trim() };
  m = s.match(/^(?:new\s+note|note|add\s+(?:a\s+)?note)\s*:?\s*(.*)$/i); if (m) return { kind: 'note', title: m[1].trim() };
  if (/^(show|open|go to|view|see)\b/.test(low)) { const hit = NL_NAV.find(([re]) => re.test(low)); if (hit) return { kind: 'nav', sub: hit[1] }; }
  if (/\?$|^(what|how|why|when|should|plan|analy[sz]e|summari[sz]e|organi[sz]e|which|who|am i|do i|is my|give me|compare)\b/.test(low)) return { kind: 'ask', q: s };
  return null;
}
function nlPreview(p) {
  if (p.kind === 'task') return { ic: '☑️', t: `Add task: ${p.title}`, s: p.due ? `due ${fmtDL(p.due)} · ${p.cat}` : p.dueRaw ? `couldn’t read “${p.dueRaw}”, no date set` : `no due date · ${p.cat}` };
  if (p.kind === 'project') return { ic: '📁', t: `Create project${p.name ? ': ' + p.name : ''}`, s: 'opens the project form' };
  if (p.kind === 'note') return { ic: '📝', t: `New note${p.title ? ': ' + p.title : ''}`, s: 'opens the note editor' };
  if (p.kind === 'nav') return { ic: '→', t: `Open ${h3Label(p.sub)}`, s: 'Hub' };
  if (p.kind === 'ask') return { ic: '✦', t: `Ask Hub Intelligence: “${p.q.length > 60 ? p.q.slice(0, 60) + '…' : p.q}”`, s: aiOn() ? 'answers from your data' : 'needs Claude' };
  return null;
}
let nlConfirm = null;
function nlRun(p, q) {
  try { const R = JSON.parse(localStorage.getItem('nl-recent') || '[]').filter((x) => x !== q); localStorage.setItem('nl-recent', JSON.stringify([q, ...R].slice(0, 6))); } catch {}
  if (p.kind === 'task') { h4KClose(); nlConfirm = p; return h4KOpen(); }
  h4KClose();
  if (p.kind === 'project') { go('hub', 'projects'); setTimeout(() => { pjForm(null); const i = document.getElementById('pj-n'); if (i) i.value = p.name || ''; }, 60); }
  else if (p.kind === 'note') { go('hub', 'notes'); setTimeout(() => { ntForm(null); const i = document.getElementById('nt-t'); if (i) i.value = p.title || ''; }, 60); }
  else if (p.kind === 'nav') go('hub', p.sub);
  else if (p.kind === 'ask') { if (!aiOn()) return toast('Hub Intelligence needs Claude: open the Hub inside the Claude app.'); go('hub', 'ask'); setTimeout(() => hiRun(p.q), 60); }
}
{ const _l = h4KList; h4KList = function () {
  const q = h4KQ.trim(), L = _l();
  if (!q) { let R = []; try { R = JSON.parse(localStorage.getItem('nl-recent') || '[]'); } catch {} return [...R.map((r) => ({ ic: '↺', t: r, s: 'Recent', run: () => { h4KQ = r; const i = document.getElementById('h4-kq'); if (i) i.value = r; h4KSel = 0; h4KDraw(); } })), ...['Add Bio review sheet due Friday', 'What should I prioritize tomorrow?', 'Show my basketball schedule', 'Summarize my recovery this week'].map((x) => ({ ic: '💡', t: x, s: 'Try', run: () => { h4KQ = x; const i = document.getElementById('h4-kq'); if (i) i.value = x; h4KSel = 0; h4KDraw(); } })), ...L].slice(0, 12); }
  const p = nlParse(q); if (!p) return L; const pv = nlPreview(p); return [{ ...pv, s: pv.s, run: () => nlRun(p, q) }, ...L.filter((x) => !/^Tell the Hub/.test(x.t) || p.kind !== 'ask')];
}; }
{ const _d = h4KDraw; h4KDraw = function () {
  if (!nlConfirm) return _d(); const box = document.querySelector('.h4-k-list'); if (!box) return; const p = nlConfirm;
  box.innerHTML = `<div class="nl-cf"><small>This will change your data</small><b>☑️ Add task “${esc(p.title)}”</b><ul><li>Due: <select id="nl-due"><option value="">No date</option>${Array.from({ length: 14 }, (_, i) => shiftIso(todayIso(), i)).map((d) => `<option value="${d}"${d === p.due ? ' selected' : ''}>${fmtDL(d)}</option>`).join('')}${p.due && daysBetween(todayIso(), p.due) >= 14 ? `<option value="${p.due}" selected>${fmtDL(p.due)}</option>` : ''}</select></li><li>Category: <select id="nl-cat">${TK_CATS.map(([k, l]) => `<option value="${k}"${k === p.cat ? ' selected' : ''}>${l}</option>`).join('')}</select></li><li>Saved to: Tasks (Gameplan)</li></ul>
    <div class="row" style="gap:8px"><button type="button" class="btn" data-nl="back">Back</button><button type="button" class="btn primary" data-nl="ok" style="flex:1">Add task</button></div></div>`; box.__L = [];
}; }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nl]'); if (!b) return; if (b.dataset.nl === 'back') { nlConfirm = null; return h4KDraw(); }
  const p = nlConfirm; if (!p) return; const due = document.getElementById('nl-due')?.value || '', cat = document.getElementById('nl-cat')?.value || p.cat, C = tkCore(); C.tasks = C.tasks || [];
  const x = { id: uid('t'), title: p.title.slice(0, 90), u: false, i: true, due, done: false, top: null, created: Date.now(), cat, src: 'Command' }; C.tasks.push(x); persist('gp-core'); hubSafe(() => saveBrief());
  const ok = (tkCore().tasks || []).some((y) => y.id === x.id); nlConfirm = null; h4KClose(); toast(ok ? `Added “${x.title}”${due ? ` · due ${fmtDL(due)}` : ''} ✓ (Tasks)` : 'Couldn’t add the task'); refresh();
});
{ const _c = h4KClose; h4KClose = function () { nlConfirm = null; return _c(); }; }

// ---------- voice foundation ----------
// Input: the artifact's dictation capability (real, same one Tell the Hub uses). Output: the browser's speech synthesis
// when the device offers it. Window.Ecosystem.voice = { listen, speak, can } is the integration point.
let vxDict = null, vxOn = false, vxCur = {};
let vxReady = false;
// resolve dictation once at load so start() can run straight from a tap (the runtime requires it)
async function vxPrep() { if (vxReady) return vxDict; try { vxDict = window.claude?.use ? await claude.use('dictation') : null; } catch { vxDict = null; } vxReady = true;
  if (vxDict) { vxDict.onPartial?.(({ text }) => vxOn && vxCur.onText?.(text, false)); vxDict.onFinal?.(({ text }) => vxCur.onText?.(text, true)); vxDict.onState?.(({ state }) => { if (state === 'idle' && vxOn) { vxOn = false; const e = vxCur.onEnd; e?.(); } }); } return vxDict; }
setTimeout(() => { vxPrep().then(() => hubSafe(() => { if (typeof dm !== 'undefined' && dm.on) dm_draw(); })); }, 600);
async function vxListen(onText, onEnd) {
  if (vxOn) { vxCur = {}; try { await vxDict?.stop(); } catch {} vxOn = false; onEnd?.(); return; }
  vxCur = { onText, onEnd };
  if (!vxDict && !vxReady && window.claude?.use) await vxPrep();
  if (!vxDict) { vxCur = {}; return toast('Listening isn’t available here (it works in Chrome or Edge on a computer and the Claude desktop app). Use your keyboard’s mic instead.'); }
  try { await vxDict.start(); vxOn = true; } catch (e) { toast(e?.code === 'not_granted' ? 'Allow Dictation for this page to talk to the Hub' : 'Voice isn’t available right now'); }
}
const vxCan = () => ({ listen: vxReady ? !!vxDict : !!window.claude?.use, speak: 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined' });
function vxSpeak(text) { if (!vxCan().speak) return toast('Read-aloud isn’t available on this device'); try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(String(text).replace(/[•\-–]\s/g, '').slice(0, 1200)); u.rate = 1.03; speechSynthesis.speak(u); } catch { toast('Read-aloud isn’t available on this device'); } }
{ const _o = h4KOpen; h4KOpen = function () { _o(); hubSafe(() => { const q = document.querySelector('.h4-k-q'); if (q && !q.querySelector('.vx-mic')) q.querySelector('kbd')?.insertAdjacentHTML('beforebegin', '<button type="button" class="vx-mic" data-vx="mic" aria-label="Speak a command">🎙</button>'); }); }; }
{ const _b = hxBrief; hxBrief = function (free) { const h = _b(free); return vxCan().speak ? h.replace('<div class="hx-bact">', '<div class="hx-bact"><button type="button" class="btn sm ghost" data-vx="read">🔊 Read aloud</button>') : h; }; }
document.addEventListener('click', (e) => {
  const v = e.target.closest('[data-vx]'); if (!v) return;
  if (v.dataset.vx === 'read') return vxSpeak([...document.querySelectorAll('.hx-brief .au-hl p, .hx-brief .h3-brief-line, .hx-brief .rec li b')].map((x) => x.textContent).join('. '));
  if (v.dataset.vx === 'mic') { v.classList.toggle('on', !vxOn); vxListen((txt, fin) => { const i = document.getElementById('h4-kq'); if (!i) return; i.value = txt; h4KQ = txt; h4KSel = 0; h4KDraw(); }, () => document.querySelector('.vx-mic')?.classList.remove('on')); }
});
window.Ecosystem = { ...(window.Ecosystem || {}), voice: { listen: vxListen, speak: vxSpeak, can: vxCan }, automations: { run: auRun, doc: auDoc }, activity: { add: acAdd }, command: { parse: nlParse, date: nlDate } };

// ---------- "Already done" on assignment suggestions: finds the task (tkey, or the "Work on: <title>" text), marks it done,
// clears every suggestion for it. Suggestions go stale (hidden from Needs you) once the task is done or the suggested day has passed.
function acTask(x) { if (!x?.action) return null; const L = hubSafe(() => tkAll(), []) || []; if (x.tkey) { const t = L.find((y) => y.key === x.tkey); if (t) return t; }
  const m = /^(?:Work on|Catch up): (.+)$/.exec(x.action.title || ''); return m ? L.find((y) => y.title === m[1] && !y.done) || L.find((y) => y.title === m[1]) || null : null; }
function acStale(x) { if (!x?.action || x.status === 'done' || x.status === 'dismissed') return false; if (x.action.type === 'block' && x.action.date && x.action.date < todayIso()) return true; const t = acTask(x); return !!(t && t.done); }
