// ===== hub171: Plan, reorganised into four destinations: Overview, Planner, Execution, Time Intelligence. Every existing page
// is kept and placed inside one destination (nothing deleted, no data moved). Overview is new and reads only existing records.
// Mapping: Planner = day planner (planner) + calendar and week (calendar). Execution = Big 3 and focus (exec), tasks (tasks),
// inbox (inbox), decisions (decisions), action center (cmact), activity (activity). Time Intelligence = time dashboard (tdash),
// time records (time), and the 2027 time allocation (where my time went). Not found in the app, so not built: Campaigns,
// Deadlines as a page (deadlines show in the Command radar), and Forecast.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const PL = { cyan: '#22d3ee', blue: '#7aa7ff', amber: '#e0a94a', emerald: '#3fd69b' };
  const dayOfMs = (ms) => isoDate(new Date(ms));
  const hm = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const hrs = (m) => (m ? (Math.round(m / 6) / 10) + ' h' : '—');

  // destinations in the Plan group, in order
  hubSafe(() => {
    const gp = (typeof GR_DEF !== 'undefined') && GR_DEF.find((g) => g.id === 'gplan');
    if (gp) gp.tabs = ['plov', 'planner', 'execution', 'tintel'];
    const app = HubApps.get('gplan');
    if (app) { app.tabs = ['plov', 'planner', 'execution', 'tintel']; app.home = 'plov'; app.pages = [...new Set(['plov', 'planner', 'execution', 'tintel', ...(app.pages || []).filter((p) => !['calendar', 'tasks', 'tdash', 'exec', 'time'].includes(p))])]; }
    for (const [k, l] of [['plov', 'Overview'], ['execution', 'Execution'], ['tintel', 'Time Intelligence']]) { if (!SUBS.hub.some((x) => x[0] === k)) SUBS.hub.push([k, l]); HAPP_LBL[k] = l; }
    HAPP_LBL.planner = 'Planner';
  });

  // a small segmented control that switches between the existing pages inside a destination (no extra navigation level)
  // the original Day planner renderer, kept before the destination takes the name 'planner'
  const RAW = { planner: HUB.planner };
  const seg = (key, items, active) => `<nav class="pl-seg" aria-label="${key}">${items.map(([k, l]) => `<button type="button" class="${k === active ? 'on' : ''}" data-plseg="${key}:${k}">${esc(l)}</button>`).join('')}</nav>`;
  const host = (el, key, items, def) => {
    const cur = (window.plSeg = window.plSeg || {})[key] || def;
    el.innerHTML = `<div class="pl-dest">${seg(key, items, cur)}<div class="pl-host"></div></div>`;
    const h = el.querySelector('.pl-host');
    const pick = items.find(([k]) => k === cur) || items[0];
    hubSafe(() => { const fn = RAW[pick[0]] || HUB[pick[0]]; if (fn) fn(h); });
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-plseg]'); if (!b) return;
    e.preventDefault(); const [key, val] = b.dataset.plseg.split(':'); window.plSeg = window.plSeg || {}; window.plSeg[key] = val; if (typeof render === 'function') render();
  }, true);

  // destination renderers
  HUB.planner = (el) => host(el, 'planner', [['planner', 'Day'], ['calendar', 'Week and calendar']], 'planner');
  HUB.execution = (el) => host(el, 'execution', [['exec', 'Big 3 and focus'], ['tasks', 'Tasks'], ['inbox', 'Inbox'], ['decisions', 'Decisions'], ['cmact', 'Action center'], ['activity', 'Activity'], ['deadlines', 'Deadlines']], 'exec');
  HUB.tintel = (el) => {
    const t27 = () => window.t27 && window.t27.section ? window.t27.section() : '';
    el.innerHTML = `<div class="pl-dest">${seg('tintel', [['tdash', 'This week'], ['time', 'Time records'], ['t27', 'Where my time went'], ['forecast', 'Forecast']], (window.plSeg || {}).tintel || 'tdash')}<div class="pl-host"></div></div>`;
    const cur = (window.plSeg || {}).tintel || 'tdash', h = el.querySelector('.pl-host');
    if (cur === 't27') h.innerHTML = t27() || '<p class="pl-q">Time allocation is not available.</p>';
    else if (cur === 'forecast') { if (window.t172Forecast) window.t172Forecast(h); }
    else hubSafe(() => { const fn = RAW[cur] || HUB[cur]; if (fn) fn(h); });
  };

  // Overview: how today is planned, what needs doing, what is next, and whether the plans are being carried out
  HUB.plov = (el) => {
    const t = todayIso(), now = new Date().getHours() * 60 + new Date().getMinutes();
    const ev = L(() => wcEvents(t), []) || [];
    const sched = ev.reduce((a, x) => a + (x.en - x.st), 0), doneMin = ev.filter((x) => x.done).reduce((a, x) => a + (x.en - x.st), 0);
    const endOfDay = 21 * 60 + 30, busy = ev.filter((x) => !x.done && x.en > now).reduce((a, x) => a + Math.max(0, x.en - Math.max(x.st, now)), 0);
    const avail = Math.max(0, endOfDay - now);
    const remaining = Math.max(0, avail - busy);
    const pct = sched ? Math.round(doneMin / sched * 100) : null;
    const next = ev.find((x) => x.st >= now && !x.done);
    const tasks = L(() => tkCore().tasks, []) || [], all = L(() => tkAll(), []) || [];
    const doneToday = tasks.filter((x) => x.done && x.doneAt && dayOfMs(x.doneAt) === t).length;
    const openToday = all.filter((x) => !x.done && x.due === t).length, overdue = all.filter((x) => !x.done && x.due && x.due < t).length;
    const deadlines = (L(() => doc('life-school')?.items, []) || []).filter((x) => !x.done && x.due && x.due >= t && x.due <= shiftIso(t, 7)).slice(0, 3);
    const big3 = L(() => window.ExecPriorities ? window.ExecPriorities(t) : [], []) || [];
    const last7 = []; for (let i = 6; i >= 0; i--) { const d = shiftIso(t, -i); last7.push({ d, n: tasks.filter((x) => x.done && x.doneAt && dayOfMs(x.doneAt) === d).length }); }
    const thisWk = last7.reduce((a, x) => a + x.n, 0);
    const prevWk = (() => { let n = 0; for (let i = 13; i >= 7; i--) { const d = shiftIso(t, -i); n += tasks.filter((x) => x.done && x.doneAt && dayOfMs(x.doneAt) === d).length; } return n; })();
    const max = Math.max(1, ...last7.map((x) => x.n));
    const ring = (p, col) => { const C = 2 * Math.PI * 34; return `<svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="34" fill="none" stroke="currentColor" opacity=".12" stroke-width="8"/>${p == null ? '' : `<circle cx="42" cy="42" r="34" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(C * Math.min(1, p / 100)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 42 42)"/>`}</svg>`; };
    el.innerHTML = `<div class="plo">
      <section class="plo-c plo-hero" style="--c:${PL.cyan}"><div class="plo-r"><div class="plo-ring">${ring(pct, PL.cyan)}<div><b>${pct == null ? 'not set' : pct + '%'}</b><small>of scheduled time done</small></div></div>
        <div><span class="plo-k">Today's plan</span><div class="plo-kv"><div><b>${hrs(sched) === '—' ? 'none' : hrs(sched)}</b><span>scheduled</span></div><div><b>${hrs(avail)}</b><span>until 9:30 PM</span></div><div><b>${hrs(remaining)}</b><span>free after blocks</span></div></div><a class="plo-link" data-goto="wcal">Open day planner</a></div></div></section>
      <div class="plo-g">
        <section class="plo-c" style="--c:${PL.amber}"><span class="plo-k">Execution</span><div class="plo-kv"><div><b>${doneToday}</b><span>done today</span></div><div><b>${openToday}</b><span>left today</span></div><div><b class="${overdue ? 'plo-bad' : ''}">${overdue}</b><span>overdue</span></div></div>
          <span class="plo-sub">Upcoming deadlines</span>${deadlines.length ? deadlines.map((x) => `<div class="plo-row"><span>${esc(x.title)}</span><small>${esc(fmtD(x.due))}</small></div>`).join('') : '<p class="plo-q">No deadlines in the next seven days.</p>'}</section>
        <section class="plo-c" style="--c:${PL.cyan}"><span class="plo-k">Big 3</span>${big3.length ? big3.slice(0, 3).map((p, i) => `<div class="plo-row"><span><b>${i + 1}. ${esc(p.title)}</b><small>${esc(p.why || '')}</small></span><button type="button" class="plo-do" data-hh="done" data-hhid="${esc(p.id)}" aria-label="Complete ${esc(p.title)}">Done</button></div>`).join('') : '<p class="plo-q">Nothing ranks yet. Add a task or a goal step.</p>'}<a class="plo-link" data-goto="tasks">Open tasks</a></section>
        <section class="plo-c" style="--c:${PL.blue}"><span class="plo-k">Up next</span>${next ? `<div class="plo-row"><span><b>${esc(next.ev.title || 'Untitled')}</b><small>${hm(next.st)} to ${hm(next.en)}</small></span></div>` : '<p class="plo-q">Nothing else scheduled today.</p>'}</section>
        <section class="plo-c plo-wk" style="--c:${PL.emerald}"><span class="plo-k">This week</span><div class="plo-bars">${last7.map((x) => `<div><i style="height:${Math.round(x.n / max * 100)}%"></i><small>${parseIso(x.d).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</small><b>${x.n}</b></div>`).join('')}</div><div class="plo-kv"><div><b>${thisWk}</b><span>done, last 7 days</span></div><div><b class="${thisWk >= prevWk ? 'plo-up' : 'plo-bad'}">${thisWk - prevWk >= 0 ? '+' : ''}${thisWk - prevWk}</b><span>vs the 7 before</span></div></div></section>
      </div></div>`;
  };

  const st = document.createElement('style'); st.id = 'pl171-css';
  st.textContent = `:root.pl-on{--accent:#22d3ee !important}:root.pl-on.pl-planner{--accent:#7aa7ff !important}:root.pl-on.pl-execution{--accent:#e0a94a !important}:root.pl-on.pl-tintel{--accent:#3fd69b !important}:root.pl-on .ap-sub{display:none!important}
.plo{display:grid;gap:12px;max-width:1040px;margin:0 auto}.plo-c{background:linear-gradient(165deg,color-mix(in srgb,var(--c) 8%,transparent),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid color-mix(in srgb,var(--c) 22%,transparent);border-radius:18px;padding:16px;display:grid;gap:8px;align-content:start;min-width:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 18px 40px -26px rgba(0,0,0,.85)}
.plo-hero .plo-r{display:flex;gap:18px;align-items:center;flex-wrap:wrap}.plo-ring{position:relative;width:110px;height:110px;flex:none;color:var(--c);display:grid;place-items:center}.plo-ring svg{position:absolute;inset:0;width:110px;height:110px}.plo-ring div{display:grid;justify-items:center;text-align:center}.plo-ring b{font-size:18px;font-variant-numeric:tabular-nums;color:var(--fg)}.plo-ring small{font-size:10px;color:var(--mute);max-width:80px;line-height:1.2}
.plo-k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--c);font-weight:650}.plo-sub{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute);margin-top:4px}
.plo-kv{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.plo-kv div{display:grid;gap:2px}.plo-kv b{font-size:20px;font-variant-numeric:tabular-nums}.plo-kv span{font-size:11px;color:var(--mute)}
.plo-g{display:grid;gap:12px}@media (min-width:900px){.plo-g{grid-template-columns:1fr 1fr}.plo-wk{grid-column:1/-1}}
.plo-row{display:flex;justify-content:space-between;gap:10px;align-items:center;border-bottom:1px solid rgba(255,255,255,.06);padding:7px 0;font-size:14px}.plo-row small{display:block;color:var(--mute);font-size:12px}.plo-do{font:inherit;font-size:12px;color:var(--c);background:transparent;border:1px solid color-mix(in srgb,var(--c) 40%,transparent);border-radius:99px;padding:4px 10px;cursor:pointer;white-space:nowrap}
.plo-link{font-size:13px;color:var(--c);cursor:pointer;text-decoration:none;justify-self:start}.plo-q{margin:0;color:var(--mute);font-size:13px}.plo-bad{color:#e0766f}.plo-up{color:#3fd69b}
.plo-bars{display:flex;gap:8px;align-items:flex-end;height:120px}.plo-bars>div{flex:1;display:grid;justify-items:center;gap:3px;align-content:end;height:100%}.plo-bars i{display:block;width:100%;max-width:30px;min-height:3px;border-radius:7px;background:linear-gradient(180deg,var(--c),color-mix(in srgb,var(--c) 40%,transparent))}.plo-bars small{font-size:10px;color:var(--mute)}.plo-bars b{font-size:11px;font-variant-numeric:tabular-nums}
.pl-seg{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px}.pl-seg button{font:inherit;font-size:13px;color:var(--fg);background:transparent;border:1px solid var(--line);border-radius:99px;padding:6px 14px;cursor:pointer}.pl-seg button.on{border-color:var(--accent);color:var(--accent);background:color-mix(in srgb,var(--accent) 10%,transparent)}
.pl-q{margin:0;color:var(--mute);font-size:13px}`;
  if (!document.getElementById('pl171-css')) document.head.appendChild(st);

  // Plan palette and side submenu, only while a Plan destination is open
  const _r = render;
  render = function () { _r(); hubSafe(() => { const k = h3Active(), inPlan = ['plov', 'planner', 'execution', 'tintel'].includes(k), root = document.documentElement; root.classList.toggle('pl-on', inPlan); ['planner', 'execution', 'tintel'].forEach((x) => root.classList.toggle('pl-' + x, inPlan && k === x)); }); };
})();
