// ===================== Hub 2.0 — Phase 1b: app directory =====================
// One screen instead of a long scroll: search · Pinned · Recent · Core · Intelligence · Your applications · Hidden.
// Pin, hide and reorder (Edit) are saved to the account (doc "hub-apps" { pins, hidden, order }), so phone and laptop
// match. Recent = the apps' own last-used times (apLast). Each app keeps its accent color; icons are line SVGs.
const AD_SVG = {
  gp: '<path d="M8 6h11M8 12h11M8 18h11"/><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2"/>',
  school: '<path d="M3 8.5 12 4l9 4.5-9 4.5z"/><path d="M7 10.5V15c0 1.5 2.2 3 5 3s5-1.5 5-3v-4.5M21 8.5V14"/>',
  btc: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c2.5 2 2.5 10 0 12M18 6c-2.5 2-2.5 10 0 12"/>',
  rl: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M5.5 12h3l1.5-3 2.5 6 1.5-3h4.5"/>',
  ml: '<path d="M7 3v8a3 3 0 0 0 6 0V3M10 3v18"/><path d="M17 3c-1.7 0-3 2.5-3 6s1.3 4 3 4v8"/>',
  aos: '<path d="M13 3 5 13.5h6L10 21l9-11h-6z"/>',
};
const AD_COL = { gp: '#f59e0b', school: '#22d3ee', btc: '#fb923c', rl: '#10b981', ml: '#84cc16', aos: '#4f7dff' };
const AD_DESC = { gp: 'Daily plan, Top 3, routines', school: 'Classes, assignments, exams', btc: 'Shooting & handles sessions', rl: 'Readiness, sleep, body map', ml: 'Food, macros, water', aos: 'Performance lab: tests, shooting, games' };
const AD_NAME = { gp: 'Gameplan', school: 'Student Lens', btc: 'Training Center', rl: 'Recovery Lens', ml: 'MacroLens', aos: 'Athlete OS' };
const AD_CORE = [['today', 'Today', 'Your day at a glance'], ['calendar', 'Calendar', 'Month, week and day'], ['command', 'Tasks & deadlines', 'Everything due, plan your work'], ['goals', 'Goals', 'Long-term and weekly goals'], ['habits', 'Habits', 'Daily streaks'], ['life', 'Life', 'Every area of your life']];
const AD_INTEL = [['ask', 'Hub Intelligence', 'Ask anything about your data'], ['insights', 'Insights', 'Trends and comparisons'], ['report', 'Monthly report', 'Your month in numbers'], ['widget', 'Widget page', 'One-screen home-screen view']];
const adDoc = () => doc('hub-apps') || (cache['hub-apps'] = { v: 1, pins: [], hidden: [], order: [] });
let adQ = '', adEdit = false;
function adItems() {
  const last = hubSafe(() => apLast(), {}) || {}, D = adDoc();
  const tab = (grp) => ([k, n, d]) => ({ id: 'tab:' + k, grp, name: n, desc: d, ic: h3Ico(k), col: '#6366f1', go: k });
  const apps = AP_LIST.map((a) => ({ id: 'app:' + a.id, grp: 'apps', name: AD_NAME[a.id] || a.short, desc: AD_DESC[a.id] || '', ic: `<svg viewBox="0 0 24 24" class="h3-ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${AD_SVG[a.id] || ''}</svg>`, col: AD_COL[a.id] || '#6366f1', href: a.href, url: AP_URL + '#' + a.hash, last: last[a.id] || 0 }));
  const all = [...AD_CORE.map(tab('core')), ...AD_INTEL.map(tab('intel')), ...apps], ord = D.order || [];
  return all.sort((a, b) => { const i = ord.indexOf(a.id), j = ord.indexOf(b.id); return (i < 0 ? 999 : i) - (j < 0 ? 999 : j); });
}
function adTile(x, D) {
  const pin = (D.pins || []).includes(x.id), hid = (D.hidden || []).includes(x.id), open = x.href ? `href="${x.href}" data-ml` : `href="#hub-${x.go}" data-h3go="${x.go}"`;
  return `<li class="ad-it${hid ? ' hid' : ''}" style="--c:${x.col}"><a class="ad-main" ${open}><span class="ad-ic">${x.ic}</span><span class="ad-tx"><b>${esc(x.name)}</b><small>${esc(x.desc)}${x.last ? ` · ${hubSafe(() => apAgo(x.last), '')}` : ''}</small></span></a>
    ${adEdit ? `<span class="ad-ed"><button type="button" data-ad="up" data-id="${x.id}" aria-label="Move ${esc(x.name)} up">↑</button><button type="button" data-ad="down" data-id="${x.id}" aria-label="Move ${esc(x.name)} down">↓</button><button type="button" data-ad="hide" data-id="${x.id}">${hid ? 'Show' : 'Hide'}</button></span>` : `<button type="button" class="ad-pin${pin ? ' on' : ''}" data-ad="pin" data-id="${x.id}" aria-label="${pin ? 'Unpin' : 'Pin'} ${esc(x.name)}" aria-pressed="${pin}">${pin ? '★' : '☆'}</button>${x.url ? `<button type="button" class="ad-cp" data-h4copy="${esc(x.url)}" aria-label="Copy home-screen link for ${esc(x.name)}">⧉</button>` : ''}`}</li>`;
}
HUB.apps = (el) => {
  const D = adDoc(), L = adItems(), q = adQ.trim().toLowerCase(), match = (x) => !q || `${x.name} ${x.desc}`.toLowerCase().includes(q);
  const vis = L.filter((x) => adEdit || !(D.hidden || []).includes(x.id)).filter(match);
  const sec = (title, items, cls = '') => (items.length ? `<section class="ad-sec ${cls}"><h4>${title}</h4><ul class="ad-grid">${items.map((x) => adTile(x, D)).join('')}</ul></section>` : '');
  const pins = (D.pins || []).map((id) => vis.find((x) => x.id === id)).filter(Boolean), recent = vis.filter((x) => x.last).sort((a, b) => b.last - a.last).slice(0, 3);
  const hidden = L.filter((x) => (D.hidden || []).includes(x.id));
  el.innerHTML = `<section class="hub-head h5-head"><p class="h5-kick">⌘ MORE</p><h1>Apps</h1><p class="hub-sum">Everything in one place. Same data in every app.</p></section>
    <div class="ad-bar"><label class="ad-search"><svg viewBox="0 0 24 24" class="h3-ic" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg><input id="ad-q" type="search" placeholder="Search apps and sections" value="${esc(adQ)}" aria-label="Search apps"></label><button type="button" class="btn sm${adEdit ? ' primary' : ''}" data-ad="edit">${adEdit ? 'Done' : 'Edit'}</button></div>
    ${q ? sec('Results', vis) || '<p class="small muted">Nothing matches.</p>' : `${adEdit ? '<p class="small muted" style="margin:0 0 10px">Move items with ↑ ↓ and hide the ones you don’t use. Changes sync to all your devices.</p>' : ''}
      ${adEdit ? '' : sec('Pinned', pins, 'pins')}${adEdit ? '' : sec('Recent', recent, 'recent')}
      ${sec('Core', vis.filter((x) => x.grp === 'core'), 'compact')}${sec('Intelligence', vis.filter((x) => x.grp === 'intel'), 'compact')}${sec('Your applications', vis.filter((x) => x.grp === 'apps'), 'apps')}
      ${!adEdit && hidden.length ? `<p class="small muted ad-hidn">${hidden.length} hidden · <button type="button" class="linkish" data-ad="edit">Edit to show</button></p>` : ''}`}
    <details class="card ad-how"><summary><b>📱 Put an app on your home screen</b></summary><ol class="ap-steps"><li>Tap <b>⧉</b> next to an app to copy its link.</li><li>Open Safari, paste it and go.</li><li>Tap <b>Share</b> → <b>Add to Home Screen</b>.</li></ol><p class="small muted" style="margin:6px 0 0">Hub sections work too: add <b>#body</b>, <b>#life</b>, <b>#plan</b> or <b>#widget</b> to the end of ${esc(AP_URL)}.</p></details>`;
};
document.addEventListener('input', (e) => { if (e.target.id !== 'ad-q') return; adQ = e.target.value; const p = e.target.selectionStart; refresh(); const i = document.getElementById('ad-q'); if (i) { i.focus(); i.setSelectionRange(p, p); } });
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-ad]'); if (!b) return; e.preventDefault(); const k = b.dataset.ad, id = b.dataset.id, D = adDoc();
  if (k === 'edit') { adEdit = !adEdit; return refresh(); }
  if (k === 'pin') { D.pins = D.pins?.includes(id) ? D.pins.filter((x) => x !== id) : [...(D.pins || []), id]; }
  if (k === 'hide') { D.hidden = D.hidden?.includes(id) ? D.hidden.filter((x) => x !== id) : [...(D.hidden || []), id]; D.pins = (D.pins || []).filter((x) => x !== id); }
  if (k === 'up' || k === 'down') { const L = adItems(), grp = L.find((x) => x.id === id)?.grp, ids = L.map((x) => x.id), sib = L.filter((x) => x.grp === grp).map((x) => x.id), i = sib.indexOf(id), j = i + (k === 'up' ? -1 : 1); if (j < 0 || j >= sib.length) return; [sib[i], sib[j]] = [sib[j], sib[i]]; let n = 0; D.order = ids.map((x) => (L.find((y) => y.id === x).grp === grp ? sib[n++] : x)); }
  cache['hub-apps'] = { v: 1, ...D }; persist('hub-apps'); refresh();
});
