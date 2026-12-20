// ===== hub149: open time. The calendar shades the stretches of a day that have nothing in them (blocks and routines
// both count as busy), lists them under the grid, and the opening page shows what is still open today.
// The window is 7 AM to 10 PM. Gaps shorter than 15 minutes are not shown.
(function () {
  const FROM = 7 * 60, TO = 22 * 60, MIN = 15;
  const busyOn = (day) => (hubSafe(() => itemsOn(day), []) || []).filter((x) => x.time && x.type !== 'testing').map((x) => {
    const st = wcMin(x.time); const en = x.end ? wcMin(x.end) : st + (x.mins || 30);
    return { st, en: en > st ? en : st + (x.mins || 30) };
  }).sort((a, b) => a.st - b.st);
  const gapsOn = (day, from = FROM) => {
    const out = []; let cur = Math.max(FROM, from);
    for (const b of busyOn(day)) {
      if (b.en <= cur) continue;
      if (b.st > cur) { const e = Math.min(b.st, TO); if (e - cur >= MIN) out.push([cur, e]); }
      cur = Math.max(cur, b.en); if (cur >= TO) break;
    }
    if (cur < TO && TO - cur >= MIN) out.push([cur, TO]);
    return out;
  };
  const span = (g) => `${wcHm(g[0])} – ${wcHm(g[1])} · ${wcDur(g[1] - g[0])}`;

  // calendar: shaded bands in every day column, and a list under the grid for the selected day
  const _rr = wcRender;
  wcRender = function (el) {
    _rr(el);
    hubSafe(() => {
      const root = el.querySelector('.wc'); if (!root) return;
      root.querySelectorAll('.wc-col[data-date]').forEach((col) => {
        gapsOn(col.dataset.date).forEach(([a, b]) => {
          const band = document.createElement('div'); band.className = 'wc-free';
          band.style.top = ((a - WC_H0 * 60) * WC_PPM) + 'px'; band.style.height = ((b - a) * WC_PPM) + 'px';
          band.innerHTML = `<span>${wcDur(b - a)} open</span>`;
          col.appendChild(band);
        });
      });
      const g = gapsOn(WC.day);
      const list = g.length ? g.map((x) => `<li>${span(x)}</li>`).join('') : '<li class="wc-none">No open time between 7 AM and 10 PM.</li>';
      root.querySelector('.wc-sum')?.insertAdjacentHTML('beforebegin', `<section class="card wc-open"><h2>Open time · ${parseIso(WC.day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</h2><ul>${list}</ul></section>`);
    });
  };

  // opening page: the stretches still open from now on
  const _extra = window.DayExtra;
  window.DayExtra = (t) => {
    const base = _extra ? _extra(t) : '';
    if (t !== todayIso()) return base;
    const now = new Date().getHours() * 60 + new Date().getMinutes();
    const g = gapsOn(t, now).slice(0, 3);
    const body = g.length ? g.map((x) => `<li>${span(x)}</li>`).join('') : '<li class="wc-none">Nothing open from now to 10 PM.</li>';
    return base + `<section class="card dx-card"><span class="dx-k">Open time from now</span><ul class="wc-openl">${body}</ul></section>`;
  };

  const st = document.createElement('style'); st.id = 'hub149-css';
  st.textContent = `.wc-col{overflow:visible}.wc-free{position:absolute;left:2px;right:2px;border-radius:8px;background:repeating-linear-gradient(135deg,rgba(124,108,255,.10) 0 6px,transparent 6px 12px);border:1px dashed rgba(124,108,255,.35);pointer-events:none;display:flex;align-items:flex-start;justify-content:center;z-index:0}.wc-free span{font-size:11px;color:var(--mute);margin-top:4px;background:var(--surface);padding:0 4px;border-radius:6px}
.wc-open{margin:12px 0}.wc-open h2{font-size:15px;margin:0 0 6px}.wc-open ul,.wc-openl{list-style:none;margin:0;padding:0;display:grid;gap:6px}.wc-open li,.wc-openl li{font-size:14px;padding:6px 10px;border:1px solid var(--line);border-radius:10px}.wc-none{color:var(--mute)}`;
  if (!document.getElementById('hub149-css')) document.head.appendChild(st);
})();
