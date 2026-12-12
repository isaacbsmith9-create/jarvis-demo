// ===================== Hub: Season Tracker =====================
// Hub → Season tab (direct link "#season"). Schedule from the calendar (aos-plan: type game, "sitting"/"varsity only"
// titles, and "Scout …" film events) for the next 45 days and the last 30; box scores in "aos-games" (same records as
// Athlete OS → Hoops → Games, plus level 'jv'|'var'|'scrim', us/them score, potAst, review {worked, fix, effort});
// season averages + splits + last-5 points; scouting notes per opponent in doc "hub-scout" { teams: { key: {name, notes,
// players, sets, at} } }. Hub Today: game-day card (today/tomorrow: opponent, scouting notes, your focus from the last
// review) and a "log your box score / 3-question review" prompt after a game.
SUBS.hub.splice(2, 0, ['season', 'Season']);
const SN_LV = [['jv', 'JV'], ['var', 'Varsity'], ['scrim', 'Scrimmage']];
const snScout = () => doc('hub-scout') || (cache['hub-scout'] = { v: 1, teams: {} });
const snKey = (n) => ccNormT(n).split(' ')[0] || 'x';
function snOpp(title) { const m = String(title || '').match(/(?:\bvs\.?|\bat|@|\bscout(?:ing)?)\s+(.+?)(?:\s*\(|\s*·|\s*-\s|$)/i); return m ? m[1].trim() : null; }
function snSched(from = shiftIso(todayIso(), -30), to = shiftIso(todayIso(), 45)) {
  const out = [];
  for (let d = from; d <= to; d = shiftIso(d, 1)) for (const x of hubSafe(() => itemsOn(d), []) || []) {
    const t = x.title || '', sit = WP_SIT.test(t), scout = /\bscout/i.test(t), game = x.type === 'game' || (sit && /\bvs\.?|\bat\b|@/i.test(t));
    if (!game && !scout) continue;
    const opp = snOpp(t) || (/scrimmage/i.test(t) ? 'Scrimmage' : t), home = /\bvs\.?\s/i.test(t) ? 'home' : /\bat\s|@/i.test(t) ? 'away' : '';
    out.push({ date: d, time: x.time || null, title: t, opp, home, kind: scout ? 'scout' : sit && !/\bJV\b/.test(t) ? 'sit' : /\bJV\b/.test(t) && /sit/i.test(t) ? 'jv+sit' : /scrim/i.test(t) ? 'scrim' : 'game', key: snKey(opp) });
  }
  return out;
}
const snGames = () => [...(doc('aos-games')?.games || [])].sort((a, b) => a.date.localeCompare(b.date));
const snFind = (date, opp) => snGames().find((g) => g.date === date || (opp && g.date >= shiftIso(date, -1) && g.date <= shiftIso(date, 1) && snKey(g.opp) === snKey(opp)));
function snTeam(key) { const T = snScout().teams || {}; if (T[key]) return T[key]; return Object.entries(T).find(([k]) => k.startsWith(key) || key.startsWith(k))?.[1] || null; }
const snReal = () => snGames().filter((g) => g.level !== 'scrim' && !/scrimmage/i.test(g.opp || ''));
function snStats(list = snReal()) {
  const G = list.filter((g) => g.pts != null), n = G.length, tot = (k) => list.reduce((s, g) => s + (Number(g[k]) || 0), 0), has = (k) => list.some((g) => g[k] != null);
  const avg = (k) => (has(k) ? r1(tot(k) / list.filter((g) => g[k] != null).length) : null), pct = (m, a) => (tot(a) ? Math.round((tot(m) / tot(a)) * 100) : null);
  const w = list.filter((g) => g.result === 'W').length, l = list.filter((g) => g.result === 'L').length;
  return { n: list.length, w, l, ppg: avg('pts'), ast: avg('ast'), pot: avg('potAst'), reb: avg('reb'), stl: avg('stl'), tov: avg('tov'), fg: pct('fgm', 'fga'), tp: pct('tpm', 'tpa'), ft: pct('ftm', 'fta'), fgT: `${tot('fgm')}/${tot('fga')}`, tpT: `${tot('tpm')}/${tot('tpa')}`, ftT: `${tot('ftm')}/${tot('fta')}`, high: n ? Math.max(...G.map((g) => g.pts)) : null };
}
const snLbl = (k) => ({ jv: 'JV', var: 'Varsity', scrim: 'Scrimmage' })[k] || '';
const snWhen = (s) => `${ccDayLbl(s.date)}${s.time ? ' · ' + fmtClock(s.time) : ''}`;
function snNext() { const t = todayIso(), n = nowM(); return snSched(t, shiftIso(t, 45)).filter((s) => s.date > t || !s.time || ccMin(s.time) + 150 > n); }
// ---------- views ----------
function snStatsHtml() {
  const L = snReal(), S = snStats(L), last5 = L.filter((g) => g.pts != null).slice(-5), mx = Math.max(10, ...last5.map((g) => g.pts));
  if (!L.length) return `<section class="card"><h3>📊 Season stats</h3><p class="small muted">No games logged yet (scrimmages don’t count). Tap “Log a game” after your next one.</p></section>`;
  const lv = SN_LV.map(([k, l]) => [l, snStats(L.filter((g) => (g.level || (/scrim/i.test(g.opp || '') ? 'scrim' : '')) === k))]).filter(([, s]) => s.n);
  return `<section class="card sn-stats"><div class="row" style="justify-content:space-between"><h3>📊 Season stats</h3><span class="tag">${S.n} game${S.n > 1 ? 's' : ''}${S.w + S.l ? ` · ${S.w}-${S.l}` : ''}</span></div>
    <div class="sn-kpis">${[['PPG', S.ppg], ['FG%', S.fg != null ? S.fg + '%' : null, S.fgT], ['3P%', S.tp != null ? S.tp + '%' : null, S.tpT], ['FT%', S.ft != null ? S.ft + '%' : null, S.ftT], ['AST', S.ast, S.pot != null ? `+${S.pot} should-be` : ''], ['REB', S.reb], ['STL', S.stl], ['TOV', S.tov]].map(([l, v, s]) => `<div><small>${l}</small><b>${v ?? '—'}</b>${s && v != null ? `<span>${esc(s)}</span>` : ''}</div>`).join('')}</div>
    ${last5.length >= 2 ? `<h4 class="cc-h">Last ${last5.length} · points</h4><div class="sn-bars">${last5.map((g) => `<div><i style="height:${Math.max(6, (g.pts / mx) * 100)}%"></i><b>${g.pts}</b><small>${esc((g.opp || '').split(' ')[0].slice(0, 9))}</small></div>`).join('')}</div>` : ''}
    ${lv.length > 1 ? `<p class="small muted" style="margin:8px 0 0">${lv.map(([l, s]) => `${l}: ${s.ppg ?? '—'} ppg${s.tp != null ? `, ${s.tp}% 3P` : ''}`).join(' · ')}</p>` : ''}
    ${S.high != null ? `<p class="tiny muted" style="margin:6px 0 0">Season high: ${S.high} pts</p>` : ''}</section>`;
}
function snSchedHtml() {
  const N = snNext().slice(0, 8);
  return `<section class="card"><div class="row" style="justify-content:space-between"><h3>🗓 Up next</h3><button type="button" class="btn sm primary" data-sn="log">＋ Log a game</button></div>
    ${N.length ? `<ul class="sn-list">${N.map((s) => { const sc = snTeam(s.key); return `<li class="sn-${s.kind}"><div class="cc-rm"><b>${s.kind === 'scout' ? 'Scout ' : s.home === 'away' ? '@ ' : 'vs '}${esc(s.opp)}</b><small>${snWhen(s)} · ${s.kind === 'jv+sit' ? 'JV, then sit varsity' : s.kind === 'sit' ? 'Sit varsity' : s.kind === 'scout' ? 'Scouting trip' : s.kind === 'scrim' ? 'Scrimmage' : 'Game'}${sc ? ' · 📝 notes' : ''}</small></div><button type="button" class="btn sm" data-snscout="${esc(s.key)}" data-name="${esc(s.opp)}">${sc ? 'Scout notes' : '＋ Scout'}</button></li>`; }).join('')}</ul>`
      : '<p class="small muted">No games on your calendar in the next 6 weeks. Add them in Week or Brain dump.</p>'}</section>`;
}
function snLogHtml() {
  const L = [...snGames()].reverse(); if (!L.length) return '';
  return `<section class="card"><h3>📋 Game log</h3><ul class="sn-list">${L.map((g) => `<li><div class="cc-rm"><b>${fmtD(g.date)} · ${esc(g.opp || 'Game')}${g.result ? ` <span class="sn-res ${g.result}">${g.result}${g.us != null && g.them != null ? ` ${g.us}-${g.them}` : ''}</span>` : ''}</b>
    <small>${[snLbl(g.level), g.pts != null && `${g.pts} pts`, g.fga != null && `${g.fgm}/${g.fga} FG`, g.tpa != null && `${g.tpm}/${g.tpa} 3P`, g.ast != null && `${g.ast} ast${g.potAst ? ` (+${g.potAst})` : ''}`, g.reb != null && `${g.reb} reb`, g.tov != null && `${g.tov} tov`].filter(Boolean).join(' · ')}</small>
    ${g.review ? `<small class="sn-rv">✅ ${esc(g.review.worked || '')}${g.review.fix ? ` · 🔧 ${esc(g.review.fix)}` : ''}${g.review.effort ? ` · effort ${g.review.effort}/10` : ''}</small>` : ''}</div>
    <div class="sn-acts"><button type="button" class="btn sm" data-sn="edit" data-id="${g.id}">Edit</button>${g.review ? '' : `<button type="button" class="btn sm primary" data-sn="review" data-id="${g.id}">Review</button>`}</div></li>`).join('')}</ul></section>`;
}
HUB.season = (el) => {
  const S = snStats(), N = snNext()[0];
  el.innerHTML = `<section class="hub-head"><h1>Season</h1><p class="hub-sum">${S.n ? `${S.n} game${S.n > 1 ? 's' : ''} logged${S.ppg != null ? ` · ${S.ppg} ppg` : ''}${S.tp != null ? ` · ${S.tp}% from 3` : ''}.` : 'Your games, stats and scouting in one place.'}${N ? ` Next: ${N.kind === 'scout' ? 'scout' : N.home === 'away' ? '@' : 'vs'} ${esc(N.opp)}, ${snWhen(N)}.` : ''}</p></section>${snSchedHtml()}${snStatsHtml()}${snLogHtml()}`;
};
// ---------- sheets ----------
function snLogSheet(g, pre = {}) {
  const v = (k) => g?.[k] ?? pre[k] ?? '', num = (k, l) => `<label>${l}<input type="number" min="0" max="200" inputmode="numeric" data-sng="${k}" value="${v(k)}"></label>`;
  openSheet(g ? 'Edit game' : 'Log a game', `<div class="fields">
    <label>Date<input type="date" id="sn-date" value="${v('date') || todayIso()}" max="${todayIso()}"></label><label>Opponent<input id="sn-opp" maxlength="40" value="${esc(v('opp'))}"></label>
    <label>Level<select id="sn-lv">${SN_LV.map(([k, l]) => `<option value="${k}"${(v('level') || 'jv') === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <label>Result<select id="sn-res"><option value="">—</option>${['W', 'L'].map((x) => `<option${v('result') === x ? ' selected' : ''}>${x}</option>`).join('')}</select></label>
    ${num('us', 'Our score')}${num('them', 'Their score')}${num('min', 'Minutes')}${num('pts', 'Points')}${num('fgm', 'FG made')}${num('fga', 'FG att')}${num('tpm', '3P made')}${num('tpa', '3P att')}${num('ftm', 'FT made')}${num('fta', 'FT att')}${num('reb', 'Rebounds')}${num('ast', 'Assists')}${num('potAst', 'Should-be assists (teammate missed)')}${num('stl', 'Steals')}${num('tov', 'Turnovers')}
    <label class="full">Notes<input id="sn-notes" maxlength="200" value="${esc(v('notes'))}"></label></div>
    <p class="muted tiny">Leave blank anything you didn’t track. Blank means not recorded, not zero.</p>
    <div class="row"><button type="button" class="btn primary" id="sn-save" style="flex:1">Save game</button></div>`, (d) => {
    $('#sn-save', d).addEventListener('click', () => {
      const rec = { ...(g || {}), id: g?.id || uid('g'), date: $('#sn-date', d).value || todayIso(), opp: $('#sn-opp', d).value.trim().slice(0, 40), level: $('#sn-lv', d).value, result: $('#sn-res', d).value, notes: $('#sn-notes', d).value.trim() };
      for (const el of d.querySelectorAll('[data-sng]')) { const k = el.dataset.sng; if (el.value === '') delete rec[k]; else rec[k] = Math.round(Number(el.value)); }
      for (const [m, a] of [['fgm', 'fga'], ['tpm', 'tpa'], ['ftm', 'fta']]) if (rec[m] != null && rec[a] != null && rec[m] > rec[a]) return toast('Makes can’t be more than attempts');
      if (rec.result === '' && rec.us != null && rec.them != null && rec.us !== rec.them) rec.result = rec.us > rec.them ? 'W' : 'L';
      const D = doc('aos-games') || (cache['aos-games'] = { games: [] }), prevBest = Math.max(-1, ...(D.games || []).filter((x) => x.id !== rec.id).map((x) => x.pts ?? -1));
      D.games = [...(D.games || []).filter((x) => x.id !== rec.id), rec]; persist('aos-games');
      closeSheet(); toast(!g && rec.pts != null && prevBest >= 0 && rec.pts > prevBest ? `Season high: ${rec.pts} pts 🔥` : 'Game saved');
      if (!g && !rec.review) setTimeout(() => snReviewSheet(rec.id), 350); else refresh();
    });
  });
}
function snReviewSheet(id) {
  const g = snGames().find((x) => x.id === id); if (!g) return;
  openSheet(`Review: ${g.opp || 'game'}`, `<p class="small muted" style="margin:0 0 10px">3 quick questions while it’s fresh.</p><div class="fields">
    <label class="full">What worked?<input id="sn-w" maxlength="120" placeholder="e.g. Attacked closeouts, hit 3 threes" value="${esc(g.review?.worked || '')}"></label>
    <label class="full">What do I fix next game?<input id="sn-f" maxlength="120" placeholder="e.g. Talk more on defense, no lazy passes" value="${esc(g.review?.fix || '')}"></label>
    <label class="full">Effort (1–10)<input id="sn-e" type="number" min="1" max="10" inputmode="numeric" value="${g.review?.effort ?? ''}"></label></div>
    <div class="row"><button type="button" class="btn primary" id="sn-rs" style="flex:1">Save review</button></div>`, (d) => {
    $('#sn-rs', d).addEventListener('click', () => {
      const e = Number($('#sn-e', d).value); g.review = { worked: $('#sn-w', d).value.trim(), fix: $('#sn-f', d).value.trim(), effort: e >= 1 && e <= 10 ? Math.round(e) : null, at: Date.now() };
      const D = doc('aos-games'); D.games = D.games.map((x) => (x.id === g.id ? g : x)); persist('aos-games'); closeSheet(); toast('Review saved. Your fix shows up before the next game.'); refresh();
    });
  });
}
function snScoutSheet(key, name) {
  const T = snScout(), cur = snTeam(key) || { name };
  openSheet(`Scout: ${name}`, `<div class="fields">
    <label class="full">Players to watch<textarea id="sc-p" rows="3" maxlength="400" placeholder="#3 lefty, drives right · #12 big, slow to close out">${esc(cur.players || '')}</textarea></label>
    <label class="full">Their sets / press / defense<textarea id="sc-s" rows="3" maxlength="400" placeholder="2-3 zone, full-court press after makes">${esc(cur.sets || '')}</textarea></label>
    <label class="full">Our game plan / notes<textarea id="sc-n" rows="3" maxlength="400" placeholder="Push pace, attack the zone gaps">${esc(cur.notes || '')}</textarea></label></div>
    <div class="row"><button type="button" class="btn primary" id="sc-save" style="flex:1">Save notes</button></div>`, (d) => {
    $('#sc-save', d).addEventListener('click', () => { T.teams = { ...(T.teams || {}), [key]: { name, players: $('#sc-p', d).value.trim(), sets: $('#sc-s', d).value.trim(), notes: $('#sc-n', d).value.trim(), at: Date.now() } }; persist('hub-scout'); closeSheet(); toast(`Scouting notes saved for ${name}`); refresh(); });
  });
}
// ---------- Hub Today: game day + after the game ----------
function snTodayCard() {
  const t = todayIso(), tm = shiftIso(t, 1), n = nowM(), S = snSched(t, tm).filter((s) => s.kind !== 'scout');
  const past = snSched(shiftIso(t, -2), t).filter((s) => s.kind !== 'scout' && s.kind !== 'sit' && (s.date < t || (s.time && ccMin(s.time) + 120 <= n)) && !snFind(s.date, s.opp)).pop();
  const unrev = snGames().filter((g) => !g.review && g.date >= shiftIso(t, -3)).pop();
  const up = S.find((s) => s.date === t && (!s.time || ccMin(s.time) + 120 > n)) || S.find((s) => s.date === tm);
  if (!up && !past && !unrev) return '';
  const lastFix = [...snGames()].reverse().find((g) => g.review?.fix)?.review.fix, sc = up && snTeam(up.key);
  return `<section class="card sn-today"><h3>🏀 ${up ? (up.date === t ? 'Game day' : 'Game tomorrow') : 'After the game'}</h3>
    ${up ? `<p class="sn-big">${up.home === 'away' ? '@' : 'vs'} ${esc(up.opp)} <small>${snWhen(up)}${up.kind === 'jv+sit' ? ' · JV, then sit varsity' : up.kind === 'sit' ? ' · sitting varsity' : ''}</small></p>
      ${sc ? `<ul class="sn-sc">${[['👀', sc.players], ['🧩', sc.sets], ['🎯', sc.notes]].filter(([, v]) => v).map(([i, v]) => `<li>${i} ${esc(v)}</li>`).join('')}</ul>` : `<p class="small muted" style="margin:4px 0">No scouting notes yet.</p>`}
      ${lastFix ? `<p class="small" style="margin:6px 0 0">🔧 Your focus from last game: <b>${esc(lastFix)}</b></p>` : ''}
      <div class="row" style="gap:8px;margin-top:8px"><button type="button" class="btn sm" data-snscout="${esc(up.key)}" data-name="${esc(up.opp)}">${sc ? 'Edit scout notes' : '＋ Scout notes'}</button></div>` : ''}
    ${past ? `<div class="rb-row" style="margin-top:8px"><span class="small">📋 Log your box score: <b>${esc(past.opp)}</b> (${ccDayLbl(past.date)})</span><button type="button" class="btn sm primary" data-sn="logfor" data-date="${past.date}" data-opp="${esc(past.opp)}" data-lv="${past.kind === 'scrim' ? 'scrim' : 'jv'}">Log it</button></div>` : ''}
    ${!past && unrev ? `<div class="rb-row" style="margin-top:8px"><span class="small">🧠 3-question review: <b>${esc(unrev.opp || 'last game')}</b></span><button type="button" class="btn sm primary" data-sn="review" data-id="${unrev.id}">Review</button></div>` : ''}</section>`;
}
// ---------- wiring ----------
{ const _t = HUB.today; HUB.today = (el) => { _t(el); hubSafe(() => { const c = snTodayCard(); if (c) (el.querySelector('.hsc-bar') || el.querySelector('.hub-head'))?.insertAdjacentHTML('afterend', c); }); }; }
{ const _bf = briefFor; briefFor = function (date) { const B = _bf(date); try { const s = snSched(date, date).find((x) => x.kind !== 'scout'); if (s) { const fix = [...snGames()].reverse().find((g) => g.review?.fix)?.review.fix; B.lines.splice(1, 0, `🏀 ${s.home === 'away' ? '@' : 'vs'} ${s.opp}${s.time ? ' ' + fmtClock(s.time) : ''}${fix ? ` · focus: ${fix}` : ''}`); B.text = B.lines.join('\n'); } } catch {} return B; }; window.Ecosystem = { ...(window.Ecosystem || {}), brief: briefFor }; }
document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-snscout]'); if (s) return snScoutSheet(s.dataset.snscout, s.dataset.name);
  const b = e.target.closest('[data-sn]'); if (!b) return; const k = b.dataset.sn;
  if (k === 'log') return snLogSheet(null);
  if (k === 'logfor') return snLogSheet(null, { date: b.dataset.date, opp: b.dataset.opp, level: b.dataset.lv });
  if (k === 'edit') return snLogSheet(snGames().find((g) => g.id === b.dataset.id));
  if (k === 'review') return snReviewSheet(b.dataset.id);
});
RC_SC.season = ['🏀', 'Season', () => go('hub', 'season')];
AP_LIST.unshift({ id: 'season', hash: 'season', href: '#hub-season', emoji: '🏆', short: 'Season' });
EV_APPS.season = EV_APPS.season || { name: 'Season', color: '#ef4444', href: null };
{ const _l = apLive; apLive = function () { const m = _l(), S = snStats(); m.season = { id: 'season', big: S.ppg ?? '—', unit: 'ppg', line: S.n ? `${S.n} games` : '' }; return m; }; }
window.Ecosystem = { ...(window.Ecosystem || {}), season: { sched: snSched, stats: snStats, games: snGames } };
