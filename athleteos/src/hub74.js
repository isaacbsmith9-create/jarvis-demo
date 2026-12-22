// ===== Recovery Lens: Sleep · Recovery · Strain rings, sleep performance, journal + impact, trends =====
// Honest by design: no wearable here. Recovery % = the Hub's existing readiness (sleep, energy, soreness; HRV / resting HR
// only if you enter them). Strain 0-21 = your logged sessions (RPE × minutes, Athlete OS load). Sleep performance = hours vs
// needed, bed/wake consistency and an efficiency estimate from what you enter. Doc hub-body.days[date] = { bed, wake, lat, awake, j:{…} }.
const rb_bdDoc = () => doc('hub-body') || (cache['hub-body'] = { v: 1, days: {}, jq: null });
const rb_bdDay = (d) => rb_bdDoc().days[d] || {};
const rb_RG = { green: '#3fd69b', yellow: '#f5c84c', red: '#ff5e5e', sleep: '#7fb2ff', strain: '#4da3ff' };
const rb_hm2m = (s) => { if (!s) return null; const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const rb_m2hm = (m) => `${Math.floor(m / 60)}:${String(Math.round(m % 60)).padStart(2, '0')}`;
const rb_strainOf = (d) => { const L = hubSafe(() => loadOf(d), 0) || 0; return L ? Math.round(21 * (1 - Math.exp(-L / 575)) * 10) / 10 : 0; };
const rb_strainSess = (x) => Math.round(21 * (1 - Math.exp(-(hubSafe(() => sessionLoad(x), 0) || 0) / 575)) * 10) / 10;
const rb_recOf = (d) => hubSafe(() => hpReady(d), null);
const rb_recColor = (r) => (r == null ? '#6b6660' : r >= 67 ? rb_RG.green : r >= 34 ? rb_RG.yellow : rb_RG.red);
const rb_slOf = (d) => hubSafe(() => recoveryInputs(d).sleepH, null) ?? rb_bdDay(d).hours ?? null;
function rb_slNeed(d) { const base = 9; const y = rb_strainOf(shiftIso(d, -1)); let need = base + (y > 14 ? 0.5 : y > 10 ? 0.25 : 0);
  let debt = 0; for (let i = 1; i <= 3; i++) { const s = rb_slOf(shiftIso(d, -i)); if (s != null) debt += Math.max(0, base - s); } need += Math.min(1.5, debt / 3); return Math.round(need * 12) / 12; }
function rb_slInBed(d) { const B = rb_bdDay(d), b = rb_hm2m(B.bed), w = rb_hm2m(B.wake); if (b == null || w == null) return null; let m = w - b; if (m <= 0) m += 1440; return m; }
function rb_slEff(d) { const ib = rb_slInBed(d), B = rb_bdDay(d); if (!ib) return null; const s = rb_slOf(d), asleep = s != null ? s * 60 : ib - (B.lat ?? 15) - (B.awake ?? 0); return Math.max(0, Math.min(100, Math.round(asleep / ib * 100))); }
function rb_slCons(d) { const N = []; for (let i = 0; i < 4; i++) { const B = rb_bdDay(shiftIso(d, -i)), b = rb_hm2m(B.bed), w = rb_hm2m(B.wake); if (b != null && w != null) N.push([b < 720 ? b + 1440 : b, w]); } if (N.length < 2) return null;
  const dev = (L) => { const m = L.reduce((a, x) => a + x, 0) / L.length; return L.reduce((a, x) => a + Math.abs(x - m), 0) / L.length; }; return Math.max(0, Math.round(100 - ((dev(N.map((x) => x[0])) + dev(N.map((x) => x[1]))) / 2) * (100 / 90))); }
function rb_slPerf(d) { const s = rb_slOf(d); if (s == null) return null; const hv = Math.min(100, Math.round(s / rb_slNeed(d) * 100)), c = rb_slCons(d), e = rb_slEff(d);
  const parts = [[hv, 0.6], [c, 0.25], [e, 0.15]].filter(([v]) => v != null), w = parts.reduce((a, [, x]) => a + x, 0); return { score: Math.round(parts.reduce((a, [v, x]) => a + v * x, 0) / w), hv, c, e, need: rb_slNeed(d), hours: s }; }
const rb_ring = (v, max, col, big, label, sub, size = 132) => { const r = size / 2 - 9, C = 2 * Math.PI * r, p = v == null ? 0 : Math.max(0, Math.min(1, v / max));
  return `<div class="rg" style="--rc:${col};width:${size}px"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rg-bg"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="rg-fg" ${p ? '' : 'style="opacity:0"'} stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg><div class="rg-t"><b>${big}</b><small>${label}</small></div>${sub ? `<span class="rg-s">${sub}</span>` : ''}</div>`; };
function rb_rgTrio(t, size = 116) { const P = rb_slPerf(t), R = rb_recOf(t), S = rb_strainOf(t);
  return `<div class="rg-trio">${`<button type="button" class="rg-b" data-h3go="rsleep">${rb_ring(P?.score, 100, rb_RG.sleep, P ? P.score + '<i>%</i>' : '—', 'Sleep', P ? `${rb_m2hm(P.hours * 60)} of ${rb_m2hm(P.need * 60)}` : 'log sleep', size)}</button>`}
    <button type="button" class="rg-b" data-h3go="recov">${rb_ring(R, 100, rb_recColor(R), R != null ? R + '<i>%</i>' : '—', 'Recovery', R == null ? 'check in' : R >= 67 ? 'ready to push' : R >= 34 ? 'moderate' : 'take it easy', size)}</button>
    <button type="button" class="rg-b" data-h3go="rstrain">${rb_ring(S, 21, rb_RG.strain, S ? S.toFixed(1) : '0.0', 'Strain', S ? 'from logged sessions' : 'nothing logged', size)}</button></div>`; }

// ---------- Overview ----------
HUB.recov = (el) => { const t = todayIso(), d = dayDoc(t) || {}, R = rb_recOf(t), P = rb_slPerf(t), ex = d.exercise || [], ri = hubSafe(() => recoveryInputs(t), {}) || {}, L = hubSafe(() => loadStats(t), null);
  el.innerHTML = `${rb_rgTrio(t)}
  <section class="card rg-why"><h3>${R == null ? 'No recovery score yet' : R >= 67 ? 'Green: your body is ready for a hard day' : R >= 34 ? 'Yellow: train, but keep the hardest work in check' : 'Red: make today light: skills, mobility, recovery'}</h3>
    <p class="small">${R == null ? 'Do the morning check-in (sleep, energy, soreness). Recovery needs at least two of them.' : `From your check-in: sleep ${ri.sleepH ?? '—'} h · energy ${ri.energy ?? '—'}/5 · soreness ${ri.sore ?? '—'}/5${ri.hrv != null ? ` · HRV ${ri.hrv} ms` : ''}${ri.rhr != null ? ` · resting HR ${ri.rhr}` : ''}.`}${L ? ` Training load this week: ${Math.round(L.acute)}${L.acwr != null ? ` (ratio ${L.acwr.toFixed(2)}${L.acwr > 1.3 ? ', high' : ''})` : ''}.` : ''}</p>
    <div class="lg-r"><button type="button" class="btn sm" data-act="checkin">Morning check-in</button><button type="button" class="btn sm ghost" data-h3go="rsleep">Log bed & wake time</button></div></section>
  <section class="card"><div class="hc-h"><h3>My day</h3><button type="button" class="icon-btn" data-aplog aria-label="Add activity">${apIco('log')}</button></div>
    ${P ? `<div class="md-r"><span class="md-b" style="--c:${rb_RG.sleep}">${apIco('recovery')} ${rb_m2hm(P.hours * 60)}</span><b>Sleep</b><small>${rb_bdDay(t).bed ? `${esc(rb_bdDay(t).bed)} → ${esc(rb_bdDay(t).wake || '')}` : ''}</small></div>` : ''}
    ${ex.map((x) => `<div class="md-r"><span class="md-b" style="--c:${rb_RG.strain}">${apIco('athlete')} ${rb_strainSess(x).toFixed(1)}</span><b>${esc(x.name || x.type || 'Session')}</b><small>${x.mins ? x.mins + ' min' : ''}${x.made ? ` · ${x.made} makes` : ''}</small></div>`).join('') || (P ? '' : '<p class="small muted">Nothing logged yet today.</p>')}</section>
  <section class="card"><h3>Have a watch or band?</h3><p class="small muted">Type this morning’s numbers and Recovery compares them with your own 3-week baseline. Leave blank if you don’t have them.</p>
    <div class="lg-r"><input type="number" id="rc-hrv" placeholder="HRV (ms)" min="5" max="250" value="${d.feel?.hrv ?? ''}" inputmode="numeric"><input type="number" id="rc-rhr" placeholder="Resting HR" min="30" max="120" value="${d.feel?.rhr ?? ''}" inputmode="numeric"><button type="button" class="btn sm" id="rc-hr">Save</button></div></section>
  <div class="lg-r"><button type="button" class="btn sm ghost" data-h3go="frrecovery">Open full Recovery Lens</button></div>`;
  el.querySelector('#rc-hr').onclick = () => { const D = dayDoc(t, true), h = +el.querySelector('#rc-hrv').value, r = +el.querySelector('#rc-rhr').value; D.feel = { ...(D.feel || {}) }; if (h) D.feel.hrv = h; if (r) D.feel.rhr = r; persist('day-' + t); toast('Saved'); refresh(); }; };

// ---------- Sleep ----------
SUBS.hub.push(['rsleep', 'Sleep']); H3_I.rsleep = APIC.checkin;
HUB.rsleep = (el) => { const t = todayIso(), P = rb_slPerf(t), B = rb_bdDay(t), bar = (l, v, s) => `<div class="sp-r"><span>${l}</span><i style="--w:${v ?? 0}%;--c:${v == null ? '#555' : v >= 85 ? rb_RG.green : v >= 70 ? rb_RG.yellow : rb_RG.red}"></i><b>${v == null ? '—' : v + '%'}</b><small>${s}</small></div>`;
  el.innerHTML = `<div class="rg-one">${rb_ring(P?.score, 100, rb_RG.sleep, P ? P.score + '<i>%</i>' : '—', 'Sleep performance', '', 170)}</div>
  <section class="card">${bar('Hours vs needed', P?.hv ?? null, P ? `${rb_m2hm(P.hours * 60)} of ${rb_m2hm(P.need * 60)} needed` : 'log last night')}${bar('Consistency', P?.c ?? rb_slCons(t), 'same bed & wake time, last 4 nights')}${bar('Efficiency', P?.e ?? rb_slEff(t), B.bed ? 'time asleep vs in bed (from what you entered)' : 'add bed & wake time')}
    <p class="tiny muted">Sleep needed = 9 h for your age, plus a little after a high-strain day, plus a share of recent sleep debt. ${P ? (P.score >= 85 ? 'Optimal: keep it up.' : P.score >= 70 ? 'Sufficient: a bit more or steadier sleep helps.' : 'Poor: this will drag recovery down.') : ''}</p></section>
  <section class="card"><h3>Last night</h3><div class="lg-r"><label class="small">Bed <input type="time" id="sl-b" value="${esc(B.bed || '')}"></label><label class="small">Wake <input type="time" id="sl-w" value="${esc(B.wake || '')}"></label>
    <label class="small">Fell asleep in <select id="sl-l">${[5, 15, 30, 45, 60].map((m) => `<option value="${m}" ${(B.lat ?? 15) === m ? 'selected' : ''}>${m} min</option>`).join('')}</select></label>
    <label class="small">Awake at night <select id="sl-a">${[0, 10, 20, 30, 45, 60].map((m) => `<option value="${m}" ${(B.awake ?? 0) === m ? 'selected' : ''}>${m} min</option>`).join('')}</select></label><button type="button" class="btn sm" id="sl-go">Save</button></div>
    <p class="tiny muted">If you haven’t logged sleep hours, this fills them in for the morning check-in.</p></section>
  <section class="card"><h3>Tonight</h3><p class="small">To be in bed long enough: aim to be asleep by <b>${(() => { const w = rb_hm2m(B.wake) ?? 7 * 60, m = (w - rb_slNeed(shiftIso(t, 1)) * 60 + 1440) % 1440; return hubSafe(() => fmtClock(dpHM(Math.round(m))), rb_m2hm(m)); })()}</b> for a ${esc(B.wake || '7:00')} wake-up (${rb_m2hm(rb_slNeed(shiftIso(t, 1)) * 60)} needed).</p></section>`;
  el.querySelector('#sl-go').onclick = () => { const D = rb_bdDoc(), v = (id) => el.querySelector(id).value; D.days[t] = { ...rb_bdDay(t), bed: v('#sl-b') || null, wake: v('#sl-w') || null, lat: +v('#sl-l'), awake: +v('#sl-a') }; const ib = rb_slInBed(t);
    if (ib && rb_slOf(t) == null) { const h = Math.round((ib - D.days[t].lat - D.days[t].awake) / 6) / 10; D.days[t].hours = h; const dd = dayDoc(t, true); dd.feel = { ...(dd.feel || {}), sleepH: h }; persist('day-' + t); }
    persist('hub-body'); toast('Sleep saved'); refresh(); }; };

// ---------- Strain ----------
SUBS.hub.push(['rstrain', 'Strain']); H3_I.rstrain = APIC.athlete;
HUB.rstrain = (el) => { const t = todayIso(), S = rb_strainOf(t), D7 = Array.from({ length: 7 }, (_, i) => shiftIso(t, -6 + i)), ex = dayDoc(t)?.exercise || [], R = rb_recOf(t);
  const target = R == null ? null : R >= 67 ? [14, 18] : R >= 34 ? [10, 14] : [5, 10];
  el.innerHTML = `<div class="rg-one">${rb_ring(S, 21, rb_RG.strain, S.toFixed(1), 'Day strain', '', 170)}</div>
  <section class="card"><p class="small">${target ? `Recovery ${R}% → a good strain target today is <b>${target[0]}–${target[1]}</b>. ${S < target[0] ? 'Room to work.' : S > target[1] ? 'You’re past it; recover.' : 'You’re in the zone.'}` : 'Do the morning check-in to get a strain target for today.'}</p><p class="tiny muted">Strain 0–21 comes from your logged sessions (how hard × how long). A 90-minute hard practice is about 15.</p></section>
  <section class="card"><h3>Last 7 days</h3><svg viewBox="0 0 320 130" class="xsb-ch rg-ch">${D7.map((d, i) => { const v = rb_strainOf(d), h = Math.round(v / 21 * 100); return `<rect x="${i * 45 + 8}" y="${108 - h}" width="30" height="${Math.max(h, 1)}" rx="5" fill="${rb_RG.strain}" opacity="${d === t ? 1 : 0.6}"><title>${d}: ${v}</title></rect><text x="${i * 45 + 23}" y="${102 - h}" text-anchor="middle" class="rg-v">${v ? v.toFixed(1) : ''}</text><text x="${i * 45 + 23}" y="124" text-anchor="middle">${esc(DOW[parseIso(d).getDay()].slice(0, 2))}</text>`; }).join('')}</svg></section>
  <section class="card"><h3>Today’s activities</h3>${ex.length ? ex.map((x) => `<div class="md-r"><span class="md-b" style="--c:${rb_RG.strain}">${rb_strainSess(x).toFixed(1)}</span><b>${esc(x.name || x.type || 'Session')}</b><small>${x.mins ? x.mins + ' min' : ''}${x.rpe ? ` · RPE ${x.rpe}` : ''}</small></div>`).join('') : '<p class="small muted">No sessions logged today.</p>'}<button type="button" class="btn sm ghost" data-aplog style="margin-top:8px">Add activity</button></section>`; };

// ---------- Journal + impact ----------
const rb_JQ = [['screens', 'Phone or screens in bed'], ['late', 'Ate within 2 hours of bed'], ['caff', 'Caffeine after 3 PM'], ['stretch', 'Stretched or did mobility'], ['water', 'Hit your water goal'], ['nap', 'Took a nap'], ['read', 'Read before bed'], ['stress', 'Stressful day'], ['nightgame', 'Game or practice after 7 PM'], ['soda', 'Soda or energy drink']];
const rb_jqOn = () => rb_bdDoc().jq || ['screens', 'late', 'caff', 'stretch', 'water', 'nightgame'];
SUBS.hub.push(['rjournal', 'Journal']); H3_I.rjournal = APIC.notes || APIC.tasks;
function rb_jqImpact() { const out = []; for (const [k, l] of rb_JQ) { const y = [], n = []; for (const [d, B] of Object.entries(rb_bdDoc().days)) { const a = B.j?.[k]; if (a == null) continue; const r = rb_recOf(shiftIso(d, 1)); if (r == null) continue; (a ? y : n).push(r); }
  if (y.length >= 4 && n.length >= 4) { const m = (L) => L.reduce((a, b) => a + b, 0) / L.length; out.push({ k, l, diff: Math.round(m(y) - m(n)), ny: y.length, nn: n.length }); } else out.push({ k, l, need: Math.max(0, 4 - y.length) + Math.max(0, 4 - n.length), ny: y.length, nn: n.length }); } return out; }
HUB.rjournal = (el) => { const t = todayIso(), J = rb_bdDay(t).j || {}, on = rb_jqOn(), I = rb_jqImpact();
  el.innerHTML = `<section class="card"><h3>Tonight’s journal · ${esc(fmtDL(t))}</h3><p class="tiny muted">Answer before bed. Tomorrow’s recovery is compared across yes and no nights.</p>
    ${rb_JQ.filter(([k]) => on.includes(k)).map(([k, l]) => `<div class="jq-r"><span>${esc(l)}?</span><span class="jq-b"><button type="button" class="${J[k] === false ? 'on no' : ''}" data-jq="${k}" data-v="0">No</button><button type="button" class="${J[k] === true ? 'on yes' : ''}" data-jq="${k}" data-v="1">Yes</button></span></div>`).join('')}
    <details style="margin-top:8px"><summary class="small">Choose questions</summary>${rb_JQ.map(([k, l]) => `<label class="sk-ck"><input type="checkbox" data-jqon="${k}" ${on.includes(k) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</details></section>
  <section class="card"><h3>What moves your recovery</h3>${I.filter((x) => on.includes(x.k)).map((x) => x.diff != null ? `<div class="jq-i"><b>${esc(x.l)}</b><span class="${x.diff >= 0 ? 'up' : 'dn'}">${x.diff >= 0 ? '+' : ''}${x.diff}% recovery</span><small>${x.ny} yes / ${x.nn} no nights · a pattern, not proof</small></div>` : `<div class="jq-i"><b>${esc(x.l)}</b><span class="muted">needs ${x.need} more answers</span><small>${x.ny} yes / ${x.nn} no so far (4 of each needed)</small></div>`).join('')}</section>`; };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-jq]'); if (!b) return; const t = todayIso(), D = rb_bdDoc(); D.days[t] = { ...rb_bdDay(t), j: { ...(rb_bdDay(t).j || {}), [b.dataset.jq]: b.dataset.v === '1' } }; persist('hub-body'); refresh(); });
document.addEventListener('change', (e) => { const c = e.target.closest('[data-jqon]'); if (!c) return; const s = new Set(rb_jqOn()); c.checked ? s.add(c.dataset.jqon) : s.delete(c.dataset.jqon); rb_bdDoc().jq = [...s]; persist('hub-body'); refresh(); });

// ---------- Trends ----------
let rb_rtN = 7;
SUBS.hub.push(['rtrend', 'Trends']); H3_I.rtrend = APIC.review;
HUB.rtrend = (el) => { const t = todayIso(), D = Array.from({ length: rb_rtN }, (_, i) => shiftIso(t, -rb_rtN + 1 + i)), w = 320 / rb_rtN, bw = Math.max(4, w * 0.62);
  const chart = (title, f, max, colF, line, unit) => { const V = D.map(f), L = V.filter((v) => v != null), avg = L.length ? Math.round(L.reduce((a, b) => a + b, 0) / L.length * 10) / 10 : null;
    return `<section class="card"><div class="hc-h"><h3>${title}</h3><span class="small muted">avg ${avg ?? '—'}${avg != null ? unit : ''} · ${L.length}/${rb_rtN} days</span></div><svg viewBox="0 0 320 120" class="xsb-ch rg-ch">${V.map((v, i) => { const h = v == null ? 0 : Math.round(v / max * 96); return `<rect x="${i * w + (w - bw) / 2}" y="${104 - h}" width="${bw}" height="${Math.max(h, 1)}" rx="${Math.min(4, bw / 2)}" fill="${v == null ? 'rgba(255,255,255,.06)' : colF(v)}"><title>${D[i]}: ${v ?? 'not logged'}</title></rect>${rb_rtN <= 7 && v != null ? `<text x="${i * w + w / 2}" y="${98 - h}" text-anchor="middle" class="rg-v">${v}</text>` : ''}`; }).join('')}${line != null ? `<line x1="0" x2="320" y1="${104 - Math.round(line / max * 96)}" y2="${104 - Math.round(line / max * 96)}" stroke="currentColor" stroke-dasharray="4 4" opacity=".35"/>` : ''}
      ${D.map((d, i) => (rb_rtN <= 7 || i % 5 === 0 ? `<text x="${i * w + w / 2}" y="118" text-anchor="middle">${rb_rtN <= 7 ? esc(DOW[parseIso(d).getDay()].slice(0, 2)) : +d.slice(8)}</text>` : '')).join('')}</svg></section>`; };
  el.innerHTML = `<div class="seg rt-seg">${[[7, 'Week'], [30, 'Month']].map(([n, l]) => `<button type="button" class="${rb_rtN === n ? 'on' : ''}" data-rtn="${n}">${l}</button>`).join('')}</div>
    ${chart('Recovery', rb_recOf, 100, rb_recColor, null, '%')}${chart('Sleep hours', rb_slOf, 11, () => rb_RG.sleep, 9, ' h')}${chart('Strain', (d) => rb_strainOf(d) || null, 21, () => rb_RG.strain, null, '')}`; };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-rtn]'); if (!b) return; rb_rtN = +b.dataset.rtn; refresh(); });

// ---------- wire into Recovery Lens + Home ----------
hubSafe(() => { const A = HubApps.get('recovery'); A.tabs = ['recov', 'rsleep', 'rstrain', 'rjournal', 'rtrend']; A.pages = ['recov', 'rsleep', 'rstrain', 'rjournal', 'rtrend', 'frrecovery']; A.owns.push('hub-body');
  A.desc = 'Sleep, Recovery and Strain rings, sleep performance, journal and trends, from your check-ins and logged sessions. No wearable needed.';
  Object.assign(HAPP_LBL, { recov: 'Today', rsleep: 'Sleep', rstrain: 'Strain', rjournal: 'Journal', rtrend: 'Trends', frrecovery: 'Full app' }); hubSyncApps(); });
{ const _h = HUB.home; HUB.home = (el) => { _h(el); hubSafe(() => el.querySelector('.aph-h')?.insertAdjacentHTML('afterend', `<section class="hc-rings">${rb_rgTrio(todayIso(), 96)}</section>`)); }; }
// nightly check-in shows tonight's journal too
{ const _n = HUB.nightly; HUB.nightly = (el) => { _n(el); hubSafe(() => { const on = rb_jqOn(), J = rb_bdDay(todayIso()).j || {}; el.querySelector('.nt')?.insertAdjacentHTML('afterend', `<section class="card"><div class="hc-h"><h3>Journal</h3><button type="button" class="linkish" data-h3go="rjournal">Impact</button></div>${rb_JQ.filter(([k]) => on.includes(k)).map(([k, l]) => `<div class="jq-r"><span>${esc(l)}?</span><span class="jq-b"><button type="button" class="${J[k] === false ? 'on no' : ''}" data-jq="${k}" data-v="0">No</button><button type="button" class="${J[k] === true ? 'on yes' : ''}" data-jq="${k}" data-v="1">Yes</button></span></div>`).join('')}</section>`); }); }; }
