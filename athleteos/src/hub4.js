// ===================== The Hub — v4: feel + power tools =====================
// Presentation and shortcuts on top of v3. Everything reads the same docs; new docs: hub-theme { accent }, hub-tpl { date, kind, undo }.
//  · Animated hero: numbers count up and rings fill when you open Today (not on every refresh); hero gradient drifts.
//  · Themes: accent presets (Electric, Ocean, Aurora, Crimson, Gold, Mono), saved to your account so phone + laptop match.
//  · Dynamic background by time of day; gold glow on game days.
//  · Tap feedback: a small pop + vibration (where the phone allows it) on check-offs. Confetti when a big goal is hit (once).
//  · Sleep mode (10 PM–5 AM): warm, dim colors; Today shows only lights out, tomorrow's Top 3 and end of day.
//  · Compare weeks: this week vs the same days last week. Monthly report tab. Readiness forecast for tomorrow (estimate).
//  · Command bar (⌘K / Ctrl-K, or Search in the sidebar / More): jump anywhere, run actions, or tell the Hub anything.
//  · Widget page (#widget): rings, next block, +16 water, for a home-screen icon.
//  · Quick templates: Game day, Sick day, Exam day, Rest day (one tap, one tap to undo).
const H4_RM = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const h4Ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
SUBS.hub.push(['report', 'Monthly report'], ['widget', 'Widget']);
H3_GROUPS.find((g) => g[0] === 'Performance')?.[1].push('report');
H3_GROUPS.find((g) => g[0] === 'Assist')?.[1].push('widget');
Object.assign(H3_I, {
  report: '<path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z"/><path d="M14 3.5V8h4M10 17v-3M13 17v-5M16 17v-2"/>',
  widget: '<rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="10" cy="10" r="2.5"/><path d="M14 14h3M14 17h3M7 17h3"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
});

// ---------- shared stats (real data only) ----------
function h4Stats(days) {
  const N = doc('rl-sleep')?.nights || {}, C = doc('rl-check')?.days || {}, t = todayIso(), F = doc('hub-focus')?.log || [];
  const o = { days: days.length, makes: 0, att: 0, train: 0, sessions: 0, sleep: [], pro: [], cal: [], checks: 0, blocks: 0, focus: 0, active: 0, proHit: 0, best: null, long: null };
  const set = new Set(days);
  for (const d of days) {
    if (d > t) continue;
    let mk = 0; for (const w of dayDoc(d)?.exercise || []) if (w.btc) { mk += w.btc.makes || 0; o.att += w.btc.attempts || w.btc.shots || 0; }
    o.makes += mk; if (mk && (!o.best || mk > o.best[1])) o.best = [d, mk];
    const tr = hubSafe(() => trainingOf(d), { mins: 0, sessions: 0 }) || { mins: 0, sessions: 0 }; o.train += tr.mins; o.sessions += tr.sessions; if (tr.mins && (!o.long || tr.mins > o.long[1])) o.long = [d, tr.mins];
    if (N[d]?.asleepH > 0) o.sleep.push(N[d].asleepH);
    if (hubSafe(() => hasFood(d), false)) { const T = hubSafe(() => totalsOf(d), {}) || {}, P = hubSafe(() => targets(d).protein, 0); o.pro.push(T.protein || 0); o.cal.push(T.calories || 0); if (P && (T.protein || 0) >= P) o.proHit++; }
    if (C[d]) o.checks++;
    const bd = (doc('gp-d-' + d)?.blocks || []).filter((b) => b.done).length; o.blocks += bd;
    if (C[d] || tr.mins || bd || hubSafe(() => hasFood(d), false)) o.active++;
  }
  for (const l of F) if (set.has(l.date)) o.focus += l.mins || 0;
  const av = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
  return { ...o, sleepAvg: av(o.sleep), proAvg: av(o.pro), calAvg: av(o.cal), pct: o.att ? Math.round(o.makes / o.att * 100) : null };
}
const H4_ROWS = [
  ['🏀', 'Makes', (s) => s.makes, (v) => Math.round(v).toLocaleString()],
  ['💪', 'Training', (s) => s.train, (v) => fmtDur(v)],
  ['😴', 'Sleep / night', (s) => s.sleepAvg, (v) => r1(v) + ' h'],
  ['🥩', 'Protein / day', (s) => s.proAvg, (v) => Math.round(v) + ' g'],
  ['📚', 'Focus', (s) => s.focus, (v) => fmtDur(v)],
  ['✅', 'Check-ins', (s) => s.checks, (v) => String(v)],
  ['🧱', 'Blocks done', (s) => s.blocks, (v) => String(v)],
];
function h4CmpRows(A, B, rows = H4_ROWS) {
  return rows.map(([ic, l, get, fmt]) => {
    const a = get(A), b = get(B); if (a == null && b == null) return '';
    const d = a != null && b != null ? a - b : null, up = d > 0, same = d === 0 || d == null || (b && Math.abs(d / b) < 0.03);
    const pc = d != null && b ? Math.round(Math.abs(d / b) * 100) : null;
    return `<li><span class="h4-ci" aria-hidden="true">${ic}</span><span class="h4-cl">${l}</span><b>${a != null ? fmt(a) : '—'}</b><small>${b != null ? fmt(b) : '—'}</small><em class="${same ? 'eq' : up ? 'up' : 'dn'}">${same ? '＝' : `${up ? '▲' : '▼'}${pc != null && pc < 1000 ? ' ' + pc + '%' : ''}`}</em></li>`;
  }).join('');
}
function h4Compare() {
  const t = todayIso(), m = mondayOf(t), n = daysBetween(m, t) + 1, cur = Array.from({ length: n }, (_, i) => shiftIso(m, i)), prev = cur.map((d) => shiftIso(d, -7));
  const A = h4Stats(cur), B = h4Stats(prev);
  if (!A.active && !B.active) return '';
  return `<section class="card h4-cmp"><div class="row" style="justify-content:space-between"><h3>⚖️ This week vs last</h3><span class="tiny muted">${n === 7 ? 'full weeks' : `Mon–${DOW[parseIso(t).getDay()]} vs same days`}</span></div>
    <ul class="h4-cmpl"><li class="hd"><span></span><span></span><b>This wk</b><small>Last wk</small><em></em></li>${h4CmpRows(A, B)}</ul></section>`;
}

// ---------- readiness forecast (estimate) ----------
function h4Forecast() {
  // Same model as Night shutdown's "Tomorrow's readiness (estimate)" (reForecast), starting from now if bedtime has passed.
  const F = reForecast(), n = nowM(), bed = F.pts[0].bed, nowA = n < 5 * 60 ? n + 1440 : n, start = Math.max(bed, nowA + 15);
  const h = Math.max(0, (F.wakeAt - start - 15) / 60), k = F.slope?.k ?? 6;
  return { score: Math.round(Math.max(20, Math.min(98, F.base + (h - 8) * k + F.load))), hrs: r1(h), bed: ccHHMM(start % 1440), late: start > bed };
}
const h4FcLine = (short) => { const F = h4Forecast(), c = F.score >= 75 ? 'go' : F.score >= 55 ? 'ok' : 'low'; return `<p class="h4-fc ${c}"><span>🔮 Tomorrow ≈ <b>${F.score}</b></span><small>estimate · ${short ? `with ${F.hrs} h of sleep` : F.late ? `${F.hrs} h if you sleep by ${fmtClock(F.bed)}` : `lights out ${fmtClock(F.bed)} for ${F.hrs} h`}</small></p>`; };

// ---------- themes ----------
const H4_THEMES = [['electric', 'Electric', '#7c5cff', '#22d3ee'], ['ocean', 'Ocean', '#0ea5e9', '#2dd4bf'], ['aurora', 'Aurora', '#10b981', '#a855f7'], ['crimson', 'Crimson', '#f43f5e', '#f97316'], ['gold', 'Gold', '#f59e0b', '#fde047'], ['mono', 'Mono', '#94a3b8', '#e2e8f0']];
const h4Acc = () => doc('hub-theme')?.accent || 'electric';
function h4ApplyTheme() { const a = h4Acc(), r = document.documentElement; if (a === 'electric') r.removeAttribute('data-acc'); else r.dataset.acc = a; }
function h4SetTheme(a) { cache['hub-theme'] = { v: 1, ...(doc('hub-theme') || {}), accent: a }; persist('hub-theme'); h4ApplyTheme(); document.querySelectorAll('[data-h4acc]').forEach((b) => b.classList.toggle('on', b.dataset.h4acc === a)); toast(`Theme: ${H4_THEMES.find((x) => x[0] === a)?.[1] || a}`); }
const h4Swatches = () => `<div class="h4-th"><b>Theme</b><div class="h4-sw">${H4_THEMES.map(([k, l, a, b]) => `<button type="button" class="${h4Acc() === k ? 'on' : ''}" data-h4acc="${k}" style="--a:${a};--b:${b}" aria-label="${l} theme"><i></i><small>${l}</small></button>`).join('')}</div></div>`;
{ const _s = r4SheetHtml; r4SheetHtml = function () { return h4Swatches() + _s(); }; }

// ---------- time of day, game day, sleep mode ----------
const h4Night = () => { const h = new Date().getHours(); return h >= 22 || h < 5; };
let h4All = false;
function h4Ambient() {
  const r = document.documentElement, h = new Date().getHours();
  r.dataset.tod = h < 5 ? 'night' : h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 22 ? 'evening' : 'night';
  r.classList.toggle('h4-game', !!hubSafe(() => bdGame(todayIso()), null));
  if (h4Night() && !h4All) r.dataset.night = '1'; else r.removeAttribute('data-night');
}
function h4NightCard() {
  const early = new Date().getHours() < 5, tm = early ? todayIso() : shiftIso(todayIso(), 1), top = hubSafe(() => r3Top(tm), []) || [];
  const bed = hubSafe(() => r3Bed(), '22:30') || '22:30', [bh, bm] = bed.split(':').map(Number), b = new Date(); b.setHours(bh, bm, 0, 0); if (bh < 12 && !early) b.setDate(b.getDate() + 1); if (bh >= 12 && early) b.setDate(b.getDate() - 1);
  const left = Math.round((b - Date.now()) / 60000);
  const first = (hubSafe(() => tdItems(tm), []) || []).find((x) => x.type !== 'sleep');
  return `<section class="card h4-night"><p class="h4-kick">SLEEP MODE</p><div class="h4-lo"><b>${fmtClock(bed)}</b><span>${left > 0 ? `lights out in ${fmtDur(left)}` : 'lights out — it’s past your bedtime'}</span></div>
    ${h4FcLine()}
    <h4 class="cc-h">Tomorrow’s Top 3</h4>${top.length ? `<ol class="h4-top">${top.slice(0, 3).map((x) => `<li>${esc(x.title)}</li>`).join('')}</ol>` : `<p class="small muted" style="margin:4px 0 8px">Not picked yet. Pick them in Night shutdown below.</p>`}
    ${first ? `<p class="small muted" style="margin:6px 0 0">First up: <b>${esc(hubSafe(() => hcShort(first.title), first.title))}</b> ${tdClock(first.st)}</p>` : ''}
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button type="button" class="btn sm" data-h4="eod">📝 End of day</button><button type="button" class="btn sm ghost" data-h4="all">Show everything</button></div></section>`;
}
function h4NightApply(el) {
  const head = el.querySelector('.hub-head'); if (!head) return; const host = head.parentElement;
  if (!host.querySelector('.r3-night')) hubSafe(() => { r3NightOpen = true; head.insertAdjacentHTML('afterend', r3NightCard()); });
  head.insertAdjacentHTML('afterend', h4NightCard());
  const keep = (c) => c.matches('.hub-head, .h4-night, .eod-card, .r3-night, .ap-bar');
  for (const c of [...host.children]) {
    if (c.classList.contains('h3-cols')) { for (const col of c.children) for (const x of col.children) x.classList.toggle('h4-hide', !keep(x)); continue; }
    c.classList.toggle('h4-hide', !keep(c));
  }
}

// ---------- quick templates ----------
const H4_TPL = { game: ['🏀', 'Game day'], sick: ['🤒', 'Sick day'], exam: ['📚', 'Exam day'], rest: ['🛌', 'Rest day'] };
const h4TplDoc = () => { const D = doc('hub-tpl'); return D?.date === todayIso() ? D : null; };
const h4Round = (m) => Math.ceil(m / 15) * 15;
function h4Tpl(kind) {
  const t = todayIso(), wd = parseIso(t).getDay(), n = nowM(); if (h4TplDoc()) h4TplUndo(true);
  const k = 'gp-d-' + t, D = doc(k) || (cache[k] = { blocks: [], entries: [], night: { done: {}, completedAt: null } }); D.blocks = D.blocks || [];
  const U = { blocks: [], removed: [], skipEv: [], skipRep: [], busy: bdDoc().days?.[t] ?? null };
  const add = (title, st, mins, type = 'other') => { st = Math.max(0, Math.min(23 * 60 + 30, st)); const id = uid('b'); D.blocks.push({ id, title, start: ccHHMM(st), mins, type, done: false, src: 'Template' }); U.blocks.push(id); };
  const P = doc('aos-plan'), C = doc('gp-core');
  const skip = (re) => { for (const e of P?.events || []) if (re.test(`${e.type} ${e.title}`) && hubSafe(() => occursOn(e, t), e.date === t) && !(e.skip || []).includes(t)) { e.skip = [...(e.skip || []), t]; U.skipEv.push(e.id); }
    for (const r of C?.repeats || []) if (re.test(`${r.type} ${r.title}`) && (r.days || []).includes(wd) && !(r.skip || []).includes(t)) { r.skip = [...(r.skip || []), t]; U.skipRep.push(r.id); } };
  const drop = (f) => { const rm = D.blocks.filter((b) => !b.done && f(b)); U.removed.push(...rm); D.blocks = D.blocks.filter((b) => !rm.includes(b)); };
  if (kind === 'game') {
    const g = hubSafe(() => bdGame(t), null); let m = toMinT(g?.time || '19:00'); if (g?.kind === 'jv+sit') m -= 90;
    bdDoc().days = { ...(bdDoc().days || {}), [t]: 'on' }; persist('hub-busy');
    add('Pre-game meal: carbs + protein', m - 180, 30, 'meal'); add('Pack bag: shoes, socks, jersey, water', m - 120, 10); add('Snack + water', m - 75, 10, 'meal'); add('Visualize: 5 makes, 5 stops', m - 40, 5, 'mind');
  } else if (kind === 'sick' || kind === 'rest') {
    const re = kind === 'sick' ? /practice|workout|lift|train|gym|shoot|conditioning|plyo/i : /workout|lift|train|gym|conditioning|plyo/i;
    skip(re); drop((b) => re.test(`${b.type} ${b.title}`) && !(kind === 'rest' && /practice/i.test(`${b.type} ${b.title}`)));
    const st = h4Round(Math.max(n + 15, wd > 0 && wd < 6 ? 12 * 60 + 15 : 10 * 60));
    if (kind === 'sick') { add('Rest + fluids (water, LMNT)', st, 60, 'rest'); add('Light meal + more fluids', st + 180, 30, 'meal'); add('Lights out early', toMinT(hubSafe(() => rvBed(), '22:00') || '22:00') - 45, 15, 'rest'); }
    else { add('Mobility + stretch', st, 15, 'rest'); add('Easy walk or form shooting', st + 120, 20, 'rest'); }
  } else if (kind === 'exam') {
    const ex = (doc('life-school')?.items || []).filter((x) => !x.done && x.type === 'exam' && x.due >= t).sort((a, b) => a.due.localeCompare(b.due))[0];
    const name = ex ? ex.title : 'next exam', st = h4Round(Math.max(n + 15, wd > 0 && wd < 6 ? 12 * 60 + 30 : 10 * 60));
    add(`Study: ${name} (active recall)`, st, 45, 'focus'); add(`Study: ${name} (practice problems)`, st + 150, 45, 'focus'); add('Review mistakes, 10 min', st + 330, 10, 'focus');
  }
  if (U.skipEv.length) persist('aos-plan'); if (U.skipRep.length) persist('gp-core'); persist(k);
  cache['hub-tpl'] = { v: 1, date: t, kind, at: Date.now(), undo: U }; persist('hub-tpl'); hubSafe(() => saveBrief());
  toast(`${H4_TPL[kind][1]} template on. ${U.blocks.length} block${U.blocks.length === 1 ? '' : 's'} added${U.removed.length + U.skipEv.length + U.skipRep.length ? ', training cleared' : ''}`); refresh();
}
function h4TplUndo(silent) {
  const T = h4TplDoc(); if (!T) return; const t = T.date, U = T.undo || {}, k = 'gp-d-' + t, D = doc(k);
  if (D) { D.blocks = [...(D.blocks || []).filter((b) => !(U.blocks || []).includes(b.id)), ...(U.removed || [])]; persist(k); }
  const P = doc('aos-plan'); if (P && (U.skipEv || []).length) { for (const e of P.events || []) if (U.skipEv.includes(e.id)) e.skip = (e.skip || []).filter((x) => x !== t); persist('aos-plan'); }
  const C = doc('gp-core'); if (C && (U.skipRep || []).length) { for (const r of C.repeats || []) if (U.skipRep.includes(r.id)) r.skip = (r.skip || []).filter((x) => x !== t); persist('gp-core'); }
  if (T.kind === 'game') { const B = bdDoc(); B.days = { ...(B.days || {}) }; if (U.busy == null) delete B.days[t]; else B.days[t] = U.busy; persist('hub-busy'); }
  cache['hub-tpl'] = { v: 1, date: '', kind: null }; persist('hub-tpl');
  if (!silent) { hubSafe(() => saveBrief()); toast('Template undone'); refresh(); }
}
function h4TplCard() {
  const T = h4TplDoc();
  if (T) return `<section class="card h4-tpl on"><span>${H4_TPL[T.kind][0]} <b>${H4_TPL[T.kind][1]}</b> template is on</span><button type="button" class="btn sm" data-h4tpl="undo">Undo</button></section>`;
  return `<section class="card h4-tpl"><span class="tiny muted">QUICK TEMPLATE</span><div class="h4-tpls">${Object.entries(H4_TPL).map(([k, [e, l]]) => `<button type="button" class="chip" data-h4tpl="${k}">${e} ${l}</button>`).join('')}</div></section>`;
}

// ---------- monthly report ----------
let h4Mo = 0;
function h4Month(off = 0) { const d = parseIso(todayIso()); d.setDate(1); d.setMonth(d.getMonth() + off); const y = d.getFullYear(), m = d.getMonth(), n = new Date(y, m + 1, 0).getDate(); return { y, m, days: Array.from({ length: n }, (_, i) => isoDate(new Date(y, m, i + 1))), name: `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m]} ${y}` }; }
function h4MonthLine(off = -1) { const M = h4Month(off), S = h4Stats(M.days); return `${M.name}: ${S.active} active days · ${fmtDur(S.train)} training · ${S.makes.toLocaleString()} makes${S.pct != null ? ` (${S.pct}%)` : ''}${S.sleepAvg != null ? ` · ${r1(S.sleepAvg)} h sleep avg` : ''}.`; }
HUB.report = (el) => {
  const M = h4Month(h4Mo), P = h4Month(h4Mo - 1), S = h4Stats(M.days), B = h4Stats(P.days), t = todayIso();
  const C = doc('rl-check')?.days || {}, lvl = (d) => { if (d > t) return -1; let n = 0; if (C[d]) n++; if ((hubSafe(() => trainingOf(d).mins, 0) || 0) > 0) n++; if (hubSafe(() => hasFood(d), false)) n++; if ((doc('gp-d-' + d)?.blocks || []).some((b) => b.done)) n++; return n; };
  const pad = (parseIso(M.days[0]).getDay() + 6) % 7;
  const weeks = []; for (const d of M.days) { const w = mondayOf(d); if (!weeks.includes(w)) weeks.push(w); }
  const wk = weeks.map((w) => M.days.filter((d) => mondayOf(d) === w && d <= t).reduce((a, d) => a + (hubSafe(() => trainingOf(d).mins, 0) || 0), 0));
  const wkMk = weeks.map((w) => M.days.filter((d) => mondayOf(d) === w && d <= t).reduce((a, d) => a + (dayDoc(d)?.exercise || []).reduce((s, x) => s + (x.btc?.makes || 0), 0), 0));
  const games = (hubSafe(() => snReal(), []) || []).filter((g) => M.days.includes(g.date));
  const wins = (hubSafe(() => h2Wins(), []) || []).filter((w) => M.days.includes(w.week) || M.days.includes(shiftIso(w.week, 6)));
  const fed = S.pro.length, kpi = (l, v, s) => `<div class="h4-kp"><small>${l}</small><b>${v}</b>${s ? `<span>${s}</span>` : ''}</div>`;
  const hl = [S.best && `🏀 Best shooting day: <b>${S.best[1]} makes</b> on ${fmtDL(S.best[0])}`, S.long && `💪 Longest training day: <b>${fmtDur(S.long[1])}</b> on ${fmtDL(S.long[0])}`, fed && `🥩 Hit your protein target on <b>${S.proHit} of ${fed}</b> days you logged food`, S.sleep.length && `😴 Best night: <b>${r1(Math.max(...S.sleep))} h</b>`, games.length && `🏟️ <b>${games.length}</b> game${games.length > 1 ? 's' : ''} played`, S.focus && `📚 <b>${fmtDur(S.focus)}</b> of focused study`].filter(Boolean);
  el.innerHTML = `<section class="hub-head"><h1>Monthly report</h1><p class="hub-sum">${M.name}${h4Mo === 0 ? ' so far' : ''}. Real numbers from everything you logged.</p></section>
    <div class="row h4-mnav"><button type="button" class="btn sm" data-h4mo="-1">← ${esc(P.name.split(' ')[0])}</button><b>${esc(M.name)}</b><button type="button" class="btn sm" data-h4mo="1"${h4Mo >= 0 ? ' disabled' : ''}>Next →</button></div>
    <section class="card h4-rep"><div class="h4-kpis">${kpi('Active days', `${S.active}`, `of ${M.days.filter((d) => d <= t).length}`)}${kpi('Training', fmtDur(S.train), `${S.sessions} sessions`)}${kpi('Makes', S.makes.toLocaleString(), S.pct != null ? `${S.pct}% of ${S.att.toLocaleString()}` : 'no shots logged')}${kpi('Sleep', S.sleepAvg != null ? r1(S.sleepAvg) + ' h' : '—', `${S.sleep.length} nights logged`)}${kpi('Protein', S.proAvg != null ? Math.round(S.proAvg) + ' g' : '—', `avg on ${fed} days`)}${kpi('Check-ins', S.checks, `${S.blocks} blocks done`)}</div></section>
    <div class="h4-rgrid">
      <section class="card"><h3>🗓️ Consistency</h3><div class="h4-mcal"><div class="hd">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}</div><div class="g">${'<i class="pad"></i>'.repeat(pad)}${M.days.map((d) => `<i class="l${lvl(d)}" data-tip="${esc(fmtDL(d))}"><span>${parseIso(d).getDate()}</span></i>`).join('')}</div></div><p class="tiny muted" style="margin:8px 0 0">Brighter = more of check-in, training, food and blocks that day.</p></section>
      <section class="card"><h3>📈 By week</h3>${wk.some((v) => v) ? h3BarsSvg(wk, { labels: weeks.map((w) => fmtD(w)), fmt: (v) => Math.round(v) + 'm', c1: H3_C.blue, c2: H3_C.purple, title: 'Training minutes by week', h: 150 }) : h3Empty('No training logged this month.')}${wkMk.some((v) => v) ? `<p class="h4-wm">${weeks.map((w, i) => `<span><small>${fmtD(w)}</small><b>${wkMk[i].toLocaleString()}</b></span>`).join('')}</p><p class="tiny muted" style="margin:2px 0 0">Makes by week</p>` : ''}</section>
    </div>
    <section class="card"><h3>⭐ Highlights</h3>${hl.length ? `<ul class="h4-hl">${hl.map((x) => `<li>${x}</li>`).join('')}</ul>` : h3Empty('Log some days and highlights show up here.')}${wins.length ? `<h4 class="cc-h" style="margin-top:12px">Wins</h4><ul class="h4-hl">${wins.map((w) => `<li>🏆 ${esc(w.text)}</li>`).join('')}</ul>` : ''}</section>
    <section class="card h4-cmp"><div class="row" style="justify-content:space-between"><h3>⚖️ vs ${esc(P.name.split(' ')[0])}</h3><span class="tiny muted">${h4Mo === 0 ? 'month so far vs full month' : 'full months'}</span></div><ul class="h4-cmpl"><li class="hd"><span></span><span></span><b>${esc(M.name.slice(0, 3))}</b><small>${esc(P.name.slice(0, 3))}</small><em></em></li>${h4CmpRows(S, B)}</ul></section>`;
};
{ const _m = ibMsgs; ibMsgs = function (t = todayIso()) { const out = _m(t); if (parseIso(t).getDate() === 1) hubSafe(() => out.push({ id: 'month', at: 7 * 60, icon: '🗓️', title: 'Monthly report', text: h4MonthLine(-1) + '\n📊 Open Monthly report for the full breakdown.' })); return out.sort((a, b) => b.at - a.at); }; }

// ---------- widget page ----------
HUB.widget = (el) => {
  const t = todayIso(), T = hubSafe(() => totalsOf(t), {}) || {}, G = hubSafe(() => targets(t), {}) || {}, W = hubSafe(() => h2Hydro(t), { have: 0, G: 100 }), n = nowM();
  const wk = (hubSafe(() => h3Data().shots, []) || []).slice(-1)[0] || [0, 0], goal = doc('hub-shots')?.goal || 1000, rd = hubSafe(() => hpReady(t), null);
  const nx = (hubSafe(() => tdItems(t), []) || []).filter((x) => x.type !== 'sleep' && !x.done && x.st + (x.mins || 30) > n).slice(0, 3);
  el.innerHTML = `<section class="h4-wid"><div class="h4-wh"><small>${esc(fmtDL(t).toUpperCase())}</small><b>${rd != null ? `Readiness ${rd}` : 'The Hub'}</b></div>
    <div class="h4-wr">${h3Ring(G.calories ? (T.calories || 0) / G.calories * 100 : 0, '#ff7a2f', false, Math.round(T.calories || 0).toLocaleString(), 'CAL')}${h3Ring(G.protein ? (T.protein || 0) / G.protein * 100 : 0, '#ff3d7f', false, Math.round(T.protein || 0) + 'g', 'PROTEIN')}${h3Ring(W.have / W.G * 100, '#38c6ff', false, W.have + '', 'OZ')}${h3Ring(wk[0] / goal * 100, H3_C.cyan, false, wk[0].toLocaleString(), 'MAKES')}</div>
    <div class="h4-wn">${nx.length ? nx.map((x, i) => `<div class="${i ? '' : 'now'}" style="--c:${x.color || H3_C.blue}"><small>${x.st <= n ? 'NOW' : tdClock(x.st)}</small><b>${esc(hubSafe(() => hcShort(x.title), x.title))}</b></div>`).join('') : '<div><b>Day’s clear</b></div>'}</div>
    <div class="h4-wb"><button type="button" class="btn primary" data-h2="water">💧 +16 oz</button><button type="button" class="btn" data-h4="tell">🎙 Tell the Hub</button><button type="button" class="btn" data-h3go="today">Open Hub</button></div></section>`;
};
{ const _a = HUB.apps; HUB.apps = (el) => { _a(el); hubSafe(() => { const url = AP_URL + '#widget'; el.querySelector('.hub-head')?.insertAdjacentHTML('afterend', `<section class="card h4-wcard"><h3>📲 Widget page</h3><p class="small muted" style="margin:4px 0 8px">A one-screen view (rings, next block, +16 water). Add it to your home screen like the other apps.</p><div class="row" style="gap:8px;flex-wrap:wrap"><small class="ap-url">${esc(url)}</small><button type="button" class="btn sm" data-h4copy="${esc(url)}">Copy link</button><button type="button" class="btn sm ghost" data-h3go="widget">Open</button></div></section>`); }); }; }

// ---------- command bar ----------
let h4KSel = 0, h4KQ = '';
function h4KItems() {
  const nav = SUBS.hub.map(([k, l]) => ({ ic: '→', t: `Go to ${l}`, s: 'Hub', run: () => go('hub', k) }));
  const apps = (typeof AP_LIST !== 'undefined' ? AP_LIST : []).filter((x) => /\.html/.test(x.href)).map((x) => ({ ic: x.emoji, t: `Open ${EV_APPS?.[x.id]?.name || x.short}`, s: 'App', run: () => goTo(x.href) }));
  const today = (f) => () => { go('hub', 'today'); setTimeout(f, 60); };
  const acts = [
    { ic: '💧', t: 'Add 16 oz water', s: 'Action', run: () => wtAdd(16) },
    { ic: '🚀', t: 'Launch your day', s: 'Action', run: () => { mlOpen = true; go('hub', 'today'); } },
    { ic: '🎯', t: 'Start focus · 25 min', s: 'Action', run: () => cfStart({ title: 'Focus block' }, 25) },
    { ic: '🧠', t: 'Brain dump', s: 'Action', run: () => { go('hub', 'command'); setTimeout(() => { const i = document.querySelector('.cc-dump textarea'); i?.scrollIntoView({ block: 'center' }); i?.focus(); }, 80); } },
    { ic: '🗓️', t: 'Plan my work', s: 'Action', run: () => { go('hub', 'command'); setTimeout(() => document.querySelector('.cp-btn, [data-cp="plan"]')?.click(), 80); } },
    { ic: '🎙', t: 'Tell the Hub', s: 'Action', run: today(() => { thOpen = true; const i = $('#th-in'); i?.scrollIntoView({ block: 'center' }); i?.focus(); }) },
    { ic: '📝', t: 'End of day', s: 'Action', run: today(() => document.querySelector('.eod-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' })) },
    { ic: '⚙︎', t: 'Customize Today', s: 'Action', run: () => { go('hub', 'today'); setTimeout(() => r4Open(), 60); } },
    ...Object.entries(H4_TPL).map(([k, [e, l]]) => ({ ic: e, t: `Template: ${l}`, s: 'Today', run: () => { go('hub', 'today'); h4Tpl(k); } })),
    ...(h4TplDoc() ? [{ ic: '↩︎', t: 'Undo today’s template', s: 'Today', run: () => h4TplUndo() }] : []),
    ...H4_THEMES.map(([k, l]) => ({ ic: '🎨', t: `Theme: ${l}`, s: 'Look', run: () => h4SetTheme(k) })),
  ];
  return [...nav, ...acts, ...apps];
}
function h4Score(q, s) { q = q.toLowerCase(); s = s.toLowerCase(); if (!q) return 1; const i = s.indexOf(q); if (i >= 0) return 100 - i + (s.startsWith('go to ' + q) || s.startsWith('open ' + q) ? 20 : 0); let j = 0, sc = 0; for (const c of s) { if (c === q[j]) { j++; sc++; } if (j === q.length) return sc; } return 0; }
function h4KList() {
  const q = h4KQ.trim(), L = h4KItems().map((x) => ({ ...x, sc: h4Score(q, x.t) })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 9);
  if (q) L.push({ ic: '🎙', t: `Tell the Hub: “${q.length > 60 ? q.slice(0, 60) + '…' : q}”`, s: 'Log it', run: () => { thText = q; thOpen = true; go('hub', 'today'); setTimeout(() => thGo(), 60); } });
  return L;
}
function h4KDraw() {
  const box = document.querySelector('.h4-k-list'); if (!box) return; const L = h4KList(); h4KSel = Math.min(h4KSel, L.length - 1);
  box.innerHTML = L.map((x, i) => `<button type="button" class="${i === h4KSel ? 'on' : ''}" data-h4ki="${i}" role="option" aria-selected="${i === h4KSel}"><span class="i">${x.ic}</span><span class="t">${esc(x.t)}</span><small>${x.s}</small></button>`).join('') || '<p class="small muted" style="padding:10px">Nothing matches.</p>';
  box.__L = L; box.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}
function h4KOpen() {
  if (document.querySelector('.h4-k')) return; document.getElementById('sheet')?.open && document.getElementById('sheet').close();
  h4KQ = ''; h4KSel = 0;
  document.body.insertAdjacentHTML('beforeend', `<div class="h4-k" role="dialog" aria-label="Command bar"><div class="h4-k-in"><div class="h4-k-q">${h3Ico('search')}<input id="h4-kq" type="text" autocomplete="off" placeholder="Go anywhere, run an action, or tell the Hub…" aria-label="Command"><kbd>esc</kbd></div><div class="h4-k-list" role="listbox"></div><p class="h4-k-ft"><span>↑↓ move</span><span>↵ run</span><span>Type anything to log it</span></p></div></div>`);
  h4KDraw(); document.getElementById('h4-kq')?.focus(); setTimeout(() => document.getElementById('h4-kq')?.focus(), 10);
}
function h4KClose() { document.querySelector('.h4-k')?.remove(); }
function h4KRun(i) { const L = document.querySelector('.h4-k-list')?.__L || []; const x = L[i]; h4KClose(); if (x) hubSafe(() => x.run()); }
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && window.APP_MODE === 'hub') { e.preventDefault(); document.querySelector('.h4-k') ? h4KClose() : h4KOpen(); return; }
  if (!document.querySelector('.h4-k')) return;
  const L = document.querySelector('.h4-k-list')?.__L || [];
  if (e.key === 'Escape') { e.preventDefault(); h4KClose(); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); h4KSel = (h4KSel + 1) % Math.max(1, L.length); h4KDraw(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); h4KSel = (h4KSel - 1 + L.length) % Math.max(1, L.length); h4KDraw(); }
  else if (e.key === 'Enter') { e.preventDefault(); h4KRun(h4KSel); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'h4-kq') { h4KQ = e.target.value; h4KSel = 0; h4KDraw(); } });
{ const _m = h3More; h3More = function () { _m(); hubSafe(() => document.querySelector('#sheet .h3-more')?.insertAdjacentHTML('beforebegin', `<button type="button" class="h4-kbtn wide" data-h4="k" data-close>${h3Ico('search')}<span>Search or do anything…</span></button>`)); }; }

// ---------- tap feedback + confetti ----------
const H4_TAP = '[data-ck], [data-bdck], [data-wg], [data-hab], [data-ccdone], [data-cf="done"], [data-usi], [data-h2="water"], .hab-check, [data-mltop]';
function h4Pop(x, y, n = 10) {
  if (H4_RM()) return; const w = document.createElement('div'); w.className = 'h4-pop'; w.style.left = x + 'px'; w.style.top = y + 'px';
  w.innerHTML = Array.from({ length: n }, (_, i) => `<i style="--a:${(360 / n) * i}deg;--d:${18 + Math.random() * 16}px;--h:${[262, 217, 189, 172][i % 4]}"></i>`).join(''); document.body.appendChild(w); setTimeout(() => w.remove(), 650);
}
document.addEventListener('click', (e) => {
  const b = e.target.closest?.(H4_TAP); if (!b || b.disabled) return;
  hubSafe(() => navigator.vibrate?.(12)); const r = b.getBoundingClientRect(); h4Pop(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2);
}, true);
function h4Confetti(msg) {
  if (!H4_RM()) { const w = document.createElement('div'); w.className = 'h4-conf'; w.setAttribute('aria-hidden', 'true'); const C = ['#7c5cff', '#3b82f6', '#22d3ee', '#2dd4bf', '#fbbf24', '#f472b6'];
    w.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;--c:${C[i % C.length]};--dx:${(Math.random() - 0.5) * 160}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 0.4}s;animation-duration:${1.6 + Math.random() * 1.2}s"></i>`).join(''); document.body.appendChild(w); setTimeout(() => w.remove(), 3400); }
  hubSafe(() => navigator.vibrate?.([30, 40, 30])); toast(msg);
}
function h4Celebrate() {
  if (window.APP_MODE !== 'hub' || (typeof dbReady !== 'undefined' && !dbReady && window.claude?.use)) return;
  const t = todayIso(), m = mondayOf(t), seen = (k) => h4Ls('h4cf:' + k) === '1', mark = (k) => h4Ls('h4cf:' + k, '1');
  const wins = [];
  hubSafe(() => { const mk = (dayDoc && h4Stats(Array.from({ length: 7 }, (_, i) => shiftIso(m, i))).makes) || 0, goal = doc('hub-shots')?.goal || 1000; if (mk >= goal) wins.push(['mk:' + m, `🏀 ${mk.toLocaleString()} makes. Weekly goal hit!`]); });
  hubSafe(() => { const P = targets(t).protein, T = totalsOf(t); if (P && hasFood(t) && (T.protein || 0) >= P) wins.push(['pro:' + t, `🥩 Protein target hit: ${Math.round(T.protein)} g`]); });
  hubSafe(() => { const G = doc('hub-weekgoals')?.weeks?.[m] || []; if (G.length && G.every((g) => g.done)) wins.push(['wg:' + m, '🎯 Every weekly goal done!']); });
  const w = wins.find(([k]) => !seen(k)); if (!w) return; mark(w[0]); setTimeout(() => h4Confetti(w[1]), 350);
}

// ---------- animated hero ----------
let h4Anim = true;
function h4Animate(root) {
  if (H4_RM()) return;
  const rings = [...root.querySelectorAll('.h2-ring, .h3-ring')];
  for (const r of rings) { const p = r.style.getPropertyValue('--p'); r.style.transition = 'none'; r.style.setProperty('--p', '0'); r.dataset.p = p; }
  requestAnimationFrame(() => requestAnimationFrame(() => { for (const r of rings) { r.style.transition = ''; r.style.setProperty('--p', r.dataset.p); } }));
  for (const b of root.querySelectorAll('.h2-hero .h2-tt b, .h2-hero .h2-ring b, .h3-an .h3-ring b')) {
    const tn = b.firstChild; if (!tn || tn.nodeType !== 3) continue; const m = tn.textContent.match(/^([−+-]?)([\d,]+(?:\.\d+)?)(.*)$/); if (!m) continue;
    const end = Number(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length, t0 = performance.now(), D = 800; if (!end) continue;
    const step = (now) => { const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3), v = end * e; tn.textContent = m[1] + (dec ? v.toFixed(dec) : Math.round(v).toLocaleString()) + m[3]; if (k < 1) requestAnimationFrame(step); };
    tn.textContent = m[1] + '0' + m[3]; requestAnimationFrame(step);
  }
}
{ const _go = go; go = function (v, s) { const from = state.view === 'hub' ? subOf('hub') : null; if (v === 'hub' && (s || 'today') === 'today' && from !== 'today') h4Anim = true; return _go(v, s); }; }

// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => {
  const at = el.querySelector('.ml-launch') || el.querySelector('.h2-hero'); at?.insertAdjacentHTML('afterend', h4TplCard());
  const hi = el.querySelector('.h2-hero .h2-hi'); if (hi && new Date().getHours() >= 14) hi.insertAdjacentHTML('beforeend', h4FcLine(true));
  const c2 = el.querySelector('.h3-c2'); if (c2) c2.querySelector('.h3-an')?.insertAdjacentHTML('afterend', h4Compare());
  if (h4Night() && !h4All) h4NightApply(el);
}); }; }
{ const _g = HUB.graphs; HUB.graphs = (el) => { _g(el); hubSafe(() => el.querySelector('.h3-an')?.insertAdjacentHTML('afterend', h4Compare())); }; }
if (Array.isArray(SM_KEEP)) SM_KEEP.push('h4-tpl', 'h4-night', 'r3-night');
{ const _r = render; render = function () {
  _r(); if (window.APP_MODE !== 'hub') return;
  hubSafe(() => {
    h4ApplyTheme(); h4Ambient();
    const sub = state.view === 'hub' ? subOf('hub') : null; document.documentElement.classList.toggle('h4-widmode', sub === 'widget');
    const brand = document.querySelector('.h3-side .h3-brand'); if (brand && !document.querySelector('.h3-side .h4-kbtn')) brand.insertAdjacentHTML('afterend', `<button type="button" class="h4-kbtn" data-h4="k" title="Search (⌘K)">${h3Ico('search')}<span>Search</span><kbd>⌘K</kbd></button>`);
    if (sub === 'today') { const vb = document.querySelector('#view-hub #vbody'); if (h4Anim && vb) { h4Anim = false; h4Animate(vb); } h4Celebrate(); }
  });
}; }
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-h4acc]'); if (a) return h4SetTheme(a.dataset.h4acc);
  const tp = e.target.closest('[data-h4tpl]'); if (tp) return tp.dataset.h4tpl === 'undo' ? h4TplUndo() : h4Tpl(tp.dataset.h4tpl);
  const mo = e.target.closest('[data-h4mo]'); if (mo) { h4Mo = Math.min(0, h4Mo + Number(mo.dataset.h4mo)); return refresh(); }
  const ki = e.target.closest('[data-h4ki]'); if (ki) return h4KRun(Number(ki.dataset.h4ki));
  if (e.target.classList?.contains('h4-k')) return h4KClose();
  const cp = e.target.closest('[data-h4copy]'); if (cp) return hubSafe(() => apCopy(cp.dataset.h4copy, cp));
  const b = e.target.closest('[data-h4]'); if (!b) return; const k = b.dataset.h4;
  if (k === 'k') { setTimeout(h4KOpen, 30); return; }
  if (k === 'all') { h4All = true; return refresh(); }
  if (k === 'eod') { h4All = true; refresh(); setTimeout(() => document.querySelector('.eod-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); return; }
  if (k === 'tell') { thOpen = true; go('hub', 'today'); setTimeout(() => { const i = $('#th-in'); i?.scrollIntoView({ block: 'center' }); i?.focus(); }, 80); }
});
setInterval(() => { if (window.APP_MODE === 'hub') hubSafe(() => { const was = document.documentElement.dataset.night === '1'; h4Ambient(); if (was !== (document.documentElement.dataset.night === '1') && state.view === 'hub' && subOf('hub') === 'today') refresh(); }); }, 60000);
window.Ecosystem = { ...(window.Ecosystem || {}), h4: { stats: h4Stats, forecast: h4Forecast, tpl: h4Tpl, undo: h4TplUndo, theme: h4SetTheme, k: h4KOpen } };
