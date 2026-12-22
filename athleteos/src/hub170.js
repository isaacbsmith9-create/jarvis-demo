// ===== hub170: Body, reorganised into four destinations: Overview, Recovery, Nutrition, Growth. Nothing is deleted or moved
// in the data. Recovery keeps Recovery Lens and now also shows Sleep and Energy below it; Nutrition keeps Macro Lens and shows
// Food → Performance below it. Training is not in Body any more: it stays in its own Training group. Overview is new and
// reads only existing records; a missing record reads "not logged" and is never counted as zero.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const C = { recov: '#4da3ff', fuel: '#6fbf8e', growth: '#e0a94a', ov: '#5fd3e6', rec: '#7cc4f0' };

  // the Body group: four destinations, in this order, with Overview first
  hubSafe(() => {
    const gb = (typeof GR_DEF !== 'undefined' && GR_DEF.find((g) => g.id === 'gbody'));
    if (gb) gb.tabs = ['bodyov', 'recov', 'fuel', 'growth'];
    const app = HubApps.get('gbody');
    if (app) { app.tabs = ['bodyov', 'recov', 'fuel', 'growth']; app.home = 'bodyov'; app.pages = [...new Set(['bodyov', 'recov', 'fuel', 'growth', ...(app.pages || []).filter((p) => !['workouts', 'lift', 'sleep', 'energy', 'fuelperf'].includes(p))])]; }
  });
  const LBL = { bodyov: 'Overview', recov: 'Recovery', fuel: 'Nutrition', growth: 'Growth' };
  hubSafe(() => { Object.assign(HAPP_LBL, LBL); });

  // Recovery: Recovery Lens (unchanged), then Sleep and Energy, rendered by their own existing renderers
  const sub = (el, title, key, col) => { const box = document.createElement('section'); box.className = 'bd-sub'; box.style.setProperty('--c', col); box.innerHTML = `<h3>${title}</h3><div class="bd-subb"></div>`; el.appendChild(box); const host = box.querySelector('.bd-subb'); hubSafe(() => { if (HUB[key]) HUB[key](host); }); };
  hubSafe(() => {
    const R = HUB.recov; if (!R) return;
    HUB.recov = (el) => { R(el); hubSafe(() => { sub(el, 'Sleep', 'sleep', C.rec); sub(el, 'Energy check-ins', 'energy', C.rec); }); };
    const F = HUB.fuel; if (F) HUB.fuel = (el) => { F(el); hubSafe(() => sub(el, 'Food → performance', 'fuelperf', C.fuel)); };
  });

  // Overview: the first screen. Status first, then compact metrics, then what is missing and the shortcuts
  const overview = (el) => {
    const t = todayIso();
    const sleep = L(() => rb_slOf(t), null), ready = L(() => hpReady(t), null);
    const ex = L(() => exList(t), []) || [];
    const train = ex.reduce((a, x) => a + (+x.mins || 0), 0);
    const hasF = L(() => hasFood(t), false), tot = hasF ? L(() => totalsOf(t), null) : null, tg = L(() => targets(t), {}) || {};
    const recent = (L(() => {
      const out = [];
      for (let i = 0; i < 7; i++) { const d = shiftIso(t, -i); for (const x of (L(() => exList(d), []) || [])) out.push({ d, title: x.title || x.type || 'Training', mins: +x.mins || 0 }); }
      return out.slice(0, 4);
    }, []) || []);
    const missing = [];
    if (sleep == null) missing.push('Sleep for last night');
    if (ready == null) missing.push('Readiness check-in');
    if (!hasF) missing.push('Food for today');
    const status = missing.length >= 2 ? { t: 'Partial', c: '#e0a94a', s: 'Some records are missing, so this reads from what is logged.' } : ready != null && ready >= 70 ? { t: 'Good', c: '#6fbf8e', s: 'Recovery is on the good side of your logged readiness.' } : ready != null ? { t: 'Take it easy', c: '#e0a94a', s: 'Readiness is lower than usual. Lighter work today may suit you.' } : { t: 'Not enough logged', c: '#8e8aa8', s: 'Log sleep, readiness and food to see your status.' };
    const pct = (v, g) => (v == null || !g ? null : Math.min(100, Math.round(v / g * 100)));
    const metric = (lab, val, sub, col, p) => `<div class="bd-m" style="--c:${col}"><span>${lab}</span><b>${val}</b><small>${sub}</small>${p != null ? `<div class="bd-bar"><i style="width:${p}%"></i></div>` : ''}</div>`;
    el.innerHTML = `<div class="bd-ov">
      <section class="bd-status" style="--c:${C.ov}"><span class="bd-k">Body today</span><h2 class="bd-st" style="color:${status.c}">${status.t}</h2><p>${esc(status.s)}</p>
        <div class="bd-rings">${[['Readiness', ready, ready == null ? null : Math.round(ready) + '%', ready == null ? 0 : ready, '#4fb8c9'], ['Sleep', sleep, sleep == null ? null : sleep.toFixed(1) + ' h', sleep == null ? 0 : Math.min(100, sleep / 8 * 100), '#4da3ff'], ['Calories', tot ? tot.calories : null, tot ? tot.calories.toLocaleString() + ' kcal' : null, pct(tot && tot.calories, tg.calories) || 0, '#6fbf8e']].map(([l, v, txt, p, c]) => `<div class="bd-ring"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="32" fill="none" stroke="currentColor" opacity=".12" stroke-width="8"/>${v == null ? '' : `<circle cx="40" cy="40" r="32" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 32 * (Math.max(0, Math.min(100, p)) / 100)).toFixed(1)} ${(2 * Math.PI * 32).toFixed(1)}" transform="rotate(-90 40 40)"/>`}</svg><div><b>${txt || 'not logged'}</b><small>${l}</small></div></div>`).join('')}</div></section>
      <div class="bd-grid">
        ${metric('Sleep', sleep == null ? 'not logged' : sleep.toFixed(1) + ' h', 'last night', '#4da3ff', pct(sleep, 8))}
        ${metric('Recovery', ready == null ? 'not logged' : Math.round(ready) + '%', 'readiness', '#7cc4f0', ready == null ? null : Math.round(ready))}
        ${metric('Training load', train ? train + ' min' : 'not logged', 'minutes logged today', '#5fd3e6', pct(train, 60))}
        ${metric('Nutrition', tot ? tot.calories.toLocaleString() + ' kcal' : 'not logged', tot ? `protein ${Math.round(tot.protein)} g` : 'no food logged today', '#6fbf8e', pct(tot && tot.calories, tg.calories))}
        ${metric('Energy', 'Check in', 'from Recovery', '#7cc4f0', null)}
      </div>
      <div class="bd-two">
        <section class="bd-card"><h3>Recent activity</h3>${recent.length ? `<ul class="bd-l">${recent.map((x) => `<li><span>${esc(x.title)}</span><small>${x.d === t ? 'today' : esc(fmtD(x.d))}${x.mins ? ' · ' + x.mins + ' min' : ''}</small></li>`).join('')}</ul>` : '<p class="bd-q">No training logged in the last week.</p>'}</section>
        <section class="bd-card"><h3>Missing logs</h3>${missing.length ? `<ul class="bd-l">${missing.map((m) => `<li><span>${esc(m)}</span><small>not logged</small></li>`).join('')}</ul>` : '<p class="bd-q">Nothing is missing for today.</p>'}</section>
      </div>
      <section class="bd-card"><h3>Insight</h3><p class="bd-q">${sleep != null && sleep < 7 ? 'Sleep was under seven hours. Protect tonight’s sleep before adding load.' : ready != null && ready < 60 ? 'Readiness is low. A lighter session is the safer choice today.' : hasF && tot && tg.protein && tot.protein < tg.protein * 0.7 ? 'Protein is well under target so far today.' : 'No clear signal yet. Log sleep, readiness and food for a sharper read.'}</p></section>
      <div class="bd-links"><button type="button" data-goto="recov">Open Recovery Lens</button><button type="button" data-goto="fuel">Open Macro Lens</button></div>
    </div>`;
  };
  HUB.bodyov = overview;
  hubSafe(() => { if (!SUBS.hub.some((x) => x[0] === 'bodyov')) SUBS.hub.push(['bodyov', 'Overview']); });
  hubSafe(() => { HAPP_LBL.bodyov = 'Overview'; });

  // Body palette and nav: applied only while a Body destination is open (removed when you leave), so the rest of the Hub is unchanged
  const _rb = render;
  render = function () { _rb(); hubSafe(() => { const k = h3Active(), inBody = ['bodyov', 'recov', 'fuel', 'growth'].includes(k); const root = document.documentElement; root.classList.toggle('bd-on', inBody); ['bodyov', 'recov', 'fuel', 'growth'].forEach((x) => root.classList.toggle('bd-' + x, inBody && k === x)); }); };

  const st = document.createElement('style'); st.id = 'bd170-css';
  st.textContent = `:root.bd-on{--accent:#5fd3e6 !important}:root.bd-on.bd-recov{--accent:#4da3ff !important}:root.bd-on.bd-fuel{--accent:#6fbf8e !important}:root.bd-on.bd-growth{--accent:#e0a94a !important}:root.bd-on .ap-sub{display:none!important}.bd-ov{display:grid;gap:12px;max-width:1040px;margin:0 auto;--bd:#5fd3e6}
.bd-status{background:linear-gradient(165deg,rgba(95,211,230,.10),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid rgba(95,211,230,.22);border-radius:18px;padding:18px;display:grid;gap:10px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 18px 40px -26px rgba(0,0,0,.85)}
.bd-k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--c);font-weight:650}.bd-st{margin:0;font-size:26px;font-weight:650}.bd-status p{margin:0;color:var(--mute);font-size:14px}
.bd-rings{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.bd-ring{display:grid;justify-items:center;gap:4px;position:relative;color:var(--c,#5fd3e6)}.bd-ring svg{width:76px;height:76px}.bd-ring div{display:grid;justify-items:center;text-align:center}.bd-ring b{font-size:12px;font-variant-numeric:tabular-nums;color:var(--fg)}.bd-ring small{font-size:10px;color:var(--mute)}
.bd-grid{display:grid;gap:10px;grid-template-columns:repeat(2,minmax(0,1fr))}.bd-grid>.bd-m:last-child:nth-child(odd){grid-column:1/-1}@media (min-width:900px){.bd-grid{grid-template-columns:repeat(5,minmax(0,1fr))}}
.bd-m{background:linear-gradient(165deg,color-mix(in srgb,var(--c) 8%,transparent),rgba(255,255,255,.01));border:1px solid color-mix(in srgb,var(--c) 22%,transparent);border-radius:14px;padding:12px;display:grid;gap:3px;min-width:0}.bd-m span{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--mute)}.bd-m b{font-size:18px;font-variant-numeric:tabular-nums}.bd-m small{font-size:12px;color:var(--mute)}
.bd-bar{height:5px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden;margin-top:4px}.bd-bar i{display:block;height:100%;background:var(--c);border-radius:99px}
.bd-two{display:grid;gap:10px}@media (min-width:900px){.bd-two{grid-template-columns:1fr 1fr}}
.bd-card{background:linear-gradient(165deg,rgba(95,211,230,.06),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid rgba(95,211,230,.16);border-radius:16px;padding:14px;display:grid;gap:8px;align-content:start}.bd-card h3{margin:0;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--mute);font-weight:650}
.bd-l{list-style:none;margin:0;padding:0;display:grid;gap:2px}.bd-l li{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid rgba(255,255,255,.06);padding:7px 0;font-size:14px}.bd-l small{color:var(--mute);font-size:12px}.bd-q{margin:0;color:var(--mute);font-size:13px}
.bd-links{display:flex;gap:8px;flex-wrap:wrap}.bd-links button{font:inherit;font-size:13px;color:#bfeaf3;background:rgba(95,211,230,.1);border:1px solid rgba(95,211,230,.35);border-radius:99px;padding:8px 14px;cursor:pointer}
.bd-sub{margin-top:18px;border-top:1px solid color-mix(in srgb,var(--c) 30%,transparent);padding-top:12px;display:grid;gap:8px}.bd-sub>h3{margin:0;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--c);font-weight:700}`;
  if (!document.getElementById('bd170-css')) document.head.appendChild(st);
})();
