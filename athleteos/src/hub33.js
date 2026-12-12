// ===================== Micro-interactions: how buttons feel =====================
// Applied to controls that already exist (no new features):
//  1 spinner → check on AI buttons (real: tied to askAI's promise)   2 hold-to-fill on Remove / Delete / Clear / Archive
//  3 slide to confirm "Done for the day"                             4 shake on error toasts (toast + the button you pressed)
//  5 pop + burst when you check something off                        6 sheets grow out of the button you tapped
//  7 "Copied ✓" bubble on every clipboard copy                      8 tapping a gray (disabled) button says why
//  9 the top-bar ＋ opens a quick menu (Capture, Task, Event, Water) 10 bouncy switches for on/off checkboxes
// 11 liquid-glass top bar, bottom bar and menus (CSS).
const MI = { x: innerWidth / 2, y: innerHeight / 2, btn: null, at: 0 };
const miRM = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
document.addEventListener('pointerdown', (e) => { MI.x = e.clientX; MI.y = e.clientY; MI.btn = e.target.closest('button, a, [role="button"]'); MI.at = Date.now(); }, true);
document.addEventListener('click', (e) => { if (e.clientX || e.clientY) { MI.x = e.clientX; MI.y = e.clientY; } const b = e.target.closest('button, a, [role="button"]'); if (b) { MI.btn = b; MI.at = Date.now(); } }, true);
const miRecent = () => (MI.btn && MI.btn.isConnected && Date.now() - MI.at < 2500 ? MI.btn : null);
function miBubble(text, el, cls = '') { const r = (el && el.isConnected ? el.getBoundingClientRect() : { left: MI.x, top: MI.y, width: 0 }), d = document.createElement('div');
  d.className = 'mi-bub ' + cls; d.textContent = text; document.body.appendChild(d); const w = d.offsetWidth;
  d.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px'; d.style.top = Math.max(8, r.top - 40) + 'px'; setTimeout(() => d.remove(), 1600); }
function miShake(el) { if (!el || !el.isConnected || miRM()) return; el.classList.remove('mi-shake'); void el.offsetWidth; el.classList.add('mi-shake'); setTimeout(() => el.classList.remove('mi-shake'), 500); }

// 1 — spinner → check on the button that started an AI call
{ const _a = askAI; askAI = function (...args) { const b = miRecent(), p = _a.apply(this, args);
  if (b && b.tagName === 'BUTTON' && !b.closest('#sheet .sheet-head')) { b.classList.remove('mi-ok'); b.classList.add('mi-busy'); b.setAttribute('aria-busy', 'true');
    Promise.resolve(p).then(() => { b.classList.remove('mi-busy'); b.removeAttribute('aria-busy'); if (b.isConnected) { b.classList.add('mi-ok'); setTimeout(() => b.classList.remove('mi-ok'), 1100); } },
      () => { b.classList.remove('mi-busy'); b.removeAttribute('aria-busy'); miShake(b); }); }
  return p; }; }

// 2 — hold to fill on destructive buttons
const MI_DEL = /^\s*(🗑\s*)?(remove|delete|clear|archive)\b/i;
const miIsDel = (b) => b && b.tagName === 'BUTTON' && !b.closest('#sheet') && !b.hasAttribute('data-close') && (MI_DEL.test(b.textContent || '') || /^(del|remove)$/.test(b.dataset.tk || b.dataset.cq || '')) && b.closest('#view-hub');
document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!miIsDel(b) || e.detail === 0) { if (b) b.__miHeld = false; return; }
  if (b.__miHeld) { b.__miHeld = false; return; } e.preventDefault(); e.stopImmediatePropagation(); miShake(b); miBubble('Hold to ' + (b.textContent.trim().split(/\s+/).pop() || 'confirm').toLowerCase(), b); }, true);
document.addEventListener('pointerdown', (e) => { const b = e.target.closest('button'); if (!miIsDel(b)) return; b.classList.add('mi-holding');
  const done = () => { clearTimeout(t); b.classList.remove('mi-holding'); for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.removeEventListener(k, done); };
  const t = setTimeout(() => { done(); b.__miHeld = true; navigator.vibrate?.(15); b.click(); }, 650);
  for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, done); });
document.addEventListener('contextmenu', (e) => { if (miIsDel(e.target.closest('button'))) e.preventDefault(); });

// 3 — slide to confirm "Done for the day"
function miSlide(btn) { if (btn.__miSl || !btn.isConnected) return; btn.__miSl = true; const label = btn.textContent.replace(/^✓\s*/, '').trim();
  const w = document.createElement('div'); w.className = 'mi-slide'; w.innerHTML = `<span class="mi-sl-t">${esc(label)} — slide</span><button type="button" class="mi-sl-k" aria-label="${esc(label)}">→</button>`;
  btn.hidden = true; btn.after(w); const k = w.querySelector('.mi-sl-k'); let x0 = null, dx = 0;
  const max = () => w.clientWidth - k.offsetWidth - 8;
  k.addEventListener('pointerdown', (e) => { x0 = e.clientX; k.setPointerCapture(e.pointerId); w.classList.add('drag'); });
  k.addEventListener('pointermove', (e) => { if (x0 == null) return; dx = Math.max(0, Math.min(max(), e.clientX - x0)); k.style.transform = `translateX(${dx}px)`; w.style.setProperty('--p', (dx / max()).toFixed(3)); });
  const end = () => { if (x0 == null) return; x0 = null; w.classList.remove('drag'); if (dx > max() * 0.85) { k.style.transform = `translateX(${max()}px)`; w.classList.add('ok'); k.textContent = '✓'; navigator.vibrate?.(20); setTimeout(() => btn.click(), 260); } else { dx = 0; k.style.transform = ''; w.style.setProperty('--p', 0); } };
  k.addEventListener('pointerup', end); k.addEventListener('pointercancel', end);
  k.addEventListener('click', (e) => { if (e.detail === 0) btn.click(); }); }

// 4 — shake on error
{ const _t = toast; toast = function (msg) { _t(msg); const el = document.getElementById('toast'), bad = /(can[’']?t|couldn[’']?t|failed|error|invalid|required|add at least|enter a|pick a|choose a|must|not available|try again)/i.test(String(msg || ''));
  el?.classList.toggle('mi-err', bad); if (bad) { miShake(el); miShake(document.activeElement?.matches?.('input,select,textarea') ? document.activeElement : miRecent()); navigator.vibrate?.([10, 40, 10]); } }; }

// 5 — pop + burst when checking something off
const MI_CHECK = '[data-gdk], .rt-ck, [data-tk="toggle"], .hb-do, [data-rtp], .r3-night li button, [data-r3s], .ck-b, [data-ck]';
document.addEventListener('click', (e) => { const el = e.target.closest(MI_CHECK); if (!el || miRM()) return; const on = el.classList.contains('on') || !!el.closest('li.on') || el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-pressed') === 'true';
  if (on) return; const c = getComputedStyle(el).getPropertyValue('--hc') || getComputedStyle(el).getPropertyValue('--rc') || '', col = c.trim() || '#e0b44c';
  const box = document.createElement('div'); box.className = 'mi-burst'; box.style.left = MI.x + 'px'; box.style.top = MI.y + 'px'; box.style.setProperty('--bc', col);
  box.innerHTML = '<b>✓</b>' + Array.from({ length: 8 }, (_, i) => `<i style="--a:${i * 45}deg"></i>`).join(''); document.body.appendChild(box); setTimeout(() => box.remove(), 700); navigator.vibrate?.(8); }, true);

function miBurst(col) { if (miRM()) return; const box = document.createElement('div'); box.className = 'mi-burst'; box.style.left = MI.x + 'px'; box.style.top = MI.y + 'px'; box.style.setProperty('--bc', col || '#e0b44c');
  box.innerHTML = '<b>✓</b>' + Array.from({ length: 8 }, (_, i) => `<i style="--a:${i * 45}deg"></i>`).join(''); document.body.appendChild(box); setTimeout(() => box.remove(), 700); navigator.vibrate?.(8); }
document.addEventListener('change', (e) => { const i = e.target; if (i.matches?.('input[type=checkbox]:not(.mi-sw)') && i.checked && i.closest('#view-hub, #sheet')) miBurst(); }, true);
// 6 — sheets grow out of what you tapped
{ const _o = openSheet; openSheet = function (...a) { const d = _o.apply(this, a); hubSafe(() => { if (miRM()) return; const s = d.querySelector('.sheet-in'); if (!s) return; const r = s.getBoundingClientRect();
  s.style.transformOrigin = `${Math.round(MI.x - r.left)}px ${Math.round(MI.y - r.top)}px`; s.classList.remove('mi-grow'); void s.offsetWidth; s.classList.add('mi-grow'); }); return d; }; }

// 7 — "Copied ✓"
hubSafe(() => { const c = navigator.clipboard; if (!c?.writeText) return; const _w = c.writeText.bind(c); c.writeText = (t) => { const b = miRecent(); return _w(t).then((v) => { miBubble('Copied ✓', b, 'ok'); return v; }); }; });

// 8 — tapping a gray (disabled) button says why
function miWhy(b) { if (b.dataset.why || b.title) return b.dataset.why || b.title; const box = b.closest('form, .sheet-in, .card, section') || document;
  const empty = [...box.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea')].find((i) => !i.value && i.offsetParent);
  if (empty) { miShake(empty); empty.focus?.(); const l = empty.getAttribute('aria-label') || empty.placeholder || empty.closest('label')?.textContent?.trim() || 'the empty field'; return `Fill in “${l.replace(/[…:]+$/, '').slice(0, 40)}” first`; }
  if (b.getAttribute('aria-busy') === 'true') return 'Working on it…'; if (/ai|ask|generate|plan/i.test(b.textContent) && typeof aiOn === 'function' && !aiOn()) return 'AI works when the app is opened inside Claude';
  return 'Not available right now'; }
document.addEventListener('click', (e) => { if (e.target.closest('button:not([disabled])')) return; const b = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches?.('button[disabled]')); if (b && b.closest('#view-hub, #sheet')) miBubble(miWhy(b), b); });

// 9 — the ＋ quick menu
const MI_PLUS = [['📥', 'Capture', 'data-cq="open"'], ['✅', 'Task', 'data-tk="new"'], ['📅', 'Event', 'data-act="event"'], ['💧', '+16 oz water', 'data-mi="water"'], ['🗓️', 'Day Planner', 'data-mi="planner"']];
let miMenu = null;
function miPlusClose() { if (!miMenu) return; const m = miMenu; miMenu = null; m.classList.add('out'); document.querySelector('.cp-top')?.classList.remove('mi-open'); setTimeout(() => m.remove(), 180); }
function miPlusOpen(btn) { if (miMenu) return miPlusClose(); const r = btn.getBoundingClientRect(), m = document.createElement('div'); m.className = 'mi-plus glass'; m.setAttribute('role', 'menu');
  m.innerHTML = MI_PLUS.map(([ic, l, at], i) => `<button type="button" role="menuitem" class="mi-pi" ${at} data-mi-raw style="--i:${i}"><span>${ic}</span>${esc(l)}</button>`).join('');
  document.body.appendChild(m); const w = m.offsetWidth; m.style.top = r.bottom + 8 + 'px'; m.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px'; miMenu = m; btn.classList.add('mi-open'); m.querySelector('button')?.focus(); }
document.addEventListener('click', (e) => {
  const p = e.target.closest('.cp-top'); if (p && !e.target.closest('[data-cq="goinbox"]') && !e.target.closest('[data-mi-raw]')) { e.preventDefault(); e.stopImmediatePropagation(); return miPlusOpen(p); }
  const it = e.target.closest('.mi-pi'); if (it) { setTimeout(miPlusClose, 0); const k = it.dataset.mi;
    if (k === 'water') { e.stopImmediatePropagation(); hubSafe(() => addWater(16)); const w = dayDoc(todayIso())?.water; toast(`💧 +16 oz${w ? ` · ${w} oz today` : ''}`); return hubSafe(() => refresh()); }
    if (k === 'planner') { e.stopImmediatePropagation(); return go('hub', 'planner'); } return; }
  if (miMenu && !e.target.closest('.mi-plus')) miPlusClose(); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && miMenu) miPlusClose(); });

// 10 + 3 — enhance controls as they appear
let miQ = false;
function miScan() { miQ = false; hubSafe(() => {
  document.querySelectorAll('#view-hub [data-nw="ns:done"], #sheet [data-nw="ns:done"]').forEach(miSlide);
  document.querySelectorAll(':is(#view-hub, #sheet) :is(.r4-auto, .au-sw) input[type=checkbox]:not(.mi-sw)').forEach((i) => { i.classList.add('mi-sw'); i.setAttribute('role', 'switch'); });
  document.querySelectorAll('#view-hub button[disabled]:not([data-why]), #sheet button[disabled]:not([data-why])').forEach((b) => { b.classList.add('mi-gray'); });
}); }
new MutationObserver(() => { if (!miQ) { miQ = true; requestAnimationFrame(miScan); } }).observe(document.documentElement, { childList: true, subtree: true });
window.Ecosystem = { ...(window.Ecosystem || {}), ui: { bubble: miBubble, shake: miShake, plus: () => miPlusOpen(document.querySelector('.cp-top')) } };
