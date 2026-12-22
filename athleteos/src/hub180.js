// ===== hub180: Morning check-in workflow on the home screen. Replaces the flat "Still to log today" card with ordered steps:
//   1. Sleep for last night   2. Readiness check-in   3. Yesterday's gaps (food, water, training)
// A step is done only when its record exists (not logged = not done; nothing is written here). Steps tick off in order,
// the card hides once all three are done. Habits and the plan stay on their own pages.
(function () {
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const yest = () => shiftIso(todayIso(), -1);

  window.morningSteps = (t) => {
    const y = yest();
    const sleepDone = L(() => rb_slOf(t), null) != null;
    const readyDone = L(() => hpReady(t), null) != null;
    const ygaps = [];
    if (!L(() => hasFood(y), false)) ygaps.push('food');
    if (!(Number(L(() => dayDoc(y)?.water, 0)) > 0)) ygaps.push('water');
    if (!((L(() => exList(y), []) || []).length)) ygaps.push('training');
    return [
      { n: 1, label: 'Log last night\u2019s sleep', done: sleepDone, go: 'recov', btn: 'Log sleep' },
      { n: 2, label: 'Readiness check-in', done: readyDone, go: 'recov', btn: 'Log readiness' },
      { n: 3, label: ygaps.length ? `Yesterday: ${ygaps.join(', ')} not logged` : 'Yesterday is logged', done: ygaps.length === 0,
        go: ygaps.includes('food') || ygaps.includes('water') ? 'fuel' : 'workouts', btn: ygaps.length ? 'Open' : '' },
    ];
  };

  const card = (steps, t) => {
    const hour = new Date().getHours();
    const head = hour < 12 ? 'Morning check-in' : 'Still this morning';
    const doneN = steps.filter((s) => s.done).length;
    const next = steps.find((s) => !s.done);
    return `<section class="mci" aria-label="${head}">
      <div class="mci-h"><span class="mci-k">${head}</span><b>${doneN} of ${steps.length}</b></div>
      <div class="mci-bar"><i style="width:${Math.round((doneN / steps.length) * 100)}%"></i></div>
      <ol>${steps.map((s) => `<li class="${s.done ? 'is-done' : ''}${next && next.n === s.n ? ' is-next' : ''}">
        <span class="mci-n">${s.done ? '\u2713' : s.n}</span>
        <span class="mci-l">${s.label}</span>
        ${s.done || !s.btn ? '' : `<button type="button" data-goto="${s.go}">${s.btn}</button>`}
      </li>`).join('')}</ol>
      <div class="mci-f"><button type="button" data-goto="plan">See today\u2019s top three</button></div>
    </section>`;
  };

  const _r = render;
  render = function () {
    _r();
    hubSafe(() => {
      if (window.APP_MODE !== 'hub' || h3Active() !== 'home') return;
      const home = document.querySelector('#view-hub .hh-home'); if (!home) return;
      home.querySelectorAll('.stl, .mci').forEach((n) => n.remove());
      const steps = window.morningSteps(todayIso());
      if (steps.every((s) => s.done)) return;
      const g = home.querySelector('.hh-grid');
      if (g) g.insertAdjacentHTML('beforebegin', card(steps, todayIso()));
    });
  };

  const st = document.createElement('style'); st.id = 'mci180-css';
  st.textContent = `.mci{background:linear-gradient(165deg,rgba(224,169,74,.10),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid rgba(224,169,74,.28);border-radius:16px;padding:14px 16px;margin:0 0 12px;display:grid;gap:10px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05)}
.mci-h{display:flex;justify-content:space-between;align-items:center}.mci-k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#e0a94a;font-weight:650}.mci-h b{font-size:14px;font-variant-numeric:tabular-nums;color:#e0a94a}
.mci-bar{height:4px;border-radius:99px;background:rgba(255,255,255,.08);overflow:hidden}.mci-bar i{display:block;height:100%;background:#e0a94a;border-radius:99px}
.mci ol{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.mci li{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:14px}.mci li:last-child{border-bottom:0}
.mci-n{flex:0 0 22px;height:22px;border-radius:99px;display:grid;place-items:center;font-size:12px;font-weight:650;color:#e0a94a;border:1px solid rgba(224,169,74,.4)}
.mci li.is-done .mci-n{background:#e0a94a;color:#1a1408;border-color:#e0a94a}.mci li.is-done .mci-l{color:var(--muted,#aaa);text-decoration:line-through}
.mci li.is-next .mci-l{font-weight:600}
.mci-l{flex:1;min-width:0}
.mci li button{font:inherit;font-size:12px;color:#e0a94a;background:rgba(224,169,74,.1);border:1px solid rgba(224,169,74,.4);border-radius:99px;padding:5px 12px;cursor:pointer;white-space:nowrap}
.mci-f button{font:inherit;font-size:12px;color:var(--muted,#aaa);background:none;border:0;padding:0;cursor:pointer;text-decoration:underline}`;
  if (!document.getElementById('mci180-css')) document.head.appendChild(st);
})();
