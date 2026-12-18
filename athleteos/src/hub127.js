// ===== hub127: glass menus — frosted side menu, floating glass tab bar with a press effect, and a stretchy highlight.
// Web version of the glass menus: backdrop-filter blur, a 1 px light top edge, a spring press, and a highlight that
// stretches toward the new tab and settles. Reduce Transparency gives a solid background; Reduce Motion drops the bend and stretch.
(function () {
  if (!document.getElementById('h127-css')) {
    const st = document.createElement('style'); st.id = 'h127-css';
    st.textContent = `
.h3 .h3-side{background:rgba(22,20,18,.58)!important;-webkit-backdrop-filter:blur(26px) saturate(160%)!important;backdrop-filter:blur(26px) saturate(160%)!important;box-shadow:inset 1px 0 0 rgba(255,255,255,.08),inset 0 1px 0 rgba(255,255,255,.16)}
.h3 .h3-tab{background:rgba(25,23,21,.55)!important;-webkit-backdrop-filter:blur(26px) saturate(170%)!important;backdrop-filter:blur(26px) saturate(170%)!important;border:1px solid rgba(255,255,255,.14)!important;box-shadow:inset 0 1px 0 rgba(255,255,255,.22),0 10px 30px rgba(0,0,0,.28)!important}
.h3-tab button{position:relative;z-index:1;transition:transform .32s cubic-bezier(.34,1.56,.64,1)}
.h3-tab button:active{transform:scale(.96)}
.h3-tab .h3-pill{position:absolute;top:6px;bottom:6px;left:0;width:0;border-radius:18px;background:linear-gradient(135deg,rgba(224,180,76,.4),rgba(232,231,229,.22));box-shadow:inset 0 1px 0 rgba(255,255,255,.28);transition:transform .5s cubic-bezier(.34,1.56,.64,1),width .5s cubic-bezier(.34,1.56,.64,1);pointer-events:none;z-index:0}
.h3-tab .h3-pill.stretch{transition-duration:.5s}
.h3-tab button.on{background:none!important}
@media (prefers-reduced-transparency: reduce){.h3 .h3-side,.h3 .h3-tab{background:#191715!important;-webkit-backdrop-filter:none;backdrop-filter:none}}
@media (prefers-reduced-motion: reduce){.h3-tab button,.h3-tab .h3-pill{transition:opacity .2s!important;transform:none!important}.h3-tab button:active{transform:none}}`;
    document.head.appendChild(st);
  }
  // place the highlight under the selected tab, with a stretch when it moves
  // the glass look is set on the element itself, so the Hub's older rules cannot switch it off
  function glassify() {
    const reduceT = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
    for (const el of document.querySelectorAll('.h3-tab, .h3-side')) {
      if (el.dataset.glass === '1') continue;
      el.dataset.glass = '1';
      const solid = reduceT;
      el.style.setProperty('background', solid ? '#191715' : (el.classList.contains('h3-side') ? 'rgba(22,20,18,.58)' : 'rgba(25,23,21,.55)'), 'important');
      el.style.setProperty('-webkit-backdrop-filter', solid ? 'none' : 'blur(26px) saturate(170%)', 'important');
      el.style.setProperty('backdrop-filter', solid ? 'none' : 'blur(26px) saturate(170%)', 'important');
      el.style.setProperty('box-shadow', 'inset 0 1px 0 rgba(255,255,255,.22), 0 10px 30px rgba(0,0,0,.28)', 'important');
    }
  }
  function place(animate) {
    glassify();
    const bar = document.querySelector('.h3-tab'); if (!bar) return;
    let pill = bar.querySelector('.h3-pill'); if (!pill) { pill = document.createElement('i'); pill.className = 'h3-pill'; bar.insertBefore(pill, bar.firstChild); }
    const on = bar.querySelector('button.on') || bar.querySelector('button'); if (!on) return;
    const x = on.offsetLeft, w = on.offsetWidth;
    if (!animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { pill.classList.remove('stretch'); pill.style.transform = `translateX(${x}px)`; pill.style.width = w + 'px'; return; }
    pill.classList.add('stretch');
    const from = parseFloat(pill.style.transform.replace(/[^\d.-]/g, '')) || x;
    pill.style.width = (Math.abs(x - from) + w) + 'px';
    pill.style.transform = `translateX(${Math.min(x, from)}px)`;
    setTimeout(() => { pill.style.width = w + 'px'; pill.style.transform = `translateX(${x}px)`; }, 180);
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('.h3-tab button'); if (!b) return; setTimeout(() => place(true), 0); }, true);
  // ignore changes to the highlight itself, so moving it does not trigger another move
  const mo = new MutationObserver((muts) => { if (muts.some((m) => !(m.target.classList && m.target.classList.contains('h3-pill')))) place(false); });
  // the Hub rebuilds the tab bar on each screen change, so watch the page and place the highlight again
  mo.observe(document.body, { attributes: true, childList: true, subtree: true, attributeFilter: ['class'] });
  place(false);
  window.addEventListener('resize', () => place(false));
})();
