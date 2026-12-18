// ===== hub137: Life (school and money), Mission Control (goals) and Directors are their own apps.
// Nothing is deleted: pages and data are unchanged; the groups these pages came from stop being separate apps.
(function () {
  const apply = () => {
    const LF = HubApps.get('glife'), SC = HubApps.get('gschool'), MO = HubApps.get('gmoney');
    const MC = HubApps.get('ggrow'), JV = HubApps.get('jarvis'), G27 = HubApps.get('g27');
    if (!LF || !MC || !JV) return;
    if (LF.__lifeSplit) return; LF.__lifeSplit = true;
    const pagesOf = (a) => (a && (a.__pages || a.pages)) || [];
    const uniq = (xs) => [...new Set(xs)];
    // Life: School and Money
    LF.name = 'Life'; LF.desc = 'School, money, your day and life balance.';
    LF.tabs = uniq([...(LF.tabs || []), ...(SC ? (SC.tabs || []) : []), ...(MO ? (MO.tabs || []) : [])]);
    LF.pages = uniq([...(LF.pages || []), ...pagesOf(SC), ...pagesOf(MO)]);
    for (const x of [SC, MO]) if (x) { x.kind = 'part'; x.group = 'glife'; x.pages = []; x.tabs = []; }
    // Mission Control: goals, 2027 goals, missions and graphs
    MC.name = 'Mission Control'; MC.desc = 'Goals, 2027 goals, missions, weekly check-ins and graphs.';
    if (G27) { MC.pages = uniq([...(MC.pages || []), 'g27']); MC.tabs = uniq([...(MC.tabs || []), 'g27']); }
    // Directors: the Jarvis app, opening on the director pages
    JV.name = 'Directors'; JV.desc = 'Your directors, their recommendations and the Coach.';
    JV.home = 'directors'; JV.kind = 'app';
    JV.tabs = uniq(['directors', 'jbrief', 'aicoach', 'cc', ...(JV.tabs || [])]);
    hubSafe(() => hubSyncApps());
  };
  queueMicrotask(() => hubSafe(apply));
})();
