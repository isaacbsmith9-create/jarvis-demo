// ===================== Home: bento launcher (style from the user's reference) =====================
// Numbered tiles with a soft color glow, emoji, title, live status (same nvInfo lines the nav uses) and an arrow.
// Opened by the bottom-bar "More" button and the sidebar logo; Today stays the page the app opens on.
// "All pages" still opens the full Everything sheet.
SUBS.hub.push(['home', 'Home']); hubSafe(() => { const T = NV_SEC.find((s) => s[0] === 'today'); if (T && !T[3].includes('home')) T[3].push('home'); H3_I.home = '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>'; });
const HM_T = [
  ['today', '☀️', 'Today', 'big', '#e0b44c', () => { const n = nowM(), nx = (hubSafe(() => dpItems(todayIso()), []) || []).find((x) => x.end > n); return nx ? `Next: ${nx.title} · ${tdClock(nx.st)}` : nvInfo('tasks') || 'Your day'; }],
  ['planner', '🗓️', 'Plan', 'wide', '#5b8def', () => nvInfo('planner')],
  ['habits', '✅', 'Habits', '', '#4cc26e', () => nvInfo('habits')],
  ['body', '💪', 'Body', '', '#2bb7d9', () => nvInfo('body')],
  ['game', '🏀', 'Game', 'wide', '#f08a3c', () => nvInfo('game')],
  ['directors', '🧠', 'Directors', '', '#9b7bff', () => nvInfo('directors')],
  ['tasks', '📚', 'Tasks', '', '#e86a92', () => nvInfo('tasks')],
  ['insights', '📊', 'Insights', 'wide', '#b98aa2', () => { const W = hubSafe(() => Ecosystem.training.week(mondayOf(todayIso())), null); return W ? `Training this week ${fmtDur(W.tot)}` : 'Trends & charts'; }],
  ['records', '📏', 'Records', '', '#3fd69b', () => 'Tests, PRs & search'],
  ['calendar', '📅', 'Calendar', '', '#6c7cff', () => nvInfo('calendar')],
];
function hmHtml() { const t = todayIso(), keys = new Set(SUBS.hub.map((s) => s[0])), L = HM_T.filter(([k]) => keys.has(k)), h = new Date().getHours();
  const name = hubSafe(() => (core()?.profile?.name || '').split(' ')[0], '') || '';
  return `<section class="hm"><div class="hm-h"><div><span class="hm-k">${fmtDL(t)}</span><h1>${h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}${name ? ', ' + esc(name) : ''}</h1></div><button type="button" class="btn sm ghost" data-hm="all">All pages</button></div>
    <div class="hm-grid">${L.map(([k, ic, l, sz, c, f], i) => `<button type="button" class="hm-t ${sz}" style="--c:${c}" data-h3go="${k}"><span class="hm-n">· ${String(i + 1).padStart(2, '0')}</span><span class="hm-e">${ic}</span><span class="hm-b"><b>${esc(l)}</b><small>${esc(hubSafe(f, '') || '')}</small></span><i class="hm-a">→</i></button>`).join('')}</div></section>`; }
HUB.home = (el) => { el.innerHTML = hmHtml(); };
queueMicrotask(() => hubSafe(() => { const _all = h3More; h3More = function () { if (window.APP_MODE === 'hub') return go('hub', 'home'); return _all(); }; window.__hmAll = _all; }));
document.addEventListener('click', (e) => { if (e.target.closest('[data-hm="all"]')) return hubSafe(() => window.__hmAll?.());
  const b = e.target.closest('.h3-brand b'); if (b && window.APP_MODE === 'hub') go('hub', 'home'); });
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub' || h3Active() !== 'home') return; document.querySelectorAll('#view-hub #vbody > .nw, #view-hub #vbody > .cp-nudge, #view-hub #vbody > .dp-nudge').forEach((x) => x.remove());
  document.querySelectorAll('.h3-tab [data-h3go]').forEach((b) => b.classList.remove('on')); document.querySelector('.h3-tab [data-h3="more"]')?.classList.add('on'); }); }; }
