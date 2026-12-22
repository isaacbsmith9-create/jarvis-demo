// ===== hub146: the 2027 goals inside the planner. Each Sunday review records where the four areas stand, and the next
// review shows the change. Progress comes from hub123 (steps ticked, or real logs when a goal is linked to one). Nothing
// is filled in when there are no goals or no log.
(function () {
  const AREAS = [['basketball', 'Basketball'], ['body', 'Body'], ['school', 'School'], ['life', 'Life']];
  const goalsIn = (area) => (hubSafe(() => g27Doc().goals, []) || []).filter((g) => g.area === area);
  // average progress for an area, or null when it has no goals
  const areaPct = (area) => {
    const G = goalsIn(area); if (!G.length) return null;
    return Math.round(G.reduce((a, g) => a + (hubSafe(() => g27Prog(g).pct, 0) || 0), 0) / G.length);
  };
  const snapshot = () => Object.fromEntries(AREAS.map(([k]) => [k, areaPct(k)]));

  const card = (t) => {
    const D = (hubSafe(() => doc('plan27'), null)) || {}, wk = mondayOf(t);
    const snaps = D.goalSnaps || {};
    const prev = Object.keys(snaps).filter((k) => k < wk).sort().pop();
    const now = snapshot();
    const rows = AREAS.map(([k, label]) => {
      const p = now[k], was = prev ? snaps[prev][k] : null;
      const delta = p != null && was != null ? p - was : null;
      const change = delta == null ? '' : delta === 0 ? ' · no change since last review' : ` · ${delta > 0 ? '+' : ''}${delta} since last review`;
      return p == null
        ? `<div class="g27x-row"><span>${label}</span><small>No goals yet. Set them on 2027 Goals.</small></div>`
        : `<div class="g27x-row"><span>${label}</span><div class="g27x-bar"><i style="width:${p}%"></i></div><b>${p}%</b><small>${change.replace(/^ · /, '')}</small></div>`;
    }).join('');
    return `<section class="card g27x"><h3>2027 goals</h3><p class="p27-s">${prev ? 'Compared with your last saved review.' : 'Saved with each Sunday review, so the change shows next week.'}</p>${rows}<button type="button" class="btn sm" data-goto="g27">Open 2027 Goals</button></section>`;
  };

  // planner page: goals card goes above the Sunday review
  hubSafe(() => {
    const _p = HUB.plan27;
    HUB.plan27 = (el) => {
      _p(el);
      const t = todayIso(), html = card(t);
      const review = [...el.querySelectorAll('.card')].find((c) => /Sunday review/.test(c.querySelector('h3')?.textContent || ''));
      if (review) review.insertAdjacentHTML('beforebegin', html); else el.insertAdjacentHTML('beforeend', html);
    };
  });

  // saving a Sunday review also records the snapshot
  window.addEventListener('submit', (e) => {
    const f = e.target; if (!f || !f.dataset || f.dataset.p27 !== 'review') return;
    const wk = mondayOf(todayIso());
    queueMicrotask(() => hubSafe(() => {
      const D = doc('plan27'); if (!D) return;
      D.goalSnaps = D.goalSnaps || {}; D.goalSnaps[wk] = snapshot(); persist('plan27');
      if (typeof render === 'function') render();
    }));
  }, true);

  const st = document.createElement('style'); st.id = 'g27x-css';
  st.textContent = `.g27x{margin:12px 0}.g27x h3{margin:0 0 4px}.g27x-row{display:grid;grid-template-columns:86px 1fr 44px;gap:4px 10px;align-items:center;margin:8px 0}.g27x-row>span{font-size:14px}.g27x-row b{text-align:right;font-variant-numeric:tabular-nums}.g27x-row small{grid-column:2 / span 2;color:var(--mute);font-size:12px}.g27x-bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden}.g27x-bar i{display:block;height:100%;background:var(--accent,#7c6cff)}`;
  if (!document.getElementById('g27x-css')) document.head.appendChild(st);
})();
