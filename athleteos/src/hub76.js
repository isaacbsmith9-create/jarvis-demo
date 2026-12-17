// ===== Morning brief: a 30-second read, built instantly from your own data (no AI call) =====
// Day type (game / practice / school / off), body rings, schedule with school 8:50–11:45 and the free block, 3 things,
// a plan for the big afternoon block sized to recovery, basketball, school, fuel, coach's note and real watch-outs.
// School hours live in doc hub-school2 { start, end, days }.
const mbSchool = () => doc('hub-school2') || (cache['hub-school2'] = { v: 1, start: '08:50', end: '11:45', days: [1, 2, 3, 4, 5] });
const mbM = (s) => { if (!s) return null; const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
const mbClock = (m) => hubSafe(() => tdClock(m), `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`);
function mbDay(t = todayIso()) {
  const dow = parseIso(t).getDay(), S = mbSchool(), school = S.days.includes(dow) ? [mbM(S.start), mbM(S.end)] : null;
  const ev = (hubSafe(() => itemsOn(t), []) || []).filter((x) => x.type !== 'routine').map((x) => ({ ...x, st: mbM(x.time), en: x.time ? mbM(x.time) + (x.mins || 60) : null }));
  const game = ev.find((x) => x.type === 'game' && !/sit varsity/i.test(x.title || '')) || ev.find((x) => x.type === 'game'), practice = ev.find((x) => x.type === 'practice');
  const R = hubSafe(() => hpReady(t), null), band = R == null ? null : R >= 67 ? 'green' : R >= 34 ? 'yellow' : 'red';
  const type = game ? 'game' : practice ? 'practice' : school ? 'school' : 'off';
  const firstAfter = ev.filter((x) => x.st != null && (!school || x.st >= school[1])).sort((a, b) => a.st - b.st)[0];
  const block = school ? [school[1], firstAfter ? firstAfter.st : 17 * 60] : null;
  return { t, dow, school, ev, game, practice, R, band, type, block }; }
function mbPlanBlock(D) { if (!D.block || D.block[1] - D.block[0] < 45) return []; const [a, b] = D.block, P = [], due = hubSafe(() => tkAll().filter((x) => !x.done && x.due && x.due <= shiftIso(D.t, 1)), []) || [];
  P.push([a + 15, 'Lunch', D.type === 'game' ? 'carbs + lean protein' : 'real meal: protein + carbs']);
  if (D.type === 'game') { const tip = D.game?.st; if (tip) { P.push([Math.max(a + 45, tip - 210), 'Pregame meal', 'low fat, easy to digest']); P.push([tip - 150, 'Feet up 20 min', 'film or rest, no extra shots']); } if (due.length) P.push([a + 45, `Homework (${due.length} due)`, due.slice(0, 2).map((x) => x.title || x.t).join(', ')]); return P.sort((x, y) => x[0] - y[0]).filter((x) => x[0] < b); }
  if (due.length) P.push([a + 45, `Homework (${due.length} due)`, due.slice(0, 2).map((x) => x.title || x.t).join(', ')]);
  const s = due.length ? a + 105 : a + 45, sess = D.band === 'red' ? ['IQ Lab 15 min + mobility', 'red recovery: no hard shooting'] : D.band === 'yellow' ? ['Form + spot shooting, 100 makes', 'IQ Lab 10 reps after'] : D.type === 'practice' ? ['Shooting: 150 makes before practice', 'game-speed, then free throws'] : ['Big session: 250 makes + handles', 'or a lift if it’s a lift day'];
  if (s + 40 <= b) P.push([s, sess[0], sess[1]]); if (D.type === 'practice' && b - 45 > s + 40) P.push([b - 45, 'Snack + water, get ready', 'banana / granola, 16 oz water']); return P.sort((x, y) => x[0] - y[0]); }
function mbWatch(D) { const W = [], t = D.t, ri = hubSafe(() => recoveryInputs(t), {}) || {}, L = hubSafe(() => loadStats(t), null);
  const short = [1, 2, 3].map((i) => hubSafe(() => rb_slOf(shiftIso(t, -i + 1)), null)).filter((x) => x != null && x < 8).length; if (short >= 2) W.push('Sleep debt building: 2+ short nights. Protect tonight’s bedtime.');
  if (L?.acwr != null && L.acwr > 1.3) W.push(`Training load ratio ${L.acwr.toFixed(2)}: higher than usual, keep extra work light.`);
  if ((ri.sore ?? 0) >= 4) W.push(`Soreness ${ri.sore}/5: extra warm-up, skip max jumps.`);
  const tm = mbDay(shiftIso(t, 1)); if (D.type === 'game' && tm.type === 'game') W.push('Back-to-back games: hydrate tonight and get to bed early.'); else if (tm.type === 'game') W.push(`Game tomorrow${tm.game?.title ? ': ' + tm.game.title.replace(/^JV game:\s*/i, '') : ''}: carb dinner, early bed.`);
  return W; }
function mbHead(D) { const opp = D.game ? (D.game.title || '').replace(/^JV game:\s*/i, '').replace(/^JV \+ sit varsity:\s*/i, '') : '', c = D.band === 'green' ? '🟢' : D.band === 'yellow' ? '🟡' : D.band === 'red' ? '🔴' : '';
  const kind = D.type === 'game' ? `Game day: ${opp}${D.game.st ? ' ' + mbClock(D.game.st) : ''}` : D.type === 'practice' ? (D.school ? 'School + practice' : 'Practice day') : D.type === 'school' ? 'School day' : 'Off day';
  const rec = D.R == null ? 'Check in for recovery' : `Recovery ${D.R}% ${c}`, tip = D.band === 'green' ? 'ready to push' : D.band === 'yellow' ? 'train, but control the hard stuff' : D.band === 'red' ? 'keep it light today' : '';
  return { kind, rec, tip }; }
SUBS.hub.push(['mbrief', 'Morning brief']); H3_I.mbrief = APIC.today;
HUB.mbrief = (el) => { const D = mbDay(), H = mbHead(D), t = D.t, P = mbPlanBlock(D), W = mbWatch(D), Wk = hubSafe(() => shWeek(t), { makes: 0 }), goal = hubSafe(() => shDoc().goal, 1000) || 1000, left = Math.max(0, goal - (Wk.makes || 0)), daysLeft = 7 - ((D.dow + 6) % 7);
  const due = hubSafe(() => tkAll().filter((x) => !x.done && x.due && x.due <= shiftIso(t, 1)), []) || [], soon = hubSafe(() => tkAll().filter((x) => !x.done && x.due && x.due > shiftIso(t, 1) && x.due <= shiftIso(t, 7) && /test|quiz|exam/i.test(x.title || x.t || '')), []) || [];
  const G = hubSafe(() => targets(t), null), rec = ((doc('aos-directors') || {}).recs || []).find((r) => r.status === 'new'), last = rfDoc().days[shiftIso(t, -1)];
  const rows = [...(D.school ? [[D.school[0], D.school[1], 'School', 'school']] : []), ...(D.block && D.block[1] - D.block[0] >= 45 ? [[D.block[0], D.block[1], 'Free block', 'free']] : []), ...D.ev.filter((x) => x.st != null).map((x) => [x.st, x.en, x.title, x.type])].sort((a, b) => a[0] - b[0]);
  const lv = D.game?.st ? D.game.st - 45 - (hubSafe(() => gdyDoc().travel, 20) || 20) : null;
  el.innerHTML = `<section class="mb-hero mb-${D.type}"><small>${esc(fmtDL(t))}</small><h1>${esc(H.kind)}</h1><p><b>${esc(H.rec)}</b>${H.tip ? ` · ${esc(H.tip)}` : ''}</p>${D.R == null ? '<button type="button" class="btn sm" data-act="checkin">20-second check-in</button>' : ''}</section>
  ${hubSafe(() => rb_rgTrio(t, 84), '')}
  <section class="card"><h3>Today</h3>${rows.map(([a, b, l, k]) => `<div class="mb-r mb-${k}"><span>${mbClock(a)}${b ? '–' + mbClock(b) : ''}</span><b>${esc(l)}</b></div>`).join('') || '<p class="small muted">Nothing scheduled.</p>'}${lv != null ? `<p class="small"><b>Leave by ${esc(mbClock(lv))}</b> · <button type="button" class="linkish" data-h3go="gameday">Game Day</button></p>` : ''}</section>
  ${thrCard(t)}
  ${P.length ? `<section class="card mb-blk"><h3>Your ${mbClock(D.block[0])}–${mbClock(D.block[1])} block</h3>${P.map(([m, a, s]) => `<div class="mb-r"><span>${mbClock(m)}</span><b>${esc(a)}</b><small>${esc(s || '')}</small></div>`).join('')}</section>` : ''}
  <div class="mb-two"><section class="card"><h3>Basketball</h3><p class="small"><b>${(Wk.makes || 0).toLocaleString()}</b> / ${goal.toLocaleString()} makes this week${left ? ` · <b>${Math.ceil(left / daysLeft)}</b>/day to finish` : ' · goal hit'}</p><p class="small">IQ: 10 reps today <button type="button" class="linkish" data-h3go="iqhub">IQ Lab</button></p>${D.type === 'game' ? '<p class="small">Game keys + warm-up in <button type="button" class="linkish" data-h3go="gameday">Game Day</button></p>' : ''}</section>
    <section class="card"><h3>School</h3>${due.length ? due.slice(0, 4).map((x) => `<p class="small">• ${esc(x.title || x.t)}${x.due < t ? ' <span class="dn">late</span>' : x.due === t ? ' · today' : ' · tomorrow'}</p>`).join('') : '<p class="small muted">Nothing due today or tomorrow.</p>'}${soon.length ? `<p class="small"><b>Tests this week:</b> ${soon.map((x) => esc(x.title || x.t)).join(', ')}</p>` : ''}</section>
    <section class="card"><h3>Fuel</h3><p class="small">${G ? `<b>${G.calories?.toLocaleString()}</b> kcal · <b>${G.protein} g</b> protein${G.water ? ` · <b>${G.water} oz</b> water` : ''}` : 'Targets in Macro Lens'}</p>${D.type === 'game' && D.game?.st ? `<p class="small">Pregame meal by <b>${esc(mbClock(D.game.st - 210))}</b> · snack + water by <b>${esc(mbClock(D.game.st - 75))}</b></p>` : D.type === 'practice' ? '<p class="small">Snack + 16 oz water 45–60 min before practice.</p>' : ''}</section>
    <section class="card"><h3>Coach’s note</h3>${rec ? `<p class="small"><b>${esc(rec.director || 'Director')}:</b> ${esc(rec.title || '')}</p>` : ''}${last?.change ? `<p class="small">Last night you said: <i>${esc(last.change)}</i></p>` : last?.learn ? `<p class="small">Yesterday’s lesson: <i>${esc(last.learn)}</i></p>` : ''}${!rec && !last ? '<p class="small muted">Do tonight’s check-in and this fills in tomorrow.</p>' : ''}</section></div>
  ${W.length ? `<section class="card mb-watch"><h3>Watch-outs</h3>${W.map((w) => `<p class="small">⚠︎ ${esc(w)}</p>`).join('')}</section>` : ''}
  <details class="card"><summary class="small">School hours</summary><div class="lg-r" style="margin-top:8px"><label class="small">Start <input type="time" id="mb-s" value="${esc(mbSchool().start)}"></label><label class="small">End <input type="time" id="mb-e" value="${esc(mbSchool().end)}"></label><button type="button" class="btn sm" id="mb-go">Save</button></div></details>`;
  el.querySelector('#mb-go').onclick = () => { const S = mbSchool(); S.start = el.querySelector('#mb-s').value || S.start; S.end = el.querySelector('#mb-e').value || S.end; persist('hub-school2'); toast('School hours saved'); refresh(); }; };

// Home: compact brief until noon
{ const _h = HUB.home; HUB.home = (el) => { _h(el); hubSafe(() => { if (nowM() >= 12 * 60) return; const D = mbDay(), H = mbHead(D), P = mbPlanBlock(D);
  el.querySelector('.aph-h')?.insertAdjacentHTML('afterend', `<button type="button" class="mb-mini mb-${D.type}" data-h3go="mbrief"><small>Morning brief</small><b>${esc(H.kind)}</b><span>${esc(H.rec)}${D.school ? ` · school ${mbClock(D.school[0])}–${mbClock(D.school[1])}` : ''}${P[0] ? ` · then ${esc(P.find((x) => !/Lunch/.test(x[1]))?.[1] || P[0][1])}` : ''}</span><em>Open →</em></button>`); }); }; }
// JARVIS tab + voice "brief me" reads this
hubSafe(() => { const J = HubApps.get('jarvis'); J.pages.unshift('mbrief'); J.tabs.splice(1, 0, 'mbrief'); HAPP_LBL.mbrief = 'Morning'; HAPP_LBL.jbrief = 'AI brief'; hubSyncApps(); });
vjBrief = function () { const D = mbDay(), H = mbHead(D), P = mbPlanBlock(D), T = thrDay(D.t), W = mbWatch(D);
  return { reply: `${H.kind}. ${H.rec}${H.tip ? ', ' + H.tip : ''}. ${D.school ? `School ${mbClock(D.school[0])} to ${mbClock(D.school[1])}. ` : ''}${P.length ? 'After school: ' + P.map((x) => `${x[1]} at ${mbClock(x[0])}`).join(', ') + '. ' : ''}${T.length ? 'Your 3 things: ' + T.map((x) => x.t).join(', ') + '. ' : 'Pick your 3 things. '}${W[0] || ''}`, nav: 'mbrief' }; };
