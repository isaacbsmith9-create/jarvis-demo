// ===== hub150: open time inside the phone agenda. Between the day's agenda rows, an "Open" row shows each gap
// (same rules as hub149: blocks and routines both count as busy, 7 AM to 10 PM, 15 minutes or more).
// Tap an Open row to add a block that starts there. Nothing is saved until you save that block.
(function () {
  const FROM = 7 * 60, TO = 22 * 60, MIN = 15;
  const busyOn = (day) => (hubSafe(() => itemsOn(day), []) || []).filter((x) => x.time && x.type !== 'testing').map((x) => {
    const st = wcMin(x.time); const en = x.end ? wcMin(x.end) : st + (x.mins || 30);
    return { st, en: en > st ? en : st + (x.mins || 30) };
  }).sort((a, b) => a.st - b.st);
  const gapsOn = (day) => {
    const out = []; let cur = FROM;
    for (const b of busyOn(day)) {
      if (b.en <= cur) continue;
      if (b.st > cur) { const e = Math.min(b.st, TO); if (e - cur >= MIN) out.push([cur, e]); }
      cur = Math.max(cur, b.en); if (cur >= TO) break;
    }
    if (cur < TO && TO - cur >= MIN) out.push([cur, TO]);
    return out;
  };

  const _r = wcRender;
  wcRender = function (el) {
    _r(el);
    hubSafe(() => {
      const root = el.querySelector('.wc'), ul = root && root.querySelector('.wc-ag ul'); if (!ul) return;
      const d = WC.day, ev = wcEvents(d);
      if (!ev.length) return;
      const rows = [
        ...ev.map((x) => { const c = wcCatOfEv(x.ev); return { t: x.st, k: 1, h: `<li><span class="ag-t">${wcHm(x.st)}</span><i style="background:${c[3]}"></i><b>${wcEsc(x.ev.title || 'Untitled')}</b><small>${wcDur(x.en - x.st)}${x.done ? ' · done' : ''}</small></li>` }; }),
        ...gapsOn(d).map(([a, b]) => ({ t: a, k: 0, h: `<li class="ag-gap" data-wcgap="${d}|${a}" role="button" tabindex="0"><span class="ag-t">${wcHm(a)}</span><i></i><b>Open</b><small>${wcDur(b - a)} · until ${wcHm(b)}</small></li>` })),
      ].sort((p, q) => p.t - q.t || p.k - q.k);
      ul.innerHTML = rows.map((r) => r.h).join('');
    });
  };

  const open = (t) => {
    const [d, m] = t.dataset.wcgap.split('|'); const root = document.querySelector('.wc'); if (!root) return;
    wcSheet(root.parentElement, { date: d, start: +m });
    root.querySelector('#wc-sheet')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  document.addEventListener('click', (e) => { const t = e.target.closest && e.target.closest('[data-wcgap]'); if (t) { e.preventDefault(); open(t); } }, true);
  document.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; const t = e.target.closest && e.target.closest('[data-wcgap]'); if (t) { e.preventDefault(); open(t); } }, true);

  const st = document.createElement('style'); st.id = 'hub150-css';
  st.textContent = `.wc-ag li.ag-gap{border-style:dashed;border-color:rgba(124,108,255,.35);background:repeating-linear-gradient(135deg,rgba(124,108,255,.08) 0 6px,transparent 6px 12px);cursor:pointer}
.wc-ag li.ag-gap i{border:1px dashed rgba(124,108,255,.6);background:transparent}
.wc-ag li.ag-gap b{font-weight:500;color:var(--mute)}`;
  if (!document.getElementById('hub150-css')) document.head.appendChild(st);
})();

