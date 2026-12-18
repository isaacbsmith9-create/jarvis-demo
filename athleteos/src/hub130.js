// ===== hub130: one menu entry per area. A page that belongs to an app (Body, Life, Plan, School, Growth, JARVIS, Money...)
// is reached from that app's tab strip, not as its own menu line. Pages, data and app homes are unchanged; the menu is shorter.
// Also: a page id listed twice in the menu shows once.
(function () {
  const innerPages = () => {
    const inner = new Set();
    for (const k of Object.keys(HAPPS || {})) { const A = HAPPS[k]; for (const p of (A.pages?.() || [])) if (p !== A.home) inner.add(p); }
    return inner;
  };
  const _nvTree = nvTree;
  nvTree = function () {
    const inner = innerPages(), seen = new Set();
    return _nvTree().map(([k, l, ic, ps]) => [k, l, ic, ps.filter((p) => {
      if (inner.has(p) || seen.has(p)) return false;
      seen.add(p); return true;
    })]).filter((s) => s[3].length);
  };
  queueMicrotask(() => hubSafe(() => { const T = nvTree(); H3_GROUPS.length = 0; for (const [, l, , ps] of T) H3_GROUPS.push([l, ps]); }));
})();
