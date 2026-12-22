// ===== hub176: mark the day in quarters of an hour, and add your own categories. Quarter marks live in the same hour map (hub-hours)
// under a new key q (96 slots per day: 4 per hour). Existing 24-hour entries are kept: an hour that was marked whole is copied
// into its four quarters before any part of it changes, and an hour's category is the one that covers most of its quarters.
// Custom categories are stored in hub-hours.custom and added to the category list, so every existing reader sees them.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hr = (h) => `${(h % 12) || 12}${h < 12 ? 'a' : 'p'}`;
  const hm = (h, q) => `${hr(h)}:${String(q * 15).padStart(2, '0')}`;
  // 24 colours, all bright enough for the dark ink on coloured hour cells.
  const COLORS = ['#c084fc', '#a78bfa', '#818cf8', '#60a5fa', '#38bdf8', '#22d3ee', '#2dd4bf', '#34d399', '#4ade80', '#a3e635', '#84cc16', '#facc15', '#fbbf24', '#f59e0b', '#fb923c', '#f97316', '#f87171', '#fb7185', '#f472b6', '#e879f9', '#94a3b8', '#cbd5e1', '#a8a29e', '#d6d3d1'];
  const SCOPES = [['all', 'Whole hour', [0, 1, 2, 3]], ['h1', '1st half', [0, 1]], ['h2', '2nd half', [2, 3]], ['q0', ':00', [0]], ['q1', ':15', [1]], ['q2', ':30', [2]], ['q3', ':45', [3]]];
  window.hqScope = window.hqScope || { h: null, s: 'all' };

  // custom categories join the list every reader uses
  hubSafe(() => { (hrDoc().custom || []).forEach((c) => { if (!HR_CATS.some((x) => x[0] === c.key)) HR_CATS.push([c.key, c.label, c.color]); }); });

  const quarters = (d) => { const D = hrDoc(); D.q = D.q || {}; return D.q[d] || (D.q[d] = Array(96).fill(null)); };
  // write a category to the given quarter slots of an hour; keeps the hour-level value in step with its quarters
  const apply = (d, h, qs, cat) => {
    const Q = quarters(d), D = hrDoc(), row = D.days[d] || (D.days[d] = Array(24).fill(null));
    for (let i = 0; i < 4; i++) if (Q[h * 4 + i] == null && row[h]) Q[h * 4 + i] = row[h];
    for (const q of qs) Q[h * 4 + q] = cat;
    const s = Q.slice(h * 4, h * 4 + 4), vals = s.filter(Boolean);
    if (!vals.length) row[h] = null; else { const c = {}; vals.forEach((v) => { c[v] = (c[v] || 0) + 1; }); row[h] = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0]; }
    persist('hub-hours');
  };
  const catLabel = (k) => (HR_CATS.find((x) => x[0] === k) || [null, k])[1];
  const catColor = (k) => (HR_CATS.find((x) => x[0] === k) || [null, null, '#777'])[2];

  const card = (t) => {
    const D = hrDoc(), row = (D.days[t]) || Array(24).fill(null), Q = (D.q && D.q[t]) || Array(96).fill(null);
    const now = new Date().getHours(), nowQ = Math.floor(new Date().getMinutes() / 15);
    const h = window.hqScope.h == null ? now : window.hqScope.h, s = window.hqScope.s;
    const scope = SCOPES.find((x) => x[0] === s) || SCOPES[0];
    const slotOf = (q) => Q[h * 4 + q] || (row[h] || null);
    const quarterCells = [0, 1, 2, 3].map((q) => { const c = slotOf(q); return `<div class="hq-q${c ? ' has' : ''}${h === now && q === nowQ ? ' now' : ''}" style="${c ? `background:${catColor(c)}` : ''}"><small>${hm(h, q)}</small><b>${c ? esc(catLabel(c)) : 'not marked'}</b></div>`; }).join('');
    const scopeBtns = SCOPES.map(([k, l]) => `<button type="button" class="hq-sc${k === s ? ' on' : ''}" data-q-scope="${k}">${esc(l)}</button>`).join('');
    const cats = HR_CATS.map(([k, l, c]) => `<button type="button" class="hq-c" style="--c:${c}" data-q-cat="${k}"><i></i>${esc(l)}</button>`).join('');
    const cells = Array.from({ length: 24 }, (_, x) => { const c = row[x]; return `<button type="button" class="hq-cell${x === h ? ' sel' : ''}${x === now ? ' now' : ''}" data-q-h="${x}" style="${c ? `background:${catColor(c)}` : ''}" aria-label="${hr(x)}${c ? ' ' + catLabel(c) : ' not marked'}"></button>`; }).join('');
    const marked = row.filter(Boolean).length;
    const colorBtns = COLORS.map((c, i) => `<button type="button" class="hq-col" style="background:${c}" data-q-color="${c}" aria-label="colour ${i + 1}"></button>`).join('');
    return `<section class="hm-card hq-card" aria-label="Mark your time"><div class="hq-h"><span class="hm-k">Mark your time</span><span class="hm-n">${marked} of 24 hours marked</span></div>
      <p class="hm-s">Marking ${esc(hm(h, 0).replace(':00', ''))}: ${esc(scope.length ? scope[1] : '')}. Pick a part of the hour, then a category.</p>
      <div class="hq-scopes">${scopeBtns}</div>
      <div class="hq-quarters">${quarterCells}</div>
      <div class="hq-cats">${cats}</div>
      <details class="hq-new"><summary>New category</summary><div class="hq-form"><input id="hq-name" maxlength="24" placeholder="Name, e.g. Shooting" aria-label="Category name"><div class="hq-cols">${colorBtns}</div><input type="hidden" id="hq-color" value="${COLORS[0]}"><button type="button" data-q-add="1">Add category</button></div></details>
      <div class="hq-strip">${cells}</div>
      ${window.hqScope.h != null ? `<button type="button" class="hm-back" data-q-h="${now}">Back to this hour</button>` : ''}</section>`;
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
    const t = todayIso(), c = (sel) => e.target.closest && e.target.closest(sel); let b;
    if ((b = c('[data-q-scope]'))) { e.preventDefault(); window.hqScope.s = b.dataset.qScope; if (typeof render === 'function') render(); return; }
    if ((b = c('[data-q-h]'))) { e.preventDefault(); const x = +b.dataset.qH; window.hqScope = { h: x === new Date().getHours() ? null : x, s: window.hqScope.s }; if (typeof render === 'function') render(); return; }
    if ((b = c('[data-q-cat]'))) { e.preventDefault(); e.stopImmediatePropagation(); const h = window.hqScope.h == null ? new Date().getHours() : window.hqScope.h; const sc = SCOPES.find((x) => x[0] === window.hqScope.s) || SCOPES[0]; apply(t, h, sc[2], b.dataset.qCat); if (typeof render === 'function') render(); return; }
    if ((b = c('[data-q-color]'))) { e.preventDefault(); const f = document.getElementById('hq-color'); if (f) f.value = b.dataset.qColor; document.querySelectorAll('.hq-col').forEach((x) => x.classList.toggle('on', x === b)); return; }
    if ((b = c('[data-q-add]'))) { e.preventDefault(); const name = (document.getElementById('hq-name')?.value || '').trim(); if (!name) return; const color = document.getElementById('hq-color')?.value || COLORS[0]; const key = 'c_' + Date.now().toString(36); const D = hrDoc(); D.custom = [...(D.custom || []), { key, label: name, color }]; persist('hub-hours'); HR_CATS.push([key, name, color]); if (typeof render === 'function') render(); }
  }, true);

  const st = document.createElement('style'); st.id = 'hq176-css';
  st.textContent = `.hq-card .hq-h{display:flex;justify-content:space-between;align-items:center}.hq-scopes,.hq-cats{display:flex;flex-wrap:wrap;gap:6px}.hq-sc,.hq-c{font:inherit;font-size:13px;color:var(--fg);background:transparent;border:1px solid var(--line);border-radius:99px;padding:7px 12px;min-height:36px;cursor:pointer}.hq-sc.on{border-color:#6fbf8e;color:#6fbf8e}.hq-c{display:inline-flex;align-items:center;gap:6px}.hq-c i{width:9px;height:9px;border-radius:3px;background:var(--c)}.hq-c:hover{border-color:var(--c)}
.hq-quarters{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.hq-q{border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:8px;display:grid;gap:2px;min-width:0;background:rgba(255,255,255,.03)}.hq-q.has{color:#0b0a09}.hq-q small{font-size:11px;color:var(--mute)}.hq-q.has small{color:rgba(0,0,0,.6)}.hq-q b{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hq-q.now{outline:1px solid #6fbf8e;outline-offset:1px}
.hq-new summary{cursor:pointer;color:var(--mute);font-size:13px}.hq-form{display:grid;gap:8px;margin-top:8px}.hq-form input{font:inherit;font-size:14px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:transparent;color:var(--fg);min-width:0}.hq-form button{justify-self:start;font:inherit;font-size:13px;color:#6fbf8e;background:transparent;border:1px solid rgba(111,191,142,.4);border-radius:99px;padding:6px 14px;cursor:pointer}.hq-cols{display:flex;gap:8px;flex-wrap:wrap}.hq-col{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}.hq-col.on{border-color:var(--fg)}
.hq-strip{display:grid;grid-template-columns:repeat(12,1fr);gap:3px}.hq-cell{height:22px;border-radius:6px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);cursor:pointer;padding:0;min-width:0}.hq-cell.sel{outline:2px solid var(--fg);outline-offset:1px}.hq-cell.now{outline:1px solid #6fbf8e;outline-offset:1px}`;
  if (!document.getElementById('hq176-css')) document.head.appendChild(st);
})();
