// ===================== Athlete OS v2: Performance Lab home =====================
// Athlete OS (athlete.html, same bundle as the Hub, not hub mode) stops repeating the Hub's daily dials. Its home is now
// the Performance Lab: a player card (profile, PRs from aos-tests, season line from the game log, this week's makes and
// training, today's strain/recovery from the same Body math), today's training with one-tap logging, and doors into the
// deep tools (shot chart, shooting, tests, training plan, game log, film, mind, coach). The old home widgets stay below.
const PL_PR = [['vert', 'Vert'], ['appvert', 'Approach'], ['lane', 'Lane agility'], ['sprint20', '20-yd'], ['pushups', 'Push-ups']];
const PL_DOORS = [['hoops-court', '🎯', 'Shot chart', 'Where you make it'], ['hoops-categories', '🏀', 'Shooting', 'Catch & shoot, off the dribble'], ['train-tests', '📏', 'Tests & PRs', 'Vert, speed, strength'], ['train-plan', '🗓️', 'Training plan', 'Calendar & routines'],
  ['hoops-games', '📋', 'Game log', 'Box scores, trends'], ['hoops-iq', '🎬', 'Film & IQ', 'Clips and lessons'], ['coach-program', '💪', 'S&C program', 'Strength & power'], ['mind-checkin', '🧠', 'Mind', 'Confidence & focus']];
function plCard() {
  const P = core()?.profile || {}, t = todayIso(), ft = (n) => (n ? `${Math.floor(n / 12)}'${n % 12}"` : null);
  const prs = PL_PR.map(([id, l]) => { const tt = hubSafe(() => testById(id), null), pr = hubSafe(() => prOf(id), null); return tt && pr ? `<span class="pl-pr"><small>${l}</small><b>${esc(hubSafe(() => fmtVal(tt, pr.value), String(pr.value)))}</b></span>` : ''; }).join('');
  const S = hubSafe(() => snStats(), null), D = hubSafe(() => h3Data(), null), wk = D ? D.shots[D.shots.length - 1] : [0, 0], m = mondayOf(t);
  const W = hubSafe(() => h4Stats(Array.from({ length: daysBetween(m, t) + 1 }, (_, i) => shiftIso(m, i))), null), st = hubSafe(() => h6Strain(t).strain, null), rd = hubSafe(() => hpReady(t), null);
  const meta = [P.position || 'Guard', ft(P.heightIn), P.weightLb ? P.weightLb + ' lb' : null, P.age ? P.age + ' yrs' : null].filter(Boolean).join(' · ');
  return `<section class="pl-hero"><div class="pl-top"><div class="pl-av">${esc((P.name || 'A')[0].toUpperCase())}</div><div class="pl-id"><small>PERFORMANCE LAB</small><h1>${esc(P.name || 'Your player card')}</h1><p>${esc(meta)}</p></div></div>
    <div class="pl-prs">${prs || '<button type="button" class="pl-pr add" data-act="add-test"><small>No tests yet</small><b>＋ Add a test</b></button>'}</div>
    <div class="pl-grid">
      <div><small>Season</small><b>${S && S.n ? `${S.ppg ?? '—'} <em>ppg</em>` : '—'}</b><span>${S && S.n ? `${S.n} games${S.fg != null ? ` · FG ${S.fg}%` : ''}${S.tp != null ? ` · 3P ${S.tp}%` : ''}${S.ft != null ? ` · FT ${S.ft}%` : ''}` : 'log a game to start'}</span></div>
      <div><small>Makes this week</small><b>${wk[0].toLocaleString()}</b><span>${wk[1] ? `${Math.round(wk[0] / wk[1] * 100)}% of ${wk[1].toLocaleString()}` : 'no shots logged yet'}</span></div>
      <div><small>Training this week</small><b>${W ? fmtDur(W.train) : '—'}</b><span>${W ? `${W.sessions} sessions` : ''}</span></div>
      <div><small>Today</small><b>${st != null ? st.toFixed(1) : '—'} <em>strain</em></b><span>${rd != null ? `recovery ${rd}` : 'no check-in yet'}</span></div>
    </div></section>`;
}
function plToday() {
  const t = todayIso(), its = (hubSafe(() => tdItems(t), []) || []).filter((x) => /practice|game|lift|train|workout|shoot|plyo|conditioning|gym/i.test(`${x.type} ${x.title}`)), n = nowM();
  return `<section class="card pl-today"><div class="row" style="justify-content:space-between"><h3>🏋️ Train today</h3><a class="btn sm ghost" href="index.html#body" data-ml>Body →</a></div>
    ${its.length ? `<ul class="pl-list">${its.map((x) => `<li class="${x.done ? 'done' : x.st <= n && n < x.st + (x.mins || 30) ? 'now' : ''}" style="--c:${x.color || '#3b82f6'}"><small>${tdClock(x.st)}</small><b>${esc(hubSafe(() => hcShort(x.title), x.title))}</b><span>${fmtDur(x.mins || 30)}</span></li>`).join('')}</ul>` : '<p class="small muted" style="margin:6px 0 0">Nothing on the schedule. Rest day, or log what you did.</p>'}
    <div class="pl-acts"><a class="btn primary" href="btc.html" data-ml>🏀 Shooting session</a><button type="button" class="btn" data-act="log-workout">💪 Log workout</button><button type="button" class="btn" data-act="add-test">📏 Add test</button><button type="button" class="btn" data-act="add-game">📋 Log game</button></div></section>`;
}
const plDoors = () => `<div class="pl-doors">${PL_DOORS.map(([go, e, l, s]) => `<button type="button" class="pl-door" data-go="${go}"><span>${e}</span><b>${l}</b><small>${s}</small></button>`).join('')}</div>`;
if (window.APP_MODE !== 'hub') {
  document.documentElement.classList.add('mode-aos');
  const _h = RENDER.home; RENDER.home = (el) => {
    _h(el);
    hubSafe(() => { const hero = el.querySelector('.hero'); if (hero) hero.hidden = true; (el.querySelector('.widgets') || el.firstElementChild)?.insertAdjacentHTML('beforebegin', plCard() + plToday() + plDoors() + '<p class="pl-sec">More</p>'); });
  };
}
if (window.APP_MODE !== 'hub') { const _r = render; render = function () { _r(); hubSafe(() => h4ApplyTheme()); }; }
