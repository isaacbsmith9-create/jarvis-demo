// ===== hub83: unslop pass — one line-icon set instead of emoji, quieter copy; bright app colors stay =====
// Extra line icons (same 24px / stroke style as HV_I in hub17).
Object.assign(HV_I, {
  '☀': '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  '📥': '<path d="M12 4v10m-4-4 4 4 4-4"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  '⚙': '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>',
  '🛡': '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/>',
  '🎤': '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  '🔁': '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>',
  '🗂': '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  '💵': '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>', '💰': '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
  '🧩': '<path d="M9 4h3a2 2 0 1 1 4 0h3v5a2 2 0 1 1 0 4v6h-5a2 2 0 1 0-4 0H4v-6a2 2 0 1 0 0-4V4z"/>',
  '✍': '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>', '📖': '<path d="M4 5h6a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h6z"/>',
  '🔊': '<path d="M4 10v4h4l5 4V6L8 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  '🏃': '<circle cx="14" cy="4.5" r="1.8"/><path d="M8 21l3-6 3 2v4M6 12l3-4 4 1 3 3 3 1M11 15l2-6"/>',
  '🛰': '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>',
  '🤼': '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14a5 5 0 0 1 5.5 5"/>',
  '👥': '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14a5 5 0 0 1 5.5 5"/>',
  '📸': '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', '📷': '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  '🛏': '<path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-8v5"/><circle cx="7" cy="11" r="1.5"/>',
  '🧹': '<path d="M14 4l-3 7M6 13h10l2 7H4z"/>', '⏱': '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2h4"/>', '⌛': '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M10 2h4"/>',
  '🔒': '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', '🔔': '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  '📞': '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>', '✉': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  '🎮': '<rect x="3" y="7" width="18" height="11" rx="5"/><path d="M7 12h4M9 10v4"/><circle cx="16" cy="11" r="1"/><circle cx="18" cy="13" r="1"/>',
  '🥗': '<path d="M4 11h16a8 8 0 0 1-16 0zM8 11c0-3 2-5 4-5s4 2 4 5"/>', '🍎': '<path d="M12 7c-4-2-8 0-8 5s3 9 5 9c1 0 2-.5 3-.5s2 .5 3 .5c2 0 5-4 5-9s-4-7-8-5zM12 7c0-2 1-3 3-4"/>',
  '🥤': '<path d="M7 7h10l-1.5 14h-7zM12 7l2-4"/>', '☕': '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 11h1.5a2.5 2.5 0 0 1 0 5H17"/>',
  '💬': '<path d="M4 5h16v11H9l-5 4z"/>', '🗣': '<path d="M4 5h16v11H9l-5 4z"/>', '❓': '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.5v.5"/>',
  '🔍': '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>', '🧘': '<circle cx="12" cy="5" r="2"/><path d="M4 18c3-1 5-2 8-2s5 1 8 2M12 9v5M8 12l4-2 4 2"/>',
  '😊': '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>', '🙂': '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
  '📉': '<path d="M4 6l6 6 4-4 6 7M20 11v4h-4"/>', '💻': '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19h20"/>', '🖥': '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19h20"/>',
  '🎓': '<path d="m2 9 10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>', '🏫': '<path d="m2 9 10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>', '🧮': '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
  '🦵': '<path d="M10 3v8l-3 9h4l3-8V3"/>', '🩺': '<path d="M6 3v6a4 4 0 0 0 8 0V3M10 13v3a4 4 0 0 0 8 0v-2"/><circle cx="18" cy="12" r="2"/>', '💊': '<rect x="3" y="9" width="18" height="6" rx="3" transform="rotate(-35 12 12)"/>',
  '🌡': '<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/>', '🥛': '<path d="M8 3h8v4l2 3v11H6V10l2-3z"/>', '🍳': '<circle cx="10" cy="13" r="6"/><circle cx="10" cy="13" r="2"/><path d="m15 9 6-6"/>',
});
['🔥', '🏆', '💪', '📚', '🏀', '🎯', '💧', '😴', '⚡', '📊', '📅', '🗓'].forEach((k) => { if (!HV_I[k] && HV_I[k + '️']) HV_I[k] = HV_I[k + '️']; });
// Plain glyphs that stay text: checks, crosses, stars (ratings), arrows, bullets.
const US_KEEP = new Set(['✓', '✔', '✕', '✗', '★', '☆', '←', '→', '↑', '↓', '↗', '↘', '·', '•', '◆', '◇', '▲', '▼', '♥']);
const US_RE = /(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}\u{23F0}-\u{23FA}\u{231A}\u{231B}\u{2190}-\u{21FF}\u{2934}\u{2935}\u{25B6}\u{1F1E6}-\u{1F1FF}])(?:\u{FE0F}|\u{200D}[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\u{FE0F}?|[\u{1F3FB}-\u{1F3FF}])*/gu;
const us_key = (e) => { const b = e.replace(/[\u{FE0F}\u{1F3FB}-\u{1F3FF}]/gu, '').replace(/\u{200D}.*/u, ''); return HV_I[e] ? e : HV_I[b] ? b : HV_I[b + '\u{FE0F}'] ? b + '\u{FE0F}' : null; };
const us_ic = (k) => `<svg class="us-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HV_I[k]}</svg>`;
// Skip what the person typed (notes, chat, journal) so their own emoji stay theirs; also skip inputs and code.
const US_SKIP = 'textarea,input,select,code,pre,svg,script,style,.us-raw,.nt-body,.jr-ai,.cch-msg,.vj-msg,.chat,.msg,.bubble,.kn-body,.note-body,[contenteditable]';
function usIcons(root) { if (!root) return; const W = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (US_RE.test(n.nodeValue) && !n.parentElement?.closest(US_SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) }), L = [];
  US_RE.lastIndex = 0; let n; while ((n = W.nextNode())) { L.push(n); US_RE.lastIndex = 0; }
  for (const t of L) { const s = t.nodeValue; US_RE.lastIndex = 0; let out = '', last = 0, any = false, m;
    while ((m = US_RE.exec(s))) { const e = m[0]; if (US_KEEP.has(e.replace(/\u{FE0F}/gu, ''))) continue; const k = us_key(e), lead = !s.slice(0, m.index).trim(), alone = !s.replace(e, '').trim();
      out += esc(s.slice(last, m.index)); last = m.index + e.length; any = true;
      if (k) out += us_ic(k); // decoration with a known meaning → line icon in the text's own color
      else if (!lead && !alone) out += esc(e); // an unknown emoji inside a sentence stays (could be meaningful)
      if ((k || lead || alone) && s[last] === ' ') last++; }
    if (!any) continue; out += esc(s.slice(last)); const sp = document.createElement('span'); sp.className = 'us-t'; sp.innerHTML = out; if (!sp.textContent.trim() && !sp.querySelector('svg')) { t.nodeValue = ''; continue; } t.replaceWith(sp); } }
{ const _r = render; render = function () { _r(); if (window.APP_MODE !== 'hub') return; hubSafe(() => usIcons(document.getElementById('view-hub'))); }; }
// Sheets, toasts and the top bar are drawn outside the view; catch them as they appear.
hubSafe(() => { const mo = new MutationObserver((M) => { for (const r of M) for (const a of r.addedNodes) if (a.nodeType === 1 && !a.closest?.('#view-hub, #vj, .vj, .vj-in, .cf-ov') && !a.closest?.(US_SKIP) && !a.querySelector?.('input, textarea')) usIcons(a); }); mo.observe(document.body, { childList: true, subtree: true }); });
// Copy: no exclamation marks in interface text.
hubSafe(() => { const _t = toast; toast = function (m, ...a) { return _t(typeof m === 'string' ? m.replace(/!+(?=\s|$)/g, '.').replace(/\.\.$/, '.') : m, ...a); }; });
// Clutter: inside an app, the page header's kicker repeats the app name shown just above it; empty placeholders add gaps.
{ const _r = render; render = function () { _r(); if (window.APP_MODE !== 'hub') return; hubSafe(() => { const vb = document.querySelector('#view-hub #vbody'), a = HubApps.get(happOn); if (!vb) return;
  if (a) { const nm = a.name.replace(/\s+/g, '').toLowerCase(); vb.querySelectorAll('.hub-head :is(small,.eyebrow,.kicker,p.k)').forEach((k) => { if (k.textContent.replace(/\s+/g, '').toLowerCase() === nm) k.hidden = true; }); }
   }); }; }
