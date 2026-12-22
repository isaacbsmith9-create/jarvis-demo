// ===== hub145: opening-page extras and a merge. Next game (from Season), the Sunday review card, and Time analytics sits under Time.
(function () {
  const daysBetween = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 86400000);
  const card = (kicker, big, sub, btn) => `<section class="card dx-card"><span class="dx-k">${kicker}</span><b>${big}</b><small>${sub}</small>${btn ? `<button type="button" class="btn sm" data-goto="${btn[1]}">${btn[0]}</button>` : ''}</section>`;

  window.DayExtra = (t) => {
    const ng = hubSafe(() => aos().profile?.nextGame, null);
    let out = '';
    if (ng && ng >= t) {
      const n = daysBetween(t, ng), when = parseIso(ng).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
      out += card('Next game', n === 0 ? 'Game day' : `in ${n} day${n === 1 ? '' : 's'}`, when, ['Open Season', 'season']);
    } else {
      out += card('Next game', 'No game scheduled', 'Add your next game in Season.', ['Open Season', 'season']);
    }
    if (parseIso(t).getDay() === 0) {
      const wk = mondayOf(t), D = hubSafe(() => doc('plan27'), null) || {}, saved = !!(D.reviews || {})[wk];
      out += card('Sunday review', saved ? 'Review saved' : 'Your week, in five minutes', saved ? 'You can edit it in the 2027 Planner.' : 'What you nailed, what slipped, and one focus.', ['Open review', 'plan27']);
    }
    return out;
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-goto]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); go('hub', b.dataset.goto);
  }, true);

  // Time analytics goes under Time, and leaves the menu (its page still works)
  const hide = ['tanal'];
  const strip = (arr) => (arr || []).filter((p) => !hide.includes(p));
  const cleanTree = (L) => (L || []).filter((n) => typeof n === 'string' ? !hide.includes(n) : true).map((n) => (typeof n === 'string' || !n.k) ? n : { ...n, k: cleanTree(n.k) });
  hubSafe(() => {
    for (const a of HubApps.list) { a.tabs = strip(a.tabs); a.pages = strip(a.pages); if (a.__pages) a.__pages = strip(a.__pages); }
    for (const g of Object.keys(GR_TREE)) GR_TREE[g] = cleanTree(GR_TREE[g]);
    const _td = HUB.tdash;
    HUB.tdash = (el) => {
      _td(el);
      const wrap = document.createElement('div'); wrap.className = 'td-merged';
      wrap.innerHTML = '<h2 class="dx-sec">Time analytics</h2><div class="td-anal"></div>';
      el.appendChild(wrap);
      hubSafe(() => HUB.tanal(wrap.querySelector('.td-anal')));
    };
  });
  const st = document.createElement('style'); st.id = 'hub145-css';
  st.textContent = `.dx-card{margin:12px 0;display:grid;gap:4px;justify-items:start}.dx-k{font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:var(--mute)}.dx-card b{font-size:20px}.dx-card small{color:var(--mute)}.dx-card .btn{margin-top:6px}.td-merged{margin-top:16px}.dx-sec{font-size:15px;margin:16px 0 8px}`;
  if (!document.getElementById('hub145-css')) document.head.appendChild(st);
})();
