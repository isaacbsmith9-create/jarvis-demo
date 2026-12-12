// ===================== Workout engine · Phase 4: weekly check-in with the Basketball Director =====================
// Last week (Mon–Sun) vs your targets, days trained, practice notes and ratings (day.post), and game lines (aos-games).
// Rule-based read: hit / short per type, and target suggestions you apply with a tap (never automatic).
// "Review with Basketball Director" sends the facts to that director's chat. "Done" marks the week reviewed
// (hub-wlib.reviews[mon]); the card then waits for the next week. The director also gets a JARVIS rule (directors3.js).
function wcWeek(mon) { const T = weT() || {}, W = hubSafe(() => tmWeek(mon), { by: {}, tot: 0, n: 0 }), BY = weBy(mon), days = Array.from({ length: 7 }, (_, i) => shiftIso(mon, i));
  const trained = days.filter((d) => (dayDoc(d)?.exercise || []).some((x) => !/practice|game/.test(x.type || ''))).length;
  const notes = days.flatMap((d) => Object.values(dayDoc(d)?.post || {}).map((p) => ({ d, ...p }))).filter((p) => p.note || p.rating);
  const games = (doc('aos-games')?.games || []).filter((g) => g.date >= mon && g.date <= shiftIso(mon, 6));
  const rows = Object.entries(T).filter(([, v]) => v > 0).map(([k, v]) => ({ k, v, got: BY[k] || 0, pct: Math.round((BY[k] || 0) / v * 100) }));
  return { mon, T, W, trained, notes, games, rows }; }
function wcSuggest(cur, prev) { const S = []; for (const r of cur.rows) { const p = prev.rows.find((x) => x.k === r.k);
    if (r.pct >= 110 && p && p.pct >= 110) S.push({ k: r.k, to: weN() ? r.v + 1 : Math.round(r.v * 1.15 / 5) * 5, why: `Beat it two weeks in a row (${p.pct}%, ${r.pct}%)` });
    else if (r.pct < 50 && p && p.pct < 50) S.push({ k: r.k, to: weN() ? Math.max(1, Math.round((r.got + p.got) / 2) + 1) : Math.max(15, Math.round((r.got + p.got) / 2 * 1.2 / 5) * 5), why: `Under half two weeks in a row: set a target you’ll actually hit, then build` }); }
  return S; }
function wcCard() { const T = weT(); if (!T) return ''; const mon = shiftIso(mondayOf(todayIso()), -7), D = wbDoc(); if (D.reviews?.[mon]) return '';
  const C = wcWeek(mon), P = wcWeek(shiftIso(mon, -7)); if (!C.W.tot && !C.notes.length) return ''; const S = D.targetsAt && D.targetsAt <= shiftIso(mon, -7) ? wcSuggest(C, P) : [], hit = C.rows.filter((r) => r.pct >= 100), short = C.rows.filter((r) => r.pct < 80);
  return `<section class="card wc-card"><div class="st-ch"><div><span class="mo-k">Weekly check-in</span><h3>Week of ${fmtD(mon)}</h3><small>${C.W.tot} min total incl. practice · ${C.W.n} sessions · trained ${C.trained} of 7 days</small></div><button type="button" class="btn sm ghost" data-wc="done:${mon}">Done</button></div>
    <div class="wc-grid">${C.rows.map((r) => `<div class="wc-t ${r.pct >= 100 ? 'ok' : r.pct >= 80 ? 'mid' : 'low'}"><span>${wbIc(r.k)} ${esc(wlLbl(r.k))}</span><b>${r.got}<small>/${r.v}</small></b><em>${r.pct}%</em></div>`).join('')}</div>
    <ul class="wc-pts">${hit.length ? `<li>✅ Hit: ${hit.map((r) => wlLbl(r.k)).join(', ')}</li>` : ''}${short.length ? `<li>⚠️ Short: ${short.map((r) => `${wlLbl(r.k)} (${weU(r.v - r.got)} short)`).join(', ')}</li>` : ''}${C.games.length ? `<li>🏀 ${C.games.map((g) => `${g.opp ? 'vs ' + esc(g.opp) + ': ' : ''}${g.pts ?? '?'} pts${g.rating ? `, rated ${g.rating}/10` : ''}`).join(' · ')}</li>` : ''}${C.notes.slice(-3).map((n) => `<li>📝 ${esc(n.title || 'Practice')} ${fmtD(n.d)}${n.rating ? ` (${n.rating}/5)` : ''}${n.note ? `: “${esc(n.note)}”` : ''}</li>`).join('')}</ul>
    ${S.length ? `<div class="wc-sug"><b>Suggested target changes</b>${S.map((s) => `<div class="wc-s"><span>${wbIc(s.k)} ${esc(wlLbl(s.k))}: ${T[s.k]} → <b>${weU(s.to)}</b><small>${esc(s.why)}</small></span><button type="button" class="btn sm" data-wc="apply:${s.k}:${s.to}">Apply</button></div>`).join('')}</div>` : ''}
    <div class="mo-acts" style="margin:12px 0 0"><button type="button" class="btn primary" data-wc="ask:${mon}">🏀 Review with Basketball Director</button><button type="button" class="btn" data-we="plan">⚡ Plan this week</button></div></section>`; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-wc]'); if (!b) return; const [k, a, v] = b.dataset.wc.split(':'), D = wbDoc();
  if (k === 'done') { D.reviews = { ...(D.reviews || {}), [a]: { at: Date.now() } }; wbSave(); toast('Week reviewed'); return refresh(); }
  if (k === 'apply') { D.targets = { ...(D.targets || {}), [a]: +v }; wbSave(); toast(`${wlLbl(a)} target → ${weU(+v)}`); return refresh(); }
  if (k === 'ask') { const C = wcWeek(a); const q = `Weekly training check-in for the week of ${a}. Targets vs logged (${weN() ? 'sessions' : 'minutes'}): ${C.rows.map((r) => `${wlLbl(r.k)} ${r.got}/${r.v}`).join(', ')}. Trained ${C.trained} of 7 days (${C.W.n} sessions, ${C.W.tot} min, practices not counted).${C.games.length ? ` Games: ${C.games.map((g) => `${g.opp || 'game'} ${g.pts ?? '?'} pts`).join('; ')}.` : ''}${C.notes.length ? ` My practice notes: ${C.notes.map((n) => n.note).filter(Boolean).join(' | ')}.` : ''} I'm a JV guard. Give me: 1) what went well, 2) the one thing to fix this week, 3) any target changes, 4) which drills to focus on in ball handling, finishing and shooting. Keep it short.`;
    D.reviews = { ...(D.reviews || {}), [a]: { at: Date.now(), asked: true } }; wbSave(); return hubSafe(() => Ecosystem.dir.ask('basketball', q)); } });
{ const _w = wbPage; wbPage = function () { const h = _w(), c = wcCard(); return c ? h.replace('<section class="card we-card">', c + '<section class="card we-card">') : h; }; }
// Today (Monday–Wednesday) gets a nudge in Right now while last week is unreviewed
{ const _n = nwList; nwList = function (...a) { const L = _n.apply(this, a) || []; hubSafe(() => { const wd = parseIso(todayIso()).getDay(), mon = shiftIso(mondayOf(todayIso()), -7); if (!weT() || wd < 1 || wd > 3 || wbDoc().reviews?.[mon] || nwDone('wc:' + mon)) return; const C = wcWeek(mon); if (!C.W.tot) return;
  L.push({ id: 'wc:' + mon, c: '#f08a3c', ic: '🏀', t: 'Weekly training check-in', s: `Last week: ${C.W.tot} min, ${C.rows.filter((r) => r.pct >= 100).length}/${C.rows.length} targets hit`, a: [['Open', 'wcopen'], ['Later', 'skip']] }); }); return L; };
  hubSafe(() => { if (window.Ecosystem?.now) Ecosystem.now.list = nwList; }); }
window.Ecosystem = { ...(window.Ecosystem || {}), checkin: { week: wcWeek } };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-nw="wcopen"]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); go('hub', 'workouts'); }, true);
