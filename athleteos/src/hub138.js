// ===== hub138: the seven apps. Command Inbox joins Plan, Life Systems joins Life, Basketball Development Center joins Training.
// Nothing is deleted: pages and data are unchanged; the three old apps stop being separate apps.
(function () {
  const apply = () => {
    const P = HubApps.get('gplan'), LF = HubApps.get('glife'), T = HubApps.get('gstr');
    const CI = HubApps.get('cmdinbox'), LS = HubApps.get('lifesys'), BD = HubApps.get('bdc');
    if (!P || !LF || !T || !CI || !LS || !BD) return;
    if (P.__folded) return; P.__folded = true;
    const pagesOf = (a) => (a && (a.__pages || a.pages)) || [];
    const uniq = (xs) => [...new Set(xs)];
    const fold = (target, src) => {
      target.tabs = uniq([...(target.tabs || []), ...(src.tabs || [])]);
      target.pages = uniq([...(target.pages || []), ...pagesOf(src)]);
      src.kind = 'part'; src.group = target.id; src.pages = []; src.tabs = [];
    };
    fold(P, CI);
    fold(LF, LS);
    fold(T, BD);
    hubSafe(() => hubSyncApps());
  };
  queueMicrotask(() => hubSafe(apply));
})();
