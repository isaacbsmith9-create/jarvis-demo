// ===== hub142: 2027 Planner — the page you open each week. Countdown and year progress, this week's three focus items,
// a Sunday review, and a February check-in. It only holds what you type here (doc "plan27"); nothing is filled in for you.
(function () {
  const YEAR = '2027';
  const plan27 = () => doc('plan27') || (cache.plan27 = { focus: {}, reviews: {}, daily: {} });
  const save27 = (fn) => { const D = plan27(); D.daily = D.daily || {}; fn(D); persist('plan27'); };
  const esc27 = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const daysBetween = (a, b) => Math.round((parseIso(b) - parseIso(a)) / 86400000);

  HUB.plan27 = (el) => {
    const t = todayIso(), wk = mondayOf(t), D = plan27();
    const startY = `${YEAR}-01-01`, endY = `${YEAR}-12-31`;
    const yearStarted = t >= startY;
    const toStart = daysBetween(t, startY);
    const yearPct = yearStarted ? Math.min(100, Math.round(((daysBetween(startY, t) + 1) / 365) * 100)) : 0;
    const feb1 = `${YEAR}-02-01`;
    const toFeb = daysBetween(t, feb1);
    const focus = (D.focus[wk] || ['', '', '']);
    const weekEnd = shiftIso(wk, 6);
    const isSunday = parseIso(t).getDay() === 0;
    const rev = D.reviews[wk] || { nailed: '', slipped: '', next: '' };
    const past = Object.keys(D.reviews).filter((k) => k !== wk).sort().reverse().slice(0, 4);
    const headline = yearStarted ? `${YEAR} is ${yearPct}% gone` : `${toStart} day${toStart === 1 ? '' : 's'} until ${YEAR}`;
    el.innerHTML = `<header class="p27-h"><h1>${YEAR} planner</h1><p>${yearStarted ? 'Open it once a week. That is the whole habit.' : 'Set the year up now, so January has a start.'}</p></header>
    <section class="card p27-c"><div class="p27-big">${esc27(headline)}</div>
      <div class="p27-bar" role="img" aria-label="${yearPct}% of the year"><i style="width:${yearPct}%"></i></div>
      <p class="p27-s">Week of ${parseIso(wk).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${parseIso(weekEnd).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</p></section>
    <section class="card p27-c"><h3>This week's three</h3><p class="p27-s">Three things that matter this week. Nothing more.</p>
      <form class="p27-form" data-p27="focus">${[0, 1, 2].map((i) => `<label class="p27-in"><span>${i + 1}</span><input name="f${i}" maxlength="80" value="${esc27(focus[i] || '')}" placeholder="${['Basketball', 'School', 'Life'][i]}"></label>`).join('')}<button type="submit" class="btn sm primary">Save</button></form></section>
    <section class="card p27-c"><h3>Sunday review</h3><p class="p27-s">${isSunday ? 'It is Sunday. Five minutes on this.' : 'Do this on Sunday. It takes five minutes.'}</p>
      <form class="p27-form p27-col" data-p27="review">
        <label class="p27-lab">What you nailed<textarea name="nailed" rows="2" maxlength="300">${esc27(rev.nailed)}</textarea></label>
        <label class="p27-lab">What slipped<textarea name="slipped" rows="2" maxlength="300">${esc27(rev.slipped)}</textarea></label>
        <label class="p27-lab">One focus for next week<textarea name="next" rows="2" maxlength="300">${esc27(rev.next)}</textarea></label>
        <button type="submit" class="btn sm primary">Save review</button></form>
      ${past.length ? `<div class="p27-past"><h4>Past reviews</h4>${past.map((k) => `<details><summary>Week of ${parseIso(k).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</summary><p><b>Nailed:</b> ${esc27(D.reviews[k].nailed || '—')}</p><p><b>Slipped:</b> ${esc27(D.reviews[k].slipped || '—')}</p><p><b>Next:</b> ${esc27(D.reviews[k].next || '—')}</p></details>`).join('')}</div>` : ''}
    </section>
    <section class="card p27-c"><h3>February check-in</h3>
      <p class="p27-s">${toFeb > 0 ? `${toFeb} days until Feb 1. This is the point most plans get dropped, so check in then.` : 'It is February. Are the weekly reviews still happening? If yes, keep going. If not, pick one thing and start again.'}</p>
      <p class="p27-s">Weekly reviews saved so far: <b>${Object.keys(D.reviews).length}</b></p></section>`;
  };


  // Daily check-in: one tap a day (1 to 5 and a line). Reminder: a recurring 9 pm event you add yourself.
  const dailyHtml = () => {
    const t = todayIso(), D = plan27(), today = (D.daily || {})[t], n = Object.keys(D.daily || {}).length;
    const has = (plan().events || []).some((e) => e.title === 'Daily check-in' && e.recur);
    const radios = [1, 2, 3, 4, 5].map((v) => '<label><input type="radio" name="score" value="' + v + '"' + (today && today.score === v ? ' checked' : '') + '><span>' + v + '</span></label>').join('');
    return '<section class="card p27-c"><h3>Daily check-in</h3>'
      + '<p class="p27-s">' + (today ? 'Done for today. Change it any time.' : 'How did today go? One tap is enough.') + ' Days checked in so far: <b>' + n + '</b></p>'
      + '<form class="p27-form" data-p27="daily"><div class="p27-scale">' + radios + '</div>'
      + '<input name="note" maxlength="120" placeholder="One line (optional)" value="' + esc27(today ? today.note || '' : '') + '"><button type="submit" class="btn sm primary">Save check-in</button></form>'
      + '<p class="p27-s">' + (has ? 'Daily reminder is on: a 9 pm check-in in your calendar.' : 'Reminder: add a 9 pm check-in to your calendar. It pops up while the Hub is open. For your lock screen, use Add to phone calendar.') + '</p>'
      + (has ? '' : '<button type="button" class="btn sm" data-p27="reminder">Add 9 pm daily reminder</button>')
      + '</section>';
  };
  const _render27 = HUB.plan27;
  HUB.plan27 = (el) => { _render27(el); el.insertAdjacentHTML('beforeend', dailyHtml()); };

  // save handlers (delegated, so the form works after every re-render)
  document.addEventListener('submit', (e) => {
    const f = e.target; const kind = f && f.dataset && f.dataset.p27; if (!kind) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const wk = mondayOf(todayIso());
    if (kind === 'focus') save27((D) => { D.focus[wk] = [f.f0.value.trim(), f.f1.value.trim(), f.f2.value.trim()]; });
    if (kind === 'daily' && f.score.value) save27((D) => { D.daily[todayIso()] = { score: +f.score.value, note: f.note.value.trim() }; });
    if (kind === 'review') save27((D) => { D.reviews[wk] = { nailed: f.nailed.value.trim(), slipped: f.slipped.value.trim(), next: f.next.value.trim() }; });
    if (typeof render === 'function') render();
  }, true);

  // add the page to the Plan app, first in its tabs
  hubSafe(() => { SUBS.hub.push(['plan27', '2027 Planner']); HAPP_LBL.plan27 = '2027 Planner'; });
  queueMicrotask(() => hubSafe(() => {
    const P = HubApps.get('gplan');
    if (P) { if (!P.pages.includes('plan27')) P.pages.unshift('plan27'); if (!P.tabs.includes('plan27')) P.tabs.unshift('plan27'); P.home = 'plan27'; }
  }));

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-p27="reminder"]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const P = plan(); P.events = P.events || [];
    if (!P.events.some((x) => x.title === 'Daily check-in' && x.recur)) P.events.push({ id: uid('e'), remind: 10, date: todayIso(), start: '21:00', end: '21:10', mins: 10, title: 'Daily check-in', type: 'personal', notes: '', done: false, recur: { days: [0, 1, 2, 3, 4, 5, 6] } });
    persist('aos-plan'); if (typeof render === 'function') render();
  }, true);
  const st = document.createElement('style'); st.id = 'p27-css';
  st.textContent = `.p27-h h1{margin:0}.p27-h p{margin:4px 0 14px;color:var(--mute)}
.p27-c{margin:12px 0}.p27-c h3{margin:0 0 4px}.p27-big{font-size:26px;font-weight:700}
.p27-bar{height:10px;border-radius:99px;background:var(--line);overflow:hidden;margin:10px 0 6px}.p27-bar i{display:block;height:100%;background:var(--accent,#7c6cff)}
.p27-scale{display:flex;gap:8px}.p27-scale label{flex:1;position:relative}.p27-scale input{position:absolute;opacity:0;pointer-events:none}.p27-scale span{display:grid;place-items:center;height:40px;border:1px solid var(--line);border-radius:10px;font-weight:600}.p27-scale input:checked + span{background:var(--accent,#7c6cff);color:#fff;border-color:transparent}
.p27-s{color:var(--mute);font-size:13px;margin:4px 0 10px}
.p27-form{display:grid;gap:8px}.p27-in{display:flex;align-items:center;gap:8px}.p27-in span{width:22px;height:22px;border-radius:50%;background:var(--line);display:grid;place-items:center;font-size:12px}
.p27-in input,.p27-form textarea{width:100%;font:inherit;padding:8px 10px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--fg)}
.p27-lab{display:grid;gap:4px;font-size:13px;color:var(--mute)}
.p27-past{margin-top:12px}.p27-past h4{margin:0 0 6px;font-size:13px}.p27-past details{border-top:1px solid var(--line);padding:6px 0}.p27-past summary{cursor:pointer}.p27-past p{margin:4px 0;font-size:13px}`;
  if (!document.getElementById('p27-css')) document.head.appendChild(st);
})();
