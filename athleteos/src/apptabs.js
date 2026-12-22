// ===================== Hub: every app runs through the Hub =====================
// 1. App bar: a row of every app (live number each) at the top of every Hub screen; tap to open it.
// 2. Direct links: the Hub link + "#gameplan", "#school", "#recovery", "#macros", "#training", "#athlete" opens that app
//    straight away (handled by an inline script in index.html before anything else runs), and "#command", "#today",
//    "#week", "#habits", "#apps" open that Hub tab. Same data everywhere — add each one to the home screen.
// 3. Apps tab: every app with its link (copy), home-screen steps and when you last used it.
// 4. "Falling through the cracks" card on Hub Today: apps not used for 3+ days (last activity in the event stream, or
//    last opened on this device via Suite.mount's localStorage "suite-opened"), with one thing to do there. ✕ hides one
//    for 3 days (doc "hub-apps-quiet" { snooze: { app: 'YYYY-MM-DD' } }).
const AP_URL = 'https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62';
const AP_LIST = [
  { id: 'gp', hash: 'gameplan', href: 'gameplan.html', emoji: '🗓', short: 'Gameplan' },
  { id: 'school', hash: 'school', href: 'student.html', emoji: '📚', short: 'School' },
  { id: 'btc', hash: 'training', href: 'btc.html', emoji: '🏀', short: 'Training' },
  { id: 'rl', hash: 'recovery', href: 'recovery.html', emoji: '💚', short: 'Recovery' },
  { id: 'ml', hash: 'macros', href: 'macrolens.html', emoji: '🍗', short: 'Macros' },
  { id: 'aos', hash: 'athlete', href: 'athlete.html', emoji: '⚡', short: 'Athlete OS' },
];
const AP_UNIT = { season: 'ppg', gp: 'done', school: 'due', btc: 'this wk', rl: 'ready', ml: 'kcal', aos: 'ready' };
const AP_DO = { gp: 'Plan tomorrow and set your Top 3', school: 'Check grades and what’s due', btc: 'Run a shooting or handles session', rl: 'Do the morning recovery check-in', ml: 'Log today’s meals', aos: 'Check training load and your goals' };
SUBS.hub.push(['apps', 'Apps']);
const apQuiet = () => doc('hub-apps-quiet') || (cache['hub-apps-quiet'] = { v: 1, snooze: {} });
function apLast() {
  const out = {}, t = todayIso();
  for (const e of hubSafe(() => evStream(shiftIso(t, -59), t), []) || []) if (e.app && (!out[e.app] || e.date > out[e.app])) out[e.app] = e.date;
  try { const o = JSON.parse(localStorage.getItem('suite-opened') || '{}'); for (const [k, ms] of Object.entries(o)) { const d = isoDate(new Date(ms)); if (!out[k] || d > out[k]) out[k] = d; } } catch {}
  return out;
}
const apAgo = (d) => { if (!d) return 'over 2 months ago'; const n = daysBetween(d, todayIso()); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
function apLive() { const m = {}; for (const a of hubSafe(() => hubApps(), []) || []) m[a.id] = a; return m; }
function apBar() {
  const L = apLive();
  return `<nav class="ap-bar" aria-label="Your apps">${AP_LIST.map((a) => { const x = L[a.id], c = EV_APPS[a.id]?.color || '#888'; return `<a class="ap-tab" href="${a.href}" data-ml style="--c:${c}"><span class="ap-e" aria-hidden="true">${a.emoji}</span><b>${a.short}</b><small>${x && x.big !== '—' ? esc(String(x.big)) + ' ' + AP_UNIT[a.id] : '—'}</small></a>`; }).join('')}</nav>`;
}
function apQuietList() {
  const last = apLast(), t = todayIso(), S = apQuiet().snooze || {};
  return AP_LIST.filter((a) => !['aos', 'season', 'calendar'].includes(a.id)).map((a) => ({ ...a, last: last[a.id] || null })).filter((a) => (!a.last || daysBetween(a.last, t) >= 3) && !(S[a.id] && S[a.id] > t));
}
function apQuietCard() {
  const L = apQuietList(); if (!L.length) return '';
  const live = apLive();
  return `<section class="card ap-quiet"><h3>💤 Falling through the cracks</h3><p class="small muted" style="margin:2px 0 8px">Apps you haven’t used in a while. One thing to do in each:</p>
    <ul class="ap-q">${L.map((a) => `<li style="--c:${EV_APPS[a.id]?.color}"><span class="ap-e" aria-hidden="true">${a.emoji}</span><div class="cc-rm"><b>${esc(EV_APPS[a.id]?.name || a.short)}</b><small>Last used ${apAgo(a.last)} · ${esc(AP_DO[a.id])}${live[a.id]?.line ? ' · ' + esc(live[a.id].line) : ''}</small></div><a class="btn sm" href="${a.href}" data-ml>Open</a><button type="button" class="btn sm ghost" data-apsnz="${a.id}" aria-label="Hide ${esc(a.short)} for 3 days">✕</button></li>`).join('')}</ul></section>`;
}
HUB.apps = (el) => {
  const last = apLast(), live = apLive();
  el.innerHTML = `<section class="hub-head"><h1>Apps</h1><p class="hub-sum">Every app runs through the Hub. Same data everywhere, so nothing gets out of sync.</p></section>
    <section class="card"><h3>📱 Put each app on your home screen</h3><ol class="ap-steps"><li>Tap <b>Copy link</b> on an app below.</li><li>Open Safari, paste it in the address bar and go.</li><li>Tap <b>Share</b> → <b>Add to Home Screen</b>, name it (e.g. “Gameplan”), tap <b>Add</b>.</li></ol><p class="tiny muted" style="margin:6px 0 0">Each icon opens straight into that app. Do it once per app.</p></section>
    <section class="card"><h3>Your apps</h3><ul class="ap-all">${[{ id: 'hub', hash: '', href: 'index.html#hub-today', emoji: '🏠', short: 'Hub' }, { id: 'cmd', hash: 'command', href: '#hub-command', emoji: '🧠', short: 'Command' }, ...AP_LIST].map((a) => { const url = AP_URL + (a.hash ? '#' + a.hash : ''), nm = a.id === 'hub' ? 'Hub' : a.id === 'cmd' ? 'Command Center' : a.id === 'season' ? 'Season Tracker' : a.id === 'calendar' ? 'Calendar' : EV_APPS[a.id]?.name || a.short, c = a.id === 'hub' ? '#14b8a6' : a.id === 'cmd' ? '#a78bfa' : EV_APPS[a.id]?.color;
      return `<li style="--c:${c}"><span class="ap-e" aria-hidden="true">${a.emoji}</span><div class="cc-rm"><b>${esc(nm)}</b><small class="ap-url">${esc(url)}</small><small>${['hub', 'cmd', 'season', 'calendar'].includes(a.id) ? 'Hub tab' : `Last used ${apAgo(last[a.id])}${live[a.id] && live[a.id].big !== '—' ? ' · ' + esc(String(live[a.id].big)) + ' ' + esc(live[a.id].unit) : ''}`}</small></div><button type="button" class="btn sm" data-apcopy="${esc(url)}">Copy link</button></li>`; }).join('')}</ul></section>`;
};
async function apCopy(url, btn) {
  try { await navigator.clipboard.writeText(url); btn.textContent = 'Copied ✓'; setTimeout(() => { btn.textContent = 'Copy link'; }, 1600); }
  catch { const s = btn.closest('li')?.querySelector('.ap-url'); if (s) { const r = document.createRange(); r.selectNodeContents(s); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); } toast('Press and hold the link to copy it'); }
}
// ---------- wiring ----------
{ const _r = RENDER.hub; RENDER.hub = (el, sub) => { _r(el, sub); hubSafe(() => { const v = el.closest('[id^="view-"]'); if (v && !v.querySelector('.ap-bar')) v.insertAdjacentHTML('afterbegin', apBar()); }); }; }
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => { const c = apQuietCard(); if (c) (el.querySelector('.hub-apps')?.closest('.card') || el.lastElementChild)?.insertAdjacentHTML('beforebegin', c); }); }; }
document.addEventListener('click', (e) => {
  const c = e.target.closest('[data-apcopy]'); if (c) return apCopy(c.dataset.apcopy, c);
  const s = e.target.closest('[data-apsnz]'); if (s) { const Q = apQuiet(); Q.snooze = { ...(Q.snooze || {}), [s.dataset.apsnz]: shiftIso(todayIso(), 3) }; persist('hub-apps-quiet'); toast('Hidden for 3 days'); refresh(); }
});
RC_SC.apps = ['📱', 'Apps', () => go('hub', 'apps')];
window.Ecosystem = { ...(window.Ecosystem || {}), apps: { last: apLast, quiet: apQuietList } };
