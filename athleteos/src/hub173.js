// ===== hub173: "Still to log today" on the home screen. It lists only what has no entry today (sleep, readiness, food, water,
// training, habits not checked). Each item has a Log button to its existing page. A missing entry is shown as "not logged",
// not as a miss, and the card disappears once everything is logged. Nothing is written here.
(function () {
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  window.missingLogs = (t) => {
    const out = [];
    if (L(() => rb_slOf(t), null) == null) out.push({ label: 'Sleep for last night', go: 'recov', btn: 'Log sleep' });
    if (L(() => hpReady(t), null) == null) out.push({ label: 'Readiness check-in', go: 'recov', btn: 'Log readiness' });
    if (!L(() => hasFood(t), false)) out.push({ label: 'Food for today', go: 'fuel', btn: 'Log food' });
    if (!(Number(L(() => dayDoc(t)?.water, 0)) > 0)) out.push({ label: 'Water', go: 'fuel', btn: 'Log water' });
    if (!((L(() => exList(t), []) || []).length)) out.push({ label: 'Training (if you trained today)', go: 'workouts', btn: 'Log training' });
    const H = (L(() => hbDoc().list, []) || []).filter((h) => !h.auto);
    const left = H.filter((h) => !L(() => hbDone(h, t), false));
    if (H.length && left.length) out.push({ label: `${left.length} habit${left.length > 1 ? 's' : ''} to check off: ${left.slice(0, 3).map((h) => h.name || 'habit').join(', ')}${left.length > 3 ? '…' : ''}`, go: 'habits', btn: 'Check off' });
    return out;
  };
  const card = (items) => `<section class="stl" aria-label="Still to log today"><div class="stl-h"><span class="stl-k">Still to log today</span><b>${items.length}</b></div><ul>${items.map((x) => `<li><span>${x.label}</span><button type="button" data-goto="${x.go}">${x.btn}</button></li>`).join('')}</ul></section>`;

  const _r = render;
  render = function () {
    _r();
    hubSafe(() => {
      if (window.APP_MODE !== 'hub' || h3Active() !== 'home') return;
      const home = document.querySelector('#view-hub .hh-home'); if (!home) return;
      home.querySelectorAll('.stl').forEach((n) => n.remove());
      const items = window.missingLogs(todayIso());
      if (items.length) { const g = home.querySelector('.hh-grid'); if (g) g.insertAdjacentHTML('beforebegin', card(items)); }
    });
  };

  const st = document.createElement('style'); st.id = 'stl173-css';
  st.textContent = `.stl{background:linear-gradient(165deg,rgba(224,169,74,.10),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid rgba(224,169,74,.28);border-radius:16px;padding:14px 16px;margin:0 0 12px;display:grid;gap:8px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.stl-h{display:flex;justify-content:space-between;align-items:center}.stl-k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#e0a94a;font-weight:650}.stl-h b{font-size:18px;font-variant-numeric:tabular-nums;color:#e0a94a}
.stl ul{list-style:none;margin:0;padding:0;display:grid;gap:2px}.stl li{display:flex;justify-content:space-between;align-items:center;gap:10px;border-bottom:1px solid rgba(255,255,255,.06);padding:8px 0;font-size:14px}.stl li:last-child{border-bottom:0}.stl li button{font:inherit;font-size:12px;color:#e0a94a;background:rgba(224,169,74,.1);border:1px solid rgba(224,169,74,.4);border-radius:99px;padding:5px 12px;cursor:pointer;white-space:nowrap}.stl li button:hover{border-color:#e0a94a}`;
  if (!document.getElementById('stl173-css')) document.head.appendChild(st);
})();
