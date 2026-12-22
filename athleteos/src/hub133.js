// ===== hub133: Habits becomes its own app. It leaves the Growth & Missions group and opens on the habits page.
// Nothing is deleted: the habit pages and their data are unchanged.
(function () {
  const apply = () => {
    if (HubApps.list.some((x) => x.id === 'ghab')) return;
    const G = HubApps.get('ggrow'); if (!G) return;
    const keep = (xs) => (xs || []).filter((p) => p !== 'habits' && p !== 'routines');
    G.tabs = keep(G.tabs); G.pages = keep(G.pages);
    const gr = HubApps.get('growth'); if (gr) { gr.__pages = keep(gr.__pages || gr.pages); gr.pages = keep(gr.pages); }
    HubApps.register({ id: 'ghab', kind: 'app', name: 'Habits', icon: 'goals', color: '#4cc26e', home: 'habits', version: '3.0',
      desc: 'Daily habits, routines and how they are going.', tabs: ['habits', 'routines'], pages: ['habits', 'routines'],
      owns: ['hub-habits'], reads: ['hub-habits'], directors: [], events: [] });
    hubSafe(() => hubSyncApps());
  };
  queueMicrotask(() => hubSafe(apply));
})();
