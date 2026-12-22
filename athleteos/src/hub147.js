// ===== hub147: three additions. (1) February check-in on the opening page, Feb 1 to 28. (2) Game day: the pregame
// routines show on the opening page on a game day. (3) Weekly review is part of the 2027 Planner (it was a second weekly review page).
(function () {
  const FEB = (t) => t.startsWith('2027-02');
  const feb = (t) => {
    if (!FEB(t)) return '';
    const D = hubSafe(() => doc('plan27'), null) || {};
    if ((D.febAck || '') === '2027-02') return '';
    const weeks = Object.keys(D.reviews || {}).filter((k) => k.startsWith('2027-')).length;
    const jan1 = '2027-01-01', total = Math.max(1, Math.ceil((parseIso(t) - parseIso(jan1)) / 86400000 / 7));
    return `<section class="card dx-card"><span class="dx-k">February check-in</span><b>${Math.min(weeks, total)} of ${total} weeks reviewed</b><small>${weeks ? 'Most plans stop here. You are still going.' : 'No reviews saved yet. Start with this week.'}</small><div class="dx-row"><button type="button" class="btn sm primary" data-febk="keep">Keep going</button><button type="button" class="btn sm" data-goto="plan27">Restart with one thing</button></div></section>`;
  };
  const gameDay = (t) => {
    const games = (hubSafe(() => itemsOn(t), []) || []).filter((x) => x.type === 'game');
    if (!games.length) return '';
    const routines = (hubSafe(() => routinesOn(t), []) || []).filter((r) => r.cat === 'pregame');
    const g = (hubSafe(() => wcEvents(t), []) || []).find((x) => x.ev.type === 'game');
    const when = g ? `${wcHm(g.st)} · ${wcDur(g.en - g.st)}` : 'Time not set in the calendar';
    return `<section class="card dx-card"><span class="dx-k">Game day</span><b>${g ? 'Tip-off ' + wcHm(g.st) : 'Game today'}</b><small>${when}</small>${routines.length ? `<div class="dx-row">${routines.map((r) => `<button type="button" class="btn sm" data-act="run-routine" data-id="${r.id}" data-date="${t}">▶ ${wcEsc(r.name)}</button>`).join('')}</div>` : '<small>No pregame routine yet. Add one in Routines.</small>'}</section>`;
  };
  // the opening page's extras: the day's game, then February
  const _extra = window.DayExtra;
  window.DayExtra = (t) => (_extra ? _extra(t) : '') + gameDay(t) + feb(t);
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-febk]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const P = doc('plan27') || (cache.plan27 = { focus: {}, reviews: {}, daily: {} }); P.febAck = '2027-02'; persist('plan27');
    if (typeof render === 'function') render();
  }, true);

  // (3) Weekly review lives in the planner; it leaves the menu
  const hide = ['review'];
  const strip = (arr) => (arr || []).filter((p) => !hide.includes(p));
  const cleanTree = (L) => (L || []).filter((n) => typeof n === 'string' ? !hide.includes(n) : true).map((n) => (typeof n === 'string' || !n.k) ? n : { ...n, k: cleanTree(n.k) });
  hubSafe(() => {
    for (const a of HubApps.list) { a.tabs = strip(a.tabs); a.pages = strip(a.pages); if (a.__pages) a.__pages = strip(a.__pages); }
    for (const g of Object.keys(GR_TREE)) GR_TREE[g] = cleanTree(GR_TREE[g]);
    const _p = HUB.plan27;
    HUB.plan27 = (el) => {
      _p(el);
      const wrap = document.createElement('div'); wrap.className = 'pl-review';
      wrap.innerHTML = '<h2 class="dx-sec">Weekly review</h2><div class="pl-rv"></div>';
      el.appendChild(wrap);
      hubSafe(() => HUB.review(wrap.querySelector('.pl-rv')));
    };
  });
  const st = document.createElement('style'); st.id = 'hub147-css';
  st.textContent = `.dx-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}.pl-review{margin-top:16px}`;
  if (!document.getElementById('hub147-css')) document.head.appendChild(st);
})();
