// ===== hub157: weekly missions, with your approval. On Sunday and Monday the opening page proposes next week's missions from
// last week's logs. Approve saves them; Not this week hides the proposal. Approved missions show their progress from what is
// logged ("not logged" when nothing is). Rules, not AI.
(function () {
  const MS = 'missions';
  const ms = () => doc(MS) || (cache[MS] = { weeks: {}, declined: {} });
  const days = (from, n) => Array.from({ length: n }, (_, i) => shiftIso(from, i));
  const dayOfWeek = (t) => parseIso(t).getDay(); // 0 Sunday

  // last week's numbers, read from logs only
  const lastWeek = (t) => {
    const lm = shiftIso(mondayOf(t), -7), D = days(lm, 7);
    const train = D.filter((d) => (hubSafe(() => exList(d), []) || []).length).length;
    const H = hbDoc(), HL = (H.list || []).filter((h) => !h.auto);
    const poss = HL.length * 7, done = D.reduce((a, d) => a + HL.filter((h) => H.log?.[d]?.[h.id]).length, 0);
    const shots = hubSafe(() => shWeek(lm), null);
    return { lm, train, habPct: poss ? Math.round(done / poss * 100) : null, makes: shots ? shots.makes : null };
  };
  const proposal = (t) => {
    const L = lastWeek(t);
    const trainT = Math.min(5, Math.max(3, L.train + 1));
    const makesT = L.makes ? L.makes + 1 : 1;
    return [
      { id: 'train', text: `Train ${trainT} days`, target: trainT, kind: 'train' },
      { id: 'habits', text: 'Habits at 80% or more', target: 80, kind: 'habits' },
      { id: 'makes', text: L.makes ? `Makes: beat ${L.makes} this week` : 'Makes: log one shooting session', target: makesT, kind: 'makes' },
    ];
  };
  const thisMon = (t) => mondayOf(t);

  // progress from logs only
  const progress = (m, mon, t) => {
    const D = days(mon, 7), past = D.filter((d) => d <= t);
    if (m.kind === 'train') { const n = past.filter((d) => (hubSafe(() => exList(d), []) || []).length).length; return n ? { v: n, label: `${n} of ${m.target} days` } : { v: 0, label: 'not logged yet' }; }
    if (m.kind === 'habits') { const H = hbDoc(), HL = (H.list || []).filter((h) => !h.auto); const poss = HL.length * past.length; if (!poss) return { v: 0, label: 'not logged yet' }; const done = past.reduce((a, d) => a + HL.filter((h) => H.log?.[d]?.[h.id]).length, 0); if (!done) return { v: 0, label: 'not logged yet' }; const pct = Math.round(done / poss * 100); return { v: pct, label: `${pct}% so far` }; }
    if (m.kind === 'makes') { const s = hubSafe(() => shWeek(mon), null); if (!s || !s.shots) return { v: 0, label: 'not logged yet' }; return { v: s.makes, label: `${s.makes} made` }; }
    return { v: 0, label: 'not logged yet' };
  };

  const card = (t) => {
    const d = dayOfWeek(t), mon = thisMon(t);
    const M = ms();
    // proposal for next week on Sunday and Monday
    if (d === 0 || d === 1) {
      const next = d === 0 ? shiftIso(t, 1) : t; // next week's Monday
      const nm = mondayOf(next);
      if (!M.weeks[nm] && !(M.declined || {})[nm]) {
      const P = proposal(t);
      return `<section class="card dx-card ms"><span class="dx-k">Missions for next week · you decide</span><p class="small">Based on last week's logs. Nothing is saved until you approve.</p><ul class="ms-list">${P.map((m) => `<li>${wcEsc(m.text)}</li>`).join('')}</ul><div class="ms-acts"><button type="button" class="btn sm primary" data-ms="ok" data-msw="${nm}">Approve these missions</button><button type="button" class="btn sm" data-ms="no" data-msw="${nm}">Not this week</button></div></section>`;
      }
    }
    // this week's approved missions with progress
    const A = M.weeks[mon];
    if (!A) return '';
    const rows = A.items.map((m) => { const p = progress(m, mon, t); return `<li><span>${wcEsc(m.text)}</span><b>${wcEsc(p.label)}</b></li>`; }).join('');
    return `<section class="card dx-card ms"><span class="dx-k">This week's missions · from your logs</span><ul class="ms-list ms-prog">${rows}</ul></section>`;
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-ms]'); if (!b) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const t = todayIso(), nm = b.dataset.msw, M = ms(); M.declined = M.declined || {};
    if (b.dataset.ms === 'ok') { const d = dayOfWeek(t); const next = d === 0 ? shiftIso(t, 1) : t; M.weeks[nm] = { items: proposal(t), approvedAt: new Date().toISOString() }; }
    else M.declined[nm] = true;
    persist(MS); if (typeof render === 'function') render();
  }, true);

  // read by the Execution Center (hub154): this week's approved missions with progress, or null
  window.MissionsNow = (t) => { const mon = mondayOf(t), A = ms().weeks[mon]; if (!A) return null; return A.items.map((m) => ({ text: m.text, label: progress(m, mon, t).label })); };

  const _extra = window.DayExtra;
  window.DayExtra = (t) => (_extra ? _extra(t) : '') + card(t);

  const st = document.createElement('style'); st.id = 'ms-css';
  st.textContent = `.ms{margin:12px 0}.ms-list{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:8px}.ms-list li{display:flex;justify-content:space-between;gap:8px;font-size:15px;border-bottom:1px solid var(--line);padding:6px 0}.ms-list li b{font-weight:500;color:var(--mute);font-size:13px;text-align:right}.ms-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}`;
  if (!document.getElementById('ms-css')) document.head.appendChild(st);
})();
