// ===================== Apps inside the Hub: JARVIS and Fuel run as their own apps (same data) =====================
// Open with the artifact link + #jarvis or #fuel, or from Home → Apps. In an app: its own header, page tabs, sidebar list
// and bottom bar; the rest of the Hub is out of sight. "← Hub" (or going to a page outside the app) returns to the Hub.
// Same page, same database: nothing is copied, so every app sees everything.
SUBS.hub.push(['fuelweek', 'Trends'], ['fuelplan', 'Game fuel']); hubSafe(() => { BN_IC.fuelweek = ['📈', '#8ccf4d']; BN_IC.fuelplan = ['🏀', '#f08a3c']; });
const HAPPS = {
  jarvis: { name: 'JARVIS', sub: 'Directors', ic: '🧠', c: '#9b7bff', home: 'directors', tabs: ['directors', 'jbrief', 'jrecs', 'dxassign', 'meetings'], pages: () => (hubSafe(() => nvTree(), []).find((s) => s[0] === 'jarvis') || [, , , []])[3] },
  fuel: { name: 'Fuel', sub: 'Nutrition', ic: '🍽️', c: '#8ccf4d', home: 'fuel', tabs: ['fuel', 'fuelweek', 'fuelplan'], pages: () => ['fuel', 'fuelweek', 'fuelplan'] },
};
const HAPP_LBL = { directors: 'Command', jbrief: 'Briefing', jrecs: 'Ideas', dxassign: 'Tasks', meetings: 'Meetings', fuel: 'Today', fuelweek: 'Trends', fuelplan: 'Game fuel' };
let happOn = null;
hubSafe(() => { const h = (window.__startHash || '').replace('#', ''); if (HAPPS[h]) { happOn = h; state.sub.hub = HAPPS[h].home; } });
function happOpen(k) { happOn = k; go('hub', HAPPS[k].home); }
function happExit(to = 'home') { happOn = null; document.documentElement.classList.remove('app-on'); go('hub', to); }
{ const _r = render; render = function () { _r(); hubSafe(() => { const A = happOn && HAPPS[happOn], R = document.documentElement; R.classList.toggle('app-on', !!A); if (A) R.dataset.app = happOn; else delete R.dataset.app;
  if (!A || window.APP_MODE !== 'hub' || state.view !== 'hub') return; const cur = h3Active(), P = A.pages(), vb = document.querySelector('#view-hub #vbody'); if (!vb) return;
  vb.querySelector(':scope > .nv')?.remove(); vb.querySelector(':scope > .ap-h')?.remove(); vb.querySelectorAll(':scope > .nw').forEach((x) => x.remove());
  vb.insertAdjacentHTML('afterbegin', `<header class="ap-h" style="--c:${A.c}"><button type="button" class="ap-back" data-app-exit>← Hub</button><div class="ap-id"><span class="ap-ic">${A.ic}</span><span><b>${A.name}</b><small>${A.sub}</small></span></div><nav class="ap-tabs" aria-label="${A.name} pages">${P.map((p) => `<button type="button" class="${p === cur ? 'on' : ''}" data-h3go="${p}">${esc(HAPP_LBL[p] || nvLbl(p))}</button>`).join('')}</nav></header>`);
  const side = document.querySelector('.h3-side nav'); if (side) side.innerHTML = `<div class="h3-grp open ap-grp"><small>${A.ic} ${A.name}</small>${P.map((p) => `<button type="button" class="h3-nv${p === cur ? ' on' : ''}" data-h3go="${p}">${h3Ico(p)}<span>${esc(nvLbl(p))}</span></button>`).join('')}</div><div class="h3-grp open"><small>Hub</small><button type="button" class="h3-nv" data-app-exit>${h3Ico('home')}<span>Back to the Hub</span></button></div>`;
  const brand = document.querySelector('.h3-brand b'); if (brand) brand.textContent = A.name;
  const tab = document.querySelector('.h3-tab'); if (tab) tab.innerHTML = A.tabs.map((p) => `<button type="button" class="${p === cur ? 'on' : ''}" data-h3go="${p}">${h3Ico(p)}<span>${esc(HAPP_LBL[p] || nvLbl(p))}</span></button>`).join('') + `<button type="button" data-app-exit>${h3Ico('home')}<span>Hub</span></button>`;
}); }; }
document.addEventListener('click', (e) => { if (e.target.closest('[data-app-exit]')) { e.preventDefault(); e.stopImmediatePropagation(); return happExit(); }
  const o = e.target.closest('[data-app-open]'); if (o) { e.preventDefault(); return happOpen(o.dataset.appOpen); }
  const g = e.target.closest('[data-h3go]'); if (g && happOn && !HAPPS[happOn].pages().includes(g.dataset.h3go)) happOn = null; }, true);
// Home → Apps row
{ const _h = HUB.home; HUB.home = (el) => { _h(el); hubSafe(() => { const base = 'https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62';
  el.querySelector('.hm-grid')?.insertAdjacentHTML('beforebegin', `<div class="ap-row">${Object.entries(HAPPS).map(([k, A]) => `<button type="button" class="ap-card" style="--c:${A.c}" data-app-open="${k}"><span class="ap-ic">${A.ic}</span><span><b>${A.name} app</b><small>${A.sub} · own link: …#${k}</small></span><i>Open →</i></button>`).join('')}</div>`);
  el.querySelector('.hm')?.insertAdjacentHTML('beforeend', `<p class="tiny muted ap-links">App links to bookmark or add to your home screen: ${Object.keys(HAPPS).map((k) => `<code>${base}#${k}</code>`).join(' · ')}</p>`); }); }; }

// ---------- Fuel app pages ----------
function fwHtml() { const t = todayIso(), G = targets(t), d14 = Array.from({ length: 14 }, (_, i) => shiftIso(t, -13 + i)), Z = { calories: 0, protein: 0, carbs: 0, fat: 0 }, T = d14.map((d) => (mealCount(d) >= 2 ? totalsOf(d) : Z)), W = d14.map((d) => dayDoc(d)?.water || 0), logged = T.filter((x) => x.calories > 0);
  const av = (k) => (logged.length ? Math.round(logged.reduce((a, x) => a + x[k], 0) / logged.length) : null), hit = logged.filter((x) => x.protein >= G.protein * 0.9).length, lbl = d14.map((d, i) => (i % 3 === 0 ? d.slice(8) : ''));
  const tile = (l, v, g, u, c) => `<div class="fw-t" style="--c:${c}"><small>${l}</small><b>${v ?? '—'}${v != null ? `<em>${u}</em>` : ''}</b><span>${g}</span></div>`;
  return `<section class="hub-head"><p class="h5-kick">Fuel · Trends</p><h1>Last 14 days</h1><p class="hub-sum">${logged.length} of 14 days count. A day only counts when 2+ meals are logged.</p></section>
    <div class="fw-tiles">${tile('Calories avg', av('calories')?.toLocaleString(), `goal ${G.calories.toLocaleString()}`, '', '#8ccf4d')}${tile('Protein avg', av('protein'), `goal ${G.protein} g`, ' g', '#3fd69b')}${tile('Protein days', `${hit}/${logged.length || 0}`, 'hit 90%+ of goal', '', '#e0b44c')}${tile('Water avg', W.some(Boolean) ? Math.round(W.filter(Boolean).reduce((a, b) => a + b, 0) / W.filter(Boolean).length) : null, `goal ${G.waterOz} oz`, ' oz', '#2bb7d9')}</div>
    <section class="card"><h3>Calories</h3>${stLine([{ name: 'Calories', v: T.map((x) => x.calories || null), c: '#8ccf4d' }, { name: 'Goal', v: d14.map(() => G.calories), c: '#6f7d99' }], lbl, { h: 170, w: 700 })}</section>
    <section class="card"><h3>Protein · carbs · fat (g)</h3>${stLine([{ name: 'Protein', v: T.map((x) => x.protein || null), c: '#3fd69b' }, { name: 'Carbs', v: T.map((x) => x.carbs || null), c: '#5b8def' }, { name: 'Fat', v: T.map((x) => x.fat || null), c: '#e0b44c' }], lbl, { h: 170, w: 700 })}<p class="tiny muted">Solid green = protein · blue = carbs · gold = fat</p></section>
    <section class="card"><h3>Water (oz)</h3>${stBars(W, d14.map((d) => d.slice(8)), '#2bb7d9')}</section>`; }
const FP_DEF = [['red', 'Small bananas'], ['red', 'Mini pretzels'], ['red', 'Nutri-Grain bars'], ['red', 'Applesauce cups'], ['red', 'Dried mango'], ['yellow', 'Gatorade / BodyArmor'], ['yellow', 'HARIBO Goldbears'], ['yellow', 'Clementines'], ['blue', 'Chocolate milk (12 oz)'], ['blue', 'Mini bagels + Babybel'], ['meal', 'Lean steak or turkey'], ['meal', 'Rice'], ['meal', 'Grapes'], ['other', 'LMNT']];
const FP_CAT = { meal: ['🍽️', 'Pregame meal', '#8a97b0'], red: ['🔴', 'Reds · fuel up', '#ef5a5a'], yellow: ['🟡', 'Yellows · during play', '#f2b33d'], blue: ['🔵', 'Blues · recovery', '#5b8def'], other: ['🧂', 'Other', '#8a97b0'] };
const fpDoc = () => doc('hub-grocery') || (cache['hub-grocery'] = { items: FP_DEF.map(([cat, t], i) => ({ id: 'g' + i, cat, t, done: false, suggested: true })) });
function fpHtml() { const t = todayIso(); let G = null; for (let i = 0; i < 14 && !G; i++) { const d = shiftIso(t, i), g = hubSafe(() => bdGame(d), null); if (g?.time) G = { d, g, tip: toMinT(g.time) }; }
  const steps = G ? [...GD_STEPS].sort((a, b) => b[1] - a[1]).map(([k, off, ic, l, s]) => `<li style="--c:${/reds|snack/.test(k) ? '#ef5a5a' : /drink/.test(k) ? '#2bb7d9' : /meal/.test(k) ? '#8ccf4d' : '#8a97b0'}"><b>${tdClock(G.tip - off)}</b><span>${ic} ${esc(l)}${s ? `<small>${esc(s)}</small>` : ''}</span></li>`).join('') + `<li style="--c:#e0b44c"><b>${tdClock(G.tip)}</b><span>🏀 Tip · water every break, a Yellow at halftime</span></li><li style="--c:#5b8def"><b>Right after</b><span>🥛 Blue: chocolate milk, then a real meal within ~1 h</span></li>` : '';
  const D = fpDoc(), cats = Object.keys(FP_CAT);
  return `<section class="hub-head"><p class="h5-kick">Fuel · Game day</p><h1>Game fuel</h1><p class="hub-sum">${G ? `${fmtDL(G.d)} · ${G.g.home === 'away' ? '@' : 'vs'} ${esc(G.g.opp || 'game')} · tip ${tdClock(G.tip)}` : 'No game with a time in the next 2 weeks.'}</p></section>
    ${G ? `<section class="card"><h3>Fuel timeline</h3><ol class="fp-tl">${steps}</ol><p class="tiny muted">Same steps as the Game Day card (meal 4 h, Reds 2 h, electrolytes 1 h before tip).</p></section>` : ''}
    <section class="card"><div class="st-ch"><div><h3>🛒 Grocery list</h3><small>For Mom · tap to check off · ${D.items.filter((x) => !x.done).length} left</small></div><button type="button" class="btn sm ghost" data-fp="reset">Uncheck all</button></div>
      ${cats.map((c) => { const L = D.items.filter((x) => x.cat === c); return L.length ? `<div class="fp-cat" style="--c:${FP_CAT[c][2]}"><b>${FP_CAT[c][0]} ${FP_CAT[c][1]}</b><ul>${L.map((x) => `<li class="${x.done ? 'on' : ''}"><button type="button" class="rt-ck${x.done ? ' on' : ''}" data-fpi="${x.id}"><i>${x.done ? '✓' : ''}</i><span>${esc(x.t)}</span></button><button type="button" class="rs-x" data-fpdel="${x.id}" aria-label="Remove ${esc(x.t)}">✕</button></li>`).join('')}</ul></div>` : ''; }).join('')}
      <div class="fu-desc"><select id="fp-c">${cats.map((c) => `<option value="${c}">${FP_CAT[c][1]}</option>`).join('')}</select><input id="fp-t" placeholder="Add an item"><button type="button" class="btn primary" data-fp="add">Add</button></div></section>`; }
HUB.fuelweek = (el) => { el.innerHTML = fwHtml(); };
HUB.fuelplan = (el) => { el.innerHTML = fpHtml(); };
document.addEventListener('click', (e) => { const i = e.target.closest('[data-fpi]'); if (i) { const x = fpDoc().items.find((y) => y.id === i.dataset.fpi); if (x) { x.done = !x.done; persist('hub-grocery'); refresh(); } return; }
  const dl = e.target.closest('[data-fpdel]'); if (dl) { const D = fpDoc(); D.items = D.items.filter((y) => y.id !== dl.dataset.fpdel); persist('hub-grocery'); return refresh(); }
  const b = e.target.closest('[data-fp]'); if (!b) return; const D = fpDoc();
  if (b.dataset.fp === 'reset') { D.items.forEach((x) => { x.done = false; }); persist('hub-grocery'); return refresh(); }
  if (b.dataset.fp === 'add') { const tx = document.getElementById('fp-t')?.value.trim(); if (!tx) return toast('Type an item'); D.items.push({ id: uid('g'), cat: document.getElementById('fp-c').value, t: tx.slice(0, 60), done: false }); persist('hub-grocery'); refresh(); } });
// Fuel's own page gets the app tabs too when opened from the Hub (Trends / Game fuel reachable without the app)
hubSafe(() => { const L = NV_SEC.find((s) => s[0] === 'life'); if (L) for (const p of ['fuelweek', 'fuelplan']) if (!L[3].includes(p)) L[3].splice(L[3].indexOf('fuel') + 1, 0, p); });
