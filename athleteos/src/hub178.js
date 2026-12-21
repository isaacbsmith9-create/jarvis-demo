// ===== hub178: the plan you described, as a list to approve, for last night, today and tomorrow. Tap Add and the blocks go
// into your calendar in this browser. Anything already there (same title on the same day) is skipped. Nothing is added without
// that tap. Sleep blocks are shown for the nights you described; the Hour map fills sleep from your logged wake time.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const day = (off) => shiftIso(todayIso(), off);
  // off: 0 = today, 1 = tomorrow, -1 = yesterday
  const PROPOSED = [
    { off: -1, title: 'Sleep', type: 'sleep', start: '23:45', end: '23:59' },
    { off: 0, title: 'Sleep', type: 'sleep', start: '00:00', end: '08:15' },
    { off: 1, title: 'Practice and lift', type: 'practice', start: '09:00', end: '11:00' },
    { off: 1, title: '1-on-1 (live play)', type: 'practice', start: '11:00', end: '11:30' },
    { off: 1, title: 'Extra shooting (maybe)', type: 'practice', start: '11:30', end: '12:30', maybe: true },
    { off: 1, title: 'Avengers: Doomsday', type: 'personal', start: '13:40', end: '17:00' },
    { off: 1, title: 'Sleepover', type: 'personal', start: '19:00', end: '23:59' },
  ];
  const titlesOn = (d) => (L(() => plan().events, []) || []).filter((e) => e.date === d).map((e) => e.title);
  const todo = () => PROPOSED.filter((p) => !titlesOn(day(p.off)).includes(p.title));
  const label = (off) => (off === -1 ? 'Last night' : off === 0 ? 'Today' : 'Tomorrow');

  const card = () => {
    const items = todo();
    if (!items.length) return '';
    const groups = [-1, 0, 1].map((off) => ({ off, rows: items.filter((p) => p.off === off) })).filter((g) => g.rows.length);
    return `<section class="tp-card" aria-label="Your plan"><div class="tp-h"><span class="tp-k">From your plan</span><span class="tp-n">${items.length} to add</span></div>
      ${groups.map((g) => `<div class="tp-g"><b>${label(g.off)}</b><ul>${g.rows.map((p) => `<li><span>${esc(p.title)}</span><small>${esc(p.start)}–${esc(p.end)}${p.maybe ? ' · maybe' : ''}</small></li>`).join('')}</ul></div>`).join('')}
      <button type="button" data-tp-add="1">Add these to my calendar</button></section>`;
  };
  window.tpAdd = () => {
    const items = todo(); let n = 0;
    const P = plan(); P.events = P.events || [];
    for (const p of items) {
      const d = day(p.off), [sh, sm] = p.start.split(':').map(Number), [eh, em] = p.end.split(':').map(Number);
      P.events.push({ id: 'tp' + Date.now().toString(36) + n, title: p.title, type: p.type, date: d, start: p.start, end: p.end, mins: (eh * 60 + em) - (sh * 60 + sm), ...(p.maybe ? { maybe: true } : {}) });
      n++;
    }
    persist('aos-plan');
    return n;
  };

  const _r = render;
  render = function () {
    _r();
    hubSafe(() => {
      if (window.APP_MODE !== 'hub' || h3Active() !== 'home') return;
      const home = document.querySelector('#view-hub .hh-home'); if (!home) return;
      home.querySelectorAll('.tp-card').forEach((n) => n.remove());
      const html = card(); if (!html) return;
      const g = home.querySelector('.hh-grid'); if (g) g.insertAdjacentHTML('beforebegin', html);
    });
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-tp-add]'); if (!b) return;
    e.preventDefault(); window.tpAdd(); if (typeof render === 'function') render();
  }, true);

  const st = document.createElement('style'); st.id = 'tp178-css';
  st.textContent = `.tp-card{background:linear-gradient(165deg,rgba(34,211,238,.09),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid rgba(34,211,238,.26);border-radius:16px;padding:14px;margin:0 0 12px;display:grid;gap:10px}.tp-h{display:flex;justify-content:space-between;align-items:center}.tp-k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#22d3ee;font-weight:650}.tp-n{font-size:12px;color:var(--mute)}.tp-g b{font-size:12px;color:var(--mute);font-weight:600;letter-spacing:.04em}.tp-card ul{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:2px}.tp-card li{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid rgba(255,255,255,.06);padding:6px 0;font-size:14px}.tp-card li small{color:var(--mute);font-size:12px;white-space:nowrap}.tp-card button{justify-self:start;font:inherit;font-size:13px;color:#22d3ee;background:transparent;border:1px solid rgba(34,211,238,.5);border-radius:99px;padding:7px 14px;cursor:pointer}`;
  if (!document.getElementById('tp178-css')) document.head.appendChild(st);
})();
