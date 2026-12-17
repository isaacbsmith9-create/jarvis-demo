// ===================== Hub: Recovery Lens in the Hub =====================
// 1. Morning check-in (roundd) gets "Where are you sore?" area chips when soreness ≥ 3 → rl-body.records (kind soreness,
//    L + R like Recovery Lens's quick log, source 'hub'), so Recovery Lens and training adjust.
// 2. "💚 Recovery" card on Hub Today (layout key `recovery`): readiness and what it means for training, sleep last night vs
//    goal (rl.settings.sleepGoal, default 9 h) + 7-night average, sore areas with a 5-min fix for each, tonight's lights-out
//    time for your sleep goal (tomorrow's wake: gp-core.routine.wake → rl.settings.wakeTarget → 7:00), check-in streak.
//    No check-in yet today → a "20-second check-in" button (opens the morning check-in any time of day).
// 3. Morning brief gets "💤 Lights out <time> for <goal> h".
const RV_AREAS = [['hamstrings', 'Hamstrings'], ['quads', 'Quads'], ['calves', 'Calves'], ['ankles', 'Ankles'], ['knees', 'Knees'], ['hips', 'Hips'], ['lower-back', 'Lower back'], ['shoulders', 'Shoulders'], ['groin', 'Groin']];
const RV_FIX = { hamstrings: 'Hamstring floss 2×10 each leg + 60 s couch stretch', quads: 'Foam roll quads 90 s each + 60 s couch stretch', calves: 'Calf raises 2×15 slow + 60 s wall stretch each', ankles: 'Ankle circles + 2×10 band dorsiflexion each side', knees: 'No extra jumping today. Ice 10 min, easy bike or walk', hips: '90/90 hip switches 2×8 + pigeon 45 s each side', 'lower-back': 'Cat-cow ×10, child’s pose 60 s, dead bugs 2×8', shoulders: 'Band pull-aparts 2×15 + doorway stretch 45 s', groin: 'Adductor rock-backs 2×10 + butterfly 60 s' };
let rvAreas = [];
const rvGoal = () => Number(doc('rl')?.settings?.sleepGoal) || 9;
function rvBed(date = todayIso()) {
  const wake = doc('gp-core')?.routine?.wake || doc('rl')?.settings?.wakeTarget || '07:00', m = toMinT(wake) - Math.round(rvGoal() * 60);
  return ccHHMM(((m % 1440) + 1440) % 1440);
}
function rvSore(d = todayIso()) { const m = {}; for (const r of doc('rl-body')?.records || []) if (r.date === d && r.kind === 'soreness' && (r.soreness || 0) >= 2) m[r.area] = Math.max(m[r.area] || 0, r.soreness); return Object.entries(m).sort((a, b) => b[1] - a[1]); }
function rvStreak() { const C = doc('rl-check')?.days || {}; let n = 0, d = todayIso(); if (!C[d]) d = shiftIso(d, -1); while (C[d]) { n++; d = shiftIso(d, -1); } return n; }
function rvSleep() { const N = doc('rl-sleep')?.nights || {}, t = todayIso(), last = N[t]?.asleepH ?? null, wk = Array.from({ length: 7 }, (_, i) => N[shiftIso(t, -i)]?.asleepH).filter((x) => x > 0); return { last, avg: wk.length ? r1(wk.reduce((a, b) => a + b, 0) / wk.length) : null, n: wk.length }; }
function rvCall(rd, sore) {
  if (sore.some(([a, v]) => a === 'knees' && v >= 3) || sore.some(([, v]) => v >= 4)) return ['easy', 'Go easy: skill work and shooting, no hard conditioning or jumping'];
  if (rd == null) return ['ok', 'Normal training'];
  return rd >= 75 ? ['go', 'You’re fresh. Good day to push hard'] : rd >= 55 ? ['ok', 'Normal day. Train as planned'] : ['easy', 'Low battery. Keep it light and get to bed on time'];
}
function rvCard() {
  const t = todayIso(), done = rdDone(t), h = new Date().getHours();
  if (!done && h < 12) return ''; // the morning card handles it
  const rd = hubSafe(() => hpReady(t), null), S = rvSleep(), sore = rvSore(t), [k, call] = rvCall(rd, sore), st = rvStreak(), goal = rvGoal();
  if (!done) return `<section class="card rv-card"><div class="row" style="justify-content:space-between"><h3>💚 Recovery</h3>${st ? `<span class="tag">🔥 ${st}-day streak</span>` : ''}</div><p class="small muted" style="margin:4px 0 8px">No check-in today, so training and bedtime can’t adjust to you.</p><div class="row" style="gap:8px"><button type="button" class="btn primary sm" data-rv="check">20-second check-in</button><a class="btn sm" href="recovery.html" data-ml>Recovery Lens</a></div></section>`;
  return `<section class="card rv-card"><div class="row" style="justify-content:space-between"><h3>💚 Recovery</h3>${st ? `<span class="tag">🔥 ${st}-day check-in streak</span>` : ''}</div>
    <div class="rv-top"><div class="rv-score ${k}"><b>${rd ?? '—'}</b><small>readiness</small></div><p class="small" style="margin:0"><b>${esc(call)}</b>${S.last != null ? `<br><span class="muted">Slept ${S.last} h of ${goal}${S.avg != null && S.n > 1 ? ` · ${S.avg} h avg (7 nights)` : ''}</span>` : ''}</p></div>
    ${sore.length ? `<ul class="rv-fix">${sore.slice(0, 3).map(([a, v]) => `<li><b>${esc(RV_AREAS.find((x) => x[0] === a)?.[1] || a)} ${v}/5</b><span>${esc(RV_FIX[a] || 'Foam roll + stretch 5 min')}</span></li>`).join('')}</ul>` : ''}
    <p class="small" style="margin:8px 0 0">🌙 Lights out by <b>${fmtClock(rvBed(t))}</b> for ${goal} h${S.avg != null && S.avg < goal - 0.5 ? ` · you’re averaging ${r1(goal - S.avg)} h short` : ''}</p>
    <div class="row" style="gap:8px;margin-top:8px"><a class="btn sm" href="recovery.html" data-ml>Open Recovery Lens</a></div></section>`;
}
// ---------- morning check-in: sore areas ----------
{ const _c = rdCard; rdCard = function () {
  let h = _c(); const note = '<p class="tiny muted" style="margin:8px 0 0">Sore in one spot? Log the area in Recovery Lens too, so training adjusts.</p>';
  if (!h.includes(note)) return h;
  const chips = (rdDraft.sore || 0) >= 3 ? `<p class="rd-l">Where?</p><div class="hab-add rv-areas">${RV_AREAS.map(([k, l]) => `<button type="button" class="chip${rvAreas.includes(k) ? ' on' : ''}" data-rvarea="${k}">${l}</button>`).join('')}</div>` : '';
  return h.replace(note, chips);
}; }
{ const _s = rdSave; rdSave = function () {
  const was = rdDone(); _s(); if (was === rdDone() && !rdDone()) return;
  if ((rdDraft.sore || 0) >= 3 && rvAreas.length) {
    const t = todayIso(), B = doc('rl-body') || (cache['rl-body'] = { records: [] }); B.records = (B.records || []).filter((r) => !(r.date === t && r.source === 'hub'));
    for (const a of rvAreas) for (const side of ['L', 'R']) B.records.push({ id: uid('bh'), area: a, side, key: `${a}:${side}`, kind: 'soreness', soreness: rdDraft.sore, tightness: 0, discomfort: 0, mobility: null, notes: '', date: t, at: Date.now(), createdAt: Date.now(), updatedAt: Date.now(), source: 'hub' });
    persist('rl-body'); refresh();
  }
  rvAreas = [];
}; }
// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => { const c = rvCard(); if (!c) return; (el.querySelector('.rd-card') || el.querySelector('.hsc-bar') || el.querySelector('.hub-head'))?.insertAdjacentHTML('afterend', c); }); }; }
{ const _bf = briefFor; briefFor = function (date) { const B = _bf(date); try { B.lines.push(`💤 Lights out ${fmtClock(rvBed(date))} for ${rvGoal()} h`); B.text = B.lines.join('\n'); } catch {} return B; }; window.Ecosystem = { ...(window.Ecosystem || {}), brief: briefFor }; }
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-rvarea]'); if (a) { const k = a.dataset.rvarea; rvAreas = rvAreas.includes(k) ? rvAreas.filter((x) => x !== k) : [...rvAreas, k]; const s = $('#rd-sleep'); if (s) rdDraft.sleep = Number(s.value) || rdDraft.sleep; rdOpen = true; return refresh(); }
  const b = e.target.closest('[data-rv]'); if (b?.dataset.rv === 'check') { rdOpen = true; rdStep = 1; refresh(); setTimeout(() => document.querySelector('.rd-card')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60); }
});
window.Ecosystem = { ...(window.Ecosystem || {}), recovery: { bed: rvBed, sore: rvSore, streak: rvStreak } };
