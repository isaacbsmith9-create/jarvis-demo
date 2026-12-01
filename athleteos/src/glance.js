// ===================== Hub: everything at a glance + MacroLens knows your practices =====================
// 1. Practice sync: MacroLens plans meals around day-<date>.practice { start, mins, type, int }. Whenever the Hub opens it
//    writes that from the calendar (first practice / game / scrimmage with a time) for today and the next 6 days, marked
//    from: 'calendar'. A practice you set by hand in MacroLens (no from: 'calendar') is never overwritten; a calendar one
//    that no longer exists is removed.
// 2. "👀 At a glance" card under 📬 For you: Gameplan (now / next block, blocks done, Top 3), Calendar (next 3 things today
//    and tomorrow), MacroLens (calories, protein, carbs, fat, water vs targets + when to eat next around practice).
//    Each section opens its app.
function glPrac(d) {
  const L = (hubSafe(() => itemsOn(d), []) || []).filter((x) => x.time && (['practice', 'game'].includes(x.type) || /practice|scrimmage|\bgame\b/i.test(x.title || '')) && !/bengals|watch/i.test(x.title || ''));
  const x = L.sort((a, b) => toMinT(a.time) - toMinT(b.time))[0]; if (!x) return null;
  return { start: x.time, mins: Number(x.mins) || 120, type: x.type === 'game' || /\bgame\b|\bvs\.?\b|@/i.test(x.title) ? 'game' : 'practice', int: x.type === 'game' ? 'hard' : 'moderate', title: x.title, from: 'calendar' };
}
function glSync() {
  const t = todayIso();
  for (let i = 0; i < 7; i++) {
    const d = shiftIso(t, i), p = glPrac(d), cur = dayDoc(d)?.practice;
    if (cur && cur.from !== 'calendar') continue;
    if (!p && !cur) continue;
    if (p && cur && cur.start === p.start && cur.mins === p.mins && cur.type === p.type) continue;
    const D = dayDoc(d, true); if (p) { D.practice = p; if (D.type === 'rest') D.type = 'training'; } else delete D.practice;
    persist('day-' + d);
  }
}
function glEat(t = todayIso()) {
  const n = nowM(), p = dayDoc(t)?.practice || glPrac(t), out = [], T = hubSafe(() => totalsOf(t), {}) || {}, G = hubSafe(() => targets(t), {}) || {};
  const pLeft = Math.max(0, Math.round((G.protein || 131) - (T.protein || 0)));
  if (p) {
    const s = toMinT(p.start), e = s + (Number(p.mins) || 120), w = p.type === 'game' ? 'game' : 'practice';
    if (n < s - 180) out.push([s - 180, `Real meal by ${tdClock(s - 180)}`, 'carbs + protein: rice, pasta, chicken, beef']);
    if (n < s - 45) out.push([s - 75, `Snack ${tdClock(s - 75)}`, 'fast carbs + water: banana, granola bar, PB&J']);
    if (n < e + 60) out.push([e + 15, `After ${w} (by ${tdClock(e + 60)})`, `big protein meal, 40 g+${pLeft > 40 ? ` · ${pLeft} g protein left today` : ''}`]);
  }
  const S = doc('core')?.sched || {};
  for (const [k, l] of [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner']]) { const m = S[k] ? toMinT(S[k]) : null; if (m == null || m < n - 30 || (dayDoc(t)?.[k] || []).length) continue; if (p && Math.abs(m - (toMinT(p.start) + (Number(p.mins) || 120))) < 120) continue; if (out.some(([x]) => Math.abs(x - m) < 60)) continue; out.push([m, `${l} ~${tdClock(m)}`, 'protein first']); }
  if (!out.length && pLeft >= 25) out.push([n, 'Protein snack', `${pLeft} g left today: Creami, shake, Greek yogurt`]);
  if (n >= 21 * 60 && pLeft >= 20) out.push([n, 'Before bed', 'casein-style protein: Creami, yogurt, cottage cheese']);
  return out.sort((a, b) => a[0] - b[0]).slice(0, 3);
}
function glCard() {
  const t = todayIso(), tm = shiftIso(t, 1), n = nowM();
  // Gameplan
  const bl = (hubSafe(() => gpBlocks(t), []) || []).filter((b) => b.type !== 'sleep'), cur = bl.find((b) => !b.done && b.st <= n && n < b.st + b.mins), nx = bl.filter((b) => !b.done && b.st > n).slice(0, cur ? 1 : 2);
  const top = (doc('gp-core')?.tasks || []).filter((x) => x.top === t && !x.done);
  const due = (hubSafe(() => ccRadar(), []) || []).filter((x) => x.due <= tm);
  // Calendar
  const cal = [...(hubSafe(() => itemsOn(t), []) || []).filter((x) => x.time && toMinT(x.time) + (x.mins || 60) > n).map((x) => ({ ...x, d: t })), ...(hubSafe(() => itemsOn(tm), []) || []).filter((x) => x.time).map((x) => ({ ...x, d: tm }))].slice(0, 3);
  // MacroLens
  const T = hubSafe(() => totalsOf(t), {}) || {}, G = hubSafe(() => targets(t), {}) || {}, wat = Number(dayDoc(t)?.water) || 0, wg = Number(G.water) || Number(doc('core')?.targets?.waterOz) || 97;
  const bar = (l, v, g, c, u = 'g') => `<div class="gl-m"><span>${l}</span><i style="--c:${c}"><b style="width:${g ? Math.min(100, Math.round((v / g) * 100)) : 0}%"></b></i><small>${Math.round(v || 0)}${g ? `/${Math.round(g)}` : ''}${u}</small></div>`;
  const eat = glEat(t), done = bl.filter((b) => b.done).length;
  return `<section class="card gl-card"><h3>👀 At a glance</h3>
    <a class="gl-s" href="gameplan.html" data-ml style="--c:#22c55e"><div class="gl-h"><b>🗓 Gameplan</b><small>${done}/${bl.length} blocks done</small></div>
      ${cur ? `<p><span class="gl-tag">NOW</span>${esc(cur.title)} <small>until ${tdClock(cur.st + cur.mins)}</small></p>` : ''}${nx.map((b) => `<p><span class="gl-t">${tdClock(b.st)}</span>${esc(b.title)}</p>`).join('')}${!cur && !nx.length ? '<p class="muted">No more blocks today</p>' : ''}
      ${top.length ? `<p class="gl-top">⭐ ${top.slice(0, 3).map((x) => esc(x.title)).join(' · ')}</p>` : ''}${due.length ? `<p class="gl-due">📌 Due: ${due.slice(0, 3).map((x) => esc(x.title)).join(' · ')}${due.length > 3 ? ` +${due.length - 3}` : ''}</p>` : ''}</a>
    <a class="gl-s" href="#hub-calendar" data-ml style="--c:#0ea5e9"><div class="gl-h"><b>📅 Calendar</b><small>next up</small></div>
      ${cal.length ? cal.map((x) => `<p><span class="gl-t">${x.d === t ? '' : 'Tmrw '}${fmtClock(x.time)}</span>${esc(hubSafe(() => hcShort(x.title), x.title))}</p>`).join('') : '<p class="muted">Nothing else on the calendar</p>'}</a>
    <a class="gl-s" href="macrolens.html" data-ml style="--c:#eab308"><div class="gl-h"><b>🍗 MacroLens</b><small>${Math.round(T.calories || 0).toLocaleString()} / ${(G.calories || 0).toLocaleString()} cal</small></div>
      <div class="gl-bars">${bar('Cal', T.calories, G.calories, '#eab308', '')}${bar('Protein', T.protein, G.protein, '#ef4444')}${bar('Carbs', T.carbs, G.carbs, '#3b82f6')}${bar('Fat', T.fat, G.fat, '#a855f7')}${bar('Water', wat, wg, '#38bdf8', ' oz')}</div>
      ${eat.length ? `<div class="gl-eat">${eat.map(([, a, b]) => `<p><b>🍽 ${esc(a)}</b><small>${esc(b)}</small></p>`).join('')}</div>` : ''}</a></section>`;
}
{ const _t = HUB.today; HUB.today = (el) => { hubSafe(() => glSync()); _t(el); hubSafe(() => { const at = el.querySelector('.ib-card') || el.querySelector('.hub-head'); at?.insertAdjacentHTML('afterend', glCard()); }); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), glance: { eat: glEat, practice: glPrac, sync: glSync } };
