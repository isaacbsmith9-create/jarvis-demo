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
