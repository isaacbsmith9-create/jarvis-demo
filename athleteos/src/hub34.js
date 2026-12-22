// ===================== Dashboard look: stat tiles (Today) · glass chart grid (Insights) =====================
// Every number is computed from saved data (h4Stats / wrStats / Day Planner items / games). No placeholder values:
// a metric with no data shows "—" and no trend. The JARVIS node map lives in directors3.js (needs that closure).
const ST_TILES = [
  ['makes', '🏀', 'Makes', 'game', ['#f08a3c', '#b4462a']],
  ['train', '⏱️', 'Training min', 'body', ['#6c7cff', '#3940b8']],
  ['sleep', '😴', 'Sleep avg', 'body', ['#2bb7d9', '#1d6f9e']],
  ['habits', '✅', 'Habits', 'habits', ['#4cc26e', '#1f7a45']],
  ['tasks', '📚', 'Tasks done', 'tasks', ['#e0b44c', '#a8721c']],
];
const stAvg = (a) => { const v = a.filter((x) => x != null && x > 0); return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length * 10) / 10 : null; };
function stRange(days) { const t = todayIso(), past = days.filter((d) => d <= t), S = hubSafe(() => h4Stats(past), { makes: 0, train: 0 }), N = doc('rl-sleep')?.nights || {};
  const T = tkCore().tasks || [], lo = past[0], hi = past[past.length - 1], done = lo ? T.filter((x) => x.done && x.doneAt && isoDate(new Date(x.doneAt)) >= lo && isoDate(new Date(x.doneAt)) <= hi).length : 0;
  const H = doc('hub-habits'), HL = (H?.list || []).filter((h) => !h.auto), poss = HL.length * past.length, hd = past.reduce((a, d) => a + HL.filter((h) => H?.log?.[d]?.[h.id]).length, 0);
  return { makes: S.makes || 0, train: S.train || 0, sleep: stAvg(past.map((d) => N[d]?.asleepH)), habits: poss ? Math.round(hd / poss * 100) : null, tasks: done }; }
function stWeeks() { const t = todayIso(), mon = mondayOf(t), n = daysBetween(mon, t) + 1, cur = Array.from({ length: n }, (_, i) => shiftIso(mon, i)), lmon = shiftIso(mon, -7), prev = Array.from({ length: n }, (_, i) => shiftIso(lmon, i));
  return { now: stRange(cur), was: stRange(prev), n, tNow: n > 1 ? stRange(cur.slice(0, -1)) : null, tWas: n > 1 ? stRange(prev.slice(0, -1)) : null }; }
function stTrend(k, a, b) { if (a == null || b == null) return ''; if (k === 'sleep') { const d = Math.round((a - b) * 10) / 10; return d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)} h</em>` : '<em>= last wk</em>'; }
  if (k === 'habits') { const d = a - b; return d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)} pts</em>` : '<em>= last wk</em>'; }
  if (!b) return a ? '<em class="up">▲ new</em>' : ''; const p = Math.round((a - b) / b * 100); return p ? `<em class="${p > 0 ? 'up' : 'dn'}">${p > 0 ? '▲' : '▼'} ${Math.abs(p)}%</em>` : '<em>= last wk</em>'; }
const stFmt = (k, v) => (v == null ? '—' : k === 'sleep' ? v + ' h' : k === 'habits' ? v + '%' : Number(v).toLocaleString());
function stTilesHtml() { const W = stWeeks();
  return `<section class="st-row" aria-label="This week so far">${ST_TILES.map(([k, ic, l, go, [a, b]]) => `<button type="button" class="st-t" style="--a:${a};--b:${b}" data-h3go="${go}"><span class="st-ic">${ic}</span><small>${l}</small><b>${stFmt(k, W.now[k])}</b>${W.tNow ? stTrend(k, W.tNow[k], W.tWas[k]) : ''}</button>`).join('')}<p class="st-note">${W.tNow ? `This week so far · trends compare Mon–${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][parseIso(shiftIso(todayIso(), -1)).getDay()]} with last week` : 'New week: trends start tomorrow'}</p></section>`; }

// ---- charts (inline SVG) ----
let stUid = 0;
function stLine(series, labels, { h = 150, w = 520, fmt = (v) => v } = {}) { const id = 'stg' + ++stUid, all = series.flatMap((s) => s.v.filter((x) => x != null)), max = Math.max(1, ...all), px = (i, n) => 28 + i * (w - 44) / Math.max(1, n - 1), py = (v) => h - 22 - v / max * (h - 40);
  const path = (v) => v.map((x, i) => (x == null ? null : `${px(i, v.length)},${py(x)}`)).filter(Boolean), grid = [0, 0.5, 1].map((f) => `<line x1="24" x2="${w - 12}" y1="${py(max * f)}" y2="${py(max * f)}" class="st-gl"/><text x="2" y="${py(max * f) + 4}" class="st-ax">${fmt(Math.round(max * f * 10) / 10)}</text>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="st-svg" role="img" aria-label="${esc(series.map((s) => s.name).join(' vs '))}"><defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${series[0].c}" stop-opacity=".35"/><stop offset="1" stop-color="${series[0].c}" stop-opacity="0"/></linearGradient></defs>${grid}
    ${series.map((s, si) => { const p = path(s.v); if (!p.length) return ''; const area = si === 0 && p.length > 1 ? `<polygon points="${p[0].split(',')[0]},${h - 22} ${p.join(' ')} ${p[p.length - 1].split(',')[0]},${h - 22}" fill="url(#${id})"/>` : '';
      return `${area}<polyline points="${p.join(' ')}" fill="none" stroke="${s.c}" stroke-width="${si ? 1.6 : 2.6}" ${si ? 'stroke-dasharray="4 4"' : 'class="st-glow"'} stroke-linecap="round" stroke-linejoin="round"/>${si ? '' : p.map((q) => `<circle cx="${q.split(',')[0]}" cy="${q.split(',')[1]}" r="3.2" fill="${s.c}"/>`).join('')}`; }).join('')}
    ${labels.map((l, i) => `<text x="${px(i, labels.length)}" y="${h - 4}" text-anchor="middle" class="st-ax">${l}</text>`).join('')}</svg>`; }
function stDonut(parts, center, sub) { const tot = parts.reduce((a, p) => a + p.v, 0); if (!tot) return ''; let a0 = -Math.PI / 2; const R = 52, r = 36, cx = 64, cy = 64;
  const arcs = parts.map((p) => { const a1 = a0 + p.v / tot * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, P = (a, rr) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
    const d = parts.length === 1 ? `M${cx},${cy - R}A${R},${R} 0 1 1 ${cx - 0.01},${cy - R}L${cx - 0.01},${cy - r}A${r},${r} 0 1 0 ${cx},${cy - r}Z` : `M${P(a0, R)}A${R},${R} 0 ${big} 1 ${P(a1, R)}L${P(a1, r)}A${r},${r} 0 ${big} 0 ${P(a0, r)}Z`; a0 = a1; return `<path d="${d}" fill="${p.c}"/>`; }).join('');
  return `<svg viewBox="0 0 128 128" class="st-donut" role="img" aria-label="${esc(sub)}">${arcs}<text x="64" y="64" text-anchor="middle" class="st-dn">${esc(center)}</text><text x="64" y="80" text-anchor="middle" class="st-ax">${esc(sub)}</text></svg>`; }
function stBars(vals, labels, c, fmt = (v) => v) { const max = Math.max(1, ...vals.map((x) => x || 0)), w = 260, h = 120, bw = (w - 20) / vals.length;
  return `<svg viewBox="0 0 ${w} ${h}" class="st-svg">${vals.map((v, i) => { const bh = (v || 0) / max * (h - 34); return `<rect x="${10 + i * bw + bw * 0.18}" y="${h - 18 - bh}" width="${bw * 0.64}" height="${Math.max(2, bh)}" rx="4" fill="${c}" opacity="${0.55 + 0.45 * (i + 1) / vals.length}"/>${v ? `<text x="${10 + i * bw + bw / 2}" y="${h - 22 - bh}" text-anchor="middle" class="st-ax">${fmt(v)}</text>` : ''}<text x="${10 + i * bw + bw / 2}" y="${h - 4}" text-anchor="middle" class="st-ax">${esc(labels[i])}</text>`; }).join('')}</svg>`; }
function stRadar(axes) { const n = axes.length, cx = 80, cy = 74, R = 56, P = (i, f) => `${cx + R * f * Math.sin(i / n * Math.PI * 2)},${cy - R * f * Math.cos(i / n * Math.PI * 2)}`;
  return `<svg viewBox="-22 -4 204 162" class="st-svg st-radar">${[0.33, 0.66, 1].map((f) => `<polygon points="${axes.map((_, i) => P(i, f)).join(' ')}" class="st-rg"/>`).join('')}
    <polygon points="${axes.map((a, i) => P(i, Math.max(0.04, Math.min(1, a.f || 0)))).join(' ')}" class="st-rv st-glow"/>${axes.map((a, i) => { const [x, y] = P(i, 1.22).split(','); return `<text x="${x}" y="${Number(y) + 3}" text-anchor="middle" class="st-ax">${esc(a.l)}</text>`; }).join('')}</svg>`; }

// ---- Today: week chart + today's time donut ----
let stMetric = 'makes'; try { stMetric = localStorage.getItem('st-m') || 'makes'; } catch {}
const ST_M = { makes: ['Makes', '#f08a3c'], train: ['Training min', '#8b93ff'], sleep: ['Sleep (h)', '#2bb7d9'] };
function stDay(d, k) { if (d > todayIso()) return null; if (k === 'sleep') return doc('rl-sleep')?.nights?.[d]?.asleepH ?? null; const S = hubSafe(() => h4Stats([d]), null); return S ? S[k] || 0 : null; }
function stTypeColor(t) { return (typeof VB_EV !== 'undefined' && VB_EV[t]) || (typeof GP_TYPES !== 'undefined' && GP_TYPES[t]?.[1]) || '#8a97b0'; }
function stChartHtml() { const t = todayIso(), mon = mondayOf(t), cur = Array.from({ length: 7 }, (_, i) => shiftIso(mon, i)), prev = cur.map((d) => shiftIso(d, -7)), [nm, c] = ST_M[stMetric] || ST_M.makes;
  const line = stLine([{ name: 'This week', v: cur.map((d) => stDay(d, stMetric)), c }, { name: 'Last week', v: prev.map((d) => stDay(d, stMetric)), c: '#6f7d99' }], ['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  const by = {}; for (const x of hubSafe(() => dpItems(t), []) || []) by[x.type || 'other'] = (by[x.type || 'other'] || 0) + (x.mins || 0);
  const parts = Object.entries(by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v, c: stTypeColor(k) })), tot = parts.reduce((a, p) => a + p.v, 0);
  return `<section class="card st-chart"><div class="st-ch"><div><h3>This week</h3><small>${nm} · solid = this week, dashed = last week</small></div><div class="st-seg">${Object.entries(ST_M).map(([k, [l]]) => `<button type="button" data-stm="${k}" class="${k === stMetric ? 'on' : ''}">${l.replace(' (h)', '')}</button>`).join('')}</div></div>
    <div class="st-cg"><div class="st-cl">${line}</div><div class="st-cd">${tot ? `${stDonut(parts, fmtDur(tot), 'planned today')}<ul class="st-lg">${parts.slice(0, 5).map((p) => `<li><i style="background:${p.c}"></i>${esc(p.k[0].toUpperCase() + p.k.slice(1))}<b>${fmtDur(p.v)}</b></li>`).join('')}</ul>` : '<p class="small muted">Nothing planned today yet. <button type="button" class="linkish" data-h3go="planner">Plan the day →</button></p>'}</div></div></section>`; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-stm]'); if (!b) return; stMetric = b.dataset.stm; try { localStorage.setItem('st-m', stMetric); } catch {} const c = document.querySelector('.st-chart'); if (c) c.outerHTML = stChartHtml(); });

// ---- Insights: glass chart grid ----
function stGlassHtml() { const t = todayIso(), W = hubSafe(() => wrStats(mondayOf(t)), null), N = doc('rl-sleep')?.nights || {}, last7 = Array.from({ length: 7 }, (_, i) => shiftIso(t, -6 + i));
  const sl = stAvg(last7.map((d) => N[d]?.asleepH)), rd = stAvg(last7.map((d) => hubSafe(() => hpReady(d), null))), hp = W?.habPct ?? null, ck = W?.S?.checks ?? 0;
  const games = (hubSafe(() => snReal(), []) || []).filter((g) => g.pts != null).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-6);
  const wk = Array.from({ length: 6 }, (_, i) => shiftIso(mondayOf(t), -7 * (5 - i))), wm = wk.map((m) => hubSafe(() => h4Stats(Array.from({ length: 7 }, (_, j) => shiftIso(m, j)).filter((d) => d <= t)).makes, 0) || 0);
  const T = tkCore().tasks || [], d14 = Array.from({ length: 14 }, (_, i) => shiftIso(t, -13 + i)), td = d14.map((d) => T.filter((x) => x.done && x.doneAt && isoDate(new Date(x.doneAt)) === d).length);
  const ax = [{ l: 'Sleep', f: sl ? sl / 9 : 0 }, { l: 'Ready', f: rd ? rd / 100 : 0 }, { l: 'Habits', f: hp ? hp / 100 : 0 }, { l: 'Check-ins', f: ck / 7 }];
  const num = (l, v, c) => `<div class="st-gn" style="--c:${c}"><small>${l}</small><b>${v}</b></div>`;
  return `<section class="st-glass" aria-label="At a glance">
    <div class="st-gp" style="--c:#2bb7d9"><h4>Body · 7 days</h4>${stRadar(ax)}<p class="st-gs">${sl ? `${sl} h sleep` : 'No sleep logged'} · ${rd != null ? `readiness ${rd}` : 'no readiness'}</p></div>
    <div class="st-gp" style="--c:#ef5a5a"><h4>Game · points</h4>${games.length ? stBars(games.map((g) => g.pts), games.map((g) => (g.opp || g.date.slice(5)).slice(0, 4)), '#ef5a5a') : '<p class="st-gs">No games with stats yet. Log one from the Game Day card.</p>'}</div>
    <div class="st-gp" style="--c:#f08a3c"><h4>Makes · 6 weeks</h4>${stBars(wm, wk.map((m) => m.slice(5).replace('-', '/')), '#f08a3c')}</div>
    <div class="st-gp" style="--c:#e0b44c"><h4>Tasks done · 14 days</h4>${stLine([{ name: 'Tasks done', v: td, c: '#e0b44c' }], d14.map((d, i) => (i % 3 === 0 ? d.slice(8) : '')), { h: 130, w: 300 })}</div>
    ${num('Makes this week', (W?.S?.makes ?? 0).toLocaleString(), '#f08a3c')}${num('Sleep avg', sl ? sl + ' h' : '—', '#2bb7d9')}${num('Tasks this week', W?.done?.length ?? 0, '#e0b44c')}${num('Habits this week', hp != null ? hp + '%' : '—', '#4cc26e')}</section>`; }

// ---- mount ----
{ const _r = render; render = function () { _r(); hubSafe(() => {
  if (window.APP_MODE !== 'hub' || state.view !== 'hub') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb) return; const a = h3Active();
  vb.querySelectorAll('.st-row, .st-chart, .st-glass').forEach((x) => x.remove());
  if (a === 'today') { const main = vb.querySelector('.td-main'), nv = vb.querySelector(':scope > .nv');
    if (main) main.insertAdjacentHTML('afterbegin', stTilesHtml()); else (nv ? nv.insertAdjacentHTML('afterend', stTilesHtml()) : vb.insertAdjacentHTML('afterbegin', stTilesHtml()));
    const more = vb.querySelector(':scope > .td-more'); if (main) main.insertAdjacentHTML('beforeend', stChartHtml()); else if (more) more.insertAdjacentHTML('beforebegin', stChartHtml()); else vb.insertAdjacentHTML('beforeend', stChartHtml()); }
  if (a === 'insights') { const h = vb.querySelector(':scope > .hub-head:not(.hv-headless)') || vb.querySelector(':scope > .nv'); h ? h.insertAdjacentHTML('afterend', stGlassHtml()) : vb.insertAdjacentHTML('afterbegin', stGlassHtml()); }
}); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), dash: { week: stWeeks, tiles: stTilesHtml } };
