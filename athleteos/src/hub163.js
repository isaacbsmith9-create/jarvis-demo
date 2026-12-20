// ===== hub163: ask before assuming. When a commitment you usually have on this weekday is missing from today's plan, the
// home screen asks: add it at your usual time, or no practice today. Nothing is added without your tap, and your answer is
// remembered for the day. Based only on what is in your calendar. Rules, not AI.
(function () {
  const KINDS = ['practice', 'train'];
  const toM = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  const hm = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const DAY = (d) => parseIso(d).toLocaleDateString(undefined, { weekday: 'long' });

  // the usual practice on this weekday, from the last four weeks; null unless it shows up in at least two of them
  const expected = (t) => {
    const starts = [], lens = [];
    for (let w = 1; w <= 4; w++) {
      const d = shiftIso(t, -7 * w);
      const hit = (hubSafe(() => wcEvents(d), []) || []).find((x) => KINDS.includes(x.ev.type));
      if (hit) { starts.push(hit.st); lens.push(hit.en - hit.st); }
    }
    if (starts.length < 2) return null;
    const mode = (xs) => xs.slice().sort((a, b) => xs.filter((v) => v === b).length - xs.filter((v) => v === a).length)[0];
    return { st: mode(starts), mins: mode(lens), seen: starts.length };
  };
  const todayHas = (t) => (hubSafe(() => wcEvents(t), []) || []).some((x) => KINDS.includes(x.ev.type));
  const answers = () => doc('expect-answers') || (cache['expect-answers'] = {});

  const card = (t) => {
    if (todayHas(t)) return '';
    const a = answers()[t]; if (a) return '';
    const E = expected(t); if (!E) return '';
    return `<section class="card hh-ask" style="--c:#8b7bff"><h3>Is practice on today?</h3><p class="hh-s">You've had practice on ${DAY(t)}s in ${E.seen} of the last 4 weeks, usually around ${hm(E.st)}. None is on the calendar today.</p><div class="ask-acts"><button type="button" class="btn primary" data-ask="add" data-st="${E.st}" data-mins="${E.mins}">Add practice at ${hm(E.st)}</button><button type="button" class="btn" data-ask="none">No practice today</button></div></section>`;
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ask]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = todayIso(), A = answers();
    if (b.dataset.ask === 'add') {
      const st = +b.dataset.st, mins = +b.dataset.mins || 90, P = plan(); P.events = P.events || [];
      P.events.push({ id: uid('e'), remind: 10, date: t, start: hm24(st), end: hm24(st + mins), mins, title: 'Practice', type: 'practice', notes: 'Added after you confirmed it', done: false, src: 'confirm' });
      persist('aos-plan');
      A[t] = 'added';
    } else { A[t] = 'none'; }
    persist('expect-answers');
    if (typeof render === 'function') render();
  }, true);
  const hm24 = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

  // the home screen: the question sits under the top section, only when it is needed
  hubSafe(() => {
    const _r = render;
    render = function () { _r(); hubSafe(() => {
      const k = h3Active(); if (k !== 'home' && k !== 'today') return;
      const home = document.querySelector('#view-hub #vbody .hh-home'); if (!home) return;
      home.querySelectorAll('.hh-ask').forEach((n) => n.remove());
      const html = card(todayIso()); if (!html) return;
      const after = home.querySelector('.hr-card') || home.querySelector('.hh-grid');
      if (after) after.insertAdjacentHTML('beforebegin', html);
    }); };
  });

  const st = document.createElement('style'); st.id = 'hh163-css';
  st.textContent = `.hh-ask{margin:0 0 12px;padding:16px 18px;border-radius:18px;border:1px solid color-mix(in srgb, #8b7bff 45%, transparent);background:linear-gradient(135deg, color-mix(in srgb, #8b7bff 22%, var(--surface)) 0%, var(--surface) 70%);box-shadow:0 0 0 1px color-mix(in srgb, #8b7bff 12%, transparent) inset}.hh-ask h3{margin:0 0 4px;font-size:17px;font-weight:650;letter-spacing:-.01em;color:var(--fg);text-transform:none;display:flex;align-items:center;gap:10px}.hh-ask h3::before{content:'';width:10px;height:10px;border-radius:50%;background:#8b7bff;box-shadow:0 0 12px #8b7bff;flex:0 0 auto}.hh-ask .hh-s{margin:2px 0 0 20px;font-size:14px;line-height:1.45;color:var(--mute)}.ask-acts{display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 0 20px}.ask-acts .btn{min-height:40px;padding:0 16px;border-radius:12px;font-weight:600}.ask-acts .btn.primary{background:#8b7bff;color:#fff;border:0}.ask-acts .btn:not(.primary){background:transparent;border:1px solid color-mix(in srgb, var(--fg) 20%, transparent);color:var(--fg)}`;
  if (!document.getElementById('hh163-css')) document.head.appendChild(st);
})();
