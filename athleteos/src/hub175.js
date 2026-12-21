// ===== hub175: mark the day by the hour, fast. A card on the home screen: tap a category and it marks the hour you are in.
// To mark an earlier hour, tap its cell first, then the category. Saves to the existing hour map (hub-hours) through hrSet,
// so the Hour map and every other reader see the same entries. Nothing is guessed: unmarked hours stay unmarked.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hr = (h) => `${(h % 12) || 12}${h < 12 ? 'a' : 'p'}`;
  window.hmTarget = window.hmTarget == null ? null : window.hmTarget;
  const card = (t) => {
    const row = ((typeof hrDoc === 'function' ? hrDoc().days : {})[t]) || Array(24).fill(null);
    const now = new Date().getHours(), target = window.hmTarget == null ? now : window.hmTarget;
    const cur = row[target];
    const cats = HR_CATS.map(([k, l, c]) => `<button type="button" class="hm-c${cur === k ? ' on' : ''}" style="--c:${c}" data-hm-cat="${k}"><i></i>${esc(l)}</button>`).join('');
    const cells = Array.from({ length: 24 }, (_, h) => { const c = row[h] ? HR_CATS.find((x) => x[0] === row[h]) : null; return `<button type="button" class="hm-cell${h === target ? ' sel' : ''}${h === now ? ' now' : ''}" data-hm-h="${h}" style="${c ? `background:${c[2]}` : ''}" aria-label="${hr(h)}${c ? ' ' + c[1] : ' not marked'}">${h % 6 === 0 ? `<small>${hr(h)}</small>` : ''}</button>`; }).join('');
    const marked = row.filter(Boolean).length;
    return `<section class="hm-card" aria-label="Mark your hours"><div class="hm-h"><span class="hm-k">Mark your hours</span><span class="hm-n">${marked} of 24 marked</span></div>
      <p class="hm-s">${target === now ? `This hour (${hr(now)}): ${cur ? esc(HR_CATS.find((x) => x[0] === cur)?.[1] || cur) : 'not marked'}` : `Editing ${hr(target)}: ${cur ? esc(HR_CATS.find((x) => x[0] === cur)?.[1] || cur) : 'not marked'}`}. Tap a category to mark it.</p>
      <div class="hm-cats">${cats}</div><div class="hm-strip">${cells}</div>
      ${target !== now ? `<button type="button" class="hm-back" data-hm-h="${now}">Back to this hour</button>` : ''}</section>`;
  };
  const _r = render;
  render = function () {
    _r();
    hubSafe(() => {
      if (window.APP_MODE !== 'hub' || h3Active() !== 'home') return;
      const home = document.querySelector('#view-hub .hh-home'); if (!home) return;
      home.querySelectorAll('.hm-card').forEach((n) => n.remove());
      const g = home.querySelector('.hh-grid'); if (g) g.insertAdjacentHTML('beforebegin', card(todayIso()));
    });
  };
  document.addEventListener('click', (e) => {
    const cat = e.target.closest && e.target.closest('[data-hm-cat]');
    const cell = e.target.closest && e.target.closest('[data-hm-h]');
    if (!cat && !cell) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (cell && !cat) { window.hmTarget = +cell.dataset.hmH === new Date().getHours() ? null : +cell.dataset.hmH; if (typeof render === 'function') render(); return; }
    const t = todayIso(), h = window.hmTarget == null ? new Date().getHours() : window.hmTarget;
    hrSet(t, h, cat.dataset.hmCat);
    if (typeof render === 'function') render();
  }, true);

  const st = document.createElement('style'); st.id = 'hm175-css';
  st.textContent = `.hm-card{background:linear-gradient(165deg,rgba(111,191,142,.09),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid rgba(111,191,142,.24);border-radius:16px;padding:14px;margin:0 0 12px;display:grid;gap:10px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.hm-h{display:flex;justify-content:space-between;align-items:center}.hm-k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#6fbf8e;font-weight:650}.hm-n{font-size:12px;color:var(--mute);font-variant-numeric:tabular-nums}.hm-s{margin:0;font-size:13px;color:var(--mute)}
.hm-cats{display:flex;flex-wrap:wrap;gap:6px}.hm-c{font:inherit;font-size:13px;color:var(--fg);background:transparent;border:1px solid var(--line);border-radius:99px;padding:7px 12px;min-height:36px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}.hm-c i{width:9px;height:9px;border-radius:3px;background:var(--c)}.hm-c.on{border-color:var(--c);background:color-mix(in srgb,var(--c) 18%,transparent)}
.hm-strip{display:grid;grid-template-columns:repeat(12,1fr);gap:3px}.hm-cell{position:relative;height:26px;border-radius:6px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);cursor:pointer;padding:0;min-width:0}.hm-cell small{position:absolute;left:0;right:0;bottom:-13px;font-size:9px;color:var(--mute);text-align:center;white-space:nowrap}.hm-cell.now{outline:1px solid #6fbf8e;outline-offset:1px}.hm-cell.sel{outline:2px solid var(--fg);outline-offset:1px}
.hm-back{justify-self:start;font:inherit;font-size:12px;color:#6fbf8e;background:transparent;border:1px solid rgba(111,191,142,.4);border-radius:99px;padding:5px 12px;cursor:pointer}`;
  if (!document.getElementById('hm175-css')) document.head.appendChild(st);
})();
