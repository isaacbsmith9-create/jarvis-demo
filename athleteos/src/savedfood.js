// ===================== Hub: your saved MacroLens foods in quick add + end of day =====================
// MacroLens saved meals (core.meals) and your foods (core.custom) are matched by name in Hub quick add, voice and end of
// day ("had my creami" → Ninja Creami protein ice cream with its exact macros). A name matches on 2+ of its words (4+
// letters) or one distinctive word (6+ letters, e.g. "creami", "fairlife"); "2 creamis" / "double" = 2 servings.
const SF_STOP = new Set(['protein', 'scoop', 'cups', 'with', 'milk', 'bottle', 'international', 'chocolate', 'vanilla', 'shake', 'serving']);
function sfList() {
  const C = doc('core') || {}, out = [];
  for (const m of C.meals || []) { const s = (k) => Math.round((m.items || []).reduce((a, x) => a + (Number(x[k]) || 0) * (Number(x.servings) || 1), 0)); out.push({ name: m.name, calories: s('calories'), protein: s('protein'), carbs: s('carbs'), fat: s('fat') }); }
  for (const f of C.custom || []) out.push({ name: f.name, calories: Math.round(f.calories || 0), protein: Math.round(f.protein || 0), carbs: Math.round(f.carbs || 0), fat: Math.round(f.fat || 0) });
  return out.map((x) => ({ ...x, keys: [...new Set(x.name.toLowerCase().replace(/\(.*?\)/g, '').split(/[^a-z]+/).filter((w) => w.length >= 4 && !SF_STOP.has(w)))] }));
}
function sfMatch(raw) {
  const s = ' ' + String(raw).toLowerCase().replace(/[^a-z0-9]+/g, ' ') + ' ';
  let best = null, score = 0;
  for (const x of sfList()) { const hit = x.keys.filter((k) => new RegExp(`\\b${k}s?\\b`).test(s)); const sc = hit.length >= 2 ? hit.length + 1 : hit.some((k) => k.length >= 6) ? 1.5 : 0; if (sc > score) { score = sc; best = x; } }
  if (!best) return null;
  const n = Number((s.match(/\b(\d)\s+[a-z]/) || [])[1]) || (/\bdouble\b|\btwo\b/.test(s) ? 2 : 1);
  return { ...best, servings: n };
}
const sfTxt = () => sfList().slice(0, 15).map((x) => `${x.name}: ${x.calories} cal, ${x.protein} P, ${x.carbs} C, ${x.fat} F`).join('; ');
{ const _g = capGuess; capGuess = function (raw) {
  const g = _g(raw); if (!['task', 'ml', 'food'].includes(g.dest) && !(g.dest === 'done' && !/shot|shoot|threes|\b3s\b|jumper|free throw|\bmin|hour|workout|lift|practice/i.test(raw))) return g;
  const m = sfMatch(raw); if (!m) return g;
  const s = raw.toLowerCase(), h = new Date().getHours(), meal = Object.entries(R1_MEALKW).find(([k]) => s.includes(k))?.[1] || g.meal || (h < 11 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snacks');
  return { dest: 'food', title: m.servings > 1 ? `${m.name} ×${m.servings}` : m.name, meal, calories: m.calories * m.servings, protein: m.protein * m.servings, carbs: m.carbs * m.servings, fat: m.fat * m.servings, date: g.date && g.date <= todayIso() ? g.date : todayIso() };
}; }
window.Ecosystem = { ...(window.Ecosystem || {}), savedFoods: { list: sfList, match: sfMatch } };
