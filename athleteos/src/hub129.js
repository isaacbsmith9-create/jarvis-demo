// ===== hub129: drag calendar blocks. Drag a block up or down to move it; drag its top or bottom edge to change its start or
// length. Snaps to 15 minutes and saves into the Hub plan. Repeating events are not dragged (tap them to edit), so a series
// does not change by accident. A block can also be dragged to another day's column.
(function () {
  let drag = null, justDragged = false;
  const SNAP = 15;
  document.addEventListener('pointerdown', (e) => {
    const blk = e.target.closest && e.target.closest('.wc-grid .wc-blk');
    if (!blk) return;
    const ev = (plan().events || []).find((x) => x.id === blk.dataset.id);
    if (!ev || ev.recur) return;
    const r = blk.getBoundingClientRect(), y = e.clientY;
    const mode = (y - r.top) < 12 ? 'top' : (r.bottom - y) < 12 ? 'bottom' : 'move';
    drag = { blk, ev, mode, startY: y, startX: e.clientX, origTop: parseFloat(blk.style.top), origH: parseFloat(blk.style.height), st: wcMin(ev.start), en: wcMin(ev.end) || wcMin(ev.start) + (ev.mins || 30), dMin: 0, moved: false };
    try { blk.setPointerCapture(e.pointerId); } catch {}
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.startY;
    if (Math.abs(dy) < 4 && Math.abs(e.clientX - drag.startX) < 4 && !drag.moved) return;
    drag.moved = true;
    let d = Math.round(dy / WC_PPM / SNAP) * SNAP;
    let st = drag.st, en = drag.en;
    if (drag.mode === 'move') { st = drag.st + d; en = drag.en + d; }
    if (drag.mode === 'top') st = Math.min(drag.st + d, en - SNAP);
    if (drag.mode === 'bottom') en = Math.max(drag.en + d, drag.st + SNAP);
    st = Math.max(WC_H0 * 60, Math.min(st, WC_H1 * 60 - SNAP)); en = Math.max(st + SNAP, Math.min(en, WC_H1 * 60));
    drag.nst = st; drag.nen = en;
    if (drag.mode === 'move') {
      const col = [...document.querySelectorAll('.wc-grid .wc-col[data-date]')].find((c) => { const r = c.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; });
      drag.nDate = col ? col.dataset.date : drag.ev.date;
      document.querySelectorAll('.wc-col.drop').forEach((c) => c.classList.remove('drop'));
      if (col && drag.nDate !== drag.ev.date) col.classList.add('drop');
    }
    drag.blk.style.top = ((st - WC_H0 * 60) * WC_PPM) + 'px';
    drag.blk.style.height = Math.max(22, (en - st) * WC_PPM) + 'px';
    drag.blk.querySelector('span') && (drag.blk.querySelector('span').textContent = wcHm(st) + ' – ' + wcHm(en));
  }, true);
  document.addEventListener('pointerup', () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moved) return;
    justDragged = true; setTimeout(() => { justDragged = false; }, 300);
    const st = d.nst ?? d.st, en = d.nen ?? d.en;
    const newDate = d.nDate && d.nDate !== d.ev.date ? d.nDate : null;
    document.querySelectorAll('.wc-col.drop').forEach((c) => c.classList.remove('drop'));
    if (st === d.st && en === d.en && !newDate) return;
    const P = plan(), x = (P.events || []).find((y) => y.id === d.ev.id);
    if (!x) return;
    const hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    x.start = hhmm(st); x.end = hhmm(en); x.mins = en - st;
    if (newDate) x.date = newDate;
    persist('aos-plan');
    const root = document.querySelector('.wc') && document.querySelector('.wc').parentElement;
    if (root) wcRender(root);
  }, true);
  // a drag must not also open the block's editor
  document.addEventListener('click', (e) => { if (justDragged && e.target.closest && e.target.closest('.wc-blk')) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
