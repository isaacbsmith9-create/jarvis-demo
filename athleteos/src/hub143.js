// ===== hub143: the opening page gets a proper top: the date, a greeting, the life score ring and the 7-day habit dots
// (the same cards as the launch screen). The empty "All clear" card is shorter. Nothing is removed from the page.
(function () {
  const hero = (el, t) => {
    if (!window.LXHero || el.querySelector('.hm-hero')) return;
    const box = document.createElement('section');
    box.className = 'hm-hero';
    box.innerHTML = `<h2 class="hm-greet">${LXHero.greeting(new Date())}</h2>${LXHero.lifeCard(t)}${LXHero.habitDotsCard(t)}<button type="button" class="btn sm hm-go" data-go27="1">Day at a glance →</button>`;
    el.prepend(box);
  };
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
.hm-greet{margin:4px 0 12px;font-size:28px;line-height:1.15;font-weight:700;color:var(--fg)}
.hm-hero .card{margin-top:10px}`;
  if (!document.getElementById('hm143-css')) document.head.appendChild(st);
})();
