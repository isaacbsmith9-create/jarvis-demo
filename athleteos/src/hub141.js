// ===== hub141: Money is one page. Overview holds Income, Spending and Goals below it (their own pages still work, just not in the menu).
(function () {
  const hide = ['moneyinc', 'moneyspend', 'moneygoals'];
  const strip = (arr) => (arr || []).filter((p) => !hide.includes(p));
  const cleanTree = (L) => (L || []).filter((n) => typeof n === 'string' ? !hide.includes(n) : true).map((n) => (typeof n === 'string' || !n.k) ? n : { ...n, k: cleanTree(n.k) });
  hubSafe(() => {
    for (const a of HubApps.list) { a.tabs = strip(a.tabs); a.pages = strip(a.pages); if (a.__pages) a.__pages = strip(a.__pages); }
    for (const g of Object.keys(GR_TREE)) GR_TREE[g] = cleanTree(GR_TREE[g]);
    if (typeof HAPPS !== 'undefined' && HAPPS.money) {
      HAPPS.money.tabs = strip(HAPPS.money.tabs);
      if (typeof HAPPS.money.pages === 'function') { const pf = HAPPS.money.pages; HAPPS.money.pages = () => strip(pf()); }
    }
    const sections = [['moneyinc', 'Income', () => moIncome()], ['moneyspend', 'Spending', () => moSpend()], ['moneygoals', 'Goals', () => moGoals()]];
    HUB.money = (el) => {
      el.innerHTML = moOverview();
      const wrap = document.createElement('div'); wrap.className = 'mo-merged';
      wrap.innerHTML = sections.map(([id, label]) => `<h2 class="mo-sec">${label}</h2><div class="mo-${id}"></div>`).join('');
      el.appendChild(wrap);
      for (const [id, , render] of sections) hubSafe(() => { wrap.querySelector('.mo-' + id).innerHTML = render(); });
    };
  });
  const st = document.createElement('style'); st.id = 'h141-money-css';
  st.textContent = '.mo-merged{margin-top:16px}.mo-sec{font-size:15px;margin:18px 0 8px}';
  if (!document.getElementById('h141-money-css')) document.head.appendChild(st);
})();
