// ===== hub161: remove the duplicate review pages from the menu. Nothing is deleted: the pages and their data stay.
// Life Intelligence is switched off in the app list (the same switch as Applications). Weekly report card is taken out of
// the Life app. Weekly review already lives in the 2027 Planner.
(function () {
  hubSafe(() => {
    const D = doc('hub-apps2') || (cache['hub-apps2'] = { v: 1, off: [], last: {}, home: { hide: [] } });
    D.off = [...new Set([...(D.off || []), 'intel'])];
    persist('hub-apps2');
    const hide = ['report'];
    const strip = (arr) => (arr || []).filter((p) => !hide.includes(p));
    const L = HubApps.get('glife');
    if (L) { L.tabs = strip(L.tabs); L.pages = strip(L.pages); if (L.__pages) L.__pages = strip(L.__pages); }
    if (GR_TREE.glife) GR_TREE.glife = GR_TREE.glife.filter((n) => n.id !== 'report');
  });
})();
