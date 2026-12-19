// ===== hub140: calendar polish. Overlapping blocks are flagged on the grid, the save form warns before it
// double-books a time (second Save keeps both), and a phone gets a plain agenda list for the selected day.
// Nothing is deleted; the plan events keep their shape.
(function () {
  let editId = null;
  const clashesOn = (date, st, en, exceptId) => wcEvents(date)
    .filter((x) => x.ev.id !== exceptId && x.st < en && x.en > st)
    .map((x) => x.ev);

  // remember which block the sheet is editing, so it is not counted as a clash with itself
  const _sheet = wcSheet;
  wcSheet = function (el, opts) { editId = opts.id || null; return _sheet(el, opts); };

  // save check: warn once, the second Save keeps both
  document.addEventListener('submit', (e) => {
    const f = e.target; if (!f || f.id !== 'wc-f') return;
    const s = wcMin(f.start.value), n = wcMin(f.end.value);
    if (!(n > s) || !f.date.value) return;
    const hit = clashesOn(f.date.value, s, n, editId);
    if (!hit.length || f.dataset.ok === '1') return;
    e.preventDefault(); e.stopImmediatePropagation();
    const err = f.querySelector('#wc-err') || document.getElementById('wc-err');
    err.textContent = `Overlaps ${hit.map((x) => x.title || 'Untitled').join(', ')}. Tap Save again to keep both.`;
    f.dataset.ok = '1';
  }, true);
  // any change to the times clears the earlier warning
  document.addEventListener('input', (e) => { const f = e.target.form; if (f && f.id === 'wc-f') delete f.dataset.ok; }, true);

  const _render = wcRender;
  wcRender = function (el) {
    _render(el);
    const root = el.querySelector('.wc'); if (!root) return;
    const day = WC.day, phone = root.classList.contains('wc-phone');
    // flag overlapping blocks in each column
    const ev = wcEvents(day);
    const clashing = new Set();
    ev.forEach((a, i) => ev.forEach((b, j) => { if (i < j && a.st < b.en && b.st < a.en) { clashing.add(a.ev.id); clashing.add(b.ev.id); } }));
    root.querySelectorAll('.wc-blk').forEach((blk) => { if (blk.dataset.date === day && clashing.has(blk.dataset.id)) blk.classList.add('clash'); });
    const n = clashing.size;
    const msg = n ? `<p class="wc-clash" role="status">${n} block${n > 1 ? 's' : ''} overlap on this day. Move one to clear it.</p>` : '';
    root.querySelector('.wc-sum')?.insertAdjacentHTML('beforebegin', msg);
    // phone: plain agenda for the selected day
    if (phone) {
      const rows = ev.slice().sort((a, b) => a.st - b.st);
      const list = rows.length ? rows.map((x) => { const c = wcCatOfEv(x.ev); return `<li><span class="ag-t">${wcHm(x.st)}</span><i style="background:${c[3]}"></i><b>${wcEsc(x.ev.title || 'Untitled')}</b><small>${wcDur(x.en - x.st)}${x.done ? ' · done' : ''}</small></li>`; }).join('') : '<li class="ag-none">Nothing planned on this day.</li>';
      root.querySelector('.wc-sum')?.insertAdjacentHTML('afterend', `<section class="wc-ag"><h2>Agenda · ${parseIso(day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</h2><ul>${list}</ul></section>`);
    }
  };

  const st = document.createElement('style'); st.id = 'wc-h140-css';
  st.textContent = `.wc-blk.clash{box-shadow:0 0 0 2px #f43f5e inset}
.wc-clash{margin:6px 0 0;color:#f43f5e;font-size:13px;font-weight:600}
.wc-ag{margin-top:12px}.wc-ag h2{font-size:14px;margin:0 0 6px}
.wc-ag ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.wc-ag li{display:grid;grid-template-columns:64px 10px 1fr auto;gap:8px;align-items:center;font-size:14px;padding:8px 10px;border:1px solid var(--line);border-radius:12px}
.wc-ag li i{width:10px;height:10px;border-radius:50%}
.wc-ag .ag-t{font-variant-numeric:tabular-nums;color:var(--mute)}
.wc-ag small{color:var(--mute);font-size:12px}
.wc-ag .ag-none{display:block;color:var(--mute)}`;
  if (!document.getElementById('wc-h140-css')) document.head.appendChild(st);
})();

// ===== Sleep: Sleep coach holds Sleep and Sleep plan (their own pages still work, just not in the menu) =====
// ===== Notes: the Journal sits on the Notes page (its own page is out of the menu) =====
// ===== Training home: a Basketball card with today's practice and a one-tap log =====
(function () {
  const renderSleep = HUB.rsleep, renderJournal = HUB.rjournal; // Sleep plan is already the Sleep coach page (hub115 points rplan at sleep)
  const drop = (ids) => {
    const strip = (arr) => (arr || []).filter((p) => !ids.includes(p));
    for (const a of HubApps.list) { a.tabs = strip(a.tabs); a.pages = strip(a.pages); if (a.__pages) a.__pages = strip(a.__pages); }
    const clean = (L) => (L || []).filter((n) => typeof n === 'string' ? !ids.includes(n) : true).map((n) => (typeof n === 'string' || !n.k) ? n : { ...n, k: clean(n.k) }).filter((n) => typeof n === 'string' || !n.k || n.k.length);
    for (const g of Object.keys(GR_TREE)) GR_TREE[g] = clean(GR_TREE[g]).map((n) => (typeof n === 'string' || !n.k) ? n : { ...n, k: clean(n.k) });
  };
  hubSafe(() => {
    drop(['rsleep', 'rplan', 'rjournal']);
    const _sl = HUB.sleep;
    HUB.sleep = (el) => {
      _sl(el);
      const wrap = document.createElement('div'); wrap.className = 'sl-merged';
      wrap.innerHTML = '<h2 class="sl-sec">Sleep record</h2><div class="sl-rec"></div>';
      el.appendChild(wrap);
      hubSafe(() => renderSleep(wrap.querySelector('.sl-rec')));
    };
    const _nt = HUB.notes;
    HUB.notes = (el) => {
      _nt(el);
      const wrap = document.createElement('div'); wrap.className = 'nt-journal';
      wrap.innerHTML = '<h2 class="sl-sec">Journal</h2><div class="nt-jbox"></div>';
      el.appendChild(wrap);
      hubSafe(() => renderJournal(wrap.querySelector('.nt-jbox')));
    };
  });

  // Training home: Basketball card
  const isBB = (x) => ['practice', 'train'].includes(x.ev.type);
  const bbHtml = (t) => {
    const plans = wcEvents(t).filter(isBB);
    const rows = plans.map((x) => {
      const mins = x.en - x.st, done = wlLogged(t, x.ev.id);
      return `<div class="bbq-row"><div><b>${wcEsc(x.ev.title || 'Basketball')}</b><small>${wcHm(x.st)} – ${wcHm(x.en)} · ${wcDur(mins)}</small></div>${done ? '<span class="bbq-ok">Logged</span>' : `<button type="button" class="btn sm primary" data-bbq="${x.ev.id}" data-mins="${mins}">Log ${wcDur(mins)}</button>`}</div>`;
    }).join('');
    const total = exList(t).reduce((a, w) => a + (w.mins || 0), 0);
    return `<section class="card bbq"><h3>Basketball today</h3>${rows || '<p class="small">Nothing basketball planned today.</p>'}<div class="bbq-foot"><button type="button" class="btn sm" data-bbq="free" data-mins="60">Log 60 min practice</button><span class="tiny">${total} min logged today</span></div></section>`;
  };
  const _gd = gr_dash;
  gr_dash = function (el, g, D) {
    _gd(el, g, D);
    if (g.id !== 'gstr') return;
    el.querySelector('.gr-hero')?.insertAdjacentHTML('afterend', bbHtml(todayIso()));
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-bbq]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = todayIso(), id = b.dataset.bbq, mins = +b.dataset.mins || 60;
    wlAdd(t, [{ name: 'Basketball practice', type: 'skill', mins }], id === 'free' ? 'bbq:' + Date.now().toString(36) : 'blk:' + id);
    if (typeof render === 'function') render();
  }, true);

  const st = document.createElement('style'); st.id = 'h140-merge-css';
  st.textContent = `.sl-merged,.nt-journal{margin-top:16px}.sl-sec{font-size:15px;margin:16px 0 8px}
.bbq{margin:12px 0}.bbq h3{margin:0 0 8px}.bbq-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0;border-top:1px solid var(--line)}
.bbq-row small{display:block;color:var(--mute);font-size:12px}.bbq-ok{color:var(--good);font-weight:600;font-size:13px}
.bbq-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:8px}`;
  if (!document.getElementById('h140-merge-css')) document.head.appendChild(st);
})();
