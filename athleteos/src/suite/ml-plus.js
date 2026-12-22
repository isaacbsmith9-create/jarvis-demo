// MacroLens polish (Hub build only): Insights toggle, short-lived reminders.
(function mlPlus() {
  const V = document.getElementById('view-today'); if (!V) return;
  let open = false; try { open = localStorage.getItem('mlp-open') === '1'; } catch (e) {}
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mlp-more';
  btn.innerHTML = '<span><b>Insights &amp; breakdowns</b><small>Split, meal-by-meal, scores, protein spread, nutrients</small></span><i>›</i>';
  V.appendChild(btn); V.classList.toggle('mlp-open', open);
  btn.addEventListener('click', () => { open = !open; V.classList.toggle('mlp-open', open); try { localStorage.setItem('mlp-open', open ? '1' : '0'); } catch (e) {} if (open) setTimeout(() => btn.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); });
  // reminders slide in above the tab bar and leave on their own after 9 s
  const R = document.getElementById('reminder'); let t = null;
  if (R) new MutationObserver(() => { clearTimeout(t); if (!R.hidden) t = setTimeout(() => { R.hidden = true; }, 9000); }).observe(R, { attributes: true, attributeFilter: ['hidden'] });
})();
// Same water goal as the Hub: use the goal the Hub saved on the day; if the Hub hasn't run yet today, use the same formula
// (base + 8 oz per 30 min of training, +25% for games or RPE 7+; benched/watched games don't count).
(function mlWater() {
  if (typeof targets !== 'function') return; const _t = targets;
  targets = function (date) { const t = _t(date); try { const d = date ? dayDoc(date) : null; if (!d) return t; if (d.waterGoal && d.waterGoal.oz >= 32) { t.waterOz = d.waterGoal.oz; return t; }
    const c = core() || {}, base = Number(c.prefs?.waterGoal) >= 32 ? Number(c.prefs.waterGoal) : (c.targets?.waterOz || t.waterOz), pr = d.practice, ex = d.exercise || [];
    const pm = pr && !/^(sit|watch|bench|film)\b/i.test(pr.title || '') ? Number(pr.mins) || 0 : 0, em = ex.reduce((a, x) => a + (Number(x.mins) || 0), 0), mins = Math.max(pm, em), hard = ex.some((x) => Number(x.rpe) >= 7) || pr?.type === 'game';
    t.waterOz = base + Math.round(mins / 30 * 8 * (hard ? 1.25 : 1) / 4) * 4; } catch (e) {} return t; };
  try { if (typeof render === 'function') render(); } catch (e) {}
})();
