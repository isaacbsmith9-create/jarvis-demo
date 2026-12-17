// ===== hub99: post-game logging through JARVIS + a TONIGHT card: time left before lights out vs the work still on the list =====
// log_game writes the same record the Training Center's "Add a game" sheet does (aos-games), with the same checks.
CM_MORE += ' · log_game{date YYYY-MM-DD, opp, level jv|varsity, result W|L, min, pts, fgm, fga, tpm, tpa, ftm, fta, reb, ast, stl, blk, tov: only the stats said, leave others out}';
const GM_K = ['min', 'pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'reb', 'ast', 'stl', 'blk', 'tov'];
hubSafe(() => { CM_ACT.log_game = { app: 'Basketball · Games', label: (a) => `Log game${a.opp ? ' vs ' + a.opp : ''}${a.result ? ` (${a.result})` : ''}: ${['pts', 'reb', 'ast'].filter((k) => a[k] != null && a[k] !== '').map((k) => `${a[k]} ${k}`).join(', ') || 'stats'}`,
  run: (a) => { const rec = { id: uid('g'), date: /^\d{4}-\d{2}-\d{2}$/.test(a.date || '') && a.date <= todayIso() ? a.date : todayIso(), opp: String(a.opp || '').slice(0, 40), result: ['W', 'L'].includes(String(a.result || '').toUpperCase()) ? String(a.result).toUpperCase() : '', from: 'jarvis' };
    if (a.level) rec.level = String(a.level).toLowerCase().includes('var') ? 'varsity' : 'jv';
    for (const k of GM_K) if (a[k] != null && a[k] !== '' && isFinite(+a[k])) rec[k] = Math.max(0, Math.round(+a[k]));
    for (const [m, x] of [['fgm', 'fga'], ['tpm', 'tpa'], ['ftm', 'fta']]) if (rec[m] != null && rec[x] != null && rec[m] > rec[x]) throw new Error('Makes can’t be more than attempts');
    if (rec.tpm != null && rec.fgm != null && rec.tpm > rec.fgm) throw new Error('3PM is part of FGM, so it can’t be higher');
    const G = doc('aos-games') || (cache['aos-games'] = { games: [] }); G.games = G.games || []; if (G.games.some((g) => g.date === rec.date && rec.opp && String(g.opp || '').toLowerCase() === rec.opp.toLowerCase())) throw new Error('That game is already logged: edit it in Games');
    G.games.push(rec); persist('aos-games'); return () => (doc('aos-games').games || []).some((g) => g.id === rec.id); } }; });
// TONIGHT: from now to lights out, what's on the calendar and what tasks are still due
function tn_data(t = todayIso()) { const n = nowM(), I = hubSafe(() => dpItems(t), []) || [], lo = I.find((x) => /lights out|bed ?time/i.test(x.title || '')), end = lo ? lo.st : hubSafe(() => dy_bed(t), 1350);
  const cal = I.filter((x) => x !== lo && x.end > n && x.st < end && x.type !== 'sleep' && !x.done).map((x) => ({ title: x.title, st: Math.max(n, x.st), m: Math.min(end, x.end) - Math.max(n, x.st), type: x.type })).filter((x) => x.m > 0);
  const words = (s) => String(s || '').toLowerCase().split(/\W+/).filter((w) => w.length > 3), onCal = (k) => cal.some((c) => { const W = words(k.title); return W.length && W.filter((w) => String(c.title || '').toLowerCase().includes(w)).length >= Math.min(2, W.length); });
  const tasks = (hubSafe(() => tkCore().tasks, []) || []).filter((k) => !k.done && k.due && k.due <= shiftIso(t, 1) && !onCal(k)).map((k) => ({ title: k.title, m: +k.est || 30, due: k.due }));
  const left = Math.max(0, end - n), need = cal.reduce((a, x) => a + x.m, 0) + tasks.reduce((a, x) => a + x.m, 0); return { n, end, left, need, cal, tasks, lo: !!lo }; }
function tn_card() { const D = tn_data(); if (D.left <= 0) return ''; const over = D.need - D.left, span = Math.max(30, D.end - D.n), x = (m) => ((m - D.n) / span * 100).toFixed(2), col = (t) => hubSafe(() => TI_C[tiDomOf(t)], null) || '#a78bfa';
  const ticks = []; for (let h = Math.ceil(D.n / 60) * 60; h < D.end; h += 60) ticks.push(h);
  const tile = (c, when, title, dur, cls = '') => `<div class="tn-tile ${cls}" style="--c:${c}"><small>${esc(when)}</small><b>${esc(title)}</b><em>${esc(dur)}</em></div>`;
  return `<section class="card tn"><div class="tn-head"><div><small>Tonight</small><div class="tn-k"><b>${dy_dur(D.left)}</b><span>until ${D.lo ? 'lights out' : 'bed'} · ${esc(dy_hm(D.end))}</span></div></div><span class="tn-pill ${over > 0 ? 'over' : 'ok'}">${D.need ? (over > 0 ? `${dy_dur(over)} over` : `${dy_dur(-over)} free`) : 'All clear'}</span></div>
    <div class="tn-strip">${D.cal.map((c) => `<i style="left:${x(c.st)}%;width:${(c.m / span * 100).toFixed(2)}%;--c:${col(c.type)}" title="${esc(c.title)}"></i>`).join('')}${ticks.map((h) => `<s style="left:${x(h)}%"><u>${esc(dy_hm(h).replace(':00', ''))}</u></s>`).join('')}</div>
    ${D.cal.length || D.tasks.length ? `<div class="tn-grid">${D.cal.map((c) => tile(col(c.type), dy_hm(c.st), c.title, dy_dur(c.m))).join('')}${D.tasks.map((k) => tile('#ffb15c', k.due < todayIso() ? 'Late · no time set' : k.due === todayIso() ? 'Due today · no time set' : 'Due tomorrow', k.title, '~' + dy_dur(k.m), 'task')).join('')}</div>` : '<p class="small dy-ok">Nothing else planned. Wind down.</p>'}</section>`; }
{ const _t = dy_timeline; dy_timeline = function (...a) { const h = _t(...a); return (a[0] || todayIso()) === todayIso() && nowM() >= 15 * 60 ? hubSafe(tn_card, '') + h : h; }; }
