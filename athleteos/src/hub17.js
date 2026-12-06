// ===================== Hub 3.0 — visual polish pass =====================
// Presentation only. 1) Card-title and briefing emoji become one consistent line-icon set (unknown emoji stay as-is).
// 2) Today: Customize moves into the greeting (no lonely header row), a real day-progress bar (scheduled items done or
// past), briefing trimmed of lines Priorities already shows and folded after 4, Upcoming as a light timeline,
// empty metrics say "Not set" instead of a bare dash, Top 3 / week goals get progress bars.
const HV_I = {
  '🎙': '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>', '✅': '<path d="M5 12.5 9.5 17 19 7.5"/>', '☑️': '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  '📬': '<path d="M3.5 13.5 6 5h12l2.5 8.5V19a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z"/><path d="M3.5 13.5h5l1 2h5l1-2h5"/>', '🧠': '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 0V5a1 1 0 0 0-3-1zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 0"/>',
  '🔥': '<path d="M12 21c4 0 6.5-2.6 6.5-6.2 0-4.3-3.5-6.3-4.3-10.3-1.9 1.4-3.2 3.4-3.4 5.7-.9-.7-1.5-1.8-1.6-2.9-2 1.7-3.7 4.3-3.7 7.5C5.5 18.4 8 21 12 21z"/>', '❤️': '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>', '💚': '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  '😴': '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', '🌙': '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', '💤': '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  '🩹': '<circle cx="12" cy="5" r="2"/><path d="M12 7.5v6M8 10l4-1 4 1M10 21l2-7.5 2 7.5"/>', '📈': '<path d="M4 18 9.5 12l3.5 3.5L20 8M15 8h5v5"/>', '📊': '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  '🧪': '<path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/>', '📏': '<rect x="3" y="8" width="18" height="8" rx="1.5"/><path d="M7 8v3M11 8v4M15 8v3M19 8v4"/>', '🏀': '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c2.5 2 2.5 10 0 12M18 6c-2.5 2-2.5 10 0 12"/>',
  '📚': '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13z"/>', '🗓️': '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', '🗓': '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  '📅': '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', '🎯': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>', '⚖️': '<path d="M12 4v16M6 20h12M5 8h14M5 8l-2.5 6a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z"/>',
  '📁': '<path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/>', '📌': '<path d="M9 3h6l-1 6 4 3H6l4-3zM12 12v9"/>', '🏆': '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/>',
  '💡': '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>', '🔎': '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>', '⚠️': '<path d="M12 4 2.5 20h19zM12 10v4.5M12 17.5v.5"/>',
  '🔗': '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>', '🕘': '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>', '🚀': '<path d="M12 3c3 2 5 6 4 11l-4 3-4-3c-1-5 1-9 4-11zM9 17l-2 4M15 17l2 4M12 10v.5"/>',
  '📝': '<path d="M6 3.5h9l4 4V20a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 20z"/><path d="M9 12h6M9 15.5h6"/>', '🏋️': '<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>', '⭐': '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
  '➡️': '<path d="M4 12h15M14 6l6 6-6 6"/>', '📋': '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM8.5 11h7M8.5 15h5"/>', '🍗': '<path d="M7 3v8a3 3 0 0 0 6 0V3M10 3v18"/><path d="M17 3c-1.7 0-3 2.5-3 6s1.3 4 3 4v8"/>', '💧': '<path d="M12 3.5s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  '🥩': '<path d="M7 3v8a3 3 0 0 0 6 0V3M10 3v18"/><path d="M17 3c-1.7 0-3 2.5-3 6s1.3 4 3 4v8"/>', '💪': '<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>', '⚡': '<path d="M13 3 5 13.5h6L10 21l9-11h-6z"/>', '🧭': '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  '🚨': '<path d="M12 4 2.5 20h19zM12 10v4.5M12 17.5v.5"/>', '👉': '<path d="M4 12h15M14 6l6 6-6 6"/>', '🍽': '<path d="M7 3v8a3 3 0 0 0 6 0V3M10 3v18"/><path d="M17 3c-1.7 0-3 2.5-3 6s1.3 4 3 4v8"/>', '⏰': '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M5 4 3 6M19 4l2 2"/>',
  '🗺️': '<path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z"/><path d="M9 4v13.5M15 6.5V20"/>', '🎬': '<rect x="3.5" y="7" width="17" height="13" rx="2"/><path d="M3.5 11h17M7 7l2-3M12 7l2-3M17 7l2-3"/>', '🌱': '<path d="M12 21v-8M12 13c0-4 3-7 8-7 0 4-3 7-8 7zM12 15c0-3-2.5-5.5-7-5.5 0 3.5 2.5 5.5 7 5.5z"/>', '🏔️': '<path d="M3 20 10 8l4 6 2-3 5 9z"/>',
};
const HV_TONE = { '🔥': 'warm', '❤️': 'rose', '💚': 'teal', '😴': 'violet', '🌙': 'violet', '💤': 'violet', '🏀': 'orange', '📚': 'cyan', '🏆': 'gold', '⭐': 'gold', '⚠️': 'rose', '🚨': 'rose', '💡': 'gold', '💧': 'cyan', '🎯': 'blue', '✅': 'teal', '☑️': 'teal', '⏰': 'gold', '🍗': 'lime', '🥩': 'lime', '🍽': 'lime' };
const hvSvg = (e) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HV_I[e]}</svg>`;
function hvIcons(root) {
  for (const s of root.querySelectorAll('.h3-emo:not(.hv), .h3-li:not(.hv)')) { const e = s.textContent.trim(), k = HV_I[e] ? e : HV_I[e.replace(/️/g, '')] ? e.replace(/️/g, '') : HV_I[e + '️'] ? e + '️' : null; s.classList.add('hv'); if (!k) continue; s.innerHTML = hvSvg(k); s.dataset.tone = HV_TONE[k] || HV_TONE[e] || 'indigo'; }
}
{ const _r = render; render = function () { _r(); if (window.APP_MODE !== 'hub') return; hubSafe(() => { const vb = document.querySelector('#view-hub #vbody'); if (vb) { hubSafe(() => h3Tiles(vb)); hubSafe(() => h3Lines(vb)); hvIcons(vb); } }); }; }
// ---------- Today polish ----------
function hvDay(t = todayIso()) { const n = nowM(), its = (hubSafe(() => tdItems(t), []) || []).filter((x) => x.type !== 'sleep'), done = its.filter((x) => x.done || x.st + (x.mins || 30) <= n).length; return { done, all: its.length, pct: its.length ? Math.round(done / its.length * 100) : 0 }; }
{ const _h = hxHero; hxHero = function () { const h = _h(), D = hvDay(), rd = hubSafe(() => hpReady(todayIso()), null);
  const bar = `<div class="hv-day"><div class="hv-dt"><span>${D.all ? `${D.done} of ${D.all} done` : 'Nothing scheduled'}</span>${rd != null ? `<span class="hv-rd ${rd >= 75 ? 'go' : rd >= 55 ? 'ok' : 'low'}">Readiness ${rd}</span>` : ''}</div><div class="hv-bar"><i style="width:${D.pct}%"></i></div></div>`;
  return h.replace('<div class="hx-next">', bar + '<div class="hx-next">').replace('<p class="hx-date">', '<button type="button" class="hv-cust" data-dz="open" aria-label="Customize Today">⚙︎</button><p class="hx-date">'); }; }
{ const _b = hxBrief; hxBrief = function (free) {
  let h = _b(free); const rows = [...h.matchAll(/<p class="h3-brief-line">([\s\S]*?)<\/p>/g)].map((m) => m[0]);
  const keep = rows.filter((r) => !/^<p class="h3-brief-line">(🚨|👉|Overdue)/.test(r) && !/Turn in /.test(r));
  if (rows.length) { const first = keep.slice(0, 4).join(''), more = keep.slice(4); h = h.replace(/<div class="hx-bl">[\s\S]*?<\/div>/, `<div class="hx-bl">${first}${more.length ? `<details class="hv-more"><summary>${more.length} more</summary>${more.join('')}</details>` : ''}</div>`); }
  return h; }; }
{ const _m = hxMetrics; hxMetrics = function () {
  const t = todayIso(), C = doc('gp-core')?.tasks || [], top = C.filter((x) => x.top === t), G = doc('hub-weekgoals')?.weeks?.[mondayOf(t)] || [];
  let h = _m().replace(/<b>—<\/b>/g, '<b class="hv-na">Not set</b>');
  if (top.length) h = h.replace(/(<small>Top 3<\/small><b>[^<]*<\/b><span>[^<]*<\/span>)/, `$1<div class="hv-mb"><i style="width:${Math.round(top.filter((x) => x.done).length / top.length * 100)}%"></i></div>`);
  if (G.length) h = h.replace(/(<small>Week goals<\/small><b>[^<]*<\/b><span>[^<]*<\/span>)/, `$1<div class="hv-mb"><i style="width:${Math.round(G.filter((g) => g.done).length / G.length * 100)}%"></i></div>`);
  return h; }; }
{ const _u = hxUpcoming; hxUpcoming = function () { return _u().replace('<ol class="hx-ul">', '<ol class="hx-ul hv-tl">'); }; }
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => { const head = el.querySelector('.hub-head'); if (head && el.querySelector('.hx-hero:not(.h5-off) .hv-cust')) head.classList.add('hv-headless'); }); }; }
// Briefing order: what to do next first, then the day's facts.
{ const _b = hxBrief; hxBrief = function (free) { const h = _b(free); try { const tp = document.createElement('template'); tp.innerHTML = h; const card = tp.content.firstElementChild, rec = card?.querySelector('.rec'), hl = card?.querySelector('.au-hl'), bh = card?.querySelector('.hx-bh'); if (rec && bh) bh.after(rec); if (hl && rec) rec.after(hl); return card ? card.outerHTML : h; } catch { return h; } }; }
{ const _b = hxBrief; hxBrief = function (free) { return _b(free).replace('>✦ Ask Hub Intelligence</button>', '>✦ Ask</button>').replace('>🔊 Read aloud</button>', '>🔊 Listen</button>').replace('>Plan my work</button>', '>Plan work</button>'); }; }
// Life category tiles, comparison rows and space kickers use the same icon set.
function hvIcons2(root) {
  const key = (e) => (HV_I[e] ? e : HV_I[e.replace(/️/g, '')] ? e.replace(/️/g, '') : HV_I[e + '️'] ? e + '️' : null);
  for (const s of root.querySelectorAll('.hx-li:not(.hv), .h4-ci:not(.hv), .hx-ai2:not(.hv), .hs-ic:not(.hv), .ac-ic:not(.hv)')) { const k = key(s.textContent.trim()); s.classList.add('hv'); if (!k) continue; s.innerHTML = hvSvg(k); s.dataset.tone = HV_TONE[k] || 'indigo'; }
  for (const p of root.querySelectorAll('.h5-kick:not(.hv)')) { p.classList.add('hv'); const m = p.textContent.match(/^(\S+)\s+(.*)$/), k = m && key(m[1]); if (k) p.innerHTML = `<span class="hv-k" data-tone="${HV_TONE[k] || 'indigo'}">${hvSvg(k)}</span>${esc(m[2])}`; }
  for (const b of root.querySelectorAll('.hx-ls b, .h5-st b')) if (b.textContent.trim() === '—') { b.textContent = 'Not set'; b.classList.add('hv-na'); }
}
{ const _r = render; render = function () { _r(); if (window.APP_MODE !== 'hub') return; hubSafe(() => { const vb = document.querySelector('#view-hub #vbody'); if (vb) hvIcons2(vb); }); }; }
