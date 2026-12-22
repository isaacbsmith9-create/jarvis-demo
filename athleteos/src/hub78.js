// (merged from a parallel session: originally published as hub77.js)
// ===== Second Brain + 365 (Year in Review) =====
// Two applications registered in the Hub's own app registry (HubApps). They reuse the Hub's db docs, shell, nav and AI helper.
// Second Brain owns doc hub-brain { items }. 365 owns doc hub-365 { journal, reports }. Neither deletes or migrates any existing Hub data.
// 365 statistics are computed only from data that exists: journal entries, training/shot/sleep/food logs, check-ins, games, Second Brain entries.
(function () { try {
  const SAFE = (f, d) => hubSafe(f, d);
  const E = (s) => esc(s);
  const pad2 = (n) => String(n).padStart(2, '0');
  const isoOf = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const fmtMs = (ms) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  const fmtIsoLong = (s) => new Date(s + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const aiOn = () => SAFE(() => !!ai, false);
  const askText = async (prompt) => { const r = await askAI(prompt, false); return String(r && r.text != null ? r.text : r || '').replace(/[*#`]/g, '').trim(); };

  // ---------- styles (scoped, uses the Hub's own tokens) ----------
  if (!document.getElementById('x77-css')) {
    const st = document.createElement('style'); st.id = 'x77-css';
    st.textContent = `
.x7-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.x7-row>*{min-width:0}
.x7 input[type=text],.x7 input[type=url],.x7 input[type=date],.x7 select,.x7 textarea{width:100%;box-sizing:border-box;padding:9px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);font:inherit}
.x7 textarea{resize:vertical;min-height:84px}
.x7 label.x7-l{display:block;font-size:12px;color:var(--muted);margin:8px 0 3px}
.x7-chip{border:1px solid var(--line);background:transparent;color:var(--fg);border-radius:99px;padding:3px 11px;font-size:12px;cursor:pointer}
.x7-chip.on{background:var(--accent);color:#1b1708;border-color:var(--accent)}
.x7-it{border:1px solid var(--line);border-radius:14px;padding:12px;margin-top:8px;background:var(--surface)}
.x7-it h4{margin:0 0 4px;font-size:15px}
.x7-it p{margin:4px 0;white-space:pre-wrap;word-break:break-word;font-size:13.5px}
.x7-meta{font-size:11.5px;color:var(--muted);display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.x7-tag{font-size:11px;border:1px solid var(--line);border-radius:99px;padding:0 8px}
.x7-bar{display:grid;grid-template-columns:96px 1fr 38px;gap:8px;align-items:center;font-size:12.5px;margin:5px 0}
.x7-bar i{display:block;height:8px;border-radius:99px;background:var(--accent);min-width:2px}
.x7-k{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin-top:6px}
.x7-k div{border:1px solid var(--line);border-radius:12px;padding:9px 10px;background:var(--surface)}
.x7-k b{display:block;font-size:19px;font-variant-numeric:tabular-nums}
.x7-k small{color:var(--muted);font-size:11px}
.x7-hm{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,10px);gap:3px;overflow-x:auto;padding-bottom:6px}
.x7-hm i{width:10px;height:10px;border-radius:2px;background:var(--surface-2)}
.x7-hm i.l1{background:rgba(224,180,76,.28)}.x7-hm i.l2{background:rgba(224,180,76,.52)}.x7-hm i.l3{background:rgba(224,180,76,.78)}.x7-hm i.l4{background:#e0b44c}
.x7-hm i.f{background:transparent}
.x7-mood{display:flex;gap:6px}
.x7-mood button{flex:1;padding:8px 0;border-radius:10px;border:1px solid var(--line);background:transparent;color:var(--fg);cursor:pointer}
.x7-mood button.on{background:var(--accent);color:#1b1708;border-color:var(--accent)}
.x7-tl{border-left:2px solid var(--line);margin:6px 0 0 6px;padding-left:12px}
.x7-tl div{margin:0 0 10px;font-size:13px;position:relative}
.x7-tl div:before{content:"";position:absolute;left:-17px;top:6px;width:7px;height:7px;border-radius:50%;background:var(--accent)}
.x7-tl small{color:var(--muted);display:block;font-size:11px}
.x7-pre{white-space:pre-wrap;font-size:13px;line-height:1.5}
.x7-tbl{width:100%;border-collapse:collapse;font-size:12.5px}
.x7-tbl th,.x7-tbl td{padding:6px 4px;border-bottom:1px solid var(--line);text-align:right;font-variant-numeric:tabular-nums}
.x7-tbl th:first-child,.x7-tbl td:first-child{text-align:left}
.x7-tbl th{color:var(--muted);font-weight:500}
.x7 .x7-note{font-size:12px;color:var(--muted)}
`;
    document.head.appendChild(st);
  }

  // =====================================================================
  // SECOND BRAIN
  // =====================================================================
  const sbDoc = () => doc('hub-brain') || (cache['hub-brain'] = { v: 1, items: [] });
  const SB_TYPES = { note: 'Note', idea: 'Idea', lesson: 'Lesson', decision: 'Decision', quote: 'Quote', link: 'Link', reference: 'Reference' };
  const SB_MODS = { life: ['Life OS', 'today'], projects: ['Projects', 'projects'], goals: ['Goals', 'goals'], school: ['School', 'frstudent'], basketball: ['Basketball', 'shoot'], recovery: ['Recovery', 'recov'], workouts: ['Workouts', 'workouts'], nutrition: ['Fuel', 'fuel'], directors: ['Directors', 'directors'], jarvis: ['JARVIS', 'aicoach'], mind: ['Mind', 'mindos'], money: ['Money', 'money'] };
  const SB = { q: '', type: '', tag: '', arch: false, edit: null, del: null, ask: null, askQ: '', busy: false, io: '', ioText: '' };
  const sbItems = () => sbDoc().items;
  const sbSave = () => persist('hub-brain');
  const STOP = new Set('the and for with that this from have what when where which about into your you are was were how why who can not but all any our out has had been they them then than also just does did will would should could there their its his her she him'.split(' '));
  const tok = (s) => (String(s || '').toLowerCase().match(/[a-z0-9']{3,}/g) || []).filter((w) => !STOP.has(w));
  const sbScore = (it, qt) => { const T = (it.title || '').toLowerCase(), B = (it.body || '').toLowerCase(), G = (it.tags || []).join(' ').toLowerCase(), U = (it.url || '').toLowerCase(); let s = 0;
    for (const w of qt) { if (T.includes(w)) s += 4; if (G.includes(w)) s += 3; s += Math.min(B.split(w).length - 1, 5); if (U.includes(w)) s += 1; } return s; };
  const sbParseTags = (s) => [...new Set(String(s || '').split(/[,#\n]/).map((x) => x.trim().toLowerCase().replace(/\s+/g, '-')).filter(Boolean))].slice(0, 12);
  const sbMatches = (q, pool) => { const qt = tok(q); if (!qt.length) return []; return pool.map((it) => ({ it, s: sbScore(it, qt) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || (b.it.updated || 0) - (a.it.updated || 0)); };
  const val = (id) => (document.getElementById(id) || {}).value || '';

  function sbForm(it, pre) { const T = it || {}; const P = pre;
    return `<label class="x7-l">Type</label><select id="${P}-ty">${Object.entries(SB_TYPES).map(([k, l]) => `<option value="${k}" ${(T.type || 'note') === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <label class="x7-l">Title</label><input type="text" id="${P}-t" maxlength="140" value="${E(T.title || '')}" placeholder="What is this?">
      <label class="x7-l">Details</label><textarea id="${P}-b" maxlength="6000" placeholder="Write it down. Plain text is fine.">${E(T.body || '')}</textarea>
      <label class="x7-l">Tags (comma separated)</label><input type="text" id="${P}-g" maxlength="160" value="${E((T.tags || []).join(', '))}" placeholder="e.g. shooting, recruiting">
      <div class="x7-row"><div style="flex:1;min-width:140px"><label class="x7-l">Link to a Hub module</label><select id="${P}-m"><option value="">None</option>${Object.entries(SB_MODS).map(([k, v]) => `<option value="${k}" ${T.module === k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></div>
      <div style="flex:1;min-width:140px"><label class="x7-l">URL (optional)</label><input type="url" id="${P}-u" maxlength="500" value="${E(T.url || '')}" placeholder="https://"></div></div>`; }
  function sbRead(P) { return { type: val(P + '-ty') || 'note', title: val(P + '-t').trim(), body: val(P + '-b').trim(), tags: sbParseTags(val(P + '-g')), module: val(P + '-m') || '', url: val(P + '-u').trim() }; }
  function sbCard(it) {
    if (SB.edit === it.id) return `<div class="x7-it">${sbForm(it, 'sbe')}<div class="x7-row"><button type="button" class="btn sm" data-sb="upd" data-id="${it.id}">Save changes</button><button type="button" class="btn sm ghost" data-sb="cancel">Cancel</button></div></div>`;
    const m = SB_MODS[it.module];
    return `<div class="x7-it"><div class="x7-meta"><span class="x7-tag">${E(SB_TYPES[it.type] || 'Note')}</span><span>${fmtMs(it.created)}</span>${it.pinned ? '<span>★ pinned</span>' : ''}${it.archived ? '<span>archived</span>' : ''}${it.source ? `<span>from ${E(it.source)}</span>` : ''}</div>
      <h4>${E(it.title || '(untitled)')}</h4>${it.body ? `<p>${E(it.body.length > 420 ? it.body.slice(0, 420) + '…' : it.body)}</p>` : ''}${it.url ? `<p class="small"><a href="${E(/^https?:\/\//i.test(it.url) ? it.url : '#')}" target="_blank" rel="noopener noreferrer">${E(it.url.slice(0, 70))}</a></p>` : ''}
      <div class="x7-meta">${(it.tags || []).map((g) => `<button type="button" class="x7-chip" data-sb="ftag" data-v="${E(g)}">#${E(g)}</button>`).join('')}</div>
      <div class="x7-row"><button type="button" class="btn sm ghost" data-sb="edit" data-id="${it.id}">Edit</button><button type="button" class="btn sm ghost" data-sb="pin" data-id="${it.id}">${it.pinned ? 'Unpin' : 'Pin'}</button><button type="button" class="btn sm ghost" data-sb="arch" data-id="${it.id}">${it.archived ? 'Restore' : 'Archive'}</button>
      <button type="button" class="btn sm ghost" data-sb="del" data-id="${it.id}">${SB.del === it.id ? 'Tap again to delete' : 'Delete'}</button>${m ? `<button type="button" class="btn sm" data-h3go="${m[1]}">Open ${E(m[0])}</button>` : ''}</div></div>`; }
  function sbFiltered() { let L = sbItems().filter((x) => SB.arch ? x.archived : !x.archived);
    if (SB.type) L = L.filter((x) => x.type === SB.type); if (SB.tag) L = L.filter((x) => (x.tags || []).includes(SB.tag));
    if (SB.q.trim()) return sbMatches(SB.q, L).map((x) => x.it);
    return L.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.updated || 0) - (a.updated || 0)); }
  const sbListHtml = () => { const L = sbFiltered(); return L.length ? L.slice(0, 150).map(sbCard).join('') + (L.length > 150 ? `<p class="x7-note">Showing 150 of ${L.length}. Narrow with search or filters.</p>` : '') : `<p class="small muted">${sbItems().length ? 'Nothing matches these filters.' : 'Nothing saved yet. Capture your first entry on the Capture page.'}</p>`; };
  const sbLearnings = () => { const D = SAFE(() => rfDoc().days, {}) || {}; return Object.keys(D).filter((d) => D[d] && D[d].learn && String(D[d].learn).trim() && !sbItems().some((x) => x.srcKey === 'chk:' + d)); };

  SUBS.hub.push(['brain', 'Capture']); SUBS.hub.push(['blib', 'Library']); SUBS.hub.push(['bask', 'Ask']); SUBS.hub.push(['bstat', 'Analytics']);
  H3_I.brain = APIC.checkin || APIC.today; H3_I.blib = APIC.review || APIC.today; H3_I.bask = APIC.today; H3_I.bstat = APIC.review || APIC.today;

  HUB.brain = (el) => { const items = sbItems().filter((x) => !x.archived), recent = [...items].sort((a, b) => b.created - a.created).slice(0, 5), pend = sbLearnings();
    el.innerHTML = `<div class="x7"><section class="card"><div class="hc-h"><h3>Capture</h3><span class="small muted">${items.length} saved</span></div>${sbForm(null, 'sbn')}<div class="x7-row"><button type="button" class="btn" data-sb="save">Save to Second Brain</button></div></section>
      ${pend.length ? `<section class="card"><div class="hc-h"><h3>From your nightly check-ins</h3></div><p class="small">${pend.length} “what did you learn?” answer${pend.length === 1 ? '' : 's'} from Check-in ${pend.length === 1 ? 'is' : 'are'} not in your Second Brain yet.</p><button type="button" class="btn sm" data-sb="learn">Import ${pend.length} as Lesson entries</button></section>` : ''}
      <section class="card"><div class="hc-h"><h3>Recent</h3><button type="button" class="linkish" data-h3go="blib">Library</button></div>${recent.length ? recent.map(sbCard).join('') : '<p class="small muted">Nothing yet.</p>'}</section></div>`; };

  HUB.blib = (el) => { const tags = {}; sbItems().filter((x) => !x.archived).forEach((x) => (x.tags || []).forEach((g) => { tags[g] = (tags[g] || 0) + 1; })); const top = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 14);
    el.innerHTML = `<div class="x7"><section class="card"><input type="text" id="sb-q" placeholder="Search titles, details, tags…" value="${E(SB.q)}" autocomplete="off">
      <div class="x7-row"><button type="button" class="x7-chip ${!SB.type ? 'on' : ''}" data-sb="ftype" data-v="">All</button>${Object.entries(SB_TYPES).map(([k, l]) => `<button type="button" class="x7-chip ${SB.type === k ? 'on' : ''}" data-sb="ftype" data-v="${k}">${l}</button>`).join('')}</div>
      ${top.length ? `<div class="x7-row">${top.map(([g, n]) => `<button type="button" class="x7-chip ${SB.tag === g ? 'on' : ''}" data-sb="ftag" data-v="${E(g)}">#${E(g)} ${n}</button>`).join('')}${SB.tag ? '<button type="button" class="x7-chip" data-sb="ftag" data-v="">clear tag</button>' : ''}</div>` : ''}
      <div class="x7-row"><button type="button" class="x7-chip ${SB.arch ? 'on' : ''}" data-sb="farch">${SB.arch ? 'Showing archived' : 'Show archived'}</button></div></section>
      <div id="sb-list">${sbListHtml()}</div></div>`; };

  function sbAskRule(q, hits) { if (!hits.length) return `No saved entries match “${q}”. Nothing was made up. Try different words, or capture what you know first.`;
    return `Rule-based answer (no AI): ${hits.length} saved entr${hits.length === 1 ? 'y matches' : 'ies match'} “${q}”. Best match: “${hits[0].it.title || 'untitled'}”${hits[0].it.body ? ' — ' + hits[0].it.body.replace(/\s+/g, ' ').slice(0, 220) : ''}`; }
  HUB.bask = (el) => { const A = SB.ask;
    el.innerHTML = `<div class="x7"><section class="card"><div class="hc-h"><h3>Ask your Second Brain</h3><span class="small muted">${aiOn() ? 'AI on' : 'AI off · rule-based'}</span></div>
      <p class="small muted">Answers come only from entries you saved. If nothing matches, it says so.</p>
      <input type="text" id="sb-askq" maxlength="300" placeholder="e.g. What did I decide about my shooting routine?" value="${E(SB.askQ)}" autocomplete="off">
      <div class="x7-row"><button type="button" class="btn" data-sb="ask" ${SB.busy ? 'disabled' : ''}>${SB.busy ? 'Thinking…' : 'Ask'}</button></div></section>
      ${A ? `<section class="card"><div class="hc-h"><h3>Answer</h3><span class="small muted">${E(A.mode)}</span></div><p class="x7-pre">${E(A.text)}</p>${A.src.length ? `<h3 style="margin-top:12px">Sources</h3>${A.src.map((s, i) => `<div class="x7-it"><div class="x7-meta"><span>[${i + 1}]</span><span class="x7-tag">${E(SB_TYPES[s.it.type] || 'Note')}</span><span>${fmtMs(s.it.created)}</span></div><h4>${E(s.it.title || '(untitled)')}</h4>${s.it.body ? `<p>${E(s.it.body.slice(0, 260))}</p>` : ''}</div>`).join('')}` : ''}</section>` : ''}</div>`; };

  function weeksBack(n) { const out = [], now = new Date(); now.setHours(12, 0, 0, 0); const dow = (now.getDay() + 6) % 7; const mon = new Date(now); mon.setDate(now.getDate() - dow);
    for (let i = n - 1; i >= 0; i--) { const a = new Date(mon); a.setDate(mon.getDate() - i * 7); const b = new Date(a); b.setDate(a.getDate() + 7); out.push([a.getTime(), b.getTime(), isoOf(a)]); } return out; }
  HUB.bstat = (el) => { const all = sbItems(), live = all.filter((x) => !x.archived), by = (f) => { const m = {}; live.forEach((x) => { const k = f(x); if (k) m[k] = (m[k] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const bars = (rows, max) => rows.length ? rows.map(([l, n]) => `<div class="x7-bar"><span>${E(l)}</span><i style="width:${Math.max(2, Math.round(n / max * 100))}%"></i><b>${n}</b></div>`).join('') : '<p class="small muted">No data yet.</p>';
    const types = by((x) => SB_TYPES[x.type]), mods = by((x) => (SB_MODS[x.module] || [])[0]), tags = []; const tg = {}; live.forEach((x) => (x.tags || []).forEach((g) => { tg[g] = (tg[g] || 0) + 1; })); Object.entries(tg).sort((a, b) => b[1] - a[1]).slice(0, 8).forEach((r) => tags.push(['#' + r[0], r[1]]));
    const W = weeksBack(8).map(([a, b, l]) => [l.slice(5), all.filter((x) => x.created >= a && x.created < b).length]), wmax = Math.max(1, ...W.map((x) => x[1])), stale = live.filter((x) => Date.now() - (x.updated || x.created) > 30 * 864e5).length, untagged = live.filter((x) => !(x.tags || []).length).length;
    const hubCtx = [['Open tasks', SAFE(() => tkAll().filter((x) => !x.done).length, null)], ['Games logged', SAFE(() => (doc('aos-games')?.games || []).length, null)], ['Nightly check-ins', SAFE(() => Object.keys(rfDoc().days).length, null)]].filter((x) => x[1] != null);
    el.innerHTML = `<div class="x7"><section class="card"><h3>Overview</h3><div class="x7-k"><div><b>${live.length}</b><small>entries</small></div><div><b>${all.length - live.length}</b><small>archived</small></div><div><b>${live.filter((x) => x.pinned).length}</b><small>pinned</small></div><div><b>${untagged}</b><small>untagged</small></div><div><b>${stale}</b><small>untouched 30+ days</small></div></div></section>
      <section class="card"><h3>By type</h3>${bars(types, Math.max(1, ...types.map((x) => x[1])))}</section><section class="card"><h3>By Hub module</h3>${bars(mods, Math.max(1, ...mods.map((x) => x[1])))}</section>
      <section class="card"><h3>Top tags</h3>${bars(tags, Math.max(1, ...tags.map((x) => x[1])))}</section>
      <section class="card"><h3>Captured per week (last 8)</h3>${bars(W, wmax)}</section>
      ${hubCtx.length ? `<section class="card"><h3>Connected Hub data</h3><div class="x7-k">${hubCtx.map(([l, n]) => `<div><b>${n}</b><small>${E(l)}</small></div>`).join('')}</div><p class="x7-note">Read live from the Hub. Only check-in answers can be imported into Second Brain.</p></section>` : ''}
      <section class="card"><h3>Backup</h3><div class="x7-row"><button type="button" class="btn sm" data-sb="export">Export JSON</button><button type="button" class="btn sm ghost" data-sb="import">Import JSON</button></div>
        ${SB.io === 'export' ? `<textarea id="sb-io" readonly rows="8">${E(JSON.stringify({ app: 'hub-second-brain', v: 1, items: all }, null, 2))}</textarea><div class="x7-row"><button type="button" class="btn sm" data-sb="copy">Copy</button><button type="button" class="btn sm ghost" data-sb="dl">Download file</button></div>` : ''}
        ${SB.io === 'import' ? `<input type="file" id="sb-file" accept=".json,application/json,text/plain"><textarea id="sb-io" rows="8" placeholder="Paste exported JSON here"></textarea><div class="x7-row"><button type="button" class="btn sm" data-sb="doimport">Import (merges, never overwrites)</button></div>` : ''}</section></div>`; };

  async function sbDoAsk() { const q = val('sb-askq').trim(); SB.askQ = q; if (!q) { toast('Type a question first'); return; }
    const hits = sbMatches(q, sbItems().filter((x) => !x.archived)).slice(0, 8);
    if (!hits.length) { SB.ask = { mode: 'No matching entries', text: sbAskRule(q, hits), src: [] }; refresh(); return; }
    if (!aiOn()) { SB.ask = { mode: 'Rule-based (AI not available)', text: sbAskRule(q, hits), src: hits }; refresh(); return; }
    SB.busy = true; refresh();
    try { const ctx = hits.map((h, i) => `[${i + 1}] (${SB_TYPES[h.it.type] || 'Note'}, ${fmtMs(h.it.created)}) ${h.it.title || ''}\n${(h.it.body || '').slice(0, 700)}`).join('\n\n');
      const t = await askText(`Answer the question using ONLY the saved entries below. Cite entries like [1]. If they do not contain the answer, say exactly what is missing. Do not invent facts. Keep it under 120 words.\n\nQUESTION: ${q}\n\nENTRIES:\n${ctx}`);
      SB.ask = { mode: 'AI answer, grounded in your entries', text: t || sbAskRule(q, hits), src: hits };
    } catch (e) { SB.ask = { mode: 'AI failed, showing rule-based result', text: sbAskRule(q, hits), src: hits }; }
    SB.busy = false; refresh(); }

  document.addEventListener('input', (e) => { if (e.target && e.target.id === 'sb-q') { SB.q = e.target.value; const L = document.getElementById('sb-list'); if (L) L.innerHTML = sbListHtml(); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target && e.target.id === 'sb-askq') { e.preventDefault(); sbDoAsk(); } });
  document.addEventListener('change', (e) => { const f = e.target; if (!f || f.id !== 'sb-file' || !f.files || !f.files[0]) return; const r = new FileReader(); r.onload = () => { const ta = document.getElementById('sb-io'); if (ta) ta.value = String(r.result); }; r.readAsText(f.files[0]); });
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-sb]'); if (!b) return; const a = b.dataset.sb, id = b.dataset.id, D = sbDoc(), it = id ? D.items.find((x) => x.id === id) : null;
    if (a === 'save') { const v = sbRead('sbn'); if (!v.title && !v.body) { toast('Add a title or some details'); return; }
      if (!v.title) v.title = v.body.slice(0, 60);
      if (D.items.some((x) => !x.archived && ((v.url && x.url === v.url) || (x.type === v.type && x.title.toLowerCase() === v.title.toLowerCase())))) { toast('Already saved (same URL or title)'); return; }
      D.items.unshift({ id: uid('sb'), ...v, created: Date.now(), updated: Date.now(), pinned: false, archived: false }); sbSave(); toast('Saved to Second Brain'); refresh(); }
    else if (a === 'edit') { SB.edit = id; SB.del = null; refresh(); } else if (a === 'cancel') { SB.edit = null; refresh(); }
    else if (a === 'upd' && it) { const v = sbRead('sbe'); if (!v.title && !v.body) { toast('Add a title or some details'); return; } Object.assign(it, v, { updated: Date.now() }); if (!it.title) it.title = it.body.slice(0, 60); SB.edit = null; sbSave(); toast('Updated'); refresh(); }
    else if (a === 'pin' && it) { it.pinned = !it.pinned; it.updated = Date.now(); sbSave(); refresh(); } else if (a === 'arch' && it) { it.archived = !it.archived; it.updated = Date.now(); sbSave(); refresh(); }
    else if (a === 'del' && it) { if (SB.del === id) { D.items = D.items.filter((x) => x.id !== id); SB.del = null; sbSave(); toast('Deleted'); } else SB.del = id; refresh(); }
    else if (a === 'ftype') { SB.type = b.dataset.v || ''; refresh(); } else if (a === 'ftag') { SB.tag = SB.tag === b.dataset.v ? '' : (b.dataset.v || ''); refresh(); } else if (a === 'farch') { SB.arch = !SB.arch; refresh(); }
    else if (a === 'ask') sbDoAsk();
    else if (a === 'learn') { const days = sbLearnings(), R = SAFE(() => rfDoc().days, {}); days.forEach((d) => { const t = new Date(d + 'T12:00:00').getTime(); D.items.unshift({ id: uid('sb'), type: 'lesson', title: 'Learned · ' + d, body: String(R[d].learn).trim(), tags: ['check-in'], module: 'life', url: '', created: t, updated: t, pinned: false, archived: false, source: 'Check-in', srcKey: 'chk:' + d }); }); sbSave(); toast(`Imported ${days.length} lesson${days.length === 1 ? '' : 's'}`); refresh(); }
    else if (a === 'export') { SB.io = SB.io === 'export' ? '' : 'export'; refresh(); } else if (a === 'import') { SB.io = SB.io === 'import' ? '' : 'import'; refresh(); }
    else if (a === 'copy') { const ta = document.getElementById('sb-io'); if (ta) { ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => toast('Copied'), () => { document.execCommand('copy'); toast('Copied'); }); } catch (x) { try { document.execCommand('copy'); toast('Copied'); } catch (y) { toast('Select the text and copy it'); } } } }
    else if (a === 'dl') { const ta = document.getElementById('sb-io'); if (ta && window.claude && claude.use) claude.use('downloads').then((d) => d.save({ filename: 'second-brain.json', data: new Blob([ta.value], { type: 'application/json' }) })).then(() => toast('Downloaded')).catch(() => toast('Download unavailable. Use Copy.')); }
    else if (a === 'doimport') { let o; try { o = JSON.parse(val('sb-io')); } catch (x) { toast('That is not valid JSON'); return; } const L = Array.isArray(o) ? o : o && o.items; if (!Array.isArray(L)) { toast('No entries found in that JSON'); return; }
      let n = 0; for (const r of L) { if (!r || typeof r !== 'object' || !(r.title || r.body)) continue; if (D.items.some((x) => x.id === r.id)) continue; D.items.push({ id: r.id || uid('sb'), type: SB_TYPES[r.type] ? r.type : 'note', title: String(r.title || '').slice(0, 140), body: String(r.body || '').slice(0, 6000), tags: Array.isArray(r.tags) ? r.tags.map(String).slice(0, 12) : [], module: SB_MODS[r.module] ? r.module : '', url: String(r.url || '').slice(0, 500), created: +r.created || Date.now(), updated: +r.updated || Date.now(), pinned: !!r.pinned, archived: !!r.archived, source: r.source || '', srcKey: r.srcKey || '' }); n++; }
      sbSave(); SB.io = ''; toast(`Imported ${n} entr${n === 1 ? 'y' : 'ies'}`); refresh(); } });

  HubApps.register({ id: 'brain', name: 'Second Brain', icon: 'brain', color: '#a8a4d6', home: 'brain', version: '1.0', tabs: ['brain', 'blib', 'bask', 'bstat'], pages: ['brain', 'blib', 'bask', 'bstat'], owns: ['hub-brain'], reads: ['rf-*', 'hub-reflect', 'aos-games', 'gp-core'], directors: [DIR.coord, DIR.mind], events: [],
    desc: 'Capture notes, ideas, lessons and decisions. Search them, ask questions grounded in what you saved, and link entries to Hub modules.' });
  Object.assign(HAPP_LBL, { brain: 'Capture', blib: 'Library', bask: 'Ask', bstat: 'Analytics' });

  // =====================================================================
  // 365 · YEAR IN REVIEW
  // =====================================================================
  const yDoc = () => doc('hub-365') || (cache['hub-365'] = { v: 1, journal: {}, reports: {} });
  const ySave = () => persist('hub-365');
  const Y = { year: new Date().getFullYear(), month: new Date().getMonth(), date: null, mood: null, tl: '', tlN: 120, rep: null, repBusy: false, io: '' };
  const TODAY = () => isoOf(new Date());
  let YC = new Map();
  function yDay(t) { if (YC.has(t)) return YC.get(t);
    const d = SAFE(() => dayDoc(t), null) || {}, ex = Array.isArray(d.exercise) ? d.exercise : [], J = yDoc().journal[t] || null;
    const o = { t, j: J, mk: SAFE(() => +mkDay(t) || 0, 0), exMin: ex.reduce((a, x) => a + (+x.mins || 0), 0), exN: ex.length, sl: SAFE(() => { const v = rb_slOf(t); return typeof v === 'number' && v > 0 ? v : null; }, null),
      kcal: SAFE(() => Math.round(totalsOf(t).calories) || 0, 0), water: +d.water || 0, ci: SAFE(() => rfDoc().days[t], null) || null };
    o.games = (SAFE(() => doc('aos-games').games, []) || []).filter((g) => g.date === t); o.brain = sbItems().filter((x) => isoOf(new Date(x.created)) === t);
    o.score = (o.j ? 1 : 0) + (o.mk > 0 ? 1 : 0) + (o.exMin > 0 ? 1 : 0) + (o.sl != null ? 1 : 0) + (o.kcal > 0 ? 1 : 0) + (o.ci ? 1 : 0) + (o.games.length ? 1 : 0) + (o.brain.length ? 1 : 0);
    YC.set(t, o); return o; }
  function yDates(a, b) { const out = [], cap = TODAY(), d = new Date(a + 'T12:00:00'), e = b < cap ? b : cap; while (isoOf(d) <= e) { out.push(isoOf(d)); d.setDate(d.getDate() + 1); } return out; }
  function yAgg(a, b) { const ds = yDates(a, b), days = ds.map(yDay), R = { n: ds.length, logged: 0, jDays: 0, moodN: 0, moodSum: 0, mk: 0, exMin: 0, exDays: 0, games: [], slN: 0, slSum: 0, kcalDays: 0, ciN: 0, brainN: 0, best: null, hl: [], streak: 0, cur: 0 };
    let run = 0; days.forEach((x) => { if (x.score > 0) R.logged++; if (x.j) { R.jDays++; run++; R.streak = Math.max(R.streak, run); if (x.j.mood) { R.moodN++; R.moodSum += x.j.mood; } if (x.j.hl) R.hl.push([x.t, x.j.hl]); } else run = 0;
      R.mk += x.mk; R.exMin += x.exMin; if (x.exMin > 0) R.exDays++; if (x.sl != null) { R.slN++; R.slSum += x.sl; } if (x.kcal > 0) R.kcalDays++; if (x.ci) R.ciN++; R.games.push(...x.games); R.brainN += x.brain.length; if (x.score > 0 && (!R.best || x.score > R.best.score)) R.best = x; });
    let c = 0; for (let i = days.length - 1; i >= 0; i--) { if (days[i].j) c++; else if (i === days.length - 1 && days[i].t === TODAY()) continue; else break; } R.cur = c; return R; }
  const avgOf = (s, n, dp = 1) => n ? (s / n).toFixed(dp) : null;
  const yearsWithData = () => { const S = new Set([new Date().getFullYear()]); Object.keys(yDoc().journal).forEach((d) => S.add(+d.slice(0, 4))); sbItems().forEach((x) => S.add(new Date(x.created).getFullYear())); (SAFE(() => doc('aos-games').games, []) || []).forEach((g) => g.date && S.add(+g.date.slice(0, 4))); Object.keys(yDoc().reports).forEach((k) => { if (/^\d{4}$/.test(k)) S.add(+k); }); return [...S].filter((y) => y > 1999 && y <= new Date().getFullYear()).sort((a, b) => b - a); };
  const yEnd = (y) => (y === new Date().getFullYear() ? TODAY() : y + '-12-31');
  const yPick = () => { const ys = yearsWithData(); return `<div class="x7-row">${ys.map((y) => `<button type="button" class="x7-chip ${Y.year === y ? 'on' : ''}" data-y="year" data-v="${y}">${y}</button>`).join('')}</div>`; };
  const stat = (v, l) => `<div><b>${v}</b><small>${E(l)}</small></div>`;
  const dash = (v, none = '—') => (v == null ? none : v);

  SUBS.hub.push(['y365', '365']); SUBS.hub.push(['y365j', 'Journal']); SUBS.hub.push(['y365s', 'Life stats']); SUBS.hub.push(['y365t', 'Timeline']); SUBS.hub.push(['y365r', 'Reports']);
  H3_I.y365 = APIC.review || APIC.today; H3_I.y365j = APIC.checkin || APIC.today; H3_I.y365s = APIC.review || APIC.today; H3_I.y365t = APIC.today; H3_I.y365r = APIC.review || APIC.today;

  HUB.y365 = (el) => { YC = new Map(); const y = Y.year, now = new Date(), cur = y === now.getFullYear(), A = yAgg(y + '-01-01', yEnd(y)), total = (new Date(y, 11, 31) - new Date(y, 0, 0)) / 864e5, doy = cur ? Math.round((now - new Date(y, 0, 0)) / 864e5) : total;
    const first = new Date(y, 0, 1), lead = (first.getDay() + 6) % 7, cells = []; for (let i = 0; i < lead; i++) cells.push('<i class="f"></i>');
    for (let i = 0; i < total; i++) { const d = new Date(y, 0, 1 + i), t = isoOf(d); if (t > TODAY()) { cells.push('<i class="f"></i>'); continue; } const o = yDay(t); cells.push(`<i class="${o.score ? 'l' + Math.min(4, o.score) : ''}" title="${t}: ${o.score} thing${o.score === 1 ? '' : 's'} logged"></i>`); }
    const otd = []; const md = TODAY().slice(5); Object.keys(yDoc().journal).filter((d) => d.slice(5) === md && d.slice(0, 4) !== String(now.getFullYear())).sort().reverse().forEach((d) => { const j = yDoc().journal[d]; otd.push([d, j.hl || j.text || '']); });
    el.innerHTML = `<div class="x7"><section class="card"><div class="hc-h"><h3>${y} in review</h3><span class="small muted">${cur ? `Day ${doy} of ${total} · ${Math.round(doy / total * 100)}%` : 'Completed year'}</span></div>${yPick()}
      <div class="x7-k">${stat(A.logged, 'days with anything logged')}${stat(A.jDays, 'journal days')}${stat(A.cur, 'journal streak now')}${stat(A.streak, 'longest journal streak')}${stat(A.exMin ? Math.round(A.exMin / 60 * 10) / 10 + ' h' : 0, 'training logged')}${stat(A.mk.toLocaleString(), 'shot makes logged')}${stat(A.games.length, 'games logged')}${stat(dash(avgOf(A.slSum, A.slN)), A.slN ? `avg sleep h (${A.slN} nights)` : 'avg sleep (no data)')}${stat(dash(avgOf(A.moodSum, A.moodN)), A.moodN ? `avg mood /5 (${A.moodN} days)` : 'avg mood (no data)')}</div>
      <p class="x7-note">Every number is counted from what you logged. Days you did not log are not guessed.</p></section>
      <section class="card"><div class="hc-h"><h3>Activity</h3><span class="small muted">darker = more logged that day</span></div><div class="x7-hm">${cells.join('')}</div></section>
      ${otd.length ? `<section class="card"><h3>On this day, earlier years</h3>${otd.map(([d, t]) => `<div class="x7-it"><div class="x7-meta"><span>${fmtIsoLong(d)}</span></div><p>${E(String(t).slice(0, 240))}</p></div>`).join('')}</section>` : ''}
      <section class="card"><div class="hc-h"><h3>Keep going</h3></div><div class="x7-row"><button type="button" class="btn sm" data-h3go="y365j">Write today’s journal</button><button type="button" class="btn sm ghost" data-h3go="y365r">Reports</button><button type="button" class="btn sm ghost" data-h3go="brain">Second Brain</button></div></section></div>`; };

  HUB.y365j = (el) => { YC = new Map(); const t = Y.date || TODAY(), J = yDoc().journal[t] || {}, mood = Y.mood != null ? Y.mood : (J.mood || null), list = Object.keys(yDoc().journal).filter((d) => d.slice(0, 4) === String(Y.year)).sort().reverse();
    el.innerHTML = `<div class="x7"><section class="card"><div class="hc-h"><h3>${t === TODAY() ? 'Today' : 'Entry'} · ${fmtIsoLong(t)}</h3></div>
      <label class="x7-l">Date</label><input type="date" id="y-d" value="${t}" max="${TODAY()}">
      <label class="x7-l">One line you want to remember</label><input type="text" id="y-hl" maxlength="140" value="${E(J.hl || '')}" placeholder="The highlight of the day">
      <label class="x7-l">Journal</label><textarea id="y-tx" maxlength="6000" placeholder="What happened? What did you notice?">${E(J.text || '')}</textarea>
      <label class="x7-l">Mood</label><div class="x7-mood">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="${mood === n ? 'on' : ''}" data-y="mood" data-v="${n}">${n}</button>`).join('')}</div><p class="x7-note">1 = rough, 5 = great. Optional.</p>
      <div class="x7-row"><button type="button" class="btn" data-y="savej">Save entry</button>${yDoc().journal[t] ? '<button type="button" class="btn sm ghost" data-y="delj">Delete entry</button>' : ''}</div></section>
      <section class="card"><div class="hc-h"><h3>${Y.year} entries</h3><span class="small muted">${list.length}</span></div>${yPick()}${list.length ? list.slice(0, 80).map((d) => { const j = yDoc().journal[d]; return `<div class="x7-it"><div class="x7-meta"><span>${fmtIsoLong(d)}</span>${j.mood ? `<span>mood ${j.mood}/5</span>` : ''}<button type="button" class="x7-chip" data-y="open" data-v="${d}">Edit</button></div>${j.hl ? `<h4>${E(j.hl)}</h4>` : ''}${j.text ? `<p>${E(j.text.slice(0, 300))}${j.text.length > 300 ? '…' : ''}</p>` : ''}</div>`; }).join('') : '<p class="small muted">No entries this year yet.</p>'}</section></div>`; };

  HUB.y365s = (el) => { YC = new Map(); const y = Y.year, rows = MONTHS.map((m, i) => { const a = y + '-' + pad2(i + 1) + '-01', last = new Date(y, i + 1, 0).getDate(), b = y + '-' + pad2(i + 1) + '-' + pad2(last); return a > TODAY() ? null : [m.slice(0, 3), yAgg(a, b)]; }).filter(Boolean), A = yAgg(y + '-01-01', yEnd(y));
    const mx = Math.max(1, ...rows.map((r) => r[1].mk)), mt = Math.max(1, ...rows.map((r) => r[1].exMin));
    const bars = (f, max) => rows.map(([m, a]) => `<div class="x7-bar"><span>${m}</span><i style="width:${Math.max(2, Math.round(f(a) / max * 100))}%"></i><b>${f(a)}</b></div>`).join('');
    const pts = A.games.filter((g) => g.pts != null).map((g) => +g.pts), wins = A.games.filter((g) => /^w/i.test(String(g.result || ''))).length;
    el.innerHTML = `<div class="x7"><section class="card"><div class="hc-h"><h3>Life stats · ${y}</h3></div>${yPick()}<div class="x7-k">${stat(A.mk.toLocaleString(), 'shot makes')}${stat(A.exDays, 'days trained')}${stat(Math.round(A.exMin / 60 * 10) / 10 + ' h', 'training time')}${stat(A.games.length, 'games')}${stat(pts.length ? (pts.reduce((a, b) => a + b, 0) / pts.length).toFixed(1) : '—', pts.length ? 'avg pts per game' : 'pts (none logged)')}${stat(A.games.filter((g) => g.result).length ? wins : '—', 'wins recorded')}${stat(dash(avgOf(A.slSum, A.slN)), A.slN ? 'avg sleep h' : 'sleep (no data)')}${stat(A.kcalDays, 'days food logged')}${stat(A.ciN, 'nightly check-ins')}${stat(A.brainN, 'Second Brain entries')}${stat(A.jDays, 'journal days')}</div>
      <p class="x7-note">“—” means nothing was logged for that stat. Totals include only days you logged.</p></section>
      <section class="card"><h3>Shot makes by month</h3>${bars((a) => a.mk, mx)}</section><section class="card"><h3>Training minutes by month</h3>${bars((a) => Math.round(a.exMin), mt)}</section>
      <section class="card"><h3>Month by month</h3><div style="overflow-x:auto"><table class="x7-tbl"><tr><th>Month</th><th>Journal</th><th>Trained</th><th>Makes</th><th>Games</th><th>Sleep</th><th>Mood</th></tr>${rows.map(([m, a]) => `<tr><td>${m}</td><td>${a.jDays}</td><td>${a.exDays}</td><td>${a.mk}</td><td>${a.games.length}</td><td>${dash(avgOf(a.slSum, a.slN))}</td><td>${dash(avgOf(a.moodSum, a.moodN))}</td></tr>`).join('')}</table></div></section></div>`; };

  function yTimeline(y) { const out = [], ds = yDates(y + '-01-01', yEnd(y));
    for (const t of ds) { const o = yDay(t); if (o.j && (o.j.hl || o.j.text)) out.push({ t, k: 'Journal', x: o.j.hl || String(o.j.text).slice(0, 140) });
      o.games.forEach((g) => out.push({ t, k: 'Game', x: `${g.home === 'away' ? '@' : 'vs'} ${g.opp || 'game'}${g.pts != null ? ` · ${g.pts} pts` : ''}${g.result ? ` · ${g.result}` : ''}` }));
      o.brain.forEach((b) => out.push({ t, k: 'Second Brain', x: `${SB_TYPES[b.type] || 'Note'}: ${b.title}` })); if (o.ci && o.ci.learn) out.push({ t, k: 'Check-in', x: 'Learned: ' + String(o.ci.learn).slice(0, 140) }); }
    return out.reverse(); }
  HUB.y365t = (el) => { YC = new Map(); const all = yTimeline(Y.year), kinds = ['Journal', 'Game', 'Second Brain', 'Check-in'], L = (Y.tl ? all.filter((x) => x.k === Y.tl) : all), show = L.slice(0, Y.tlN);
    el.innerHTML = `<div class="x7"><section class="card"><div class="hc-h"><h3>Timeline · ${Y.year}</h3><span class="small muted">${L.length} item${L.length === 1 ? '' : 's'}</span></div>${yPick()}<div class="x7-row"><button type="button" class="x7-chip ${!Y.tl ? 'on' : ''}" data-y="tl" data-v="">All</button>${kinds.map((k) => `<button type="button" class="x7-chip ${Y.tl === k ? 'on' : ''}" data-y="tl" data-v="${k}">${k}</button>`).join('')}</div>
      ${show.length ? `<div class="x7-tl">${show.map((x) => `<div><small>${fmtIsoLong(x.t)} · ${E(x.k)}</small>${E(x.x)}</div>`).join('')}</div>${L.length > show.length ? '<div class="x7-row"><button type="button" class="btn sm ghost" data-y="more">Show more</button></div>' : ''}` : '<p class="small muted">Nothing on the timeline yet for this year. Journal entries, games, Second Brain entries and check-in lessons appear here.</p>'}</section></div>`; };

  function yReportText(label, a, b, A) { const L = [], pts = A.games.filter((g) => g.pts != null).map((g) => +g.pts);
    L.push(`${label}`); L.push(`Logged something on ${A.logged} of ${A.n} days.`);
    L.push(A.jDays ? `Journal: ${A.jDays} entr${A.jDays === 1 ? 'y' : 'ies'}, longest streak ${A.streak} day${A.streak === 1 ? '' : 's'}${A.moodN ? `, average mood ${avgOf(A.moodSum, A.moodN)}/5` : ''}.` : 'Journal: no entries.');
    L.push(A.exMin ? `Training: ${A.exDays} days, ${Math.round(A.exMin / 60 * 10) / 10} hours logged.` : 'Training: none logged.');
    L.push(A.mk ? `Shooting: ${A.mk.toLocaleString()} makes logged.` : 'Shooting: no makes logged.');
    L.push(A.games.length ? `Games: ${A.games.length} logged${pts.length ? `, averaging ${(pts.reduce((x, y) => x + y, 0) / pts.length).toFixed(1)} points` : ''}.` : 'Games: none logged.');
    L.push(A.slN ? `Sleep: average ${avgOf(A.slSum, A.slN)} h over ${A.slN} logged nights.` : 'Sleep: no nights logged.');
    L.push(A.kcalDays ? `Food logged on ${A.kcalDays} days.` : 'Food: none logged.'); if (A.ciN) L.push(`Nightly check-ins: ${A.ciN}.`); if (A.brainN) L.push(`Second Brain: ${A.brainN} new entr${A.brainN === 1 ? 'y' : 'ies'}.`);
    if (A.best) L.push(`Most complete day: ${fmtIsoLong(A.best.t)} (${A.best.score} things logged).`);
    if (A.hl.length) { L.push('Highlights you wrote:'); A.hl.slice(0, 12).forEach(([d, t]) => L.push(`• ${d}: ${t}`)); }
    return L.join('\n'); }
  HUB.y365r = (el) => { YC = new Map(); const y = Y.year, ys = y + '-01-01', last = yEnd(y), mo = Math.min(Y.month, y === new Date().getFullYear() ? new Date().getMonth() : 11), ma = y + '-' + pad2(mo + 1) + '-01', mb = y + '-' + pad2(mo + 1) + '-' + pad2(new Date(y, mo + 1, 0).getDate());
    const kind = Y.rep || 'year', A = kind === 'year' ? yAgg(ys, last) : yAgg(ma, mb), label = kind === 'year' ? `${y} year-end report` : `${MONTHS[mo]} ${y} report`, key = kind === 'year' ? String(y) : `${y}-${pad2(mo + 1)}`, text = yReportText(label, kind === 'year' ? ys : ma, kind === 'year' ? last : mb, A), saved = yDoc().reports[key];
    el.innerHTML = `<div class="x7"><section class="card"><div class="hc-h"><h3>Reports</h3></div>${yPick()}<div class="x7-row"><button type="button" class="x7-chip ${kind === 'year' ? 'on' : ''}" data-y="rep" data-v="year">Year-end</button><button type="button" class="x7-chip ${kind === 'month' ? 'on' : ''}" data-y="rep" data-v="month">Monthly</button></div>
      ${kind === 'month' ? `<div class="x7-row">${MONTHS.map((m, i) => `<button type="button" class="x7-chip ${mo === i ? 'on' : ''}" data-y="month" data-v="${i}">${m.slice(0, 3)}</button>`).join('')}</div>` : ''}</section>
      <section class="card"><div class="hc-h"><h3>${E(label)}</h3><span class="small muted">computed from your logs</span></div><div class="x7-pre">${E(text)}</div>
      <div class="x7-row"><button type="button" class="btn sm" data-y="snap">${saved ? 'Update saved snapshot' : 'Save snapshot'}</button><button type="button" class="btn sm ghost" data-y="copyrep">Copy</button>${aiOn() ? `<button type="button" class="btn sm ghost" data-y="narr" ${Y.repBusy ? 'disabled' : ''}>${Y.repBusy ? 'Writing…' : 'Write AI summary'}</button>` : '<span class="x7-note">AI summary unavailable here. The report above is rule-based.</span>'}</div>
      <textarea id="y-rep" style="position:absolute;left:-9999px;top:0" readonly>${E(text)}</textarea>${saved && saved.ai ? `<h3 style="margin-top:12px">AI summary</h3><p class="x7-pre">${E(saved.ai)}</p><p class="x7-note">Written from the stats above only.</p>` : ''}${saved ? `<p class="x7-note">Snapshot saved ${fmtMs(saved.at)}. Snapshots are kept forever.</p>` : ''}</section>
      <section class="card"><h3>Saved snapshots</h3>${Object.keys(yDoc().reports).sort().reverse().map((k) => `<details class="x7-it"><summary>${E(k)} · saved ${fmtMs(yDoc().reports[k].at)}</summary><div class="x7-pre" style="margin-top:6px">${E(yDoc().reports[k].text)}</div></details>`).join('') || '<p class="small muted">None yet.</p>'}</section>
      <section class="card"><h3>Backup</h3><div class="x7-row"><button type="button" class="btn sm" data-y="export">Export 365 data</button><button type="button" class="btn sm ghost" data-y="import">Import</button></div>
        ${Y.io === 'export' ? `<textarea id="y-io" readonly rows="8">${E(JSON.stringify({ app: 'hub-365', v: 1, journal: yDoc().journal, reports: yDoc().reports }, null, 2))}</textarea><div class="x7-row"><button type="button" class="btn sm" data-y="copyio">Copy</button><button type="button" class="btn sm ghost" data-y="dlio">Download file</button></div>` : ''}
        ${Y.io === 'import' ? `<input type="file" id="y-file" accept=".json,application/json,text/plain"><textarea id="y-io" rows="8" placeholder="Paste exported JSON here"></textarea><div class="x7-row"><button type="button" class="btn sm" data-y="doimport">Import (merges, never overwrites existing days)</button></div>` : ''}</section></div>`; };

  document.addEventListener('change', (e) => { const f = e.target; if (!f) return; if (f.id === 'y-d' && f.value) { Y.date = f.value; Y.mood = null; refresh(); } if (f.id === 'y-file' && f.files && f.files[0]) { const r = new FileReader(); r.onload = () => { const ta = document.getElementById('y-io'); if (ta) ta.value = String(r.result); }; r.readAsText(f.files[0]); } });
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-y]'); if (!b) return; const a = b.dataset.y, v = b.dataset.v, D = yDoc();
    if (a === 'year') { Y.year = +v; Y.tlN = 120; refresh(); } else if (a === 'mood') { Y.mood = +v; const J = document.querySelectorAll('.x7-mood button'); J.forEach((x) => x.classList.toggle('on', x === b)); }
    else if (a === 'open') { Y.date = v; Y.mood = null; refresh(); window.scrollTo && window.scrollTo(0, 0); }
    else if (a === 'savej') { const t = Y.date || TODAY(), hl = val('y-hl').trim(), tx = val('y-tx').trim(), prev = D.journal[t] || {}, mood = Y.mood != null ? Y.mood : prev.mood || null; if (!hl && !tx && !mood) { toast('Write something first'); return; } if (t > TODAY()) { toast('That date is in the future'); return; }
      D.journal[t] = { hl, text: tx, mood, at: Date.now(), created: prev.created || Date.now() }; ySave(); Y.mood = null; toast('Journal saved'); refresh(); }
    else if (a === 'delj') { const t = Y.date || TODAY(); if (b.dataset.armed === '1') { delete D.journal[t]; ySave(); toast('Deleted'); refresh(); } else { b.dataset.armed = '1'; b.textContent = 'Tap again to delete'; } }
    else if (a === 'tl') { Y.tl = v || ''; Y.tlN = 120; refresh(); } else if (a === 'more') { Y.tlN += 120; refresh(); } else if (a === 'rep') { Y.rep = v; refresh(); } else if (a === 'month') { Y.month = +v; refresh(); }
    else if (a === 'copyrep') { const ta = document.getElementById('y-rep'); if (ta) { try { navigator.clipboard.writeText(ta.value).then(() => toast('Copied'), () => toast('Copy failed')); } catch (x) { toast('Copy failed'); } } }
    else if (a === 'snap' || a === 'narr') { const y = Y.year, kind = Y.rep || 'year', mo = Math.min(Y.month, y === new Date().getFullYear() ? new Date().getMonth() : 11), key = kind === 'year' ? String(y) : `${y}-${pad2(mo + 1)}`, ta = document.getElementById('y-rep'); if (!ta) return; const cur = D.reports[key] || {};
      if (a === 'snap') { D.reports[key] = { ...cur, text: ta.value, at: Date.now() }; ySave(); toast('Snapshot saved'); refresh(); }
      else { Y.repBusy = true; refresh(); askText(`Write a warm, honest 4-sentence summary of this period using ONLY the stats below. Do not add facts, numbers or events that are not listed. If something shows no data, say it was not logged.\n\n${ta.value}`).then((t) => { D.reports[key] = { ...cur, text: ta.value, at: Date.now(), ai: t }; ySave(); }).catch(() => toast('AI summary failed')).finally(() => { Y.repBusy = false; refresh(); }); } }
    else if (a === 'export') { Y.io = Y.io === 'export' ? '' : 'export'; refresh(); } else if (a === 'import') { Y.io = Y.io === 'import' ? '' : 'import'; refresh(); }
    else if (a === 'copyio') { const ta = document.getElementById('y-io'); if (ta) { try { navigator.clipboard.writeText(ta.value).then(() => toast('Copied'), () => toast('Copy failed')); } catch (x) { toast('Copy failed'); } } }
    else if (a === 'dlio') { const ta = document.getElementById('y-io'); if (ta && window.claude && claude.use) claude.use('downloads').then((d) => d.save({ filename: 'hub-365.json', data: new Blob([ta.value], { type: 'application/json' }) })).then(() => toast('Downloaded')).catch(() => toast('Download unavailable. Use Copy.')); }
    else if (a === 'doimport') { let o; try { o = JSON.parse(val('y-io')); } catch (x) { toast('That is not valid JSON'); return; } if (!o || typeof o.journal !== 'object') { toast('No journal found in that JSON'); return; } let n = 0;
      for (const [d, j] of Object.entries(o.journal || {})) { if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !j || D.journal[d]) continue; D.journal[d] = { hl: String(j.hl || '').slice(0, 140), text: String(j.text || '').slice(0, 6000), mood: [1, 2, 3, 4, 5].includes(j.mood) ? j.mood : null, at: +j.at || Date.now(), created: +j.created || Date.now() }; n++; }
      for (const [k, r] of Object.entries(o.reports || {})) if (r && r.text && !D.reports[k]) D.reports[k] = { text: String(r.text), at: +r.at || Date.now(), ai: r.ai ? String(r.ai) : undefined };
      ySave(); Y.io = ''; toast(`Imported ${n} journal day${n === 1 ? '' : 's'}`); refresh(); } });

  HubApps.register({ id: 'y365', name: '365', icon: 'y365', color: '#d9a35f', home: 'y365', version: '1.0', tabs: ['y365', 'y365j', 'y365s', 'y365t', 'y365r'], pages: ['y365', 'y365j', 'y365s', 'y365t', 'y365r'], owns: ['hub-365'], reads: ['day-*', 'hub-shots', 'aos-games', 'hub-reflect', 'hub-brain'], directors: [DIR.coord, DIR.life], events: [],
    desc: 'Your year in review: daily journal, life stats, timeline and monthly and year-end reports, all counted from what you actually logged. Past years are kept.' });
  Object.assign(HAPP_LBL, { y365: 'Year', y365j: 'Journal', y365s: 'Life stats', y365t: 'Timeline', y365r: 'Reports' });

  Object.assign(APIC, {
    brain: '<path d="M9 4.5a3 3 0 0 0-3 3v.2A3 3 0 0 0 4.5 10.5a3 3 0 0 0 1 2.2A3 3 0 0 0 7 17.8a3 3 0 0 0 5 1.2V5.5A3 3 0 0 0 9 4.5Z"/><path d="M15 4.5a3 3 0 0 1 3 3v.2a3 3 0 0 1 1.5 2.8 3 3 0 0 1-1 2.2A3 3 0 0 1 17 17.8a3 3 0 0 1-5 1.2"/>',
    y365: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3.5v3M16 3.5v3"/><path d="M8 14.5h3M13 14.5h3M8 17.5h3"/>' });
  hubSyncApps();
} catch (err) { console.error('Second Brain / 365 failed to load', err); } })();
