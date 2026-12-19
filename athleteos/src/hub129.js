// ===== hub129: drag calendar blocks. Drag a block up or down to move it; drag its top or bottom edge to change its start or
// length. Snaps to 15 minutes and saves into the Hub plan. Dragging a repeating block moves only that one day: that day is skipped in the series and the block is saved as a one-off (the rest of the series does not change).
// A block can also be dragged to another day's column.
(function () {
  let drag = null, justDragged = false;
  const SNAP = 15;
  document.addEventListener('pointerdown', (e) => {
    const blk = e.target.closest && e.target.closest('.wc-grid .wc-blk');
    if (!blk) return;
    const ev = (plan().events || []).find((x) => x.id === blk.dataset.id);
    if (!ev) return;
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
      drag.nDate = col ? col.dataset.date : (drag.blk.dataset.date || drag.ev.date);
      document.querySelectorAll('.wc-col.drop').forEach((c) => c.classList.remove('drop'));
      if (col && drag.nDate !== (drag.blk.dataset.date || drag.ev.date)) col.classList.add('drop');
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
    const occDate = d.blk.dataset.date || d.ev.date;
    const newDate = d.nDate && d.nDate !== occDate ? d.nDate : null;
    document.querySelectorAll('.wc-col.drop').forEach((c) => c.classList.remove('drop'));
    if (st === d.st && en === d.en && !newDate) return;
    const P = plan(), x = (P.events || []).find((y) => y.id === d.ev.id);
    if (!x) return;
    const hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    if (x.recur) {
      // a repeating block: this one occurrence moves out of the series; the rest of the series stays put
      x.skip = [...(x.skip || []), occDate];
      P.events.push({ id: uid('e'), remind: null, date: newDate || occDate, start: hhmm(st), end: hhmm(en), mins: en - st, title: x.title, type: x.type, notes: x.notes || '', done: false });
      persist('aos-plan');
      const root = document.querySelector('.wc') && document.querySelector('.wc').parentElement;
      if (root) wcRender(root);
      return;
    }
    x.start = hhmm(st); x.end = hhmm(en); x.mins = en - st;
    if (newDate) x.date = newDate;
    persist('aos-plan');
    const root = document.querySelector('.wc') && document.querySelector('.wc').parentElement;
    if (root) wcRender(root);
  }, true);
  // a drag must not also open the block's editor
  document.addEventListener('click', (e) => { if (justDragged && e.target.closest && e.target.closest('.wc-blk')) { e.stopPropagation(); e.preventDefault(); } }, true);
})();

// ===== Task tray: open tasks sit above the week. Drag one onto a day to make a calendar block at that time, sized by its estimate.
(function () {
  let dt = null;
  const esc2 = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function tray(el) {
    if (!el) return;
    const list = (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done).slice(0, 14);
    let box = el.querySelector('.wc-tray');
    if (!box) {
      box = document.createElement('div'); box.className = 'wc-tray';
      box.style.cssText = 'display:flex;gap:6px;overflow-x:auto;padding:8px 2px;margin-bottom:6px;align-items:center';
      el.insertBefore(box, el.firstChild);
    }
    box.innerHTML = list.length
      ? '<span style="font-size:11px;color:var(--mute);white-space:nowrap">Drag a task onto a day</span>' + list.map((x) => `<button class="wc-task" data-tkey="${esc2(x.key)}" style="flex:0 0 auto;border:1px solid var(--line);background:rgba(255,255,255,.06);border-radius:999px;padding:6px 10px;font:inherit;font-size:12px;color:inherit;cursor:grab;touch-action:none;user-select:none">${esc2(x.title || 'Task')}${x.est ? ' · ' + x.est + 'm' : ''}</button>`).join('')
      : '<span style="font-size:11px;color:var(--mute)">No open tasks to drag.</span>';
  }
  const _wcR = wcRender;
  wcRender = function (el) { _wcR(el); tray(el); };

  document.addEventListener('pointerdown', (e) => {
    const t = e.target.closest && e.target.closest('.wc-task'); if (!t) return;
    const task = (hubSafe(() => tkAll(), []) || []).find((x) => String(x.key) === t.dataset.tkey); if (!task) return;
    const ghost = document.createElement('div'); ghost.textContent = task.title || 'Task';
    ghost.style.cssText = 'position:fixed;z-index:999;pointer-events:none;padding:6px 10px;border-radius:999px;background:linear-gradient(135deg,#a48bff,#6fb6ff);color:#fff;font-size:12px;box-shadow:0 0 18px rgba(164,139,255,.6);transform:translate(-50%,-50%)';
    document.body.appendChild(ghost);
    dt = { task, ghost };
    e.preventDefault();
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!dt) return;
    dt.ghost.style.left = e.clientX + 'px'; dt.ghost.style.top = e.clientY + 'px';
  }, true);
  document.addEventListener('pointerup', (e) => {
    if (!dt) return;
    const d = dt; dt = null; d.ghost.remove();
    const col = document.elementFromPoint(e.clientX, e.clientY) && document.elementFromPoint(e.clientX, e.clientY).closest('.wc-col[data-date]');
    if (!col) return;
    const r = col.getBoundingClientRect();
    const snap = 15;
    let m = Math.round((WC_H0 * 60 + (e.clientY - r.top) / WC_PPM) / snap) * snap;
    m = Math.max(WC_H0 * 60, Math.min(m, WC_H1 * 60 - snap));
    const mins = Math.max(15, Math.round((d.task.est || 30) / snap) * snap);
    const hhmm = (x) => String(Math.floor(x / 60) % 24).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
    const P = plan(); P.events = P.events || [];
    P.events.push({ id: 'tk' + Date.now().toString(36), date: col.dataset.date, start: hhmm(m), end: hhmm(m + mins), mins, title: d.task.title || 'Task', type: 'work', taskKey: d.task.key });
    persist('aos-plan');
    const root = document.querySelector('.wc') && document.querySelector('.wc').parentElement;
    if (root) wcRender(root);
  }, true);
})();
