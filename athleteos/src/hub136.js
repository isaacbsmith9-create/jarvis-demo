// ===== hub136: Training is one app: lifting, workouts, records and basketball (shooting, Game Day, IQ Lab, development).
// Nothing is deleted: pages and data are unchanged. The old Basketball group stops being its own app.
(function () {
  const apply = () => {
    const T = HubApps.get('gstr'), B = HubApps.get('gbb'); if (!T || !B) return;
    if (T.__trainSplit) return; T.__trainSplit = true;
    const bPages = (B.__pages || B.pages || []).filter((p) => p !== 'gbbd');
    T.name = 'Training';
    T.desc = 'Basketball and lifting: shooting, games, IQ, workouts and records.';
    T.tabs = [...new Set([...(T.tabs || []), 'shoot', 'gameday', 'iqhub'])];
    T.pages = [...new Set([...(T.pages || []), ...bPages])];
    B.kind = 'part'; B.group = 'gstr'; B.pages = []; B.tabs = [];
    hubSafe(() => hubSyncApps());
  };
  queueMicrotask(() => hubSafe(apply));
})();
