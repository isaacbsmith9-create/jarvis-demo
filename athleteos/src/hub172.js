// ===== hub172: the parts of the Plan brief that were still open. Deadlines (Execution), Forecast (Time Intelligence, built
// from your planned blocks for the next 7 days and your tracked time over the last 4 weeks, no invented numbers), and the
// right-hand panel as a compact, collapsible Today panel with deadlines. Campaigns is not in the app, so it is not built.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const hrs = (m) => (m ? (Math.round(m / 6) / 10) + ' h' : '—');

  // all open deadlines: school items and open tasks with a due date
  const deadlinesIn = (t, days) => {
    const end = shiftIso(t, days);
    const school = (L(() => doc('life-school')?.items, []) || []).filter((x) => !x.done && x.due && x.due >= t && x.due <= end).map((x) => ({ title: x.title, due: x.due, src: 'School' }));
    const tasks = (L(() => tkAll(), []) || []).filter((x) => !x.done && x.due && x.due >= t && x.due <= end).map((x) => ({ title: x.title, due: x.due, src: x.proj ? 'Project' : 'Task' }));
    return [...school, ...tasks].sort((a, b) => a.due.localeCompare(b.due));
  };
  const overdue = (t) => (L(() => tkAll(), []) || []).filter((x) => !x.done && x.due && x.due < t).map((x) => ({ title: x.title, due: x.due, src: 'Overdue' }));

  HUB.deadlines = (el) => {
    const t = todayIso(), over = overdue(t), soon = deadlinesIn(t, 14);
    const row = (x) => `<div class="dl-row"><span><b>${esc(x.title)}</b><small>${esc(x.src)}</small></span><em>${esc(fmtD(x.due))}</em></div>`;
    el.innerHTML = `<div class="dl">
      <section class="dl-c" style="--c:#e0a94a"><span class="dl-k">Overdue</span>${over.length ? over.slice(0, 20).map(row).join('') : '<p class="dl-q">Nothing overdue.</p>'}</section>
      <section class="dl-c" style="--c:#e0a94a"><span class="dl-k">Next 14 days</span>${soon.length ? soon.map(row).join('') : '<p class="dl-q">No deadlines in the next 14 days.</p>'}</section>
      <p class="dl-q">Deadlines come from your school items and tasks with a due date. Nothing is added or moved here.</p></div>`;
  };

  // forecast: planned time for the next 7 days, and a typical week from tracked time over the last 4 weeks
  window.t172Forecast = (el) => {
    const t = todayIso(), T = window.t27;
    if (!T) { el.innerHTML = '<p class="dl-q">Forecast needs the time records.</p>'; return; }
    const next = T.span(t, shiftIso(t, 6)), past = T.span(shiftIso(t, -27), shiftIso(t, -1));
    const plannedNext = T.KEYS.reduce((a, k) => { a[k] = next.reduce((s, x) => s + (x.planned[k] || 0), 0); return a; }, {});
    const typicalWeek = T.KEYS.reduce((a, k) => { a[k] = past.reduce((s, x) => s + (x.tracked[k] || 0), 0) / 4; return a; }, {});
    const pTot = Object.values(plannedNext).reduce((a, b) => a + b, 0), tTot = Object.values(typicalWeek).reduce((a, b) => a + b, 0);
    const pastHasRecord = past.some((x) => x.hasRecord);
    const max = Math.max(1, ...T.KEYS.map((k) => Math.max(plannedNext[k], typicalWeek[k])));
    const rows = T.CATS.map(([k, n, c]) => `<tr><td><i style="background:${c}"></i>${esc(n)}</td><td>${plannedNext[k] ? hrs(plannedNext[k]) : '—'}</td><td>${pastHasRecord && typicalWeek[k] ? hrs(typicalWeek[k]) : '—'}</td><td><div class="fc-bar"><i style="width:${Math.round(plannedNext[k] / max * 100)}%;background:${c}"></i></div></td></tr>`).join('');
    el.innerHTML = `<div class="fc"><section class="fc-c"><span class="fc-k">Forecast, next 7 days</span><div class="fc-kv"><div><b>${hrs(pTot) === '—' ? 'none' : hrs(pTot)}</b><span>planned on the calendar</span></div><div><b>${pastHasRecord ? hrs(tTot) : 'not logged'}</b><span>typical week, tracked (last 4 weeks)</span></div></div>
      <table class="fc-t"><thead><tr><th>Category</th><th>Planned next 7 days</th><th>Typical week, tracked</th><th></th></tr></thead><tbody>${rows}</tbody></table>
      <p class="dl-q">Planned is what is on the calendar. Typical week is an average of the last four weeks of tracked time; it is empty where nothing was logged, not zero.</p></section></div>`;
  };

  // right-hand panel: a compact Today panel with deadlines, collapsible
  const _ac = apCtx;
  apCtx = function () {
    _ac();
    const el = document.getElementById('ap-ctx'); if (!el) return;
    const collapsed = !!window.apCtxCollapsed;
    el.classList.toggle('ap-collapsed', collapsed);
    if (!el.querySelector('.ap-ctx-tog')) el.insertAdjacentHTML('afterbegin', `<button type="button" class="ap-ctx-tog" data-apctx="1" aria-expanded="${!collapsed}">${collapsed ? 'Show Today' : 'Hide'}</button>`);
  };
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-apctx]'); if (!b) return; e.preventDefault(); window.apCtxCollapsed = !window.apCtxCollapsed; if (typeof apCtx === 'function') apCtx(); }, true);

  const st = document.createElement('style'); st.id = 'hub172-css';
  st.textContent = `.dl,.fc{display:grid;gap:12px;max-width:1040px;margin:0 auto}.dl-c,.fc-c{background:linear-gradient(165deg,color-mix(in srgb,var(--c,#e0a94a) 8%,transparent),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid color-mix(in srgb,var(--c,#3fd69b) 22%,transparent);border-radius:18px;padding:16px;display:grid;gap:6px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 18px 40px -26px rgba(0,0,0,.85)}
.dl-k,.fc-k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--c,#e0a94a);font-weight:650}.dl-q{margin:0;color:var(--mute);font-size:13px}
.dl-row{display:flex;justify-content:space-between;gap:10px;align-items:center;border-bottom:1px solid rgba(255,255,255,.06);padding:8px 0;font-size:14px}.dl-row small{display:block;color:var(--mute);font-size:12px}.dl-row em{font-style:normal;font-variant-numeric:tabular-nums;color:var(--mute);font-size:13px;white-space:nowrap}
.fc-kv{display:grid;grid-template-columns:1fr 1fr;gap:10px}.fc-kv div{display:grid;gap:2px}.fc-kv b{font-size:20px;font-variant-numeric:tabular-nums}.fc-kv span{font-size:12px;color:var(--mute)}
.fc-t{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.fc-t th{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--mute);text-align:left;padding:5px 4px}.fc-t td{padding:7px 4px;border-top:1px solid rgba(255,255,255,.06)}.fc-t td:not(:first-child):not(:last-child){text-align:right}.fc-t i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px}.fc-bar{height:6px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden;min-width:60px}.fc-bar i{display:block;height:100%;margin:0;border-radius:99px}
.ap-ctx-tog{font:inherit;font-size:12px;color:var(--mute);background:transparent;border:1px solid var(--line);border-radius:99px;padding:3px 10px;cursor:pointer;justify-self:end}.ap-collapsed > :not(.ap-ctx-tog){display:none!important}`;
  if (!document.getElementById('hub172-css')) document.head.appendChild(st);
})();
