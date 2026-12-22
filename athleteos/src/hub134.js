// ===== hub134: Plan is its own app. The planner and tasks leave Life, so they live in one place: Planning.
// Nothing is deleted; the pages and data are unchanged.
(function () {
  const apply = () => {
    const L = HubApps.get('glife'), P = HubApps.get('gplan'); if (!L || !P) return;
    if (L.__planSplit) return; L.__planSplit = true;
    const out = (xs) => (xs || []).filter((p) => p !== 'planner' && p !== 'tasks');
    L.tabs = out(L.tabs); L.pages = out(L.pages);
    const want = ['planner', 'calendar', 'week', 'weekplan', 'tasks', 'inbox', 'command', 'tdash'];
    const have = (P.pages || []).concat(P.__pages || []);
    P.tabs = want.filter((p) => have.includes(p) || ['planner', 'calendar', 'tasks', 'tdash'].includes(p));
    P.name = 'Plan';
    P.desc = 'Calendar, day planner, week plan, tasks and time stats.';
    hubSafe(() => hubSyncApps());
  };
  queueMicrotask(() => hubSafe(apply));
})();
