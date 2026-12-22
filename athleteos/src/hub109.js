// ===================== Hub · Home cleanup (layout pass over what's already there) =====================
// No new data. It removes duplicates, tightens long lists, and moves "Rest of today" up next to Right now.
//   · Rest of today: tappable timeline (same menu as Planning: done / move / skip / delete) replaces the plain Upcoming list
//   · Quick log habits: 2-column tiles; auto-tracked habits fold into one line
//   · Food chips: one swipeable row; "Eat again" hides when the Right now meal card already shows the same foods
//   · Applications grid hides (Your apps already shows every group); the dangling "tasks due" line hides when Right now lists them
//   · Director activity: rows instead of a text block
function p9_today() { const t = todayIso(), n = nowM(), I = (hubSafe(() => dpItems(t), []) || []).filter((x) => x.end > n), tm = shiftIso(t, 1);
  const L = I.length ? I : (hubSafe(() => dpItems(tm), []) || []), d = I.length ? t : tm; if (!L.length) return '';
  const cur = L.find((x) => d === t && x.st <= n && x.end > n), nx = cur || L[0], mins = nx.st - n;
  return `<section class="p9-rt" data-p8d="${d}"><div class="p9-rt-h"><div><small>${d === t ? 'Rest of today' : 'Tomorrow'}</small><h3>${cur ? `Now: ${esc(cur.title)}` : d === t ? `${esc(nx.title)} ${mins < 60 ? `in ${mins} min` : `at ${esc(p8_clk(nx.st))}`}` : `${L.length} thing${L.length > 1 ? 's' : ''} lined up`}</h3></div><button type="button" class="btn sm" data-h3go="planner">Plan</button></div>
    <ol>${L.slice(0, 6).map((x) => `<li style="--c:${p8_color(x)}" class="${cur === x ? 'now' : ''}"><button type="button" data-p8m="${esc(p8_ref(x))}"><time>${esc(p8_clk(x.st))}</time><span><b>${esc(x.title)}</b><small>${esc(p8_kind(x))} · ${p8_dur(x.mins)}</small></span><i>⋯</i></button></li>`).join('')}</ol>${L.length > 6 ? `<button type="button" class="linkish tiny" data-h3go="planner">+${L.length - 6} more in Planning</button>` : ''}</section>`; }
hubSafe(() => { const _h = HUB.home; HUB.home = (el) => { _h(el); hubSafe(() => p9_tidy(el)); }; });
function p9_tidy(el) {
  const q = (s) => el.querySelector(s), qa = (s) => [...el.querySelectorAll(s)];
  // rest of today, right under Right now (or the game banner)
  qa('.hc').filter((s) => /^\s*Upcoming/.test(s.innerText)).forEach((s) => s.remove());
  const rt = p9_today(); if (rt) { const anchor = q('.gdy-ban') || q('.aph-h') || q('.rn'); anchor?.insertAdjacentHTML('afterend', rt); }
  // your 3 things next to it
  const thr = q('.hc-today'); const p9 = q('.p9-rt'); if (thr && p9) { thr.classList.add('p9-thr'); p9.after(thr); }
  if (q('.rn')) thr?.querySelector('p.small')?.remove();
  // duplicates
  qa('.hc').filter((s) => s.querySelector('.aph-grid')).forEach((s) => s.remove());
  const rnFood = qa('.rn-c').some((c) => c.querySelector('[data-faname]') || /Log (breakfast|lunch|dinner)/.test(c.innerText));
  if (rnFood) q('.fa')?.remove();
  // habits: tiles + auto line
  const H = q('.ql-habs'); if (H && !H.dataset.p9) { H.dataset.p9 = 1; const au = [...H.querySelectorAll('.ql-hab.auto')], on = au.filter((x) => x.classList.contains('on'));
    au.forEach((x) => x.remove()); if (au.length) H.insertAdjacentHTML('afterend', `<details class="p9-auto"><summary><b>Auto-tracked</b><span>${on.length}/${au.length} done</span>${on.map((x) => `<em>✓ ${esc(x.innerText.replace(/✓|auto/g, '').trim())}</em>`).join('')}</summary><div>${au.map((x) => `<span class="${x.classList.contains('on') ? 'on' : ''}">${x.classList.contains('on') ? '✓' : '○'} ${esc(x.innerText.replace(/✓|auto/g, '').trim())}</span>`).join('')}</div><p class="tiny muted">These check themselves off from what you log.</p></details>`); }
  // director rows
  qa('.hc').filter((s) => /^\s*Director activity/.test(s.innerText)).forEach((s) => { s.classList.add('p9-dir'); s.querySelectorAll('p.small').forEach((p) => { p.innerHTML = p.innerHTML.replace(/<b>Director:<\/b>\s*/i, '').replace(/^Director:\s*/i, ''); }); });
}
// ---------- Habits: reorder / remove only in edit mode, so the list is just your habits ----------
let p9_habEdit = false;
hubSafe(() => { const _h = HUB.habits; HUB.habits = (el) => { _h(el); hubSafe(() => { const U = el.querySelector('.hab-full'); if (!U) return; U.classList.toggle('p9-ed', p9_habEdit);
  U.closest('section')?.insertAdjacentHTML('afterbegin', `<div class="p9-habbar"><b>${U.children.length} habits</b><button type="button" class="btn sm${p9_habEdit ? ' primary' : ''}" data-p9habed>${p9_habEdit ? 'Done editing' : 'Edit list'}</button></div>`); }); }; });
document.addEventListener('click', (e) => { if (e.target.closest('[data-p9habed]')) { p9_habEdit = !p9_habEdit; refresh(); } });
