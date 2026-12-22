// ===== hub174: the app merge. Standalone apps move into their sections and leave the Apps shelf and side menu. Their pages
// are unchanged and their data is not moved. Each page is reached through its app's own home page, so nothing is guessed.
// Body: Habits shows inside Recovery (Macro Lens stays its own app). Training: Athlete OS, Training Center, Basketball
// Development Center, Basketball IQ Lab, Strength & Plyos. Life: Life OS, Life Systems, Life Intelligence, Money, MIND OS,
// Personal Growth, Knowledge & Learning, Second Brain, 365. Plan: Projects OS, Student Lens, Command Inbox under Execution.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TRAIN = ['athlete', 'btc', 'bdc', 'iq', 'strength'];
  const LIFE = ['life', 'lifesys', 'intel', 'money', 'mind', 'growth', 'learn', 'brain', 'y365'];
  const PLAN_EXTRA = ['projects', 'student', 'cmdinbox'];
  const HIDE = ['recovery', 'ghab', ...TRAIN, ...LIFE, ...PLAN_EXTRA, 'time'];

  // leave the Apps shelf and the side menu; the pages stay reachable from their sections
  hubSafe(() => { const D = apsDoc(); D.off = [...new Set([...(D.off || []), ...HIDE])]; persist('hub-apps2'); });

  const home = (id) => { const a = HubApps.get(id); return a ? { key: a.home, label: a.name } : null; };
  const items = (ids) => ids.map(home).filter((x) => x && x.key);
  const segHost = (el, key, list, def) => {
    const cur = (window.plSeg = window.plSeg || {})[key] || def;
    el.innerHTML = `<div class="mg-dest"><nav class="pl-seg" aria-label="${esc(key)}">${list.map((x) => `<button type="button" class="${x.key === cur ? 'on' : ''}" data-plseg="${esc(key)}:${esc(x.key)}">${esc(x.label)}</button>`).join('')}</nav><div class="mg-host"></div></div>`;
    const pick = list.find((x) => x.key === cur) || list[0];
    const h = el.querySelector('.mg-host');
    if (pick && HUB[pick.key]) hubSafe(() => HUB[pick.key](h)); else h.innerHTML = '<p class="mg-q">This page is not available yet.</p>';
  };

  HUB.trainhub = (el) => segHost(el, 'trainhub', items(TRAIN), TRAIN.map(home).find((x) => x)?.key);
  HUB.lifehub = (el) => segHost(el, 'lifehub', items(LIFE), (items(LIFE)[0] || {}).key);
  for (const [k, l] of [['trainhub', 'Training'], ['lifehub', 'Life']]) { if (!SUBS.hub.some((x) => x[0] === k)) SUBS.hub.push([k, l]); HAPP_LBL[k] = l; }
  hubSafe(() => {
    const G = (typeof GR_DEF !== 'undefined') ? GR_DEF : [];
    const gl = G.find((g) => g.id === 'glife'); if (gl && !gl.tabs.includes('lifehub')) gl.tabs = ['lifehub', ...gl.tabs];
    const gs = G.find((g) => g.id === 'gstr'); if (gs && !gs.tabs.includes('trainhub')) gs.tabs = ['trainhub', ...gs.tabs];
  });

  // Plan: Execution gains Projects OS, Student Lens and Command Inbox
  const execBase = [['exec', 'Big 3 and focus'], ['tasks', 'Tasks'], ['inbox', 'Inbox'], ['decisions', 'Decisions'], ['cmact', 'Action center'], ['activity', 'Activity'], ['deadlines', 'Deadlines']];
  HUB.execution = (el) => segHost(el, 'execution', [...execBase.map(([k, l]) => ({ key: k, label: l })), ...items(PLAN_EXTRA)], (window.plSeg || {}).execution || 'exec');

  // Body: Habits sits inside Recovery, below the sections already there
  hubSafe(() => {
    const R = HUB.recov; if (!R) return;
    HUB.recov = (el) => { R(el); hubSafe(() => { const h = home('ghab'); if (!h || !HUB[h.key]) return; const box = document.createElement('section'); box.className = 'bd-sub'; box.style.setProperty('--c', '#7cc4f0'); box.innerHTML = '<h3>Habits</h3><div class="bd-subb"></div>'; el.appendChild(box); HUB[h.key](box.querySelector('.bd-subb')); }); };
  });

  const st = document.createElement('style'); st.id = 'mg174-css';
  st.textContent = `.mg-dest{display:grid;gap:12px;max-width:1040px;margin:0 auto}.mg-q{margin:0;color:var(--mute);font-size:13px}`;
  if (!document.getElementById('mg174-css')) document.head.appendChild(st);
})();
