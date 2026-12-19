// ===== hub143: the opening page gets a proper top: the date, a greeting, the life score ring and the 7-day habit dots
// (the same cards as the launch screen). The empty "All clear" card is shorter. Nothing is removed from the page.
(function () {
  const hero = (el, t) => {
    if (!window.LXHero || !window.DayView || el.querySelector('.hm-hero')) return;
    const clock = new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const box = document.createElement('section');
    box.className = 'hm-hero';
    const dev = (typeof f27Device === 'function' ? f27Device() : 'phone');
    box.innerHTML = '<div class="hm-top"><span class="hm-clock">' + clock + '</span><span class="hm-dev" role="group" aria-label="Layout">' + ['phone', 'computer'].map((d) => '<button type="button" data-hmdev="' + d + '" class="' + (dev === d ? 'on' : '') + '">' + (d === 'phone' ? 'Phone' : 'Computer') + '</button>').join('') + '</span></div>'
      + '<h2 class="hm-greet">' + LXHero.greeting(new Date()) + '</h2>'
      + window.DayView(t)
      + '<button type="button" class="btn sm hm-go" data-go27="1">Full day view →</button>';
    el.prepend(box);
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-hmdev]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    try { localStorage.setItem('hub-device', b.dataset.hmdev); } catch {}
    if (typeof render === 'function') render();
  }, true);
  const tidyEmpty = (el) => {
    el.querySelectorAll('p, div').forEach((n) => {
      if (n.children.length === 0 && /No deadlines in the next week and no Top 3 picked/.test(n.textContent)) n.textContent = 'Nothing due this week. Add a task to start.';
    });
  };
  hubSafe(() => {
    for (const k of ['home', 'today']) {
      const _h = HUB[k];
      if (!_h) continue;
      HUB[k] = (el) => { _h(el); hubSafe(() => { hero(el, todayIso()); tidyEmpty(el); }); };
    }
  });
  const st = document.createElement('style'); st.id = 'hm143-css';
  st.textContent = `.hm-hero{padding:14px 4px 6px}
.hm-date{margin:0;text-transform:uppercase;letter-spacing:.12em;font-size:12px;color:var(--mute)}
.hm-top{display:flex;justify-content:space-between;align-items:baseline}.hm-clock{font-size:44px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--fg);line-height:1}.hm-greet{margin:6px 0 12px;font-size:20px;line-height:1.2;font-weight:600;color:var(--mute)}.hm-go{margin:8px 0 12px}.hm-dev{display:inline-flex;gap:2px;padding:2px;border-radius:999px;border:1px solid var(--line);background:var(--surface)}.hm-dev button{border:0;border-radius:999px;padding:4px 10px;font:inherit;font-size:12px;font-weight:600;background:none;color:var(--mute);cursor:pointer}.hm-dev button.on{background:var(--accent,#7c6cff);color:#fff}
.hm-hero .card{margin-top:10px}`;
  if (!document.getElementById('hm143-css')) document.head.appendChild(st);
})();
