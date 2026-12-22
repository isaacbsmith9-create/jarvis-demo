// ===================== Game Day Mode · Smarter morning · Clean Today =====================
// Game day: when the calendar has a game today, Today opens with a game card: countdown to tip, a pregame timeline counted
// back from tip (meal 3.5 h, rest, snack + water, visualization, arrive, warm-up — tap to check, saved in day-<date>.gd), the
// Pregame routine if you have one, then after the game a stat line + rating + one lesson saved to Athlete OS games
// (aos-games, same fields as Athlete OS: min pts fgm fga tpm tpa ftm fta reb ast stl blk tov), so season stats use it.
// Morning: the morning routine card gets a one-glance strip (readiness or "log sleep", first thing today, what's due, game).
// Clean Today: the essentials stay on top; every other card folds into "More for today" (open state remembered).
const GD_STEPS = [['meal', 210, '🍝', 'Pregame meal', 'Carbs + lean protein, low fat'], ['rest', 150, '🛋️', 'Feet up 20 min', 'Rest, no extra shots'], ['snack', 75, '🍌', 'Snack + 16 oz water', 'Banana, granola bar'], ['vis', 60, '🧠', 'Visualize 5 min', 'First 3 possessions'], ['arrive', 45, '🚗', 'Arrive + get dressed', ''], ['warm', 20, '🔥', 'Warm-up', 'Dynamic, then form shots']];
const GD_STATS = [['pts', 'PTS'], ['fgm', 'FGM'], ['fga', 'FGA'], ['tpm', '3PM'], ['tpa', '3PA'], ['ftm', 'FTM'], ['fta', 'FTA'], ['reb', 'REB'], ['ast', 'AST'], ['tov', 'TO'], ['min', 'MIN']];
function gdToday() { const t = todayIso(), g = hubSafe(() => bdGame(t), null); if (!g || !g.time) return null; const tip = toMinT(g.time), ev = (hubSafe(() => itemsOn(t), []) || []).find((x) => x.time === g.time), mins = ev?.mins || 105; return { g, t, tip, end: tip + mins, opp: g.opp || 'Game' }; }
function gdCard() {
  const G = gdToday(); if (!G) return ''; const n = nowM(), D = dayDoc(G.t) || {}, done = D.gd?.done || {}, saved = (doc('aos-games')?.games || []).find((x) => x.date === G.t && x.from === 'hub-gd');
  if (n >= G.end) return `<section class="gd-card post"><div class="gd-h"><span class="gd-k">🏀 POSTGAME · ${G.g.home === 'away' ? '@' : 'vs'} ${esc(G.opp)}</span><b>${saved ? 'Stats saved ✓' : 'How did you play?'}</b></div>
    ${saved ? `<p class="gd-line">${GD_STATS.filter(([k]) => saved[k] != null).map(([k, l]) => `<b>${saved[k]}</b> ${l}`).join(' · ')}${saved.rating ? ` · ${saved.rating}/10` : ''}</p>${saved.note ? `<p class="small muted">${esc(saved.note)}</p>` : ''}<button type="button" class="btn sm" data-gd="edit">Edit</button>`
    : `<div class="gd-stats">${GD_STATS.map(([k, l]) => `<label><span>${l}</span><input type="number" min="0" inputmode="numeric" data-gds="${k}"></label>`).join('')}</div>
      <div class="ns-rate gd-rate">${[[2, '😫'], [4, '😕'], [6, '😐'], [8, '🙂'], [10, '🔥']].map(([v, e]) => `<button type="button" data-gdr="${v}" class="${gdR === v ? 'on' : ''}">${e}<small>${v}</small></button>`).join('')}</div>
      <input id="gd-note" placeholder="One lesson from tonight"><button type="button" class="btn primary" data-gd="save">Save game</button><p class="tiny muted">Saves to Athlete OS games, so your season averages update.</p>`}</section>`;
  const left = G.tip - n, nextI = GD_STEPS.findIndex(([k, off]) => !done[k] && n <= G.tip - off + 30);
  return `<section class="gd-card"><div class="gd-h"><span class="gd-k">🏀 GAME DAY · ${G.g.home === 'away' ? '@' : 'vs'} ${esc(G.opp)}</span><b>${left > 0 ? `Tip in ${fmtDur(left)}` : 'Game time'}</b><small>${fmtClock(G.g.time)}${/sit/i.test(G.g.title || '') ? ' · JV first, then sit varsity' : ''}</small></div>
    <ul class="gd-tl">${GD_STEPS.map(([k, off, ic, l, s], i) => { const at = G.tip - off, past = n > at + 30; return `<li class="${done[k] ? 'on' : ''}${i === nextI ? ' next' : ''}${past && !done[k] ? ' late' : ''}"><button type="button" data-gdk="${k}"><i>${done[k] ? '✓' : ic}</i><span><b>${l}</b><small>${tdClock(at)}${s ? ' · ' + s : ''}</small></span></button></li>`; }).join('')}</ul>
    ${(hubSafe(() => routinesOn(G.t), []) || []).filter((r) => r.cat === 'pregame').map((r) => `<button type="button" class="btn sm" data-act="run-routine" data-id="${r.id}" data-date="${G.t}">▶ ${esc(r.name)}</button>`).join('')}</section>`;
}
let gdR = null, gdEdit = false;
document.addEventListener('click', (e) => {
  const k = e.target.closest('[data-gdk]'); if (k) { const t = todayIso(), d = dayDoc(t, true); d.gd = d.gd || { done: {} }; d.gd.done[k.dataset.gdk] = !d.gd.done[k.dataset.gdk]; persist('day-' + t); return refresh(); }
  const r = e.target.closest('[data-gdr]'); if (r) { gdR = Number(r.dataset.gdr); document.querySelectorAll('[data-gdr]').forEach((x) => x.classList.toggle('on', x === r)); return; }
  const b = e.target.closest('[data-gd]'); if (!b) return; const G = gdToday(); if (!G) return;
  if (b.dataset.gd === 'edit') { const A = doc('aos-games'); A.games = (A.games || []).filter((x) => !(x.date === G.t && x.from === 'hub-gd')); persist('aos-games'); return refresh(); }
  if (b.dataset.gd === 'save') { const rec = { id: uid('g'), date: G.t, opp: G.opp.slice(0, 40), result: '', from: 'hub-gd' }; for (const [s] of GD_STATS) { const v = document.querySelector(`[data-gds="${s}"]`)?.value; if (v !== '' && v != null) rec[s] = Math.round(Number(v)); }
    for (const [m, a] of [['fgm', 'fga'], ['tpm', 'tpa'], ['ftm', 'fta']]) if (rec[m] != null && rec[a] != null && rec[m] > rec[a]) return toast('Makes can’t be more than attempts');
    if (rec.pts == null) return toast('Add at least your points'); if (gdR) rec.rating = gdR; const note = document.getElementById('gd-note')?.value.trim(); if (note) rec.note = note;
    const A = doc('aos-games') || (cache['aos-games'] = { games: [] }); A.games = [...(A.games || []).filter((x) => !(x.date === G.t && x.from === 'hub-gd')), rec]; persist('aos-games'); gdR = null; toast('Game saved to your season'); return refresh(); }
});
// ---------- smarter morning strip ----------
{ const _p = rtPinHtml; rtPinHtml = function () { const h = _p(), n = nowM(); if (n < 240 || n >= 720) return h; const t = todayIso();
  const rd = hubSafe(() => hpReady(t), null), slept = doc('rl-sleep')?.nights?.[t]?.asleepH, first = (hubSafe(() => dpItems(t), []) || []).find((x) => x.end > n), due = tkAll().filter((x) => !x.done && x.due === t), g = gdToday();
  const s = `<div class="mb-strip">${rd != null ? `<span><b>${rd}</b> readiness${slept ? ` · ${slept} h sleep` : ''}</span>` : '<a href="recovery.html" data-ml class="mb-log">😴 Log sleep</a>'}${first ? `<span>Next: <b>${esc(first.title)}</b> ${tdClock(first.st)}</span>` : ''}<span>${due.length ? `Due today: <b>${due.slice(0, 2).map((x) => esc(x.title)).join(', ')}</b>${due.length > 2 ? ` +${due.length - 2}` : ''}` : 'Nothing due today'}</span>${g ? `<span>🏀 Game ${fmtClock(g.g.time)}</span>` : ''}</div>`;
  return h.replace(/(<section class="rt-pin[^"]*" style="--rc:#ffc23d">[\s\S]*?<\/div>)/, `$1${s}`) || h; }; }
// ---------- clean Today ----------
const TD_KEEP = /\b(td-cols|tk-live|hf-tabs|nv|gd-card|rt-pin|vb-qa|nw|cp-nudge|dp-nudge|hx-hero|hx-prio|hx-up|h3-sched|st-row|st-chart|ec-card|tr-rings|h4-night|r3-night|hub-head|td-more|hm-hero|hh-home|hm-more)\b/;
let tdOpen = false; try { tdOpen = localStorage.getItem('td-more') === '1'; } catch {}
{ const _r = render; render = function () { _r(); hubSafe(() => {
  if (window.APP_MODE !== 'hub' || state.view !== 'hub' || h3Active() !== 'today') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb) return;
  vb.querySelector(':scope > .gd-card')?.remove(); const gc = gdCard(); if (gc) (vb.querySelector(':scope > .nv') || vb.firstChild)?.insertAdjacentHTML?.('afterend', gc);
  tdFold(vb); setTimeout(() => tdFold(vb), 0); setTimeout(() => tdFold(vb), 120);
}); }; }
function tdFold(vb) { if (!vb.isConnected || h3Active() !== 'today') return; const rest = [...vb.children].filter((x) => !TD_KEEP.test(x.className || '') && !x.classList.contains('h5-off') && getComputedStyle(x).display !== 'none'); let det = vb.querySelector(':scope > .td-more');
  if (!det) { if (rest.length < 2) return; det = document.createElement('details'); det.className = 'td-more'; det.open = tdOpen; det.innerHTML = '<summary><b>More for today</b><span></span></summary><div class="td-more-b"></div>'; det.addEventListener('toggle', () => { tdOpen = det.open; try { localStorage.setItem('td-more', tdOpen ? '1' : '0'); } catch {} }); }
  vb.appendChild(det); const box = det.querySelector('.td-more-b'); for (const x of rest) box.appendChild(x); det.querySelector('summary span').textContent = `${box.children.length} cards: briefing, habits, recovery, trends…`; }
