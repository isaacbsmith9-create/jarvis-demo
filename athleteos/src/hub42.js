// ===================== Focused layout (switchable; Classic = how it was) =====================
// html.hf turns it on. Stored per device in localStorage 'hub-layout' ('focused' default | 'classic').
//  · Sidebar: section headers only; tap a header to open its pages (the section you're in stays open).
//  · Today: three tabs instead of one long scroll: Now (routines, game day, right now, priorities, schedule),
//    Stats (live ticker, stat tiles, energy curve, week chart), More (everything else that used to fold away).
//  · "Right now" prompts only on Today (not on every page).
//  · Home header has the switch: Focused ⇄ Classic.
let hfOn = true; try { hfOn = localStorage.getItem('hub-layout') !== 'classic'; } catch {}
const hfOpen = new Set();
let hfTab = 'now'; try { hfTab = localStorage.getItem('hub-tdt') || 'now'; } catch {}
const HF_TABS = [['now', '⚡', 'Now'], ['stats', '📊', 'Stats'], ['more', '🗂️', 'More']];
function hfApply() { document.documentElement.classList.toggle('hf', hfOn); }
function hfSet(on) { hfOn = on; try { localStorage.setItem('hub-layout', on ? 'focused' : 'classic'); } catch {} hfApply(); toast(on ? 'Focused layout on' : 'Classic layout'); refresh(); }
{ const _r = render; render = function () { _r(); hubSafe(() => { hfApply(); if (window.APP_MODE !== 'hub' || state.view !== 'hub') return; const a = h3Active(), vb = document.querySelector('#view-hub #vbody'); if (!vb) return;
  // sidebar accordion
  document.querySelectorAll('.h3-side .h3-grp').forEach((g) => { const s = g.querySelector('small'); if (!s) return; const k = s.textContent.trim(); s.setAttribute('role', 'button'); s.tabIndex = 0; s.dataset.hfg = k; g.classList.toggle('open', hfOpen.has(k) || !!g.querySelector('.h3-nv.on')); });
  // home switch
  if (a === 'home') { vb.querySelector('.hf-sw')?.remove(); vb.querySelector('.hm-h')?.insertAdjacentHTML('beforeend', `<div class="hf-sw" role="group" aria-label="Layout"><button type="button" data-hf="1" class="${hfOn ? 'on' : ''}">Focused</button><button type="button" data-hf="0" class="${hfOn ? '' : 'on'}">Classic</button></div>`); }
  if (!hfOn) { vb.removeAttribute('data-tdt'); vb.querySelector(':scope > .hf-tabs')?.remove(); return; }
  if (a !== 'today') { vb.querySelectorAll(':scope > .nw').forEach((x) => x.remove()); return; }
  // today tabs
  vb.querySelector(':scope > .hf-tabs')?.remove(); vb.dataset.tdt = hfTab;
  const bar = `<nav class="hf-tabs" aria-label="Today">${HF_TABS.map(([k, ic, l]) => `<button type="button" class="${k === hfTab ? 'on' : ''}" data-hft="${k}" aria-pressed="${k === hfTab}"><span>${ic}</span>${l}</button>`).join('')}</nav>`;
  const nv = vb.querySelector(':scope > .nv'); nv ? nv.insertAdjacentHTML('afterend', bar) : vb.insertAdjacentHTML('afterbegin', bar);
  const more = vb.querySelector('.td-more'); if (more) { if (hfTab === 'more') more.open = true; }
}); }; }
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-hft]'); if (t) { hfTab = t.dataset.hft; try { localStorage.setItem('hub-tdt', hfTab); } catch {} const vb = document.querySelector('#view-hub #vbody'); if (vb) { vb.dataset.tdt = hfTab; vb.querySelectorAll('[data-hft]').forEach((b) => { b.classList.toggle('on', b.dataset.hft === hfTab); b.setAttribute('aria-pressed', b.dataset.hft === hfTab); }); const m = vb.querySelector('.td-more'); if (m && hfTab === 'more') m.open = true; vb.scrollIntoView?.({ block: 'start' }); } return; }
  const g = e.target.closest('[data-hfg]'); if (g && hfOn) { const k = g.dataset.hfg, grp = g.closest('.h3-grp'); if (hfOpen.has(k)) hfOpen.delete(k); else hfOpen.add(k); grp?.classList.toggle('open', hfOpen.has(k) || !!grp.querySelector('.h3-nv.on')); return; }
  const s = e.target.closest('[data-hf]'); if (s) hfSet(s.dataset.hf === '1'); });
document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-hfg]')) { e.preventDefault(); e.target.click(); } });
window.Ecosystem = { ...(window.Ecosystem || {}), layout: { focused: () => hfOn, set: hfSet } };
