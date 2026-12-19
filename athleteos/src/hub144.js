// ===== hub144: Day at a glance — the one-screen day: life score ring, the day's numbers, the time ring and the 7-day habit dots.
// Every number comes from what is logged. Nothing logged shows "not logged", never a zero or a guess.
(function () {
  const fmtH = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };
  const tile = (label, big, sub, color) => `<div class="dg-tile" style="--c:${color}"><span class="dg-lab">${label}</span><b>${big}</b><small>${sub}</small></div>`;
  HUB.day27 = (el) => {
    const t = todayIso();
    const sleepH = hubSafe(() => rb_slOf(t), null);
    const rec = hubSafe(() => hpReady(t), null);
    const trainMin = (hubSafe(() => exList(t), []) || []).reduce((a, x) => a + (+x.mins || 0), 0);
    const food = hubSafe(() => entriesOf(t).length, 0) ? hubSafe(() => totalsOf(t), null) : null;
    const kcalGoal = hubSafe(() => targets(t).calories, 2400);
    const tasks = hubSafe(() => tkAll(), []) || [];
    const strain = hubSafe(() => rb_strainOf(t), 0) || 0;
    const done = tasks.filter((x) => x.done).length, open = tasks.filter((x) => !x.done).length;
    const A = hubSafe(() => tmDay(t), []) || [], B = hubSafe(() => tmBy(A), {}) || {};
    const timeMin = Object.values(B).reduce((a, b) => a + b, 0);
    const topTime = Object.entries(B).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const date = parseIso(t).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    el.innerHTML = `<header class="dg-h"><h1>Day at a glance</h1><p>${date}</p></header>
      <section class="card dg-life">${LXHero.lifeCard(t)}</section>
      <div class="dg-grid">
        ${tile('Sleep', sleepH == null ? 'not logged' : fmtH(sleepH), sleepH == null ? 'last night' : 'last night', '#8b7bff')}
        ${tile('Recovery', rec == null ? 'not logged' : `${Math.round(rec)}%`, 'today', '#3fd69b')}
        ${tile('Training', trainMin ? `${trainMin} min` : 'not logged', 'logged today', '#4da3ff')}
        ${tile('Nutrition', food ? food.calories.toLocaleString() : 'not logged', food ? `of ${Math.round(kcalGoal).toLocaleString()} kcal` : 'logged today', '#f2b33d')}
        ${tile('Strain', strain ? strain.toFixed(1) : 'not logged', strain ? 'of 21 today' : 'no sessions logged', '#ff6b7a')}
        ${tile('Tasks', done + open ? `${done} done` : 'not logged', done + open ? `${open} open` : 'no tasks yet', '#f472b6')}
      </div>
      <section class="card dg-time"><div class="dg-tt"><b>${timeMin ? fmtH(timeMin / 60) : 'not logged'}</b><span>tracked today</span></div>
        ${topTime.length ? `<div class="dg-chips">${topTime.map(([k, m]) => `<span>${wcEsc(k)} ${wcDur(m)}</span>`).join('')}</div>` : '<p class="small">Nothing tracked yet. Start a timer in Time.</p>'}</section>
      ${LXHero.habitDotsCard(t) || '<section class="card"><p class="small">No habits yet. Add them in Habits.</p></section>'}`;
  };
  SUBS.hub.push(['day27', 'Day at a glance']);
  HAPP_LBL.day27 = 'Day at a glance';
  queueMicrotask(() => hubSafe(() => {
    const L = HubApps.get('glife'); if (!L) return;
    if (!L.pages.includes('day27')) L.pages.unshift('day27');
    if (!L.tabs.includes('day27')) L.tabs.unshift('day27');
  }));
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-go27]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation(); go('hub', 'day27');
  }, true);
  const st = document.createElement('style'); st.id = 'dg-css';
  st.textContent = `.dg-h h1{margin:0}.dg-h p{margin:2px 0 12px;color:var(--mute)}
.dg-life{padding:14px}.dg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0}
.dg-tile{border:1px solid var(--line);border-radius:16px;padding:12px;display:grid;gap:2px;background:var(--surface)}
.dg-tile:first-child{grid-column:span 2}
.dg-lab{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--mute)}
.dg-tile b{font-size:22px;font-variant-numeric:tabular-nums;color:var(--c)}
.dg-tile small{color:var(--mute);font-size:12px}
.dg-time{padding:14px;margin-bottom:12px}.dg-tt{display:flex;align-items:baseline;gap:8px}.dg-tt b{font-size:26px}.dg-tt span{color:var(--mute)}
.dg-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.dg-chips span{border:1px solid var(--line);border-radius:99px;padding:4px 10px;font-size:13px}`;
  if (!document.getElementById('dg-css')) document.head.appendChild(st);
})();
