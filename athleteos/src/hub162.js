// ===== hub162: every hour of the day, on the home screen. Each hour is filled from what is already logged (calendar blocks,
// finished tasks, training times, focus sessions). A manual entry in the Hour map always wins. Hours with nothing logged
// read "not logged" and are never counted as wasted. Rules, not AI.
(function () {
  const CAT_OF_EV = (ev) => { const k = (typeof wcCatOfEv === 'function' ? wcCatOfEv(ev)[0] : 'other'); return ({ work: 'school', practice: 'training', train: 'training', sleep: 'sleep', study: 'study', free: 'free', family: 'family', fmeal: 'family', food: 'other', watch: 'free', drive: 'other' })[k] || 'other'; };
  // returns 24 entries: { cat, src } where src is 'manual', 'auto' or null
  const hours = (d) => {
    const out = Array.from({ length: 24 }, () => ({ cat: null, src: null }));
    const put = (h, cat, src) => { if (h < 0 || h > 23) return; if (out[h].src === 'manual') return; out[h] = { cat, src }; };
    // calendar blocks cover every hour they touch
    for (const x of (hubSafe(() => wcEvents(d), []) || [])) { const cat = CAT_OF_EV(x.ev); for (let h = Math.floor(x.st / 60); h <= Math.floor((x.en - 1) / 60); h++) put(h, cat, 'auto'); }
    // finished tasks: the hour they were finished
    for (const t of (tkCore().tasks || [])) if (t.done && t.doneAt && isoDate(new Date(t.doneAt)) === d) put(new Date(t.doneAt).getHours(), 'study', 'auto');
    // training with a start time
    for (const w of (hubSafe(() => exList(d), []) || [])) { if (!w.time) continue; const st = toMin(w.time), n = Math.max(1, Math.ceil((+w.mins || 30) / 60)); for (let i = 0; i < n; i++) put(Math.floor(st / 60) + i, 'training', 'auto'); }
    // focus sessions
    for (const f of (doc('hub-focus')?.log || [])) if (f.date === d && f.at) put(new Date(f.at).getHours(), 'study', 'auto');
    // manual entries win
    const man = (doc('hub-hours')?.days || {})[d] || [];
    for (let h = 0; h < 24; h++) if (man[h]) out[h] = { cat: man[h], src: 'manual' };
    return out;
  };
  const toMin = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
  const hl = (h) => (h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : (h - 12) + 'p');

  const strip = (t) => {
    const H = hours(t), covered = H.filter((x) => x.cat).length;
    const cells = H.map((x, h) => {
      const col = x.cat ? ((HR_CATS.find((c) => c[0] === x.cat) || [])[2] || '#8b86c9') : null;
      const nowH = new Date().getHours();
      return `<i class="hr-c${x.cat ? '' : ' empty'}${h === nowH ? ' now' : ''}" style="${col ? `background:${col}` : ''}" title="${hl(h)}: ${x.cat ? (HR_CATS.find((c) => c[0] === x.cat) || [0, x.cat])[1] + (x.src === 'manual' ? ' (you set this)' : ' (from your logs)') : 'not logged'}"></i>`;
    }).join('');
    const legend = HR_CATS.filter((c) => H.some((x) => x.cat === c[0])).map((c) => `<span><i style="background:${c[2]}"></i>${wcEsc(c[1])}</span>`).join('');
    return `<section class="card hr-card"><h3>Every hour</h3><div class="hr-row">${cells}</div><div class="hr-labels">${[0, 6, 12, 18, 23].map((h) => `<span style="left:${(h / 24 * 100).toFixed(2)}%">${hl(h)}</span>`).join('')}</div><div class="hr-foot"><span>${covered} of 24 hours have something logged</span><button type="button" class="btn" data-goto="hours">Fill in the rest</button></div>${legend ? `<div class="hr-legend">${legend}</div>` : ''}</section>`;
  };

  // on the home screen, the strip sits under the top section (phone and desktop)
  hubSafe(() => {
    const _r = render;
    render = function () { _r(); hubSafe(() => {
      const k = h3Active(); if (k !== 'home' && k !== 'today') return;
      const home = document.querySelector('#view-hub #vbody .hh-home'); if (!home || home.querySelector('.hr-card')) return;
      // the 24-hour strip is off on the home screen (not logged hours are never required); the Hour map page still works
      const SHOW_HOURS = false; const grid = home.querySelector('.hh-grid'); if (SHOW_HOURS && grid) grid.insertAdjacentHTML('beforebegin', strip(todayIso()));
    }); };
  });

  const st = document.createElement('style'); st.id = 'hr162-css';
  st.textContent = `.hr-card{margin:0 0 12px}.hr-card h3{margin:0 0 10px}.hr-row{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:3px}.hr-c{display:block;height:34px;border-radius:5px;background:rgba(255,255,255,.07)}.hr-c.empty{border:1px dashed rgba(255,255,255,.14);background:none}.hr-c.now{outline:2px solid rgba(255,255,255,.7);outline-offset:1px}
.hr-labels{position:relative;height:16px;margin-top:6px;font-size:11px;color:var(--mute)}.hr-labels span{position:absolute;transform:translateX(-50%)}.hr-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:10px;font-size:13px;color:var(--mute)}.hr-legend{display:flex;flex-wrap:wrap;gap:10px;margin-top:10px;font-size:12px;color:var(--mute)}.hr-legend span{display:flex;align-items:center;gap:6px}.hr-legend i{width:10px;height:10px;border-radius:3px;display:inline-block}`;
  if (!document.getElementById('hr162-css')) document.head.appendChild(st);
})();
