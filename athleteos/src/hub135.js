// ===== hub135: Body is sleep, recovery and nutrition. Workouts, history and records move to Strength (Training).
// Nothing is deleted: the pages and data are unchanged; only which app shows them changes.
(function () {
  const apply = () => {
    const B = HubApps.get('gbody'), T = HubApps.get('gstr'); if (!B || !T) return;
    if (B.__bodySplit) return; B.__bodySplit = true;
    const moveOut = ['workouts', 'whistory', 'records', 'frathlete'];
    const keep = (xs) => (xs || []).filter((p) => !moveOut.includes(p));
    B.tabs = keep(B.tabs); B.pages = keep(B.pages);
    if (B.__pages) B.__pages = keep(B.__pages);
    T.tabs = [...new Set([...(T.tabs || []), 'workouts', 'whistory', 'records'])];
    T.pages = [...new Set([...(T.pages || []), ...moveOut])];
    B.desc = 'Sleep, recovery, strain, nutrition and water.';
    T.desc = 'Workouts, strength, lifting history and records.';
    hubSafe(() => hubSyncApps());
  };
  queueMicrotask(() => hubSafe(apply));
})();
