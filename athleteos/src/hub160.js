// ===== hub160: Personal Command Inbox. Anything goes in; the Inbox sorts it. Routine, clearly understood items are routed
// into the existing systems (tasks, School, Knowledge, Planner) and every routed record is logged and can be undone. Anything
// unclear or major waits for you. Extracted facts are shown as facts; anything else is labelled as an estimate. Rules, not AI.
(function () {
  const IB = 'inbox';
  const ib = () => doc(IB) || (cache[IB] = { items: [] });
  const save = () => persist(IB);
  const stamp = () => new Date().toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const CAT = { task: 'Task', school: 'School assignment', basketball: 'Basketball resource', training: 'Training idea', goal: 'Goal', project: 'Project', reminder: 'Reminder', note: 'Personal note', reference: 'Reference material', clarify: 'Needs clarification' };

  // ---- classify (keyword rules, labelled as rules) ----
  const classify = (raw, kind) => {
    const s = raw.toLowerCase();
    if (kind === 'file' || kind === 'photo') return { cat: 'reference', why: 'Uploaded file: its contents are not read in this build. Only the name and type are kept.' };
    if (/https?:\/\//.test(s)) return { cat: 'reference', why: /youtube|youtu\.be|vimeo|tiktok|instagram/.test(s) ? 'Video link' : 'Website or article link' };
    if (/\b(remind me|reminder)\b/.test(s)) return { cat: 'reminder', why: 'Contains “remind me”' };
    if (/\b(homework|essay|quiz|test|exam|worksheet|assignment|lab report|study guide)\b/.test(s)) return { cat: 'school', why: 'Contains a school word' };
    if (/\b(film|scout|clip|game tape)\b/.test(s)) return { cat: 'basketball', why: 'Basketball film or scouting' };
    if (/\b(drill|dribble|handles|shoot|shooting|finish|workout|lift|conditioning|footwork|defense)\b/.test(s)) return { cat: 'training', why: 'Basketball training word' };
    if (/\b(goal|i want to be|my goal)\b/.test(s)) return { cat: 'goal', why: 'Reads like a goal. A goal needs an area, so it waits for you.' };
    if (/\bproject\b/.test(s)) return { cat: 'project', why: 'Mentions a project. Projects need a plan, so it waits for you.' };
    if (/\b(to ?do|need to|buy|call|email|pay|book|pick up|submit|schedule|send)\b/.test(s)) return { cat: 'task', why: 'Reads like something to do' };
    if (/\?\s*$/.test(s)) return { cat: 'clarify', why: 'A question. Tell me what to do with it.' };
    return { cat: 'note', why: 'No action word found, so it is saved as a note' };
  };

  // ---- extract: facts from the text; estimates labelled as estimates ----
  const extract = (raw, cat) => {
    const s = raw.toLowerCase(), facts = [], estimates = [];
    let title = raw.trim().replace(/^(remind me to|remember to|todo:?|to do:?|note:?)\s*/i, '').replace(/\s+(at|by)\s+\d{1,2}(:\d{2})?\s*(am|pm)\b/i, '').slice(0, 70);
    if (!title) title = 'Untitled';
    let due = null;
    const dm = s.match(/\b(?:due|by)\s+(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b/);
    if (dm) { const want = DAYS.findIndex((d) => d.startsWith(dm[1])); const t = todayIso(); let add = (want - parseIso(t).getDay() + 7) % 7; if (add === 0) add = 7; due = shiftIso(t, add); facts.push(`Deadline: ${DAYS[want]} (from your text, resolved to ${due})`); }
    const iso = s.match(/\b(\d{1,2})\/(\d{1,2})\b/);
    if (!due && iso) { const y = new Date().getFullYear(); due = `${y}-${String(iso[1]).padStart(2, '0')}-${String(iso[2]).padStart(2, '0')}`; facts.push(`Deadline: ${due} (from your text)`); }
    if (!due) facts.push('No deadline given.');
    const mm = s.match(/(\d+)\s*(min|minutes|hr|hour|hours)\b/);
    let mins = null;
    if (mm) { mins = /h/.test(mm[2]) ? +mm[1] * 60 : +mm[1]; facts.push(`Time given: ${mins} min`); }
    const tm = s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/);
    let time = null;
    if (tm) { let h = +tm[1] % 12; if (tm[3] === 'pm') h += 12; time = `${String(h).padStart(2, '0')}:${String(tm[2] || 0).padStart(2, '0')}`; facts.push(`Time given: ${time}`); }
    if (/\b(urgent|asap)\b/.test(s)) facts.push('Priority: high (you wrote urgent)');
    const defMins = { task: 30, school: 60, training: 45, basketball: 45 }[cat];
    if (mins == null && defMins) estimates.push(`Estimated ${defMins} min (rule default for ${CAT[cat] || cat})`);
    const next = { task: 'Add it to Tasks with a due date', school: 'Check it is in School with its due date', training: 'Save it to Knowledge under basketball', reminder: time ? 'Put it on today’s planner' : 'Tell me the time for the reminder', note: 'Saved to Knowledge', reference: 'Saved to Knowledge', goal: 'Choose an area for the goal', project: 'Choose what the project is for', clarify: 'Tell me what to do with it' }[cat] || '';
    return { title, due, mins: mins ?? (defMins || null), time, facts, estimates, next };
  };

  // ---- route: writes into the existing systems, with a duplicate check ----
  const routeItem = (it, auto) => {
    const t = todayIso(), x = it.extracted;
    const cat = it.cat;
    if (cat === 'task') {
      const C = tkCore(); C.tasks = C.tasks || [];
      const dup = C.tasks.find((y) => !y.done && (y.title || '').toLowerCase() === x.title.toLowerCase());
      if (dup) return { ok: false, note: `Already in Tasks as “${dup.title}”. Not added twice.` };
      const id = uid('t'); C.tasks.push({ id, title: x.title, desc: it.raw, u: false, i: true, due: x.due || '', est: x.mins || null, done: false, top: null, created: Date.now(), cat: 'inbox', src: 'inbox', inboxId: it.id });
      persist('gp-core'); return { ok: true, to: 'Tasks', rec: { kind: 'task', id }, note: `Added to Tasks${x.due ? ' due ' + x.due : ' with no deadline'}` };
    }
    if (cat === 'school') {
      const L = doc('life-school') || (cache['life-school'] = { items: [] }); L.items = L.items || [];
      const dup = L.items.find((y) => !y.done && (y.title || '').toLowerCase() === x.title.toLowerCase());
      if (dup) return { ok: false, note: `Already in School as “${dup.title}”.` };
      const id = uid('ls'); L.items.push({ id, title: x.title, due: x.due || '', cls: 'homework', done: false, type: 'assignment', src: 'inbox', inboxId: it.id });
      persist('life-school'); return { ok: true, to: 'School', rec: { kind: 'school', id }, note: `Added to School${x.due ? ' due ' + x.due : ' with no due date'}` };
    }
    if (cat === 'reminder') {
      if (!x.time) return { ok: false, note: 'Needs a time for the reminder. Tell me when.' };
      const P = plan(); P.events = P.events || []; const id = uid('e');
      const end = `${String(+x.time.slice(0, 2) + ((+x.time.slice(3) + 30) >= 60 ? 1 : 0)).padStart(2, '0')}:${String((+x.time.slice(3) + 30) % 60).padStart(2, '0')}`;
      P.events.push({ id, remind: 10, date: x.due || t, start: x.time, end, mins: 30, title: x.title, type: 'personal', notes: it.raw, done: false, src: 'inbox', inboxId: it.id });
      persist('aos-plan'); return { ok: true, to: 'Planner', rec: { kind: 'event', id }, note: `Added to the planner at ${x.time}` };
    }
    if (['training', 'basketball', 'note', 'reference'].includes(cat)) {
      const N = ntDoc(); N.list = N.list || []; const id = uid('kn');
      N.list.unshift({ id, title: x.title, body: it.raw, cat: cat === 'training' || cat === 'basketball' ? 'basketball' : (cat === 'reference' ? 'reference' : 'personal'), tags: cat === 'training' ? ['training'] : [], upd: Date.now(), src: 'inbox', inboxId: it.id });
      persist('hub-notes'); return { ok: true, to: 'Knowledge', rec: { kind: 'note', id }, note: `Saved to Knowledge (${cat === 'reference' ? 'reference' : cat === 'note' ? 'personal' : 'basketball'})` };
    }
    return { ok: false, note: 'Not routed. Choose a place for it.' };
  };
  const undoRoute = (it) => {
    const r = it.routed; if (!r) return;
    if (r.kind === 'task') { const C = tkCore(); C.tasks = (C.tasks || []).filter((y) => y.id !== r.id); persist('gp-core'); }
    if (r.kind === 'school') { const L = doc('life-school'); if (L) { L.items = (L.items || []).filter((y) => y.id !== r.id); persist('life-school'); } }
    if (r.kind === 'event') { const P = plan(); P.events = (P.events || []).filter((y) => y.id !== r.id); persist('aos-plan'); }
    if (r.kind === 'note') { const N = ntDoc(); N.list = (N.list || []).filter((y) => y.id !== r.id); persist('hub-notes'); }
    it.routed = null; it.status = 'unprocessed'; it.history.unshift({ at: stamp(), text: 'Undone: route removed' });
  };
  const logDec = (action, reason, auto, undo) => { const D = doc('decisions') || (cache.decisions = { list: [] }); D.list = [{ id: uid('d'), at: stamp(), action, reason, auto, undoable: !!undo, status: 'done', filter: 'automation', undo: undo || null }, ...(D.list || [])].slice(0, 120); persist('decisions'); };

  // ---- capture and processing ----
  const process = (it, auto) => {
    it.extracted = extract(it.raw, it.cat);
    if (it.kind === 'file' || it.kind === 'photo') it.extracted.facts.unshift(`File: ${it.fileName || 'unnamed'} (${it.fileType || 'unknown type'})`);
    const routine = !['goal', 'project', 'clarify'].includes(it.cat) && (it.cat !== 'reminder' || it.extracted.time);
    if (auto && routine) {
      const r = routeItem(it, true);
      if (r.ok) { it.routed = r.rec; it.status = 'processed'; it.history.unshift({ at: stamp(), text: `Routed to ${r.to}: ${r.note}` }); logDec(`Inbox routed “${it.extracted.title}” to ${r.to}`, `${CAT[it.cat]}: ${it.catWhy}`, true, { type: 'inbox-route', itemId: it.id }); }
      else { it.status = 'clarify'; it.history.unshift({ at: stamp(), text: r.note }); }
    } else { it.status = routine ? 'unprocessed' : 'clarify'; it.history.unshift({ at: stamp(), text: routine ? 'Classified. Not routed yet.' : 'Needs your decision' }); }
  };
  const capture = (raw, kind, extra) => {
    const text = (raw || '').trim(); if (!text && !extra) return null;
    const c = classify(text || (extra && extra.fileName) || '', kind);
    const it = { id: uid('ib'), at: stamp(), raw: text || `(${kind})`, kind, cat: c.cat, catWhy: c.why, status: 'unprocessed', routed: null, archived: false, history: [{ at: stamp(), text: `Captured (${kind})` }], ...(extra || {}) };
    ib().items.unshift(it); process(it, true); save();
    return it;
  };

  // ---- actions on an item ----
  const act = (id, what, arg) => {
    const I = ib().items, it = I.find((x) => x.id === id); if (!it) return;
    if (what === 'route') { const r = routeItem(it, false); if (r.ok) { it.routed = r.rec; it.status = 'processed'; it.history.unshift({ at: stamp(), text: `Routed by you to ${r.to}: ${r.note}` }); logDec(`You routed “${it.extracted.title}” to ${r.to}`, 'You approved it', false, { type: 'inbox-route', itemId: it.id }); } else { it.history.unshift({ at: stamp(), text: r.note }); } }
    if (what === 'as') { it.cat = arg; it.catWhy = 'You chose this'; it.history.unshift({ at: stamp(), text: `Category set to ${CAT[arg]}` }); it.extracted = extract(it.raw, arg); it.status = 'unprocessed'; }
    if (what === 'reprocess') { if (it.routed) { it.history.unshift({ at: stamp(), text: 'Reprocess skipped: already routed (no duplicate made)' }); } else { const c = classify(it.raw, it.kind); it.cat = c.cat; it.catWhy = c.why; process(it, false); it.history.unshift({ at: stamp(), text: 'Reprocessed' }); } }
    if (what === 'archive') { it.status = 'archived'; it.history.unshift({ at: stamp(), text: 'Archived' }); }
    if (what === 'restore') { it.status = it.routed ? 'processed' : 'unprocessed'; it.history.unshift({ at: stamp(), text: 'Restored from archive' }); }
    if (what === 'undo') undoRoute(it);
    if (what === 'edit') { const v = (arg || '').trim(); if (v) { it.extracted = { ...(it.extracted || {}), title: v.slice(0, 70) }; it.history.unshift({ at: stamp(), text: `Title edited to “${v.slice(0, 70)}”` }); } }
    save();
  };
  const remove = (id) => { ib().items = ib().items.filter((x) => x.id !== id); save(); };
  window.InboxUndo = (id) => act(id, 'undo');

  // ---- the Inbox page ----
  const CATS = Object.keys(CAT);
  const shown = (f, q) => ib().items.filter((x) => (f === 'all' ? x.status !== 'archived' : f === 'archived' ? x.status === 'archived' : x.status === f) && (!q || (x.raw + ' ' + (x.extracted?.title || '')).toLowerCase().includes(q.toLowerCase())));
  const row = (x) => {
    const e = x.extracted || {};
    const facts = (e.facts || []).map((f) => `<li>${wcEsc(f)}</li>`).join('');
    const ests = (e.estimates || []).map((f) => `<li class="ib-est">${wcEsc(f)}</li>`).join('');
    const hist = (x.history || []).slice(0, 4).map((h) => `<li><span>${wcEsc(h.at)}</span> ${wcEsc(h.text)}</li>`).join('');
    const catSel = `<select data-ib-cat="${x.id}">${CATS.map((c) => `<option value="${c}" ${x.cat === c ? 'selected' : ''}>${CAT[c]}</option>`).join('')}</select>`;
    const btns = [
      x.status === 'archived' ? `<button type="button" class="btn sm" data-ib="restore" data-ibid="${x.id}">Restore</button>` : `<button type="button" class="btn sm" data-ib="archive" data-ibid="${x.id}">Archive</button>`,
      `<button type="button" class="btn sm" data-ib="reprocess" data-ibid="${x.id}">Reprocess</button>`,
      x.status !== 'processed' && x.status !== 'archived' ? `<button type="button" class="btn sm primary" data-ib="route" data-ibid="${x.id}">Route it</button>` : '',
      x.routed ? `<button type="button" class="btn sm" data-ib="undo" data-ibid="${x.id}">Undo route</button>` : '',
      `<button type="button" class="btn sm" data-ib-del="${x.id}">Delete</button>`,
    ].join('');
    return `<li class="ib-row ib-${x.status}">
      <div class="ib-top"><span class="ib-pill">${wcEsc(CAT[x.cat] || x.cat)}</span><span class="ib-st">${wcEsc(x.status)}</span><span class="ib-at">${wcEsc(x.at)}</span></div>
      <b class="ib-title">${wcEsc(e.title || x.raw)}</b>
      <small class="ib-why">${wcEsc(x.catWhy || '')}${x.routed ? ` · in ${wcEsc(x.routed.kind)}` : ''}</small>
      <ul class="ib-facts">${facts}${ests}</ul>
      ${e.next ? `<small class="ib-next">Next: ${wcEsc(e.next)}</small>` : ''}
      <div class="ib-edit"><input data-ib-title="${x.id}" value="${wcEsc(e.title || '')}" maxlength="70"> ${catSel}</div>
      <div class="ib-acts">${btns}</div>
      ${hist ? `<details class="ib-hist"><summary>History</summary><ul>${hist}</ul></details>` : ''}
    </li>`;
  };
  const counts = () => { const I = ib().items; return { un: I.filter((x) => x.status === 'unprocessed').length, cl: I.filter((x) => x.status === 'clarify').length, pr: I.filter((x) => x.status === 'processed').length, ar: I.filter((x) => x.status === 'archived').length }; };
  const page = (el) => {
    const c = counts(), F = window.IBF || 'all', Q = window.IBQ || '';
    const L = shown(F, Q);
    el.innerHTML = `<header class="ib-h"><p class="ib-date">Command inbox</p><h1>Inbox</h1><p class="ib-s">Send anything here. The Inbox sorts it and routes what is clear.</p></header>
      ${capHtml()}
      <div class="ib-filters">${[['all', 'All'], ['unprocessed', `Unprocessed ${c.un}`], ['clarify', `Needs you ${c.cl}`], ['processed', `Processed ${c.pr}`], ['archived', `Archived ${c.ar}`]].map(([k, l]) => `<button type="button" class="ib-chip ${F === k ? 'on' : ''}" data-ib-f="${k}">${l}</button>`).join('')}</div>
      <input class="ib-search" data-ib-q placeholder="Search your inbox" value="${wcEsc(Q)}">
      <ul class="ib-list">${L.map(row).join('') || '<li class="ib-none">Nothing here.</li>'}</ul>`;
  };
  const capHtml = () => `<section class="card ib-cap"><textarea data-ib-in rows="2" placeholder="Type or paste anything: a task, a homework, an idea, a link, “remind me to …”"></textarea><div class="ib-capacts"><label class="btn sm">Attach<input type="file" data-ib-file accept="image/*,application/pdf,.doc,.docx,.txt" hidden></label><button type="button" class="btn sm primary" data-ib-cap="1">Capture</button></div><p class="ib-s">Voice input is not wired in this build. Files are kept by name; their contents are not read.</p></section>`;

  // the opening page card
  const _extra = window.DayExtra;
  window.DayExtra = (t) => { const base = _extra ? _extra(t) : ''; if (t !== todayIso()) return base; const c = counts(); return base + `<section class="card dx-card ib-card"><span class="dx-k">Command inbox</span><b>${c.un + c.cl} waiting</b><small>${c.cl ? c.cl + ' need your decision. ' : ''}Capture anything; it is sorted for you.</small>${capHtml()}<div class="ib-row2"><button type="button" class="btn sm" data-goto="inbox">Open Inbox</button></div></section>`; };

  // page registration
  hubSafe(() => {
    SUBS.hub.push([IB, 'Inbox']); HAPP_LBL[IB] = 'Inbox';
    HUB[IB] = page;
    const P = HubApps.get('gplan'); if (P) { if (!P.pages.includes(IB)) P.pages.unshift(IB); if (!P.tabs.includes(IB)) P.tabs.unshift(IB); }
  });

  // events: capture, filters, search, actions (all on this page or the opening page)
  const fileRead = (file) => new Promise((resolve) => { if (!file) return resolve(null); resolve({ fileName: file.name, fileType: file.type || 'unknown' }); });
  document.addEventListener('click', (e) => {
    const cap = e.target.closest && e.target.closest('[data-ib-cap]');
    const f = e.target.closest && e.target.closest('[data-ib-f]');
    const a = e.target.closest && e.target.closest('[data-ib]');
    const del = e.target.closest && e.target.closest('[data-ib-del]');
    if (!cap && !f && !a && !del) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (cap) {
      const box = cap.closest('.ib-cap, .dx-card').querySelector('[data-ib-in]'), file = cap.closest('.ib-cap, .dx-card').querySelector('[data-ib-file]');
      const text = box.value; const f0 = file && file.files && file.files[0];
      fileRead(f0).then((meta) => {
        if (!text.trim() && !meta) return;
        const kind = meta ? (/^image\//.test(meta.fileType) ? 'photo' : 'file') : (/https?:\/\//.test(text) ? 'link' : 'text');
        capture(text, kind, meta ? { fileName: meta.fileName, fileType: meta.fileType } : null);
        box.value = ''; if (file) file.value = '';
        if (typeof render === 'function') render();
      });
      return;
    }
    if (f) { window.IBF = f.dataset.ibF; if (typeof render === 'function') render(); return; }
    if (del) {
      const id = del.dataset.ibDel;
      if (del.dataset.armed === '1') { remove(id); if (typeof render === 'function') render(); }
      else { del.dataset.armed = '1'; del.textContent = 'Confirm delete'; }
      return;
    }
    if (a) { act(a.dataset.ibid, a.dataset.ib); if (typeof render === 'function') render(); }
  }, true);
  document.addEventListener('change', (e) => {
    const c = e.target.closest && e.target.closest('[data-ib-cat]'); if (c) { act(c.dataset.ibCat, 'as', c.value); if (typeof render === 'function') render(); return; }
    const t = e.target.closest && e.target.closest('[data-ib-title]'); if (t) { act(t.dataset.ibTitle, 'edit', t.value); }
  }, true);
  document.addEventListener('input', (e) => { const q = e.target.closest && e.target.closest('[data-ib-q]'); if (q) { window.IBQ = q.value; const pos = q.selectionStart; if (typeof render === 'function') render(); const n = document.querySelector('[data-ib-q]'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } } }, true);

  const st = document.createElement('style'); st.id = 'ib-css';
  st.textContent = `.ib-h .ib-date{margin:0;text-transform:uppercase;letter-spacing:.12em;font-size:12px;color:var(--mute)}.ib-h h1{margin:2px 0 4px}.ib-s{color:var(--mute);font-size:13px;margin:4px 0 8px}
.ib-cap{margin:10px 0}.ib-cap textarea,.ib-card textarea{width:100%;font:inherit;padding:10px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--fg);resize:vertical}.ib-capacts{display:flex;gap:8px;justify-content:flex-end;margin-top:8px}.ib-capacts label{cursor:pointer}
.ib-filters{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.ib-chip{border:1px solid var(--line);background:none;color:var(--mute);border-radius:99px;padding:4px 10px;font:inherit;font-size:12px;cursor:pointer}.ib-chip.on{color:var(--fg);border-color:var(--fg)}
.ib-search{width:100%;font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--fg);margin-bottom:10px}
.ib-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}.ib-row{border:1px solid var(--line);border-radius:14px;padding:12px;display:grid;gap:4px}.ib-top{display:flex;gap:8px;align-items:center;font-size:11px;color:var(--mute)}.ib-pill{border:1px solid var(--line);border-radius:99px;padding:1px 8px}.ib-title{font-size:16px;font-weight:600}.ib-why,.ib-next{color:var(--mute);font-size:12px}
.ib-facts{margin:2px 0;padding-left:18px;font-size:13px;display:grid;gap:2px}.ib-est{color:var(--mute);font-style:italic}.ib-edit{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}.ib-edit input{flex:1;min-width:140px;font:inherit;padding:6px 8px;border-radius:8px;border:1px solid var(--line);background:var(--surface);color:var(--fg)}.ib-edit select{font:inherit;padding:6px;border-radius:8px;background:var(--surface);color:var(--fg);border:1px solid var(--line)}
.ib-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}.ib-hist{font-size:12px;color:var(--mute)}.ib-hist summary{cursor:pointer}.ib-hist ul{list-style:none;padding:0;margin:4px 0 0;display:grid;gap:2px}.ib-hist span{color:var(--mute)}.ib-none{color:var(--mute);padding:12px 0}.ib-row2{margin-top:8px}`;
  if (!document.getElementById('ib-css')) document.head.appendChild(st);
})();
