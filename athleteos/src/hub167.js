// ===== hub167: 2027 stage 2, where my time goes. Tracked time comes from three sources: calendar blocks you completed,
// logged training (exList), and focus sessions (hub-focus), plus sleep from the recovery record. Where a block and a log
// describe the same activity on the same day, the larger of the two counts, so nothing is counted twice. Planned time is
// what the calendar holds. Unaccounted time is the part of each day with no record. Nothing is inferred from an empty day.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const CATS = [['bb', 'Basketball', '#a78bfa'], ['school', 'School and studying', '#60a5fa'], ['strength', 'Strength training', '#818cf8'], ['cond', 'Conditioning', '#3cc4b4'], ['recovery', 'Recovery', '#3fd69b'], ['sleep', 'Sleep', '#6d7bd6'], ['personal', 'Personal time', '#e0a94a'], ['other', 'Other activities', '#8e8aa8']];
  const KEYS = CATS.map((c) => c[0]), COL = Object.fromEntries(CATS.map((c) => [c[0], c[2]])), NAME = Object.fromEntries(CATS.map((c) => [c[0], c[1]]));
  const zero = () => Object.fromEntries(KEYS.map((k) => [k, 0]));
  window.t27Week = window.t27Week || 0;

  // calendar block -> category (from its label and title; nothing is guessed beyond these words)
  const catOfBlock = (x) => {
    const label = String(L(() => wcCatOfEv(x.ev)[1], '') || ''), title = String(x.ev.title || '');
    if (/practice|game|scrimmage|basketball|shoot|handles/i.test(label + ' ' + title)) return 'bb';
    if (/school/i.test(label) || /study|homework|class|exam|quiz|test/i.test(title)) return 'school';
    if (/recover|stretch|ice|massage|foam|mobility/i.test(title)) return 'recovery';
    if (/run|sprint|condition|cardio|ladder|bike/i.test(title)) return 'cond';
    if (/train|lift|gym|strength|weight/i.test(label + ' ' + title)) return 'strength';
    if (/food|meal|cleaning|chore|driving|church|drive/i.test(label)) return 'other';
    return 'personal';
  };
  const catOfExercise = (x) => { const s = (x.type || '') + ' ' + (x.title || ''); if (/practice|game|scrimmage|basketball|shoot/i.test(s)) return 'bb'; if (/run|sprint|condition|cardio|ladder|bike/i.test(s)) return 'cond'; if (/lift|weight|strength|gym|squat|bench|press/i.test(s)) return 'strength'; return 'other'; };
  const catOfFocus = (x) => { const s = (x.cls || '') + ' ' + (x.title || ''); if (/school|study|class|homework|exam|read/i.test(s)) return 'school'; if (/basketball|shoot|basket|handles/i.test(s)) return 'bb'; return 'other'; };

  // one day: planned and completed calendar minutes, logged minutes, and the tracked total per category
  const day = (d) => {
    const blocks = L(() => wcEvents(d), []) || [];
    const planned = zero(), calDone = zero(), logged = zero();
    for (const x of blocks) { const k = catOfBlock(x), m = x.en - x.st; if (k === 'sleep') continue; planned[k] += m; if (x.done) calDone[k] += m; }
    for (const e of (L(() => exList(d), []) || [])) logged[catOfExercise(e)] += +e.mins || 0;
    for (const f of (L(() => cfDoc().log, []) || [])) if (f.date === d) logged[catOfFocus(f)] += +f.mins || 0;
    const tracked = zero();
    for (const k of KEYS) if (k !== 'sleep') tracked[k] = Math.max(calDone[k], logged[k]);
    const sl = L(() => rb_slOf(d), null);
    if (sl != null && +sl > 0) tracked.sleep = Math.round(+sl * 60);
    const hasRecord = Object.values(tracked).some((v) => v > 0) || Object.values(planned).some((v) => v > 0);
    return { d, planned, tracked, hasRecord, total: Object.values(tracked).reduce((a, b) => a + b, 0) };
  };
  const span = (from, to) => { const out = []; for (let d = from; d <= to; d = shiftIso(d, 1)) out.push(day(d)); return out; };
  const sum = (days, key) => days.reduce((a, x) => ({ planned: { ...a.planned, ...Object.fromEntries(KEYS.map((k) => [k, a.planned[k] + x.planned[k]])) }, tracked: { ...a.tracked, ...Object.fromEntries(KEYS.map((k) => [k, a.tracked[k] + x.tracked[k]])) } }), { planned: zero(), tracked: zero() });
  const hrs = (m) => m ? (Math.round(m / 6) / 10) + ' h' : '—';

  const donut = (tracked, total) => {
    const C = 2 * Math.PI * 44; let off = 0, segs = '';
    if (total > 0) for (const [k, , c] of CATS) { const f = tracked[k] / total; if (!f) continue; segs += `<circle cx="60" cy="60" r="44" fill="none" stroke="${c}" stroke-width="16" stroke-dasharray="${(C * f).toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-C * off).toFixed(2)}" transform="rotate(-90 60 60)"/>`; off += f; }
    return `<svg class="t27-donut" viewBox="0 0 120 120" role="img" aria-label="Tracked time this week by category"><circle cx="60" cy="60" r="44" fill="none" stroke="currentColor" opacity=".12" stroke-width="16"/>${segs}<text x="60" y="58" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor">${total ? hrs(total) : 'not logged'}</text><text x="60" y="74" text-anchor="middle" font-size="8.5" fill="currentColor" opacity=".6">tracked</text></svg>`;
  };

  const timeHtml = () => {
    const t = todayIso(), start = mondayOf(t), wkStart = shiftIso(start, -7 * window.t27Week), wkEnd = window.t27Week === 0 ? t : shiftIso(wkStart, 6);
    const days = span(wkStart, wkEnd), W = sum(days), total = Object.values(W.tracked).reduce((a, b) => a + b, 0), plannedTotal = Object.values(W.planned).reduce((a, b) => a + b, 0);
    const elapsedMin = days.length * 1440, accounted = total, unacc = Math.max(0, elapsedMin - accounted);
    const prevDays = span(shiftIso(wkStart, -7), shiftIso(wkStart, -1)), P = sum(prevDays), prevTotal = Object.values(P.tracked).reduce((a, b) => a + b, 0);
    const maxDay = Math.max(720, ...days.map((x) => x.total));
    const bars = days.map((x) => { const seg = KEYS.filter((k) => x.tracked[k] > 0).map((k) => `<i style="height:${(x.tracked[k] / maxDay * 100).toFixed(1)}%;background:${COL[k]}" title="${esc(NAME[k])}: ${hrs(x.tracked[k])}"></i>`).join(''); return `<div class="t27-bc"><div class="t27-bt">${seg}</div><small>${parseIso(x.d).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</small><b>${x.hasRecord ? hrs(x.total) : 'not logged'}</b></div>`; }).join('');
    const rows = CATS.map(([k, n, c]) => { const pl = W.planned[k], tr = W.tracked[k], diff = tr - pl, dp = P.tracked[k]; const delta = tr - dp; return `<tr><td><i style="background:${c}"></i>${esc(n)}</td><td>${pl ? hrs(pl) : '—'}</td><td>${tr ? hrs(tr) : '—'}</td><td class="${diff > 0 ? 'up' : diff < 0 ? 'down' : ''}">${pl || tr ? (diff > 0 ? '+' : diff < 0 ? '−' : '') + (diff ? hrs(Math.abs(diff)) : 'on plan') : '—'}</td><td class="${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}">${prevTotal || tr ? (delta > 0 ? '+' : delta < 0 ? '−' : '') + (delta ? hrs(Math.abs(delta)) : 'same') : '—'}</td></tr>`; }).join('');
    const legend = CATS.map(([k, n, c]) => `<span><i style="background:${c}"></i>${esc(n)} <b>${W.tracked[k] ? hrs(W.tracked[k]) : '—'}</b></span>`).join('');
    // monthly trend: the last six months, total tracked per month (only days that have any record count)
    const months = []; const yNow = new Date().getFullYear(), mNow = new Date().getMonth(); for (let m = 0; m <= mNow; m++) { const d = new Date(yNow, m, 1); const first = isoDate(d), last = isoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)); const endM = last > t ? t : last; const dd = span(first, endM).filter((x) => x.hasRecord); months.push({ label: d.toLocaleDateString(undefined, { month: 'short' }), total: dd.reduce((a, x) => a + x.total, 0), recDays: dd.length, days: span(first, endM).length }); }
    const mMax = Math.max(1, ...months.map((m) => m.total));
    const monthBars = months.map((m) => `<div class="t27-bc"><div class="t27-bt"><i style="height:${(m.total / mMax * 100).toFixed(1)}%;background:#a78bfa"></i></div><small>${m.label}</small><b>${m.recDays ? hrs(m.total) : 'not logged'}</b></div>`).join('');
    // year to date, by category, for the current calendar year
    const ystart = t.slice(0, 4) + '-01-01', YD = span(ystart, t), Y = sum(YD), yTotal = Object.values(Y.tracked).reduce((a, b) => a + b, 0);
    const yRows = CATS.map(([k, n, c]) => `<div class="t27-yr"><span><i style="background:${c}"></i>${esc(n)}</span><div class="t27-yt"><i style="width:${yTotal ? (Y.tracked[k] / yTotal * 100).toFixed(1) : 0}%;background:${c}"></i></div><b>${Y.tracked[k] ? hrs(Y.tracked[k]) : 'not logged'}</b></div>`).join('');
    return `<section class="t27-wrap">
      <div class="t27-head"><div><span class="y27-k">Where my time goes</span><h2>${window.t27Week === 0 ? 'This week' : esc(parseIso(wkStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })) + ' to ' + esc(parseIso(wkEnd).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }))}</h2></div>
        <div class="t27-nav"><button type="button" data-t27w="1" aria-label="Previous week">‹ Previous</button><button type="button" data-t27w="-1" ${window.t27Week === 0 ? 'disabled' : ''} aria-label="Next week">Next ›</button></div></div>
      <div class="t27-top"><div class="t27-card t27-dn">${donut(W.tracked, total)}<div class="t27-leg">${legend}</div></div>
        <div class="t27-card"><span class="y27-k2">Unaccounted</span><b class="y27-big">${hrs(unacc)}</b><small>of ${hrs(elapsedMin)} in these ${days.length} day${days.length === 1 ? '' : 's'} has no record. Not counted as zero activity; it may be sleep, travel or time you didn’t log.</small>
          <span class="y27-k2" style="margin-top:12px">Planned</span><b class="y27-big">${hrs(plannedTotal)}</b><small>on the calendar this week</small></div></div>
      <div class="t27-card"><span class="y27-k2">Daily breakdown</span><div class="t27-bars">${bars}</div></div>
      <div class="t27-card"><span class="y27-k2">Planned against tracked, and against last week</span><table class="t27-tb"><thead><tr><th>Category</th><th>Planned</th><th>Tracked</th><th>vs plan</th><th>vs last week</th></tr></thead><tbody>${rows}</tbody></table><small>Tracked is the larger of a completed block and a logged entry for the same category and day.</small></div>
      <div class="t27-two"><div class="t27-card"><span class="y27-k2">Months this year, ${t.slice(0, 4)}</span><div class="t27-bars t27-mb">${monthBars}</div></div>
        <div class="t27-card"><span class="y27-k2">Year to date, ${t.slice(0, 4)}</span><div class="t27-yl">${yRows}</div><small>Total ${hrs(yTotal)} tracked from ${YD.filter((x) => x.hasRecord).length} day${YD.filter((x) => x.hasRecord).length === 1 ? '' : 's'} with a record.</small></div></div>
    </section>`;
  };

  // shared with the rest of 2027 (weekly performance, life balance, reviews)
  window.t27 = { day, span, CATS, KEYS, hrs, section: () => timeHtml() };

  const _p = HUB.y27;
  HUB.y27 = (el) => { if (_p) _p(el); hubSafe(() => el.insertAdjacentHTML('beforeend', timeHtml())); };
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-t27w]'); if (!b) return; e.preventDefault(); const s = +b.dataset.t27w; window.t27Week = Math.max(0, window.t27Week + s); if (typeof render === 'function') render(); }, true);

  const st = document.createElement('style'); st.id = 't27-css';
  st.textContent = `.t27-wrap{display:grid;gap:12px;max-width:1040px;margin:16px auto 0}.t27-head{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;flex-wrap:wrap}.t27-head h2{margin:2px 0 0;font-size:20px;font-weight:650}.t27-nav{display:flex;gap:6px}.t27-nav button{font:inherit;font-size:12px;color:#c9c2ff;background:rgba(167,139,250,.1);border:1px solid rgba(167,139,250,.3);border-radius:99px;padding:5px 12px;cursor:pointer}.t27-nav button:disabled{opacity:.35;cursor:default}
.t27-card{background:linear-gradient(165deg,rgba(167,139,250,.08),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid rgba(167,139,250,.2);border-radius:18px;padding:16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 18px 40px -26px rgba(0,0,0,.85);display:grid;gap:8px;min-width:0}
.t27-top{display:grid;gap:12px}@media (min-width:900px){.t27-top{grid-template-columns:1.2fr 1fr}.t27-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}}.t27-two{display:grid;gap:12px}
.t27-dn{grid-template-columns:auto 1fr;align-items:center}.t27-donut{width:150px;height:150px;color:var(--fg)}.t27-leg{display:grid;gap:6px;font-size:13px}.t27-leg span{display:flex;gap:8px;align-items:center}.t27-leg i,.t27-tb i,.t27-yr i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px;vertical-align:middle}.t27-leg b{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--mute);font-weight:500}
.t27-bars{display:flex;gap:8px;align-items:flex-end;height:170px}.t27-bc{flex:1;display:grid;justify-items:center;gap:4px;height:100%;align-content:end;min-width:0}.t27-bt{width:100%;max-width:34px;height:124px;border-radius:9px;background:rgba(255,255,255,.04);display:flex;flex-direction:column-reverse;overflow:hidden}.t27-bt i{display:block;width:100%;transition:height .7s cubic-bezier(.2,.7,.2,1)}.t27-bc small{font-size:11px;color:var(--mute)}.t27-bc b{font-size:11px;font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}.t27-mb .t27-bt i{background:linear-gradient(180deg,#c4b5fd,#7c6cd8)!important}
.t27-tb{width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}.t27-tb th{font-size:10px;text-transform:uppercase;letter-spacing:.08em;color:var(--mute);text-align:left;padding:6px 4px;font-weight:600}.t27-tb td{padding:7px 4px;border-top:1px solid rgba(255,255,255,.06)}.t27-tb td:not(:first-child){text-align:right}.up{color:#3fd69b}.down{color:#e0766f}
.t27-yl{display:grid;gap:8px}.t27-yr{display:grid;grid-template-columns:minmax(0,1.2fr) 1fr auto;gap:8px;align-items:center;font-size:13px}.t27-yt{height:8px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden}.t27-yt i{display:block;height:100%;border-radius:99px}.t27-yr b{font-variant-numeric:tabular-nums;font-weight:600;font-size:12px;color:var(--mute)}
@media (max-width:640px){.t27-yr{grid-template-columns:1fr auto}.t27-yt{display:none}}`;
  if (!document.getElementById('t27-css')) document.head.appendChild(st);
})();
