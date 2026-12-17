// ===================== From the screenshots: player card, testing dashboard, recovery hero, live ticker, caffeine =====================
// Reuses: plCard (Athlete OS player card) · aos-tests results/targets + ACTIONS add-test / test-target · readiness, sleep,
// strain, h2Debt · energy curve (caffeine feeds it). New data: hub-caffeine { days: { date: [{ m, mg, name }] } }.
// Not built on purpose: meds / nicotine trackers (not for you), supplements (use Habits), and anything the Hub already has
// (water, meals = MacroLens, workout log = Athlete OS, mentor chat = JARVIS).

// ---------- 1 · player card on Life overview ----------
{ const _l = HUB.life; HUB.life = (el) => { _l(el); hubSafe(() => { if (typeof plCard !== 'function') return; el.querySelector('.hp-card')?.remove(); const h = plCard(); if (!h) return;
  const a = el.querySelector('.hub-head') || el.firstElementChild; a ? a.insertAdjacentHTML('afterend', `<div class="hp-card">${h}</div>`) : el.insertAdjacentHTML('afterbegin', `<div class="hp-card">${h}</div>`); }); }; }

// ---------- 2 · testing dashboard on Records ----------
const TD_KEY = [['vert', 'Vertical'], ['standvert', 'Standing vert'], ['broad', 'Broad jump'], ['sprint10', '10-yd sprint'], ['lane', 'Lane agility'], ['shuttle', 'Pro agility'], ['ft', 'FT test /50'], ['three', '3-pt test /50']];
const TD_SL = [['slv_l', 'Single-leg vertical (L)'], ['slv_r', 'Single-leg vertical (R)']];
let tdSel = 'vert'; try { tdSel = localStorage.getItem('td-sel') || 'vert'; } catch {}
const tdFmt = (t, v) => (v == null ? '—' : hubSafe(() => fmtVal(t, v), null) || `${v}${t?.unit === 's' ? ' s' : t?.unit ? ' ' + t.unit : ''}`);
function tdRing(f, c) { const p = Math.max(0, Math.min(1, f || 0)); return `<svg viewBox="0 0 64 64" class="td-ring"><circle cx="32" cy="32" r="26" class="td-rt"/><circle cx="32" cy="32" r="26" class="td-rv" stroke="${c}" stroke-dasharray="${(p * 163.4).toFixed(1)} 200" transform="rotate(-90 32 32)"/></svg>`; }
function tdCard(id, lbl) { const t = hubSafe(() => testById(id), null); if (!t) return ''; const R = hubSafe(() => resultsOf(id), []) || [], last = R[R.length - 1], prev = R[R.length - 2], pr = hubSafe(() => prOf(id), null), tg = doc('aos-tests')?.targets?.[id];
  const lower = t.better === 'lower', f = last ? (tg?.value ? (lower ? tg.value / last.value : last.value / tg.value) : pr ? (lower ? pr.value / last.value : last.value / pr.value) : 1) : 0;
  const ch = last && prev ? Math.round((last.value - prev.value) / prev.value * 1000) / 10 * (lower ? -1 : 1) : null, col = !last ? '#3a4a6b' : f >= 1 ? '#3fd69b' : f >= 0.9 ? '#2bb7d9' : '#e0b44c';
  return `<div class="td-c" data-tdsel="${id}"><div class="td-ch"><b>${esc(lbl)}</b><button type="button" class="td-ic" data-act="test-target" data-tid="${id}" title="Set target">🎯</button></div>
    <div class="td-rw">${tdRing(f, col)}<div class="td-v"><b>${last ? esc(tdFmt(t, last.value)) : '—'}</b><small>${tg?.value ? `Target ${esc(tdFmt(t, tg.value))}` : pr ? `PR ${esc(tdFmt(t, pr.value))}` : 'Not tested'}</small></div></div>
    ${ch != null ? `<em class="${ch > 0 ? 'up' : ch < 0 ? 'dn' : ''}">${ch > 0 ? '+' : ''}${ch}% vs last</em>` : `<em>${last ? fmtD(last.date) : 'no results'}</em>`}
    <button type="button" class="btn sm" data-act="add-test" data-tid="${id}">+ Log</button></div>`; }
function tdChart(id) { const t = hubSafe(() => testById(id), null); if (!t) return ''; const t0 = shiftIso(todayIso(), -365), R = (hubSafe(() => resultsOf(id), []) || []).filter((r) => r.date >= t0), pr = hubSafe(() => prOf(id), null), tg = doc('aos-tests')?.targets?.[id]?.value;
  if (R.length < 2) return `<p class="small muted">${R.length ? '1 result so far. Log another test to see your progress line.' : 'No results in the last year. Tap + Log on a card to start.'}</p>`;
  const W = 600, H = 170, xs = (d) => 30 + daysBetween(t0, d) / 365 * (W - 44), vals = R.map((r) => r.value).concat(tg ? [tg] : []), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.15 || 1, ys = (v) => H - 22 - (v - lo + pad) / (hi - lo + 2 * pad) * (H - 40);
  const pts = R.map((r) => `${xs(r.date).toFixed(1)},${ys(r.value).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" class="st-svg td-prog" role="img" aria-label="${esc(t.name)} last 365 days"><polyline points="${pts}" fill="none" stroke="#e86a92" stroke-width="2.4" class="st-glow" style="color:#e86a92"/>${R.map((r) => `<circle cx="${xs(r.date)}" cy="${ys(r.value)}" r="3.5" fill="#e86a92"><title>${fmtD(r.date)}: ${esc(tdFmt(t, r.value))}</title></circle>`).join('')}
    ${pr ? `<line x1="24" x2="${W - 10}" y1="${ys(pr.value)}" y2="${ys(pr.value)}" stroke="#e0b44c" stroke-dasharray="5 5"/><text x="${W - 12}" y="${ys(pr.value) - 5}" text-anchor="end" class="st-ax">PR ${esc(tdFmt(t, pr.value))}</text>` : ''}
    ${tg ? `<line x1="24" x2="${W - 10}" y1="${ys(tg)}" y2="${ys(tg)}" stroke="#3fd69b" stroke-dasharray="2 4"/><text x="28" y="${ys(tg) - 5}" class="st-ax">Target ${esc(tdFmt(t, tg))}</text>` : ''}
    ${[0, 3, 6, 9, 12].map((k) => { const d = shiftIso(t0, Math.round(k * 365 / 12)); return `<text x="${xs(d)}" y="${H - 4}" text-anchor="middle" class="st-ax">${parseIso(d).toLocaleString('en', { month: 'short' })}</text>`; }).join('')}</svg>`; }
function tdLR() { const has = TD_SL.every(([id]) => hubSafe(() => testById(id), null)), last = (id) => { const R = has ? hubSafe(() => resultsOf(id), []) || [] : []; return R[R.length - 1]?.value ?? null; }, L = last('slv_l'), R = last('slv_r');
  const asy = L && R ? Math.round(Math.abs(L - R) / Math.max(L, R) * 100) : null, mx = Math.max(L || 0, R || 0, 1);
  return `<div class="td-lr"><div class="td-ch"><b>Single-leg vertical · L vs R</b>${asy != null ? `<em class="${asy > 10 ? 'dn' : 'up'}">Asymmetry ${asy}%${asy > 10 ? ' · work the weaker side' : ''}</em>` : ''}</div>
    <div class="td-lrw">${[['L', L, 'slv_l'], ['R', R, 'slv_r']].map(([s, v, id]) => `<div class="td-lrs"><span>${s}</span>${tdRing(v ? v / mx : 0, s === 'L' ? '#6c7cff' : '#2bb7d9')}<b>${v != null ? v + ' in' : '—'}</b><button type="button" class="btn sm" data-tdlr="${id}">+ Log ${s}</button></div>`).join('')}</div>
    <p class="tiny muted" style="margin:6px 0 0">Over 10% difference between legs is worth telling your trainer about. Saved as Athlete OS tests.</p></div>`; }
function tdSection() { const t = hubSafe(() => testById(tdSel), null) || hubSafe(() => testById('vert'), null);
  return `<section class="card td-dash"><div class="st-ch"><div><h3>📏 Testing</h3><small>Latest result, change vs last test, target or PR · tap a card to chart it</small></div></div>
    <div class="td-grid">${TD_KEY.map(([id, l]) => tdCard(id, l)).join('')}</div>
    <div class="td-pg"><div class="td-ch"><b>Progress · last 365 days · ${esc(t?.name || '')}</b></div>${tdChart(t?.id || 'vert')}</div>${tdLR()}</section>`; }
document.addEventListener('click', (e) => { const lr = e.target.closest('[data-tdlr]'); if (lr) { const A = aos(); A.customTests = A.customTests || []; let add = false; for (const [id, name] of TD_SL) if (!A.customTests.some((c) => c.id === id)) { A.customTests.push({ id, name, unit: 'in', better: 'higher' }); add = true; } if (add) persist('aos');
    return hubSafe(() => ACTIONS['add-test']({ dataset: { tid: lr.dataset.tdlr } })); }
  const c = e.target.closest('[data-tdsel]'); if (c && !e.target.closest('button')) { tdSel = c.dataset.tdsel; try { localStorage.setItem('td-sel', tdSel); } catch {} const s = document.querySelector('.td-dash'); if (s) s.outerHTML = tdSection(); } });
{ const _r = HUB.records; HUB.records = (el, ...a) => { _r(el, ...a); hubSafe(() => { el.querySelector('.td-dash')?.remove(); const h = el.querySelector('.hub-head'); h ? h.insertAdjacentHTML('afterend', tdSection()) : el.insertAdjacentHTML('afterbegin', tdSection()); }); }; }

// ---------- 3 · recovery hero on Body ----------
function rhCard() { const t = todayIso(), rd = hubSafe(() => hpReady(t), null), d14 = Array.from({ length: 14 }, (_, i) => shiftIso(t, -13 + i)), tr = d14.map((d) => hubSafe(() => hpReady(d), null)), N = doc('rl-sleep')?.nights || {}, goal = hubSafe(() => rvGoal(), 9) || 9;
  const n7 = Array.from({ length: 7 }, (_, i) => shiftIso(t, -6 + i)), deb = n7.map((d) => (N[d]?.asleepH != null ? Math.round((N[d].asleepH - goal) * 10) / 10 : null)), tot = Math.round(deb.filter((x) => x != null).reduce((a, b) => a + b, 0) * 10) / 10;
  const S = N[t] || {}, eff = S.asleepH && S.inBedH ? Math.round(S.asleepH / S.inBedH * 100) : null, st = hubSafe(() => h6Strain(t).strain, null), wkAvg = (() => { const v = n7.map((d) => hubSafe(() => h6Strain(d).strain, null)).filter((x) => x != null); return v.length ? r1(v.reduce((a, b) => a + b, 0) / v.length) : null; })();
  const c = rd == null ? '#3a4a6b' : rd >= 67 ? '#3fd69b' : rd >= 34 ? '#e0b44c' : '#ef5a5a', lbl = rd == null ? 'No check-in yet' : rd >= 67 ? 'Ready' : rd >= 34 ? 'Moderate' : 'Drained';
  const v = tr.filter((x) => x != null), line = v.length >= 2 ? stLine([{ name: 'Readiness', v: tr, c: '#3fd69b' }], d14.map((d, i) => (i % 4 === 0 ? d.slice(8) : '')), { h: 150, w: 760 }) : '<p class="small muted">Readiness trend appears after 2 check-ins.</p>';
  const dmx = Math.max(1, ...deb.map((x) => Math.abs(x || 0)));
  return `<section class="card rh-card"><div class="rh-top"><div class="rh-ring" style="--c:${c};--p:${rd ?? 0}"><b>${rd ?? '—'}</b><small>${lbl}</small></div><div class="rh-tr"><b>14-day readiness</b>${line}</div></div>
    <div class="rh-tiles"><div><small>Sleep</small><b>${S.asleepH != null ? fmtDur(Math.round(S.asleepH * 60)) : '—'}</b><em>${eff ? eff + '% efficiency' : 'last night'}</em></div><div><small>Strain</small><b>${st ?? '—'}</b><em>${wkAvg != null ? `wk avg ${wkAvg}` : 'today'}</em></div><div><small>Sleep goal</small><b>${goal} h</b><em>Recovery Lens</em></div><div><small>Sleep debt · 7 nights</small><b class="${tot < 0 ? 'neg' : ''}">${deb.some((x) => x != null) ? `${tot > 0 ? '+' : ''}${tot} h` : '—'}</b><em>vs ${goal} h a night</em></div></div>
    <div class="rh-debt">${n7.map((d, i) => { const x = deb[i]; return `<div class="rh-d"><div class="rh-bw">${x == null ? '<i class="na"></i>' : `<i class="${x < 0 ? 'neg' : 'pos'}" style="height:${Math.max(6, Math.abs(x) / dmx * 100)}%"></i>`}</div><small>${x == null ? '—' : (x > 0 ? '+' : '') + x}</small><em>${DOW[parseIso(d).getDay()].slice(0, 3)}</em></div>`; }).join('')}</div></section>`; }
{ const _b = HUB.body; HUB.body = (el) => { _b(el); hubSafe(() => { el.querySelector('.rh-card')?.remove(); const a = el.querySelector('.h5-sum') || el.querySelector('.hub-head'); a ? a.insertAdjacentHTML('beforebegin', rhCard()) : el.insertAdjacentHTML('afterbegin', rhCard()); }); }; }

// ---------- 4 · caffeine (feeds the energy curve) ----------
const KF_DOC = () => doc('hub-caffeine') || (cache['hub-caffeine'] = { days: {} }), KF_HALF = 5 * 60, KF_LIMIT = 100;
const KF_PICK = [['Soda (12 oz)', 35], ['Tea', 40], ['Pre-workout (½)', 75], ['Energy drink', 80], ['Coffee (8 oz)', 95]];
const kfLog = (t = todayIso()) => KF_DOC().days?.[t] || [];
const kfActive = (t, m) => kfLog(t).reduce((a, x) => (m < x.m ? a : a + x.mg * Math.min(1, (m - x.m) / 45) * Math.exp(-Math.max(0, m - x.m - 45) * Math.LN2 / KF_HALF)), 0);
function kfClears(t) { const L = kfLog(t); if (!L.length) return null; const st = Math.max(nowM(), ...L.map((x) => x.m + 45)); for (let m = st; m < 2880; m += 10) if (kfActive(t, m) < 25) return m; return null; }
function kfSheet() { const t = todayIso(), tot = kfLog(t).reduce((a, x) => a + x.mg, 0);
  openSheet('☕ Caffeine', `<p class="small muted" style="margin:0 0 10px">Teens: keep it to about ${KF_LIMIT} mg a day, and none within 6 hours of bed. Today: <b>${tot} mg</b>.</p>
    <div class="cf-pick">${KF_PICK.map(([n, mg]) => `<button type="button" class="chip" data-cf="${mg}" data-cfn="${esc(n)}">${esc(n)} · ${mg} mg</button>`).join('')}</div>
    <div class="fields" style="margin-top:10px"><label>Custom mg<input type="number" id="cf-mg" min="1" max="400" inputmode="numeric"></label><label>Time<input type="time" id="cf-t" value="${String(Math.floor(nowM() / 60)).padStart(2, '0')}:${String(nowM() % 60).padStart(2, '0')}"></label></div>
    <button type="button" class="btn primary" id="cf-save" style="width:100%;margin-top:10px">Add custom</button>
    ${kfLog(t).length ? `<ul class="cf-list">${kfLog(t).map((x, i) => `<li>${esc(x.name || 'Caffeine')} · ${x.mg} mg · ${tdClock(x.m)}<button type="button" class="linkish" data-cfdel="${i}">Remove</button></li>`).join('')}</ul>` : ''}`, (d) => {
    const add = (mg, name) => { const tv = d.querySelector('#cf-t').value, m = tv ? toMinT(tv) : nowM(), C = KF_DOC(); C.days = C.days || {}; (C.days[t] = C.days[t] || []).push({ m, mg: Math.round(mg), name }); persist('hub-caffeine'); closeSheet(); const tt = kfLog(t).reduce((a, x) => a + x.mg, 0); toast(tt > KF_LIMIT ? `Logged. ${tt} mg today, over the ~${KF_LIMIT} mg teen limit` : `Logged ${mg} mg · ${tt} mg today`); refresh(); };
    d.addEventListener('click', (e) => { const p = e.target.closest('[data-cf]'); if (p) return add(Number(p.dataset.cf), p.dataset.cfn); const x = e.target.closest('[data-cfdel]'); if (x) { KF_DOC().days[t].splice(Number(x.dataset.cfdel), 1); persist('hub-caffeine'); closeSheet(); refresh(); } });
    d.querySelector('#cf-save').addEventListener('click', () => { const mg = Number(d.querySelector('#cf-mg').value); if (!(mg > 0)) return toast('Enter the mg'); add(mg, 'Custom'); }); }); }
document.addEventListener('click', (e) => { if (e.target.closest('[data-cfopen]')) kfSheet(); });
// energy curve: caffeine lifts the curve while active and dips it as it wears off
{ const _m = ecModel; ecModel = function (t) { const M = _m(t); if (!kfLog(t).length) return M; const adj = (m) => { const a = kfActive(t, m), a2 = kfActive(t, m - 120); return Math.min(10, a * 0.07) - (a2 > a + 15 ? Math.min(6, (a2 - a) * 0.05) : 0); };
  const pts = M.pts.map(([m, v]) => [m, ecClamp(v + adj(m))]), val = (m) => ecClamp(M.val(m) + adj(m)); return { ...M, pts, val }; }; }
{ const _c = ecCard; ecCard = function () { const h = _c(), t = todayIso(), tot = kfLog(t).reduce((a, x) => a + x.mg, 0), cl = kfClears(t);
  return h.replace('<div class="ec-feel">', `<div class="ec-cf"><button type="button" class="chip" data-cfopen>☕ ${tot ? `${tot} mg caffeine${cl != null ? ` · clears ~${tdClock(cl % 1440)}` : ''}` : 'Log caffeine'}</button>${tot > KF_LIMIT ? '<small class="cf-warn">Over the ~100 mg teen limit</small>' : ''}</div><div class="ec-feel">`); }; }

// ---------- 5 · live ticker on Today ----------
function tkLive() { const t = todayIso(), rd = hubSafe(() => hpReady(t), null), sl = doc('rl-sleep')?.nights?.[t]?.asleepH, D = hubSafe(() => h2Debt(t), null), st = hubSafe(() => h6Strain(t).strain, null), en = hubSafe(() => Math.round(ecModel(t).val(nowM())), null), w = dayDoc(t)?.water, A = hubSafe(() => h7Acwr(), null), cf = kfLog(t).reduce((a, x) => a + x.mg, 0);
  const it = [['Readiness', rd], ['Energy', en], ['Sleep', sl != null ? r1(sl) + ' h' : null], ['Sleep debt', D?.n ? `${D.debt > 0 ? '−' : '+'}${Math.abs(r1(D.debt || 0))} h` : null], ['Strain', st], ['Load', A?.ok ? A.r + '×' : null], ['Water', w ? w + ' oz' : null], ['Caffeine', cf ? cf + ' mg' : null]].filter(([, v]) => v != null && v !== '');
  return `<div class="tk-live" aria-label="Live stats"><span class="tk-dot">LIVE</span>${it.map(([l, v]) => `<span class="tk-i"><small>${l}</small><b>${v}</b></span>`).join('')}</div>`; }
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub' || h3Active() !== 'today') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb) return; vb.querySelectorAll('.tk-live').forEach((x) => x.remove());
  const nv = vb.querySelector(':scope > .nv'); nv ? nv.insertAdjacentHTML('afterend', tkLive()) : vb.insertAdjacentHTML('afterbegin', tkLive()); }); }; }
