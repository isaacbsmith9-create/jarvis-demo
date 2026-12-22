// ===== hub144: the day view. One block shows the day: the clock and greeting, Up next, the life score ring, the day's tiles,
// the time ring and the 7-day habit dots. It is the top of the opening page and the whole of "Day at a glance".
// Every number comes from what is logged. Nothing logged shows "not logged", never a zero or a guess.
(function () {
  const fmtH = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`; };
  const tile = (label, big, sub, color) => `<div class="dg-tile" style="--c:${color}"><span class="dg-lab">${label}</span><b>${big}</b><small>${sub}</small></div>`;

  // the next thing on today's plan, after the current time
  const upNext = (t) => {
    const now = new Date().getHours() * 60 + new Date().getMinutes();
    const nxt = (hubSafe(() => wcEvents(t), []) || []).find((x) => x.st >= now);
    if (!nxt) return '<div class="dg-next dg-next-none"><span>Up next</span><b>Nothing else planned today</b></div>';
    const c = wcCatOfEv(nxt.ev);
    const isPlay = ['practice', 'train'].includes(nxt.ev.type), mins = nxt.en - nxt.st;
    const act = nxt.ev.done ? '<span class="dg-ok">Done</span>' : `<button type="button" class="btn sm primary" data-upnext="${nxt.ev.id}" data-play="${isPlay ? 1 : 0}" data-mins="${mins}">${isPlay ? 'Log ' + wcDur(mins) : 'Mark done'}</button>`;
    return `<div class="dg-next" style="--c:${c[3]}"><span>Up next</span><b>${wcEsc(nxt.ev.title || 'Untitled')}</b><small>${wcHm(nxt.st)} · ${wcDur(mins)}</small><div class="dg-act">${act}</div></div>`;
  };

  const dayTiles = (t) => {
    const sleepH = hubSafe(() => rb_slOf(t), null);
    const rec = hubSafe(() => hpReady(t), null);
    const trainMin = (hubSafe(() => exList(t), []) || []).reduce((a, x) => a + (+x.mins || 0), 0);
    const hasFood = hubSafe(() => entriesOf(t).length, 0) > 0;
    const food = hasFood ? hubSafe(() => totalsOf(t), null) : null;
    const kcalGoal = hubSafe(() => targets(t).calories, 2400);
    const tasks = hubSafe(() => tkAll(), []) || [];
    const done = tasks.filter((x) => x.done).length, open = tasks.filter((x) => !x.done).length;
    const strain = hubSafe(() => rb_strainOf(t), 0) || 0;
    return `<div class="dg-grid">
      ${tile('Sleep', sleepH == null ? 'not logged' : fmtH(sleepH), 'last night', '#8b7bff')}
      ${tile('Recovery', rec == null ? 'not logged' : `${Math.round(rec)}%`, 'today', '#3fd69b')}
      ${tile('Training', trainMin ? `${trainMin} min` : 'not logged', 'logged today', '#4da3ff')}
      ${tile('Nutrition', food ? food.calories.toLocaleString() : 'not logged', food ? `of ${Math.round(kcalGoal).toLocaleString()} kcal` : 'logged today', '#f2b33d')}
      ${tile('Tasks', done + open ? `${done} done` : 'not logged', done + open ? `${open} open` : 'no tasks yet', '#f472b6')}
      ${tile('Strain', strain ? strain.toFixed(1) : 'not logged', strain ? 'of 21 today' : 'no sessions logged', '#ff6b7a')}
    </div>`;
  };

  const timeCard = (t) => {
    const A = hubSafe(() => tmDay(t), []) || [], B = hubSafe(() => tmBy(A), {}) || {};
    const timeMin = Object.values(B).reduce((a, b) => a + b, 0);
    const topTime = Object.entries(B).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return `<section class="card dg-time"><div class="dg-tt"><b>${timeMin ? fmtH(timeMin / 60) : 'not logged'}</b><span>tracked today</span></div>
      ${topTime.length ? `<div class="dg-chips">${topTime.map(([k, m]) => `<span>${wcEsc(k)} ${wcDur(m)}</span>`).join('')}</div>` : '<p class="small">Nothing tracked yet. Start a timer in Time.</p>'}</section>`;
  };

  // Up next: one tap logs it. A practice or training block logs its minutes and is marked done.
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-upnext]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const id = b.dataset.upnext, t = todayIso();
    const P = plan(); const ev = (P.events || []).find((x) => x.id === id);
    if (ev) {
      if (b.dataset.play === '1') wlAdd(t, [{ name: ev.title || 'Basketball practice', type: 'skill', mins: +b.dataset.mins || 60 }], 'blk:' + id);
      ev.done = true; persist('aos-plan');
    }
    if (typeof render === 'function') render();
  }, true);

  // the whole day block (used at the top of the opening page and on the Day page)
  window.DayView = (t, opts = {}) => {
    const life = hubSafe(() => LXHero.lifeCard(t), '') || '';
    const habits = hubSafe(() => LXHero.habitDotsCard(t), '') || '<section class="card"><p class="small">No habits yet. Add them in Habits.</p></section>';
    return `${opts.clock !== false ? upNext(t) : ''}${window.DayExtra ? window.DayExtra(t) : ''}
      <section class="card dg-life">${life}</section>
      <p class="dg-kick">Your day so far</p>
      ${dayTiles(t)}
      ${timeCard(t)}
      ${habits}`;
  };

  HUB.day27 = (el) => {
    const t = todayIso();
    const date = parseIso(t).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    el.innerHTML = `<header class="dg-h"><p class="dg-date">${date}</p><h1>Day at a glance</h1></header>${window.DayView(t, { clock: false })}`;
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
  st.textContent = `.dg-h .dg-date{margin:0;text-transform:uppercase;letter-spacing:.12em;font-size:12px;color:var(--mute)}.dg-h h1{margin:2px 0 12px}
.dg-next{border:1px solid var(--line);border-left:4px solid var(--c,#8b7bff);border-radius:16px;padding:12px 14px;margin:0 0 12px;display:grid;gap:2px}
.dg-next span{font-size:11px;text-transform:uppercase;letter-spacing:.12em;color:var(--mute)}.dg-next b{font-size:17px}.dg-next small{color:var(--mute)}
.dg-act{margin-top:6px}.dg-ok{color:var(--good);font-weight:600;font-size:13px}.dg-life{padding:14px;margin-bottom:12px}.dg-kick{font-size:12px;text-transform:uppercase;letter-spacing:.14em;color:var(--mute);margin:14px 2px 4px}
.dg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:8px 0 12px}
.dg-tile{border:1px solid var(--line);border-radius:16px;padding:12px;display:grid;gap:2px;background:var(--surface)}
.dg-lab{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--mute)}
.dg-tile b{font-size:20px;font-variant-numeric:tabular-nums;color:var(--c)}
.dg-tile small{color:var(--mute);font-size:12px}
.dg-time{padding:14px;margin-bottom:12px}.dg-tt{display:flex;align-items:baseline;gap:8px}.dg-tt b{font-size:26px}.dg-tt span{color:var(--mute)}
.dg-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.dg-chips span{border:1px solid var(--line);border-radius:99px;padding:4px 10px;font-size:13px}`;
  if (!document.getElementById('dg-css')) document.head.appendChild(st);
})();
