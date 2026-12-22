// ===================== Color + motion pass: Habits, cards, buttons, transitions =====================
// Habits: each habit gets its own bright color (its row, its 28-day squares, its Done button) and a progress header.
const HB_PAL = ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#a855f7', '#06b6d4', '#ef4444', '#84cc16'];
{ const _h = HUB.habits; HUB.habits = (el) => { _h(el); hubSafe(() => {
  const D = hbDoc(), t = todayIso(), L = D.list || [], done = L.filter((h) => hbDone(h, t)).length;
  el.querySelectorAll('.hab-full > li').forEach((li, i) => { const h = L[i]; if (!h) return; const c = HB_PAL[i % HB_PAL.length]; li.style.setProperty('--hc', c); li.classList.add('hb-row'); if (hbDone(h, t)) li.classList.add('hb-today');
    li.querySelector(`[data-hab="${h.id}"]`)?.classList.add('hb-do'); li.querySelectorAll('[data-habmv], [data-habrm]').forEach((b) => b.classList.add('ghost', 'hb-mini')); });
  const pct = L.length ? Math.round(done / L.length * 100) : 0;
  el.querySelector('.hub-head')?.insertAdjacentHTML('afterend', L.length ? `<section class="card hb-sum"><div class="hb-ring" style="--p:${pct}"><b>${done}/${L.length}</b><small>today</small></div><div><b>${done === L.length ? 'All done today 🔥' : `${L.length - done} to go today`}</b><small>Auto habits check themselves from your apps. Tap Done for the rest.</small></div></section>` : '');
}); }; }
