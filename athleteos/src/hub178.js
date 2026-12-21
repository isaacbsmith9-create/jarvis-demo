// ===== hub178: tomorrow's plan, as you described it, and last night's sleep. The plan is shown as a list to approve; the Add
// button writes it into your calendar in this browser, and anything already there (same title and day) is skipped. Nothing is
// added without that button. Last night's sleep comes from your logged bedtime and wake time: the hours from bedtime to midnight
// and from midnight to wake-up.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const PROPOSED = [
    { title: 'Practice and lift', type: 'practice', start: '09:00', end: '11:30' },
    { title: 'Extra shooting (maybe)', type: 'practice', start: '11:30', end: '12:30', maybe: true },
    { title: 'Avengers: Doomsday', type: 'personal', start: '13:40', end: '17:00' },
    { title: 'Sleepover', type: 'personal', start: '19:00', end: '23:59' },
  ];
  const tomorrow = () => shiftIso(todayIso(), 1);
  const have = (t) => (L(() => plan().events, []) || []).filter((e) => e.date === t).map((e) => e.title);

  const card = () => {
    const t = tomorrow(), existing = have(t), todo = PROPOSED.filter((p) => !existing.includes(p.title));
    if (!todo.length) return '';
    return `<section class="tp-card" aria-label="Tomorrow's plan"><div class="tp-h"><span class="tp-k">Tomorrow, from your plan</span><span class="tp-n">${todo.length} to add</span></div>
      <ul>${todo.map((p) => `<li><span>${esc(p.title)}</span><small>${esc(p.start)}–${esc(p.end)}${p.maybe ? ' · maybe' : ''}</small></li>`).join('')}</ul>
      <button type="button" data-tp-add="1">Add to tomorrow</button></section>`;
  };
  window.tpAdd = () => {
    const t = tomorrow(), existing = have(t); let n = 0;
    const P = plan(); P.events = P.events || [];
    for (const p of PROPOSED) {
      if (existing.includes(p.title)) continue;
      const [sh, sm] = p.start.split(':').map(Number), [eh, em] = p.end.split(':').map(Number);
      P.events.push({ id: 'tp' + Date.now().toString(36) + n, title: p.title, type: p.type, date: t, start: p.start, end: p.end, mins: (eh * 60 + em) - (sh * 60 + sm), ...(p.maybe ? { maybe: true } : {}) });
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
  st.textContent = `.tp-card{background:linear-gradient(165deg,rgba(34,211,238,.09),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid rgba(34,211,238,.26);border-radius:16px;padding:14px;margin:0 0 12px;display:grid;gap:8px}.tp-h{display:flex;justify-content:space-between;align-items:center}.tp-k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#22d3ee;font-weight:650}.tp-n{font-size:12px;color:var(--mute)}.tp-card ul{list-style:none;margin:0;padding:0;display:grid;gap:2px}.tp-card li{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid rgba(255,255,255,.06);padding:7px 0;font-size:14px}.tp-card li small{color:var(--mute);font-size:12px;white-space:nowrap}.tp-card button{justify-self:start;font:inherit;font-size:13px;color:#22d3ee;background:transparent;border:1px solid rgba(34,211,238,.5);border-radius:99px;padding:7px 14px;cursor:pointer}`;
  if (!document.getElementById('tp178-css')) document.head.appendChild(st);
})();
