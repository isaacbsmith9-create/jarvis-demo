// ===================== The Hub — design system v3: navigation, desktop layout, analytics =====================
// Presentation layer only: every card, feature and data doc stays as it was. This file adds
//  · Navigation: desktop (≥1100 px) collapsible sidebar with every Hub tab and app; iPhone (<1100 px) bottom bar
//    (Today · Calendar · Command · Insights · More) with a More sheet for the rest. Collapsed state: localStorage.
//  · Desktop Today: hero across the top, then three columns — actions (For you, Tell the Hub, check-offs…), analytics,
//    and a schedule rail (today's timeline, next 5 days, deadlines, goals). Desktop shows every card (Simple view is a
//    phone thing); cards you hid in Customize and busy-day extras stay hidden.
//  · Analytics from real data (nothing invented; empty states when nothing is logged): nutrition 14 days, training and
//    shooting by week, sleep, daily score, 12-week consistency heatmap, goal rings. iPhone gets a compact version.
const H3_DESK = () => window.matchMedia('(min-width: 1100px)').matches;
(function () { try { document.documentElement.classList.add('h3'); if (!document.querySelector('link[data-h3font]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.h3font = '1'; l.href = 'https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&display=swap'; document.head.appendChild(l); } } catch {} })();
const H3_I = {
  today: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  command: '<path d="M13 3 5 13.5h6L10 21l9-11h-6z"/>',
  season: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/>',
  graphs: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  week: '<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M3.5 9h17M9.2 9v11M14.8 9v11"/>',
  weekplan: '<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="16" r="3"/>',
  habits: '<path d="M5 12.5 9.5 17 19 7.5"/>',
  goals: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
  ask: '<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM18.5 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  records: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
  timeline: '<path d="M7 4v16M7 7h11M7 12h8M7 17h12"/>',
  apps: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
  more: '<circle cx="6" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18" cy="12" r="1.6"/>',
  collapse: '<path d="M15 6l-6 6 6 6"/>',
};
const h3Ico = (k) => `<svg viewBox="0 0 24 24" class="h3-ic" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${H3_I[k] || H3_I.apps}</svg>`;
const H3_GROUPS = [['Overview', ['today', 'week', 'calendar']], ['Plan', ['command', 'weekplan', 'habits', 'goals']], ['Performance', ['season', 'graphs', 'records', 'timeline']], ['Assist', ['ask', 'apps']]];
const H3_MOBILE = ['today', 'calendar', 'command', 'graphs'];
const h3Label = (k) => (SUBS.hub.find((s) => s[0] === k) || [k, k])[1];
let h3Collapsed = false; try { h3Collapsed = localStorage.getItem('h3-side') === '1'; } catch {}
function h3Active() { return state.view === 'hub' ? subOf('hub') : null; }
function h3NavHtml() {
  const a = h3Active(), keys = new Set(SUBS.hub.map((s) => s[0])), apps = (typeof AP_LIST !== 'undefined' ? AP_LIST : []).filter((x) => /\.html/.test(x.href));
  const side = `<aside class="h3-side${h3Collapsed ? ' min' : ''}" aria-label="Hub navigation">
    <div class="h3-brand"><span class="h3-mark" aria-hidden="true"></span><b>The Hub</b><button type="button" class="h3-col" data-h3="collapse" aria-label="${h3Collapsed ? 'Expand' : 'Collapse'} sidebar">${h3Ico('collapse')}</button></div>
    <nav>${H3_GROUPS.map(([g, ks]) => `<div class="h3-grp"><small>${g}</small>${ks.filter((k) => keys.has(k)).map((k) => `<button type="button" class="h3-nv${a === k ? ' on' : ''}" data-h3go="${k}" title="${esc(h3Label(k))}">${h3Ico(k)}<span>${esc(h3Label(k))}</span></button>`).join('')}</div>`).join('')}
      <div class="h3-grp"><small>Apps</small>${apps.map((x) => `<a class="h3-nv app" href="${x.href}" data-ml title="${esc(x.short)}"><span class="h3-em" aria-hidden="true">${x.emoji}</span><span>${esc(EV_APPS[x.id]?.name || x.short)}</span></a>`).join('')}</div></nav>
    <div class="h3-foot"><span>${esc(fmtDL(todayIso()))}</span></div></aside>`;
  const bottom = `<nav class="h3-tab" aria-label="Hub sections">${H3_MOBILE.filter((k) => keys.has(k)).map((k) => `<button type="button" class="${a === k ? 'on' : ''}" data-h3go="${k}">${h3Ico(k)}<span>${esc(k === 'graphs' ? 'Insights' : h3Label(k))}</span></button>`).join('')}<button type="button" class="${a && !H3_MOBILE.includes(a) ? 'on' : ''}" data-h3="more">${h3Ico('more')}<span>More</span></button></nav>`;
  return side + bottom;
}
function h3Nav() {
  if (window.APP_MODE !== 'hub') return;
  document.querySelectorAll('.h3-side, .h3-tab').forEach((x) => x.remove());
  document.body.insertAdjacentHTML('beforeend', h3NavHtml());
  document.documentElement.classList.toggle('h3-min', h3Collapsed);
}
function h3More() {
  const keys = SUBS.hub.map((s) => s[0]).filter((k) => !H3_MOBILE.includes(k)), apps = (typeof AP_LIST !== 'undefined' ? AP_LIST : []).filter((x) => /\.html/.test(x.href));
  openSheet('More', `<div class="h3-more">${keys.map((k) => `<button type="button" data-h3go="${k}" data-close>${h3Ico(k)}<span>${esc(h3Label(k))}</span></button>`).join('')}</div>
    <p class="h3-sec">Apps</p><div class="h3-more">${apps.map((x) => `<a href="${x.href}" data-ml><span class="h3-em">${x.emoji}</span><span>${esc(EV_APPS[x.id]?.name || x.short)}</span></a>`).join('')}</div>`, () => {});
}
// ---------- charts (SVG, real data) ----------
const H3_C = { purple: '#8b5cf6', blue: '#3b82f6', cyan: '#22d3ee', teal: '#2dd4bf', pink: '#f472b6', amber: '#fbbf24' };
function h3Days(n, end = todayIso()) { return Array.from({ length: n }, (_, i) => shiftIso(end, i - n + 1)); }
function h3Weeks(n) { const m = mondayOf(todayIso()); return Array.from({ length: n }, (_, i) => shiftIso(m, (i - n + 1) * 7)); }
function h3LineSvg(series, o = {}) {
  const W = o.w || 470, H = o.h || 170, L = o.axis === false ? 4 : 36, R = 8, T = 10, B = o.axis === false ? 4 : 22, n = Math.max(...series.map((s) => s.pts.length));
  const all = series.flatMap((s) => s.pts.filter((v) => v != null)).concat(o.target != null ? [o.target] : []); if (!all.length) return '';
  let lo = o.min ?? Math.min(...all), hi = Math.max(...all); if (hi === lo) hi = lo + 1; const pad = (hi - lo) * 0.1; hi += pad; if (o.min == null) lo = Math.max(0, lo - pad);
  const x = (i) => L + (n === 1 ? (W - L - R) / 2 : (i / (n - 1)) * (W - L - R)), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const grid = o.axis === false ? '' : [0, 0.5, 1].map((f) => { const v = lo + f * (hi - lo); return `<line x1="${L}" x2="${W - R}" y1="${r1(y(v))}" y2="${r1(y(v))}" class="h3-grid"/><text x="${L - 6}" y="${r1(y(v)) + 3}" text-anchor="end" class="h3-ax">${o.fmt ? o.fmt(v) : Math.round(v)}</text>`; }).join('');
  const tgt = o.target != null ? `<line x1="${L}" x2="${W - R}" y1="${r1(y(o.target))}" y2="${r1(y(o.target))}" class="h3-tgt"/><text x="${W - R}" y="${r1(y(o.target)) - 4}" text-anchor="end" class="h3-ax tgt">${esc(o.targetLabel || 'Target')}</text>` : '';
  const paths = series.map((s, si) => {
    const segs = []; let cur = []; s.pts.forEach((v, i) => { if (v == null) { if (cur.length) segs.push(cur); cur = []; } else cur.push([r1(x(i)), r1(y(v)), i, v]); }); if (cur.length) segs.push(cur);
    const id = 'h3g' + Math.random().toString(36).slice(2, 7);
    return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".32"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient></defs>` + segs.map((P) => `${s.area !== false && P.length > 1 ? `<path d="${smoothPath(P.map(([a, b]) => [a, b]))}L${P[P.length - 1][0]},${H - B}L${P[0][0]},${H - B}Z" fill="url(#${id})"/>` : ''}<path d="${P.length > 1 ? smoothPath(P.map(([a, b]) => [a, b])) : `M${P[0][0]},${P[0][1]}h.1`}" fill="none" stroke="${s.color}" stroke-width="${o.axis === false ? 2.2 : 2.6}" stroke-linecap="round" class="h3-path"/>${o.axis === false ? '' : P.map(([a, b, i, v]) => `<circle cx="${a}" cy="${b}" r="3" fill="var(--h3-bg)" stroke="${s.color}" stroke-width="2"/><circle cx="${a}" cy="${b}" r="11" fill="transparent" data-tip="${esc(`${s.name}: ${o.fmt ? o.fmt(v) : Math.round(v)}`)}|${esc(o.labels?.[i] || '')}"/>`).join('')}`).join('');
  }).join('');
  const xl = o.axis === false || !o.labels ? '' : o.labels.map((l, i) => (i % Math.ceil(n / 7) === 0 || i === n - 1 ? `<text x="${r1(x(i))}" y="${H - 6}" text-anchor="middle" class="h3-ax">${esc(l)}</text>` : '')).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="h3-svg" role="img" aria-label="${esc(o.title || 'Chart')}">${grid}${tgt}${paths}${xl}</svg>`;
}
function h3BarsSvg(vals, o = {}) {
  const W = o.w || 470, H = o.h || 170, L = 36, R = 8, T = 10, B = 22, n = vals.length, mx = Math.max(o.target || 0, ...vals.map((v) => v || 0)) * 1.12 || 1;
  const bw = ((W - L - R) / n) * 0.62, x = (i) => L + ((i + 0.5) / n) * (W - L - R), y = (v) => T + (1 - v / mx) * (H - T - B), id = 'h3b' + Math.random().toString(36).slice(2, 7);
  const grid = [0, 0.5, 1].map((f) => `<line x1="${L}" x2="${W - R}" y1="${r1(y(mx * f / 1.12))}" y2="${r1(y(mx * f / 1.12))}" class="h3-grid"/><text x="${L - 6}" y="${r1(y(mx * f / 1.12)) + 3}" text-anchor="end" class="h3-ax">${o.fmt ? o.fmt(mx * f / 1.12) : Math.round(mx * f / 1.12)}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="h3-svg" role="img" aria-label="${esc(o.title || 'Chart')}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${o.c1 || H3_C.cyan}"/><stop offset="1" stop-color="${o.c2 || H3_C.purple}"/></linearGradient></defs>${grid}
    ${o.target ? `<line x1="${L}" x2="${W - R}" y1="${r1(y(o.target))}" y2="${r1(y(o.target))}" class="h3-tgt"/>` : ''}
    ${vals.map((v, i) => `<rect x="${r1(x(i) - bw / 2)}" y="${r1(y(v || 0))}" width="${r1(bw)}" height="${r1(Math.max(v ? 2 : 0, H - B - y(v || 0)))}" rx="${Math.min(6, bw / 3)}" fill="url(#${id})" class="h3-bar" style="--i:${i}" data-tip="${esc(o.fmt ? o.fmt(v || 0) : String(v || 0))}|${esc(o.labels?.[i] || '')}"/>`).join('')}
    ${(o.labels || []).map((l, i) => (i % Math.ceil(n / 8) === 0 || i === n - 1 ? `<text x="${r1(x(i))}" y="${H - 6}" text-anchor="middle" class="h3-ax">${esc(l)}</text>` : '')).join('')}</svg>`;
}
const h3Ring = (pct, color, big, label, sub) => `<div class="h3-ring${big ? ' big' : ''}" style="--p:${Math.max(0, Math.min(100, Math.round(pct || 0)))};--c:${color}" role="img" aria-label="${esc(`${sub || ''} ${label}`)}"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
function h3Data() {
  const d14 = h3Days(14), w8 = h3Weeks(8), N = doc('rl-sleep')?.nights || {}, S = doc('hub-score')?.days || {};
  const T = (d) => hubSafe(() => totalsOf(d), {}) || {}, fed = (d) => hubSafe(() => hasFood(d), false);
  const cal = d14.map((d) => (fed(d) ? Math.round(T(d).calories || 0) : null)), pro = d14.map((d) => (fed(d) ? Math.round(T(d).protein || 0) : null));
  const train = w8.map((m) => h3Days(7, shiftIso(m, 6)).reduce((a, d) => a + (hubSafe(() => trainingOf(d).mins, 0) || 0), 0));
  const shots = w8.map((m) => h3Days(7, shiftIso(m, 6)).reduce((a, d) => { for (const w of dayDoc(d)?.exercise || []) if (w.btc) { a[0] += w.btc.makes || 0; a[1] += w.btc.attempts || w.btc.shots || 0; } return a; }, [0, 0]));
  const sleep = d14.map((d) => N[d]?.asleepH ?? null), score = d14.map((d) => S[d]?.score ?? null);
  const lbl = d14.map((d) => `${parseIso(d).getMonth() + 1}/${parseIso(d).getDate()}`), wl = w8.map((m) => `${parseIso(m).getMonth() + 1}/${parseIso(m).getDate()}`);
  return { d14, w8, cal, pro, train, shots, sleep, score, lbl, wl, calT: hubSafe(() => targets(todayIso()).calories, null), proT: hubSafe(() => targets(todayIso()).protein, null), sleepG: hubSafe(() => rvGoal(), 9) };
}
function h3Heat(weeks = 12) {
  const start = shiftIso(mondayOf(todayIso()), -(weeks - 1) * 7), C = doc('rl-check')?.days || {}, t = todayIso();
  const lvl = (d) => { if (d > t) return -1; let n = 0; if (C[d]) n++; if ((hubSafe(() => trainingOf(d).mins, 0) || 0) > 0) n++; if (hubSafe(() => hasFood(d), false)) n++; if ((doc('gp-d-' + d)?.blocks || []).some((b) => b.done)) n++; return n; };
  const cols = Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, i) => { const d = shiftIso(start, w * 7 + i); return [d, lvl(d)]; }));
  const active = cols.flat().filter(([, l]) => l > 0).length;
  return `<div class="h3-heat" role="img" aria-label="Consistency, ${active} active days in ${weeks} weeks"><div class="h3-hd">${['M', '', 'W', '', 'F', '', 'S'].map((x) => `<span>${x}</span>`).join('')}</div>${cols.map((c) => `<div class="h3-hc">${c.map(([d, l]) => `<i class="l${Math.max(-1, l)}" data-tip="${esc(fmtDL(d))}|${l < 0 ? '' : `${l} of 4: check-in, training, food, blocks`}"></i>`).join('')}</div>`).join('')}</div>
    <div class="h3-legend"><span>Less</span>${[0, 1, 2, 3, 4].map((l) => `<i class="l${l}"></i>`).join('')}<span>More</span><span class="h3-legend-n">${active} active days</span></div>`;
}
const h3Avg = (a) => { const v = a.filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
function h3Panel(title, sub, body, cls = '') { return `<div class="h3-panel ${cls}"><div class="h3-ph"><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}</div><div class="chart">${body}</div></div>`; }
const h3Empty = (t) => `<p class="h3-empty">${t}</p>`;
function h3Analytics(desk) {
  const D = h3Data(), calAvg = h3Avg(D.cal.slice(-7)), slAvg = h3Avg(D.sleep.slice(-7)), wk = D.shots[D.shots.length - 1], goal = doc('hub-shots')?.goal || 1000;
  if (!desk) {
    const spark = (vals, c) => (vals.some((v) => v != null) ? h3LineSvg([{ pts: vals.slice(-7), color: c, name: '' }], { w: 120, h: 40, axis: false }) : '<div class="h3-flat"></div>');
    return `<section class="card h3-an mobile"><div class="row" style="justify-content:space-between"><h3>This week</h3><button type="button" class="btn sm ghost" data-h3go="graphs">Insights</button></div>
      <div class="h3-minis">
        <div class="h3-mini"><small>Calories / day</small><b>${calAvg != null ? Math.round(calAvg).toLocaleString() : '—'}</b>${spark(D.cal, H3_C.cyan)}</div>
        <div class="h3-mini"><small>Sleep / night</small><b>${slAvg != null ? r1(slAvg) + ' h' : '—'}</b>${spark(D.sleep, H3_C.purple)}</div>
        <div class="h3-mini"><small>Makes this week</small><b>${wk[0].toLocaleString()}</b><div class="h3-bar1"><i style="width:${Math.min(100, wk[0] / goal * 100)}%"></i></div><small>of ${goal.toLocaleString()}</small></div>
      </div>${h3Heat(8)}</section>`;
  }
  const hasCal = D.cal.some((v) => v != null), hasSl = D.sleep.some((v) => v != null), hasSc = D.score.some((v) => v != null), hasTr = D.train.some((v) => v > 0), hasSh = D.shots.some((s) => s[1] > 0);
  const G = doc('hub-weekgoals')?.weeks?.[mondayOf(todayIso())] || [], gd = G.filter((g) => g.done).length, Tt = hubSafe(() => totalsOf(todayIso()), {}) || {}, FS = hubSafe(() => h2FocusStreak(), { cur: 0, best: 0 });
  const exams = (doc('life-school')?.items || []).filter((x) => !x.done && x.type === 'exam' && x.due >= todayIso()).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 3), games = (hubSafe(() => snNext(), []) || []).filter((s) => s.kind !== 'scout').slice(0, 3);
  const miles = [...exams.map((x) => ({ d: x.due, t: x.title, k: 'exam' })), ...games.map((g) => ({ d: g.date, t: `${g.home === 'away' ? '@' : 'vs'} ${g.opp}`, k: 'game' }))].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5);
  return `<section class="card h3-an"><div class="row" style="justify-content:space-between"><h3>Performance</h3><button type="button" class="btn sm ghost" data-h3go="graphs">All insights →</button></div>
    <div class="h3-goals">
      ${h3Ring(G.length ? gd / G.length * 100 : 0, H3_C.purple, true, G.length ? `${gd}/${G.length}` : '—', 'WEEK GOALS')}
      ${h3Ring(wk[0] / goal * 100, H3_C.cyan, true, wk[0].toLocaleString(), 'MAKES')}
      ${h3Ring(D.proT ? (Tt.protein || 0) / D.proT * 100 : 0, H3_C.teal, true, Math.round(Tt.protein || 0) + 'g', 'PROTEIN')}
      ${h3Ring(Math.min(100, FS.cur / 7 * 100), H3_C.blue, true, FS.cur + 'd', 'FOCUS')}
    </div>
    <div class="h3-grid2">
      ${h3Panel('Nutrition', '14 days · calories vs target', hasCal ? h3LineSvg([{ pts: D.cal, color: H3_C.cyan, name: 'Calories' }], { labels: D.lbl, target: D.calT, targetLabel: `Target ${(D.calT || 0).toLocaleString()}`, fmt: (v) => (v >= 1000 ? r1(v / 1000) + 'k' : Math.round(v)), title: 'Calories, 14 days' }) : h3Empty('Log meals in MacroLens or Tell the Hub to see this.'))}
      ${h3Panel('Protein', `14 days · goal ${D.proT || '—'} g`, D.pro.some((v) => v != null) ? h3LineSvg([{ pts: D.pro, color: H3_C.teal, name: 'Protein' }], { labels: D.lbl, target: D.proT, targetLabel: 'Goal', fmt: (v) => Math.round(v) + 'g', title: 'Protein, 14 days' }) : h3Empty('No protein logged yet.'))}
      ${h3Panel('Training', '8 weeks · minutes', hasTr ? h3BarsSvg(D.train, { labels: D.wl, fmt: (v) => Math.round(v) + 'm', c1: H3_C.blue, c2: H3_C.purple, title: 'Training minutes by week' }) : h3Empty('No training logged yet.'))}
      ${h3Panel('Shooting', '8 weeks · makes', hasSh ? h3BarsSvg(D.shots.map((s) => s[0]), { labels: D.wl, target: goal, fmt: (v) => Math.round(v).toLocaleString(), c1: H3_C.cyan, c2: H3_C.teal, title: 'Makes by week' }) + `<p class="h3-note">${D.shots.filter((s) => s[1]).map((s) => Math.round(s[0] / s[1] * 100)).slice(-4).map((p) => p + '%').join(' → ') || ''}</p>` : h3Empty('Log shots and makes to see your weekly volume.'))}
      ${h3Panel('Sleep', `14 nights · goal ${D.sleepG} h`, hasSl ? h3LineSvg([{ pts: D.sleep, color: H3_C.purple, name: 'Sleep' }], { labels: D.lbl, target: D.sleepG, targetLabel: 'Goal', fmt: (v) => r1(v) + 'h', title: 'Sleep, 14 nights' }) : h3Empty('Check in each morning to track sleep.'))}
      ${h3Panel('Daily score', '14 days', hasSc ? h3LineSvg([{ pts: D.score, color: H3_C.blue, name: 'Score' }], { labels: D.lbl, min: 0, fmt: (v) => Math.round(v), title: 'Daily score, 14 days' }) : h3Empty('Your daily score appears as you use the Hub.'))}
    </div>
    ${h3Panel('Consistency', '12 weeks · check-in, training, food, blocks', h3Heat(12), 'wide')}
    ${miles.length ? `<div class="h3-panel wide"><div class="h3-ph"><b>Coming up</b><small>exams and games</small></div><div class="h3-miles">${miles.map((m) => `<div class="h3-mile ${m.k}"><i></i><b>${esc(m.t)}</b><small>${fmtDL(m.d)} · ${daysBetween(todayIso(), m.d)} days</small></div>`).join('')}</div></div>` : ''}
  </section>`;
}
// ---------- schedule rail (desktop) ----------
function h3Sched() {
  const t = todayIso(), n = nowM(), its = (hubSafe(() => tdItems(t), []) || []).filter((x) => x.type !== 'sleep');
  const up = []; for (let i = 1; i <= 5; i++) { const d = shiftIso(t, i), L = (hubSafe(() => itemsOn(d), []) || []).filter((x) => x.time && !/^school/i.test(x.title)); if (L.length) up.push([d, L.slice(0, 3)]); }
  return `<section class="card h3-sched"><div class="row" style="justify-content:space-between"><h3>Today</h3><button type="button" class="btn sm ghost" data-h3go="calendar">Calendar →</button></div>
    ${its.length ? `<ol class="h3-tl">${its.map((x) => { const st = x.done ? 'done' : x.st <= n && n < x.st + (x.mins || 30) ? 'now' : x.st + (x.mins || 30) <= n ? 'past' : ''; return `<li class="${st}" style="--c:${x.color || H3_C.blue}"><span>${tdClock(x.st)}</span><div><b>${esc(hubSafe(() => hcShort(x.title), x.title))}</b><small>${fmtDur(x.mins || 30)}${x.src ? ' · ' + esc(x.src) : ''}${st === 'now' ? ' · now' : ''}</small></div></li>`; }).join('')}</ol>` : h3Empty('Nothing scheduled today.')}
    ${up.length ? `<h4 class="h3-sec">Next days</h4>${up.map(([d, L]) => `<div class="h3-up"><b>${ccDayLbl(d)}</b>${L.map((x) => `<p><span>${fmtClock(x.time)}</span>${esc(hubSafe(() => hcShort(x.title), x.title))}</p>`).join('')}</div>`).join('')}` : ''}</section>`;
}
// ---------- desktop Today layout ----------
const H3_RAIL = ['h3-sched', 'cc-today', 'wg-card', 'sn-today', 'hab-card', 'r2-tpl', 'wp-card', 'sync-card'];
const H3_MID = ['h3-an', 'wt-card', 'sh-card', 'r2-score', 're-trend', 're-why', 'rv-card', 'hb'];
function h3Desk(el) {
  const head = el.querySelector('.hub-head'); if (!head) return; const host = head.parentElement;
  const L = hubSafe(() => r4Lay(), { hidden: [] }) || { hidden: [] }, busy = hubSafe(() => bdOn() && !bdAll, false);
  host.querySelector('.sm-more')?.remove();
  for (const c of [...host.children]) { if (c === head) continue; const k = hubSafe(() => r4Key(c)?.[0], null); c.hidden = (k && (L.hidden || []).includes(k)) || (busy && BD_HIDE.some((x) => c.classList.contains(x))) || c.classList.contains('gl-card'); }
  host.querySelector('.h2-hero')?.insertAdjacentHTML('afterend', '<div class="h3-cols"><div class="h3-c1"></div><div class="h3-c2"></div><div class="h3-c3"></div></div>');
  const cols = host.querySelector('.h3-cols'); if (!cols) return;
  cols.querySelector('.h3-c2').insertAdjacentHTML('beforeend', h3Analytics(true)); cols.querySelector('.h3-c3').insertAdjacentHTML('beforeend', h3Sched());
  for (const c of [...host.children]) {
    if (c === head || c === cols || c.classList.contains('h2-hero')) continue;
    const h = (c.querySelector?.('h2,h3')?.textContent || '').trim();
    if (/^Your day/i.test(h)) { c.hidden = true; continue; }
    const to = H3_RAIL.some((k) => c.classList.contains(k)) || c.classList.contains('ap-quiet') || c.querySelector?.(':scope > .hub-apps') ? '.h3-c3' : H3_MID.some((k) => c.classList.contains(k)) || /across your apps|^Latest|trends|briefing/i.test(h) ? '.h3-c2' : '.h3-c1';
    cols.querySelector(to).appendChild(c);
  }
}
// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => {
  if (H3_DESK()) h3Desk(el);
  else { const at = el.querySelector('.th-card') || el.querySelector('.ib-card'); at?.insertAdjacentHTML('afterend', h3Analytics(false)); }
}); }; }
{ const _r = render; render = function () { _r(); hubSafe(() => { h3Nav(); const vb = document.querySelector('#view-hub #vbody'); if (vb) vb.dataset.sub = subOf('hub'); }); }; }
let h3W = H3_DESK(); window.addEventListener('resize', () => { const d = H3_DESK(); if (d !== h3W) { h3W = d; if (state.view === 'hub') refresh(); } });
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-h3go]'); if (g) { e.preventDefault(); go('hub', g.dataset.h3go); return; }
  const b = e.target.closest('[data-h3]'); if (!b) return;
  if (b.dataset.h3 === 'more') return h3More();
  if (b.dataset.h3 === 'collapse') { h3Collapsed = !h3Collapsed; try { localStorage.setItem('h3-side', h3Collapsed ? '1' : '0'); } catch {} h3Nav(); }
});
window.Ecosystem = { ...(window.Ecosystem || {}), h3: { data: h3Data, analytics: h3Analytics } };
// ---------- v3.1: icon tiles for card titles, Insights gets the performance dashboard ----------
const H3_EMO = /^((?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:️|‍|\p{Extended_Pictographic})*)\s*/u;
function h3Tiles(root) {
  for (const h of root.querySelectorAll('.card h3, .h3-ph b')) {
    if (h.querySelector('.h3-emo')) continue;
    const tn = [...h.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); if (!tn || h.firstChild !== tn && h.firstChild?.nodeType !== 3) continue;
    const m = tn.textContent.trimStart().match(H3_EMO); if (!m) continue;
    tn.textContent = tn.textContent.trimStart().slice(m[0].length);
    const s = document.createElement('span'); s.className = 'h3-emo'; s.setAttribute('aria-hidden', 'true'); s.textContent = m[1]; h.insertBefore(s, h.firstChild);
  }
}
{ const _g = HUB.graphs; HUB.graphs = (el) => { _g(el); hubSafe(() => { const head = el.querySelector('.hub-head'); (head || el.firstElementChild)?.insertAdjacentHTML(head ? 'afterend' : 'beforebegin', h3Analytics(true).replace('<h3>Performance</h3>', '<h3>📈 Performance dashboard</h3>').replace(/<button type="button" class="btn sm ghost" data-h3go="graphs">All insights →<\/button>/, '')); }); }; }
{ const _r = render; render = function () { _r(); hubSafe(() => { const vb = document.querySelector('#view-hub #vbody'); if (vb) h3Tiles(vb); }); }; }
// ---------- v3.2: calendar scale on desktop ----------
{ const _c = HUB.calendar; HUB.calendar = (el) => { HC_PX = H3_DESK() ? 1.1 : 0.8; _c(el); }; }
// ---------- v3.3: message lines get icon chips; Right now card tidied ----------
function h3Lines(root) {
  for (const p of root.querySelectorAll('.ib-b p, .h3-brief-line')) {
    if (p.querySelector('.h3-li')) continue; const tn = p.firstChild; if (!tn || tn.nodeType !== 3) continue;
    const m = tn.textContent.match(H3_EMO); if (!m) { p.classList.add('h3-plain'); continue; }
    tn.textContent = tn.textContent.slice(m[0].length); const s = document.createElement('span'); s.className = 'h3-li'; s.setAttribute('aria-hidden', 'true'); s.textContent = m[1]; p.insertBefore(s, tn);
  }
}
{ const _r = render; render = function () { _r(); hubSafe(() => { const vb = document.querySelector('#view-hub #vbody'); if (vb) h3Lines(vb); }); }; }
{ const _c = r3NowCard; r3NowCard = function () { return _c().replace('<span class="tiny muted">RIGHT NOW · ', '<span class="h3-kicker">⚡ RIGHT NOW · ').replace('<p class="small" style="margin:8px 0 0"><span class="muted">Then:</span>', '<p class="h3-then"><span>THEN</span>'); }; }
