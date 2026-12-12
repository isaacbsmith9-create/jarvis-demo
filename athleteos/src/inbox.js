// ===================== Hub: messages inside the Hub =====================
// The same messages the phone pushes send (morning brief, 3:37 PM due-tomorrow nudge, 8:44 PM recap, Sunday 6:52 PM week
// in review) appear at the top of Hub Today as soon as their time has come, built live from your data, plus "👉 Do now"
// (the top Right-now pick) every time you open the Hub. Newest unread one is open; "Got it" marks it read for today
// (doc "hub-inbox" { read: { date: [id] } }); read ones fold into one line you can reopen. Loads last (top of the page).
let ibOpen = null;
const ibDoc = () => doc('hub-inbox') || (cache['hub-inbox'] = { v: 1, read: {} });
function ibMsgs(t = todayIso()) {
  const n = nowM(), dow = parseIso(t).getDay(), out = [];
  if (n >= 4 * 60) { const B = hubSafe(() => briefFor(t), null); if (B?.text) out.push({ id: 'brief', at: 6 * 60, icon: '☀️', title: 'Morning brief', text: B.text }); }
  if (n >= 15 * 60 + 37) { const N = hubSafe(() => cpNudge(t), null); if (N?.text && !/^✅/.test(N.text)) out.push({ id: 'nudge', at: 15 * 60 + 37, icon: '⏰', title: 'Due soon', text: N.text }); }
  if (n >= 20 * 60 + 44) { const R = hubSafe(() => r3Recap(t), null); if (R?.text) out.push({ id: 'recap', at: 20 * 60 + 44, icon: '🌙', title: 'Evening recap', text: R.text }); }
  if (dow === 0 && n >= 18 * 60 + 52) { const s = hubSafe(() => swStats(t), null); if (s) out.push({ id: 'week', at: 18 * 60 + 52, icon: '📊', title: 'Week in review', text: swText(s) + '\n🔄 Do your Sunday reset.' }); }
  return out.sort((a, b) => b.at - a.at);
}
function ibCard() {
  const t = todayIso(), M = ibMsgs(t), read = new Set(ibDoc().read?.[t] || []), un = M.filter((m) => !read.has(m.id));
  const now = (hubSafe(() => r3Now(), []) || [])[0], open = ibOpen ?? un[0]?.id ?? null;
  if (!M.length && !now) return '';
  const msg = (m) => `<div class="ib-m${read.has(m.id) ? ' read' : ''}"><button type="button" class="ib-h" data-ibx="${m.id}" aria-expanded="${open === m.id}"><span>${m.icon} <b>${m.title}</b></span>${read.has(m.id) ? '' : '<i class="ib-dot" aria-label="unread"></i>'}</button>
    ${open === m.id ? `<div class="ib-b">${m.text.split('\n').map((l) => `<p>${esc(l)}</p>`).join('')}${read.has(m.id) ? '' : `<button type="button" class="btn sm" data-ibread="${m.id}">Got it</button>`}</div>` : ''}</div>`;
  return `<section class="card ib-card"><div class="row" style="justify-content:space-between"><h3>📬 For you${un.length ? ` <span class="ib-n">${un.length}</span>` : ''}</h3><span class="tiny muted">${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span></div>
    ${now ? `<div class="ib-now"><small>👉 DO NOW</small><b>${esc(now.title)}</b>${now.why ? `<span>${esc(now.why)}</span>` : ''}</div>` : ''}
    ${M.map(msg).join('')}</section>`;
}
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => el.querySelector('.hub-head')?.insertAdjacentHTML('afterend', ibCard())); }; }
document.addEventListener('click', (e) => {
  const x = e.target.closest('[data-ibx]'); if (x) { ibOpen = ibOpen === x.dataset.ibx ? '' : x.dataset.ibx; return refresh(); }
  const r = e.target.closest('[data-ibread]'); if (r) { const I = ibDoc(), t = todayIso(); I.read = { [t]: [...new Set([...(I.read?.[t] || []), r.dataset.ibread])] }; persist('hub-inbox'); ibOpen = null; return refresh(); }
});
window.Ecosystem = { ...(window.Ecosystem || {}), inbox: ibMsgs };
