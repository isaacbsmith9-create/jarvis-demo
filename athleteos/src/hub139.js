// ===== hub139: the Apps sheet lists the seven apps; the home screen loses its old chips (Flow view, Week calendar,
// New home preview). The Watched college basketball switch stays. Nothing is deleted; pages and data are unchanged.
(function () {
  const SEVEN = [['gplan', 'Plan', 'calendar'], ['gstr', 'Training', 'workouts'], ['gbody', 'Body', 'recovery'], ['ghab', 'Habits', 'habits'], ['glife', 'Life', 'life'], ['ggrow', 'Mission Control', 'goals'], ['jarvis', 'Directors', 'directors']];
  const pageFor = (appId) => {
    const a = HubApps.get(appId); if (!a) return null;
    const cands = [a.home, ...(a.tabs || [])].filter(Boolean);
    return cands.find((p) => SUBS.hub.some((s) => s[0] === p)) || null;
  };
  const sevenSections = () => SEVEN.map(([id, label, icon]) => {
    const p = pageFor(id);
    return [id, label, icon, p ? [p] : []];
  }).filter((s) => s[3].length);
  const _nvTree = nvTree;
  nvTree = function () { return sevenSections(); };
  const clearChips = () => {
    document.querySelectorAll('[data-f27flow],[data-f27cal],[data-h2open]').forEach((b) => b.remove());
    document.querySelectorAll('.f27-allbar').forEach((bar) => { if (!bar.children.length) bar.remove(); });
  };
  const _render = render;
  render = function () { _render(); clearChips(); };
  queueMicrotask(() => hubSafe(() => { const T = nvTree(); H3_GROUPS.length = 0; for (const [, l, , ps] of T) H3_GROUPS.push([l, ps]); }));
})();
// Bottom bar: four of the seven apps; More opens the seven-app sheet.
queueMicrotask(() => hubSafe(() => {
  const pick = (appId) => { const a = HubApps.get(appId); if (!a) return null; return [a.home, ...(a.tabs || [])].find((p) => p && SUBS.hub.some((s) => s[0] === p)) || null; };
  const picks = ['gplan', 'gstr', 'gbody', 'ghab'].map(pick).filter(Boolean);
  if (picks.length) { H3_MOBILE.length = 0; H3_MOBILE.push(...picks); }
}));
// Body overview: the leftover "Athlete OS" tile goes. Its pages already live in Training (hub135), so the box only repeated them.
queueMicrotask(() => hubSafe(() => {
  const gb = GR_DEF.find((x) => x.id === 'gbody'); if (gb) gb.parts = gb.parts.filter((p) => p !== 'athlete');
  const B = HubApps.get('gbody'); if (B && B.parts) B.parts = B.parts.filter((p) => p !== 'athlete');
  if (GR_TREE.gbody) GR_TREE.gbody = GR_TREE.gbody.filter((n) => n.id !== 'athlete');
}));
