// ===================== Energy curve: predicted alertness hour by hour =====================
// An estimate, shown as one. Model (all inputs from saved data):
//  · circadian shape by hours since waking (inertia → late-morning peak → post-lunch dip → evening second peak → wind-down),
//    anchored to today's wake time (Recovery Lens night.wake → morning routine start → 7:45);
//  · scaled by last night's sleep vs goal and today's readiness;
//  · logged/planned training & games: higher during, a dip after hard/long sessions; big meals: small dip after;
//  · calibration: "How do you feel right now?" (doc hub-energy { days: { date: [{ m, v }] } }) pulls the curve toward what
//    you report near that time (pull = 0.30 + 0.20 × min(days with check-ins, 30)/30), plus a small learned offset from
//    the last 14 days of residuals.
const EC_DOC = () => doc('hub-energy') || (cache['hub-energy'] = { days: {} });
const ecClamp = (v) => Math.max(3, Math.min(99, v));
function ecWake(t) { const w = doc('rl-sleep')?.nights?.[t]?.wake; if (w) return toMinT(w); const r = (hubSafe(() => routinesOn(t), []) || []).find((x) => x.cat === 'morning' && x.start); return r ? toMinT(r.start) - 5 : 7 * 60 + 45; }
function ecBase(h) { // h = hours since wake → 0..100 shape
  if (h < 0) return 22 + 6 * Math.cos(Math.PI * Math.min(1, -h / 8)); if (h > 17.5) return 24;
  const inertia = 26 * Math.exp(-h / 0.7), am = 30 * Math.exp(-((h - 4) ** 2) / (2 * 2.2 ** 2)), dip = -11 * Math.exp(-((h - 7.2) ** 2) / (2 * 1.1 ** 2)), pm = 24 * Math.exp(-((h - 11) ** 2) / (2 * 2 ** 2)), wind = h > 13 ? -3.2 * (h - 13) ** 1.5 : 0;
  return 50 + am + dip + pm + wind - inertia; }
function ecFactors(t) { const N = doc('rl-sleep')?.nights?.[t], goal = hubSafe(() => rvGoal(), 9) || 9, sl = N?.asleepH ?? null, rd = hubSafe(() => hpReady(t), null);
  const sf = sl == null ? 0 : Math.max(-18, Math.min(4, (sl - goal) * 5)), rf = rd == null ? 0 : Math.max(-10, Math.min(8, (rd - 65) * 0.25));
  const acts = []; for (const x of hubSafe(() => dpItems(t), []) || []) { const ty = x.type || ''; if (/practice|game|train|lift|workout|shoot|skill|conditioning/.test(ty) && x.mins >= 15) acts.push({ st: x.st, end: x.end, hard: /game|practice|conditioning/.test(ty) || x.mins >= 60, title: x.title }); else if (ty === 'meal' && x.mins >= 25) acts.push({ st: x.st, end: x.end, meal: true, title: x.title }); }
  return { goal, sl, rd, sf, rf, acts }; }
function ecModel(t) { const W = ecWake(t), F = ecFactors(t), E = EC_DOC(), days = Object.keys(E.days || {}).filter((d) => (E.days[d] || []).length), pull = 0.3 + 0.2 * Math.min(days.length, 30) / 30;
  const raw = (m) => { let v = ecBase((m - W) / 60) + (m >= W ? F.sf + F.rf : 0);
    for (const a of F.acts) { if (a.meal) { if (m > a.end && m < a.end + 90) v -= 5 * Math.sin(Math.PI * (m - a.end) / 90); continue; }
      if (m >= a.st - 30 && m <= a.end) v += 7; else if (m > a.end && m < a.end + 150 && a.hard) v -= 9 * Math.sin(Math.PI * (m - a.end) / 150); }
    return v; };
  // learned offset from past residuals (14 days)
  let res = []; for (let i = 1; i <= 14; i++) { const d = shiftIso(t, -i); for (const f of E.days?.[d] || []) res.push(f.v - f.model); } const off = res.length >= 3 ? Math.max(-12, Math.min(12, res.reduce((a, b) => a + b, 0) / res.length * 0.5)) : 0;
  const feels = (E.days?.[t] || []);
  const val = (m) => { let v = raw(m) + off; for (const f of feels) { const w = Math.exp(-((m - f.m) ** 2) / (2 * 150 ** 2)); v += (f.v - (raw(f.m) + off)) * pull * w; } return ecClamp(v); };
  const r0 = Array.from({ length: 145 }, (_, i) => val(i * 10)), sm = (a) => a.map((_, i) => { let t2 = 0, w2 = 0; for (let k = -4; k <= 4; k++) { const j = i + k; if (j < 0 || j >= a.length) continue; const w = 5 - Math.abs(k); t2 += a[j] * w; w2 += w; } return t2 / w2; });
  const sv = sm(sm(r0)), pts = sv.map((v, i) => [i * 10, v]), valS = (m) => { const i = Math.max(0, Math.min(143, Math.floor(m / 10))), f = (m - i * 10) / 10; return sv[i] + (sv[i + 1] - sv[i]) * f; };
  const awake = pts.filter(([m]) => m >= W + 30 && m <= W + 16 * 60), pk = awake.reduce((a, b) => (b[1] > a[1] ? b : a), awake[0] || [W, 50]);
  const win = awake.filter(([, v]) => v >= pk[1] - 6), peakFrom = win.filter(([m]) => Math.abs(m - pk[0]) <= 180).reduce((a, [m]) => Math.min(a, m), pk[0]), peakTo = win.filter(([m]) => Math.abs(m - pk[0]) <= 180).reduce((a, [m]) => Math.max(a, m), pk[0]);
  const dipPts = awake.filter(([m]) => m > W + 4 * 60 && m < W + 10 * 60), dip = dipPts.length ? dipPts.reduce((a, b) => (b[1] < a[1] ? b : a)) : null;
  return { W, F, pull, days: days.length, off, feels, pts, val: valS, pk, peakFrom, peakTo, dip, bed: W + 24 * 60 - (F.goal + 0.25) * 60 }; }
const ecLabel = (v) => (v >= 85 ? 'Peak' : v >= 70 ? 'Solid' : v >= 55 ? 'Steady' : v >= 40 ? 'Tired' : 'Drained');
const ecColor = (v) => (v >= 70 ? '#3fd69b' : v >= 55 ? '#e0b44c' : v >= 40 ? '#f08a3c' : '#ef5a5a');
const ecClock = (m) => tdClock(((Math.round(m) % 1440) + 1440) % 1440);
let ecFeel = null;
function ecCard() { const t = todayIso(), M = ecModel(t), n = nowM(), now = M.val(n), Wd = 1000, Hd = 230, x = (m) => 30 + m / 1440 * (Wd - 50), y = (v) => Hd - 26 - v / 100 * (Hd - 46);
  const line = M.pts.map(([m, v]) => `${x(m).toFixed(1)},${y(v).toFixed(1)}`).join(' '), area = `${x(0)},${y(0)} ${line} ${x(1440)},${y(0)}`;
  const blocks = (hubSafe(() => dpItems(t), []) || []).filter((b) => b.mins >= 10).map((b) => `<rect x="${x(b.st)}" y="${Hd - 18}" width="${Math.max(2, x(b.end) - x(b.st))}" height="6" rx="3" fill="${stTypeColor(b.type)}" opacity=".9"><title>${esc(b.title)} ${tdClock(b.st)}</title></rect>`).join('');
  const feelsSvg = M.feels.map((f) => `<circle cx="${x(f.m)}" cy="${y(f.v)}" r="4.5" fill="#fff" stroke="#0b1222" stroke-width="2"><title>You said ${f.v} at ${tdClock(f.m)}</title></circle>`).join('');
  const why = [`Wake ${ecClock(M.W)}${doc('rl-sleep')?.nights?.[t]?.wake ? '' : ' (usual)'}`, M.F.sl != null ? `Sleep ${r1(M.F.sl)} h vs ${M.F.goal} h goal (${M.F.sf >= 0 ? '+' : ''}${Math.round(M.F.sf)})` : 'Sleep not logged (no adjustment)', M.F.rd != null ? `Readiness ${M.F.rd} (${M.F.rf >= 0 ? '+' : ''}${Math.round(M.F.rf)})` : 'No readiness yet',
    ...M.F.acts.filter((a) => !a.meal).slice(0, 3).map((a) => `${a.title} ${tdClock(a.st)}: up during${a.hard ? ', dip after' : ''}`), M.days ? `Tuned by ${M.days} day${M.days > 1 ? 's' : ''} of check-ins (pull ${Math.round(M.pull * 100)}%)${M.off ? `, your usual offset ${M.off > 0 ? '+' : ''}${Math.round(M.off)}` : ''}` : 'Not tuned yet: use the slider a few times a day'];
  const tip = now >= 70 ? 'Good window for your hardest thing: shooting, lifting or the toughest homework.' : now >= 55 ? 'Fine for practice prep, schoolwork and errands.' : n < M.W + 60 ? 'Still waking up: water, light and movement help.' : 'Low point: light tasks, a snack and water, or a short walk. Save hard work for your peak.';
  const fv = ecFeel ?? (M.feels.length ? M.feels[M.feels.length - 1].v : Math.round(now));
  return `<section class="card ec-card"><div class="ec-top"><div class="ec-ring" style="--p:${Math.round(now)};--c:${ecColor(now)}"><b>${Math.round(now)}</b></div>
      <div class="ec-head"><span class="ec-k">Your energy · right now</span><h3>${ecLabel(now)}</h3><p class="small">${tip}</p></div>
      <div class="ec-pk"><span class="ec-k">Peak</span><b>${ecClock(M.peakFrom)}–${ecClock(M.peakTo)}</b>${M.dip ? `<small>Dip around ${ecClock(M.dip[0])}</small>` : ''}</div></div>
    <div class="ec-feel"><label for="ec-sl"><b>How do you feel right now?</b><small>${M.days}/30 days · tunes the curve to you</small></label><input id="ec-sl" type="range" min="0" max="100" step="1" value="${fv}" style="--v:${fv}%"><output>${fv}%</output><button type="button" class="btn sm" data-ec="save">Save</button></div>
    <div class="ec-chart"><svg viewBox="0 0 ${Wd} ${Hd}" preserveAspectRatio="none" class="ec-svg" role="img" aria-label="Predicted energy today, peak ${ecClock(M.peakFrom)} to ${ecClock(M.peakTo)}">
      <defs><linearGradient id="ecg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3fd69b" stop-opacity=".45"/><stop offset="1" stop-color="#3fd69b" stop-opacity="0"/></linearGradient></defs>
      <rect x="${x(M.peakFrom)}" y="12" width="${Math.max(4, x(M.peakTo) - x(M.peakFrom))}" height="${Hd - 38}" class="ec-pkw"/>
      ${[0, 6, 12, 18, 24].map((hh) => `<line x1="${x(hh * 60)}" x2="${x(hh * 60)}" y1="12" y2="${Hd - 24}" class="ec-grid"/>`).join('')}
      <line x1="${x(M.W)}" x2="${x(M.W)}" y1="12" y2="${Hd - 24}" class="ec-mark"/><line x1="${x(((M.bed % 1440) + 1440) % 1440)}" x2="${x(((M.bed % 1440) + 1440) % 1440)}" y1="12" y2="${Hd - 24}" class="ec-mark"/>
      <polygon points="${area}" fill="url(#ecg)"/><polyline points="${line}" class="ec-line" fill="none"/>${blocks}
      <line x1="${x(n)}" x2="${x(n)}" y1="12" y2="${Hd - 24}" class="ec-now"/>
      <g class="ec-scrub" style="display:none"><line y1="12" y2="${Hd - 24}" class="ec-sl"/></g></svg>
      <i class="ec-pt ec-dot" style="left:${x(n) / Wd * 100}%;--y:${(y(now) / Hd).toFixed(4)};background:${ecColor(now)}"></i>${M.feels.map((f) => `<i class="ec-pt ec-fp" style="left:${x(f.m) / Wd * 100}%;--y:${(y(f.v) / Hd).toFixed(4)}" title="You said ${f.v} at ${tdClock(f.m)}"></i>`).join('')}<i class="ec-pt ec-sd" hidden></i>
      <div class="ec-tag ec-wake" style="left:${x(M.W) / Wd * 100}%">☀ ${ecClock(M.W)}</div><div class="ec-tag ec-bed" style="left:${x(((M.bed % 1440) + 1440) % 1440) / Wd * 100}%">☾ ${ecClock(M.bed)}</div><div class="ec-tip" hidden></div>
      <div class="ec-ax">${['12A', '6A', '12P', '6P', '12A'].map((l) => `<span>${l}</span>`).join('')}</div></div>
    <details class="ec-why"><summary>Why this curve</summary><ul>${why.map((w) => `<li>${esc(w)}</li>`).join('')}</ul><p class="tiny muted">An estimate from your sleep, readiness, schedule and check-ins, not a measurement. Bedtime shown = wake time minus your ${M.F.goal} h sleep goal.</p></details></section>`; }
// slider + save + scrub
document.addEventListener('input', (e) => { const s = e.target.closest?.('#ec-sl'); if (!s) return; ecFeel = Number(s.value); s.style.setProperty('--v', s.value + '%'); s.nextElementSibling.textContent = s.value + '%'; });
document.addEventListener('click', (e) => { if (!e.target.closest('[data-ec="save"]')) return; const t = todayIso(), v = Number(document.getElementById('ec-sl')?.value), M = ecModel(t), m = nowM(), E = EC_DOC();
  E.days = E.days || {}; const L = (E.days[t] = (E.days[t] || []).filter((f) => Math.abs(f.m - m) > 20)); const raw0 = M.val(m); L.push({ m, v, model: Math.round(raw0) }); persist('hub-energy'); ecFeel = null; toast(`Saved: ${v}% at ${tdClock(m)}. Curve updated`); refresh(); });
const ecScrub = (e) => { const c = e.target.closest?.('.ec-chart'); if (!c) return; const svg = c.querySelector('svg'), r = svg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, m = Math.max(0, Math.min(1440, ((fx * 1000) - 30) / 950 * 1440));
  const v = ecModel(todayIso()).val(m), g = c.querySelector('.ec-scrub'), X = 30 + m / 1440 * 950, Y = 230 - 26 - v / 100 * 184; g.style.display = ''; g.querySelector('line').setAttribute('x1', X); g.querySelector('line').setAttribute('x2', X); const sd = c.querySelector('.ec-sd'); sd.hidden = false; sd.style.left = (X / 1000 * 100) + '%'; sd.style.setProperty('--y', (Y / 230).toFixed(4));
  const tp = c.querySelector('.ec-tip'); tp.hidden = false; tp.style.left = (X / 1000 * 100) + '%'; tp.innerHTML = `<b>${Math.round(v)}</b> ${ecLabel(v)} · ${ecClock(m)}`; };
document.addEventListener('pointermove', ecScrub); document.addEventListener('pointerdown', ecScrub);
document.addEventListener('pointerleave', (e) => { const c = e.target.closest?.('.ec-chart'); if (!c) return; c.querySelector('.ec-scrub').style.display = 'none'; c.querySelector('.ec-tip').hidden = true; c.querySelector('.ec-sd').hidden = true; }, true);
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub' || h3Active() !== 'today') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb) return; vb.querySelectorAll('.ec-card').forEach((x) => x.remove());
  const tiles = vb.querySelector('.st-row'); tiles ? tiles.insertAdjacentHTML('afterend', ecCard()) : (vb.querySelector('.td-main') || vb).insertAdjacentHTML('afterbegin', ecCard()); }); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), energy: { model: ecModel } };
