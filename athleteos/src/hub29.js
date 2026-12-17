// ===================== Hub 4.0 · Phases 7–9: Decision Center · Life Timeline · Activity (everything) =====================
// 7. Decision Center (sub "decide"): your own decisions ("hub-decisions" { list: [{ id, title, area, options: [{ t, pros, cons }],
//    chosen, why, status open|decided, reviewAt, outcome, at, decidedAt }] }) + what's waiting elsewhere (director approvals,
//    project decisions, decision notes). Optional ✦ pros/cons from Claude (it never chooses). Reviews due show in Right now.
// 8. Life Timeline (sub "lifeline"): one feed from real records only + moments you add ("hub-moments" { list: [{ id, d, t, area }] }).
// 9. Activity gets an "Everything" tab: Activity items + JARVIS log + planner changes + inbox filing + check-ins, newest first.
const DC_AREA = [['school', 'School', '#3b82f6'], ['hoops', 'Basketball', '#ff7a1a'], ['body', 'Body', '#22c55e'], ['money', 'Money / business', '#14b8a6'], ['life', 'Life', '#a855f7']];
const dcDoc = () => doc('hub-decisions') || (cache['hub-decisions'] = { v: 1, list: [] });
const mmDoc = () => doc('hub-moments') || (cache['hub-moments'] = { v: 1, list: [] });
const dcArea = (k) => DC_AREA.find((a) => a[0] === k) || DC_AREA[4];
let dcOpen = null, dcBusy = false;
HUB.decide = (el) => {
  const L = [...(dcDoc().list || [])].reverse(), t = todayIso(), open = L.filter((d) => d.status !== 'decided'), rev = L.filter((d) => d.status === 'decided' && d.reviewAt && d.reviewAt <= t && !d.outcome), done = L.filter((d) => d.status === 'decided');
  const A = doc('aos-directors') || {}, appr = (A.approvals || []).filter((a) => a.status === 'pending'), pdec = (pjDoc().list || []).flatMap((p) => (p.decisions || []).map((x) => ({ ...x, p: p.name }))).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 5), notes = (ntDoc().list || []).filter((n) => n.cat === 'decision').slice(-5).reverse();
  const card = (d) => { const a = dcArea(d.area), on = dcOpen === d.id; return `<article class="card dc-c" style="--ac:${a[2]}"><button type="button" class="dc-h" data-dc="tog" data-id="${d.id}"><div><span class="dc-a">${a[1]}</span><b>${esc(d.title)}</b><small>${d.status === 'decided' ? `Chose: ${esc(d.chosen || '—')} · ${fmtD(isoDate(new Date(d.decidedAt || d.at)))}` : `${(d.options || []).length} options · open since ${fmtD(isoDate(new Date(d.at)))}`}</small></div><span>${on ? '−' : '+'}</span></button>
    ${on ? `<div class="dc-b">${(d.options || []).map((o, i) => `<div class="dc-o${d.chosen === o.t ? ' on' : ''}"><b>${esc(o.t)}</b>${o.pros ? `<p>👍 ${esc(o.pros)}</p>` : ''}${o.cons ? `<p>👎 ${esc(o.cons)}</p>` : ''}${d.status !== 'decided' ? `<button type="button" class="btn sm" data-dc="pick" data-id="${d.id}" data-i="${i}">Choose this</button>` : ''}</div>`).join('')}
      ${d.ai ? `<div class="j-ai"><span class="ai-badge">Claude’s take (you decide)</span><p style="white-space:pre-wrap">${esc(d.ai)}</p></div>` : ''}
      ${d.why ? `<p class="small"><b>Why:</b> ${esc(d.why)}</p>` : ''}${d.outcome ? `<p class="small"><b>How it turned out:</b> ${esc(d.outcome)}</p>` : ''}
      <div class="row" style="gap:6px;flex-wrap:wrap">${d.status !== 'decided' ? `<button type="button" class="btn sm" data-dc="ai" data-id="${d.id}"${aiOn() && !dcBusy ? '' : ' disabled'}>${dcBusy ? 'Thinking…' : '✦ Pros & cons'}</button><button type="button" class="btn sm" data-dc="edit" data-id="${d.id}">Edit</button>` : `<button type="button" class="btn sm" data-dc="out" data-id="${d.id}">${d.outcome ? 'Update outcome' : 'How did it turn out?'}</button>`}<button type="button" class="btn sm ghost" data-dc="del" data-id="${d.id}">Delete</button></div></div>` : ''}</article>`; };
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">🗓️ PLAN</p><h1>Decisions</h1><p class="hub-sum">Think it through once, write down why, and check later how it turned out.</p></section>
    <div class="tk-top"><span class="small muted">${open.length} open · ${done.length} decided</span><button type="button" class="btn primary" data-dc="new">＋ New decision</button></div>
    ${rev.length ? `<section class="card dc-rev"><h3>Time to review</h3>${rev.map((d) => `<div class="li"><div><div class="t">${esc(d.title)}</div><div class="s">You chose ${esc(d.chosen || '—')}</div></div><button type="button" class="btn sm primary" data-dc="out" data-id="${d.id}">How did it go?</button></div>`).join('')}</section>` : ''}
    ${open.length ? `<h2 class="dc-h2">Open</h2>${open.map(card).join('')}` : ''}${done.length ? `<h2 class="dc-h2">Decided</h2>${done.slice(0, 12).map(card).join('')}` : ''}
    ${!L.length ? '<section class="card"><div class="hx-empty"><b>No decisions yet</b><span>Examples: which camp to go to, start the window-cleaning business now or in summer, drop a class.</span></div></section>' : ''}
    <h2 class="dc-h2">Waiting elsewhere</h2><div class="j-bg"><section class="card"><h3>Director decisions</h3>${appr.length ? appr.slice(0, 5).map((a) => `<div class="li"><div><div class="t">${esc(a.title)}</div><div class="s">Level ${a.level}</div></div><button type="button" class="btn sm" data-h3go="decisions">Review</button></div>`).join('') : '<p class="small muted">Nothing waiting.</p>'}</section>
      <section class="card"><h3>Project decisions</h3>${pdec.length ? pdec.map((x) => `<div class="li"><div><div class="t">${esc(String(x.text).slice(0, 90))}</div><div class="s">${esc(x.p)}</div></div></div>`).join('') : '<p class="small muted">None recorded.</p>'}${notes.length ? `<h4 class="tk-g">Decision notes</h4>${notes.map((n) => `<button type="button" class="li-btn" data-nt="open" data-id="${n.id}">${esc(n.title)}</button>`).join('')}` : ''}</section></div>`;
};
function dcForm(d) {
  const O = d?.options?.length ? d.options : [{ t: '' }, { t: '' }];
  openSheet(d ? 'Edit decision' : 'New decision', `<div class="tk-form"><label>What are you deciding?<input id="dc-t" value="${esc(d?.title || '')}" placeholder="e.g. Go to the summer shooting camp?"></label>
    <label>Area<select id="dc-a">${DC_AREA.map(([k, l]) => `<option value="${k}"${(d?.area || 'life') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    ${[0, 1, 2].map((i) => `<div class="dc-of"><input data-dco="${i}" value="${esc(O[i]?.t || '')}" placeholder="Option ${i + 1}${i === 2 ? ' (optional)' : ''}"><input data-dcp="${i}" value="${esc(O[i]?.pros || '')}" placeholder="Pros"><input data-dcc="${i}" value="${esc(O[i]?.cons || '')}" placeholder="Cons"></div>`).join('')}
    <label>Decide by (optional)<input id="dc-by" type="date" value="${d?.by || ''}"></label><button type="button" class="btn primary" data-dc="save" data-id="${d?.id || ''}">Save</button></div>`);
}
const dcVal = (s) => document.querySelector(s)?.value?.trim() || '';
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-dc]'); if (!b) return; const k = b.dataset.dc, D = dcDoc(), d = (D.list || []).find((x) => x.id === b.dataset.id);
  if (k === 'new') return dcForm(null);
  if (k === 'tog') { dcOpen = dcOpen === b.dataset.id ? null : b.dataset.id; return refresh(); }
  if (k === 'edit' && d) return dcForm(d);
  if (k === 'save') { const title = dcVal('#dc-t'); if (!title) return toast('What are you deciding?'); const options = [0, 1, 2].map((i) => ({ t: dcVal(`[data-dco="${i}"]`), pros: dcVal(`[data-dcp="${i}"]`), cons: dcVal(`[data-dcc="${i}"]`) })).filter((o) => o.t); if (options.length < 2) return toast('Add at least two options');
    let x = (D.list || []).find((y) => y.id === b.dataset.id); if (!x) { x = { id: uid('dc'), at: Date.now(), status: 'open' }; D.list = [...(D.list || []), x]; dcOpen = x.id; } Object.assign(x, { title, area: dcVal('#dc-a') || 'life', options, by: dcVal('#dc-by') || null }); persist('hub-decisions'); closeSheet(); return refresh(); }
  if (k === 'pick' && d) { const o = d.options[Number(b.dataset.i)]; openSheet('Decide', `<div class="tk-form"><p>Going with <b>${esc(o.t)}</b>.</p><label>Why? (future you will want to know)<textarea id="dc-why" rows="3"></textarea></label><label>Check how it turned out on<input id="dc-rev" type="date" value="${shiftIso(todayIso(), 30)}"></label><button type="button" class="btn primary" data-dc="pickok" data-id="${d.id}" data-i="${b.dataset.i}">Decide</button></div>`); return; }
  if (k === 'pickok' && d) { Object.assign(d, { chosen: d.options[Number(b.dataset.i)].t, why: dcVal('#dc-why'), reviewAt: dcVal('#dc-rev') || null, status: 'decided', decidedAt: Date.now() }); persist('hub-decisions'); closeSheet(); toast('Decided'); return refresh(); }
  if (k === 'out' && d) { openSheet('How did it turn out?', `<div class="tk-form"><p class="small muted">You chose ${esc(d.chosen || '')}.</p><textarea id="dc-out" rows="3">${esc(d.outcome || '')}</textarea><button type="button" class="btn primary" data-dc="outok" data-id="${d.id}">Save</button></div>`); return; }
  if (k === 'outok' && d) { d.outcome = dcVal('#dc-out'); d.outAt = Date.now(); persist('hub-decisions'); closeSheet(); return refresh(); }
  if (k === 'del' && d) return confirmSheet('Delete this decision?', 'Delete', () => { D.list = D.list.filter((x) => x.id !== d.id); persist('hub-decisions'); refresh(); });
  if (k === 'ai' && d && aiOn() && !dcBusy) { dcBusy = true; refresh(); try { const r = await askAI(`Help a high-school athlete think through a decision. Do NOT choose for him. Give: the key question that matters most, 1-2 pros and cons per option he may have missed, and what information would settle it. Under 140 words, plain text with "- " bullets.\nDECISION: ${d.title}\nOPTIONS: ${JSON.stringify(d.options)}\nReturn JSON: {"text": string}`, true); d.ai = String(r.text || ''); persist('hub-decisions'); } catch (x) { toast(hubSafe(() => aiError(x), 'Couldn’t reach Claude')); } dcBusy = false; refresh(); }
});
// decisions to review show in Right now
hubSafe(() => { const _l = nwList; nwList = function () { const L = _l(), t = todayIso(); for (const d of (dcDoc().list || []).filter((d) => d.status === 'decided' && d.reviewAt && d.reviewAt <= t && !d.outcome).slice(0, 1)) if (!nwDone('dc:' + d.id)) L.push({ id: 'dc:' + d.id, c: '#a855f7', ic: '⚖️', t: `How did “${d.title}” turn out?`, s: `You chose ${d.chosen}.`, a: [['Write it down', 'hg:decide'], ['Later', 'skip']] }); return L; }; });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-nw^="hg:"]'); if (b) { e.stopImmediatePropagation(); go('hub', b.dataset.nw.slice(3)); } }, true);
// ---------- 8. Life Timeline ----------
let ltF = '', ltR = 30;
function ltEvents(days) {
  const t = todayIso(), from = shiftIso(t, -days), out = [], add = (d, ic, tx, s, area) => { if (d && d >= from && d <= t) out.push({ d, ic, t: tx, s, area }); }, D = (ms) => (ms ? isoDate(new Date(ms)) : null);
  for (const x of tkCore().tasks || []) if (x.done && x.doneAt) add(D(x.doneAt), '☑️', x.title, x.cat === 'school' ? 'Task · school' : 'Task', x.cat === 'school' ? 'school' : x.cat === 'basketball' ? 'hoops' : 'life');
  for (const x of doc('life-school')?.items || []) if (x.done && x.due) add(x.due <= t ? x.due : null, '📚', x.title, 'School work done', 'school');
  for (const p of pjDoc().list || []) { for (const m of p.milestones || []) if (m.done && m.doneAt) add(String(m.doneAt).slice(0, 10), '🏁', m.title, `Milestone · ${p.name}`, 'life'); if (p.completedAt) add(p.completedAt.slice(0, 10), '📁', p.name, 'Project completed', 'life'); }
  for (const g of hubSafe(() => goals(), []) || []) for (const m of g.milestones || []) if (m.done) add(String(m.done).slice(0, 10), '🎯', m.title, `Goal · ${g.title}`, 'life');
  for (const r of doc('aos-tests')?.results || []) add(r.date, '📈', `${hubSafe(() => testById(r.test).name, r.test)}: ${r.value}`, 'Test result', 'body');
  for (const g of hubSafe(() => snReal(), []) || []) add(g.date, '🏀', `${g.home === 'away' ? '@' : 'vs'} ${g.opp || 'game'}${g.pts != null ? ` · ${g.pts} pts` : ''}`, 'Game', 'hoops');
  for (const k of Object.keys(cache).filter((k) => /^day-\d{4}-\d{2}-\d{2}$/.test(k))) { const d = k.slice(4), X = cache[k] || {}; const ex = (X.exercise || []).filter((w) => w.mins); if (ex.length) add(d, '💪', ex.map((w) => `${w.name || w.type} ${w.mins}m`).slice(0, 3).join(' · '), 'Training', 'hoops'); for (const p of Object.values(X.post || {})) add(d, '⭐', `${p.title}: ${p.rating}/10${p.makes ? ` · ${p.makes} makes` : ''}`, p.note || 'Check-in', 'hoops'); }
  for (const x of dcDoc().list || []) if (x.decidedAt) add(D(x.decidedAt), '⚖️', `Decided: ${x.title}`, `Chose ${x.chosen}`, x.area === 'school' ? 'school' : 'life');
  for (const [m, w] of Object.entries(doc('hub-reviews')?.weeks || {})) if (w.done) add(D(w.done), '📊', `Weekly review · ${fmtD(m)}`, w.reflect?.rating ? `Week ${w.reflect.rating}/5` : 'Completed', 'life');
  for (const x of mmDoc().list || []) add(x.d, '✨', x.t, 'Moment', x.area || 'life');
  return out.sort((a, b) => b.d.localeCompare(a.d));
}
HUB.lifeline = (el) => {
  const E = ltEvents(ltR).filter((x) => !ltF || x.area === ltF), by = {}; for (const x of E) (by[x.d] = by[x.d] || []).push(x);
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">📊 INSIGHTS</p><h1>Life Timeline</h1><p class="hub-sum">Everything you actually did, from every app, in one line.</p></section>
    <section class="card lt-add"><div class="row"><input id="lt-in" placeholder="Add a moment: first dunk, made varsity, A on the test…" style="flex:1;min-width:0"><button type="button" class="btn primary" data-lt="add">Add</button></div></section>
    <div class="tk-top"><nav class="tk-views">${[[7, 'Week'], [30, 'Month'], [365, 'Year']].map(([n, l]) => `<button type="button" class="${ltR === n ? 'on' : ''}" data-lt="r" data-n="${n}">${l}</button>`).join('')}</nav><div class="chips">${[['', 'All'], ...DC_AREA.filter((a) => a[0] !== 'money')].map(([k, l]) => `<button type="button" class="chip${ltF === k ? ' on' : ''}" data-lt="f" data-k="${k}">${l}</button>`).join('')}</div></div>
    ${E.length ? Object.entries(by).map(([d, L]) => `<section class="lt-day"><h3>${d === todayIso() ? 'Today' : fmtDL(d)}</h3><ul>${L.map((x) => `<li style="--ac:${dcArea(x.area)[2]}"><span>${x.ic}</span><div><b>${esc(x.t)}</b><small>${esc(x.s)}</small></div></li>`).join('')}</ul></section>`).join('') : '<section class="card"><div class="hx-empty"><b>Nothing in this range yet</b><span>Finish tasks, log training, check in after practice, or add a moment.</span></div></section>'}`;
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-lt]'); if (!b) return; const k = b.dataset.lt;
  if (k === 'r') { ltR = Number(b.dataset.n); return refresh(); } if (k === 'f') { ltF = b.dataset.k; return refresh(); }
  if (k === 'add') { const v = document.getElementById('lt-in')?.value.trim(); if (!v) return; const M = mmDoc(); M.list = [...(M.list || []), { id: uid('mm'), d: todayIso(), t: v, area: 'life' }]; persist('hub-moments'); toast('Added to your timeline'); return refresh(); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'lt-in') document.querySelector('[data-lt="add"]')?.click(); });
// ---------- 9. Activity: Everything tab ----------
let acAll = false;
function acEverything() {
  const out = [], A = doc('aos-directors') || {}, push = (at, ic, t, s) => { const ms = typeof at === 'number' ? at : Date.parse(at); if (ms) out.push({ ms, ic, t, s }); };
  for (const x of acDoc().items || []) push(x.at, '🔔', x.title, x.src);
  for (const a of A.autoLog || []) push(a.at, '🧠', `Director review: ${[a.added?.length ? `${a.added.length} new` : '', ...(a.auto || [])].filter(Boolean).join(' · ') || 'nothing new'}`, (A.directors || []).find((d) => d.id === a.dir)?.name || 'JARVIS');
  for (const r of A.recs || []) for (const h of r.hist || []) push(h.at, '✦', `${h.s}: ${r.title}`, h.by);
  for (const l of doc('hub-planner')?.log || []) push(l.at, '🗓️', l.changes.slice(0, 2).join('; '), l.kind === 'replan' ? 'Replan' : 'Auto-schedule');
  for (const x of doc('hub-capture')?.items || []) { push(x.at, '📥', `Captured: ${x.title || x.text}`, 'Inbox'); if (x.out) push(x.out.at, '📤', `Filed: ${x.title || x.text}`, x.out.label); }
  for (const p of pjDoc().list || []) for (const l of p.log || []) push(l.at, '📁', `${p.name}: ${l.text}`, l.by);
  const S = doc('hub-shutdown'); if (S?.at) push(S.at, '🌙', 'Night shutdown done', S.date);
  return out.sort((a, b) => b.ms - a.ms).slice(0, 150);
}
{ const _a = HUB.activity; HUB.activity = (el) => { if (!acAll) { _a(el); hubSafe(() => el.querySelector('.tk-views')?.insertAdjacentHTML('beforeend', '<button type="button" data-acall="1">Everything</button>')); return; }
  const E = acEverything(); el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">☀️ TODAY</p><h1>Activity</h1><p class="hub-sum">Everything the Hub, your directors and you did, newest first. Real events only.</p></section>
    <div class="tk-top"><nav class="tk-views"><button type="button" data-acall="0">Needs you</button><button type="button" class="on">Everything</button></nav></div>
    <section class="card">${E.length ? `<ul class="hx-al">${E.map((x) => `<li><span class="hx-ai2">${x.ic}</span><div><b>${esc(x.t)}</b><small>${esc(x.s || '')} · ${hxAgo(x.ms)}</small></div></li>`).join('')}</ul>` : '<p class="small muted">Nothing yet.</p>'}</section>`; }; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-acall]'); if (b) { acAll = b.dataset.acall === '1'; refresh(); } const f = e.target.closest('[data-acf]'); if (f) acAll = false; }, true);
// ---------- routing ----------
SUBS.hub.push(['decide', 'Decisions'], ['lifeline', 'Life Timeline']);
hubSafe(() => { H3_I.decide = '<path d="M12 3v18M5 7h14M7 7l-3 6a3 3 0 0 0 6 0zM17 7l-3 6a3 3 0 0 0 6 0z"/>'; H3_I.lifeline = '<path d="M4 12h16"/><circle cx="7" cy="12" r="2"/><circle cx="13" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>';
  const P = NV_SEC.find((s) => s[0] === 'plan'); if (P && !P[3].includes('decide')) P[3].push('decide'); const I = NV_SEC.find((s) => s[0] === 'insights'); if (I && !I[3].includes('lifeline')) I[3].splice(1, 0, 'lifeline'); });
