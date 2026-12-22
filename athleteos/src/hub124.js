// ===== hub124: Hour map — each hour of a day colored by what it was. Pick a category, then tap hours to fill them.
// Stored in the Hub db as doc hub-hours { v, days: { "YYYY-MM-DD": [24 values, each a category key or null] } }.
// Monthly totals count only filled hours. Nothing is guessed: an unfilled hour stays empty.
const HR_CATS = [['sleep', 'Sleep', '#4c5a8a'], ['school', 'School', '#c9a45c'], ['training', 'Training', '#5fae8f'], ['study', 'Study', '#8b86c9'], ['free', 'Phone / free', '#7a766e'], ['family', 'Family & friends', '#d98a6a'], ['other', 'Other', '#3d3b37']];
const HR = { day: null, cat: null, month: null };
const hrDoc = () => doc('hub-hours') || (cache['hub-hours'] = { v: 1, days: {} });
const hrDay = (d) => { const D = hrDoc(); return D.days[d] || Array(24).fill(null); };
const hrHour = (h) => (h === 0 ? '12a' : h < 12 ? h + 'a' : h === 12 ? '12p' : (h - 12) + 'p');
const hrCat = (k) => HR_CATS.find((c) => c[0] === k);

const hrCss = () => { if (document.getElementById('hr-css')) return; const s = document.createElement('style'); s.id = 'hr-css'; s.textContent = `
.hr{display:grid;gap:14px}
.hr h1{margin:0;font-size:26px;font-weight:600}
.hr p{margin:0;color:var(--muted);font-size:14px;line-height:1.45}
.hr-nav{display:flex;align-items:center;justify-content:space-between;gap:8px}
.hr-nav b{font-size:17px;font-weight:600}
.hr-cats{display:flex;gap:6px;flex-wrap:wrap}
.hr-cat{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:transparent;color:var(--fg);border-radius:99px;padding:6px 11px;font:inherit;font-size:13px;cursor:pointer;min-height:32px}
.hr-cat i{width:10px;height:10px;border-radius:50%;background:var(--c)}
.hr-cat.on{border-color:var(--accent);background:var(--accent-soft)}
.hr-grid{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}
.hr-h{position:relative;aspect-ratio:1.1;border-radius:12px;background:var(--surface-2);border:1px solid var(--line);color:var(--muted);font:inherit;font-size:12px;cursor:pointer;display:flex;align-items:flex-end;justify-content:flex-start;padding:5px 6px;min-height:40px;font-variant-numeric:tabular-nums}
.hr-h.f{color:#fff;border-color:transparent;text-shadow:0 1px 2px rgba(0,0,0,.35)}
.hr-h.arm:focus-visible,.hr-h:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.hr-sum{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px;display:grid;gap:10px}
.hr-sum h2{margin:0;font-size:13px;font-weight:600;color:var(--muted);letter-spacing:.02em}
.hr-bar{display:flex;height:14px;border-radius:99px;overflow:hidden;background:var(--line)}
.hr-bar i{display:block;height:100%}
.hr-row{display:grid;grid-template-columns:12px 1fr auto auto;gap:10px;align-items:center;font-size:14px}
.hr-row i{width:10px;height:10px;border-radius:50%;background:var(--c)}
.hr-row span{color:var(--muted);font-variant-numeric:tabular-nums}
.hr-e{margin:0;color:var(--muted);font-size:14px}
.hr-tip{margin:0;font-size:13px;color:var(--muted)}
`; document.head.appendChild(s); };

function hrSet(d, h, cat) { const D = hrDoc(); const row = (D.days[d] || (D.days[d] = Array(24).fill(null))); row[h] = cat; persist('hub-hours'); }

function hrMonth(m) {
  const D = hrDoc(), out = Object.fromEntries(HR_CATS.map(([k]) => [k, 0])); let total = 0;
  for (const [d, row] of Object.entries(D.days)) { if (d.slice(0, 7) !== m) continue; for (const v of row) if (v && out[v] != null) { out[v]++; total++; } }
  return { out, total };
}

function hrRender(el) {
  hrCss(); g27Css(); f27Css();
  const t = todayIso();
  HR.day = HR.day || t; HR.month = HR.month || t.slice(0, 7);
  const row = hrDay(HR.day), M = hrMonth(HR.month);
  const dl = parseIso(HR.day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const ml = parseIso(HR.month + '-01').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const bar = M.total ? `<div class="hr-bar" role="img" aria-label="Share of logged hours">${HR_CATS.filter(([k]) => M.out[k]).map(([k, , c]) => `<i style="width:${(M.out[k] / M.total * 100).toFixed(2)}%;background:${c}"></i>`).join('')}</div>` : '';
  el.innerHTML = `<div class="f27 hr">
    <header><h1>Hour map</h1><p>Pick a category, then tap the hours it covered. Fill it in as the day goes, or at night.</p></header>
    <div class="hr-nav"><button type="button" class="g27-btn" data-hrd="-1" aria-label="Previous day">‹</button><b>${dl}</b><button type="button" class="g27-btn" data-hrd="1" aria-label="Next day">›</button></div>
    <div class="hr-cats" role="group" aria-label="Category">${HR_CATS.map(([k, n, c]) => `<button type="button" class="hr-cat ${HR.cat === k ? 'on' : ''}" data-hrc="${k}" style="--c:${c}" aria-pressed="${HR.cat === k}"><i></i>${n}</button>`).join('')}</div>
    <p class="hr-tip">${HR.cat ? `Tap hours to mark them as ${hrCat(HR.cat)[1]}. Tap a filled hour again to clear it.` : 'Pick a category first.'}</p>
    <div class="hr-grid">${row.map((v, h) => { const c = v ? hrCat(v) : null; return `<button type="button" class="hr-h ${c ? 'f' : ''}" data-hrh="${h}" style="${c ? `background:${c[2]}` : ''}" aria-label="${hrHour(h)} ${c ? c[1] : 'not filled'}">${hrHour(h)}</button>`; }).join('')}</div>
    <section class="hr-sum"><div class="hr-nav"><h2>${ml}</h2><span class="hr-tip">${M.total ? `${M.total} hours logged` : 'Nothing logged this month'}</span></div>
      <div class="hr-nav"><button type="button" class="g27-btn" data-hrm="-1" aria-label="Previous month">‹ Month</button><button type="button" class="g27-btn" data-hrm="1" aria-label="Next month">Month ›</button></div>
      ${M.total ? `${bar}${HR_CATS.map(([k, n, c]) => `<div class="hr-row"><i style="--c:${c}"></i><b style="font-weight:500">${n}</b><span>${M.out[k]} h</span><span>${Math.round(M.out[k] / M.total * 100)}%</span></div>`).join('')}` : '<p class="hr-e">Fill some hours and your monthly totals and percentages appear here. Only filled hours count.</p>'}
    </section></div>`;
  el.querySelectorAll('[data-hrc]').forEach((b) => b.onclick = () => { HR.cat = HR.cat === b.dataset.hrc ? null : b.dataset.hrc; hrRender(el); });
  el.querySelectorAll('[data-hrh]').forEach((b) => b.onclick = () => { const h = +b.dataset.hrh; if (!HR.cat) { hrRender(el); return; } const cur = row[h]; hrSet(HR.day, h, cur === HR.cat ? null : HR.cat); hrRender(el); });
  el.querySelectorAll('[data-hrd]').forEach((b) => b.onclick = () => { HR.day = shiftIso(HR.day, +b.dataset.hrd); HR.month = HR.day.slice(0, 7); hrRender(el); });
  el.querySelectorAll('[data-hrm]').forEach((b) => b.onclick = () => { const [y, m] = HR.month.split('-').map(Number), d = new Date(y, m - 1 + +b.dataset.hrm, 1); HR.month = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); hrRender(el); });
}

HUB.hours = (el) => hrRender(el);
SUBS.hub.push(['hours', 'Hour map']);
H3_I.hours = APIC.calendar || APIC.today;
{ const g = H3_GROUPS.find((x) => x[0] === 'Plan'); if (g && !g[1].includes('hours')) g[1].push('hours'); }
