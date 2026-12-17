// ===== Unslop pass: interface icons are one line set, not emoji =====
// Emoji typed by the user (notes, foods, tasks) are data and stay as typed.
const US_I = {
  body: '<path d="M6.5 6.5 17.5 17.5M4 9l5-5M15 20l5-5M3 12l9-9M12 21l9-9"/>',
  game: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5v17M6 6c2.5 2 2.5 10 0 12M18 6c-2.5 2-2.5 10 0 12"/>',
  directors: '<path d="M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3zM9.5 20.5h5"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="m8 12 3 3 5-6"/>',
  insights: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  projects: '<rect x="3.5" y="4" width="7" height="7" rx="1.5"/><rect x="13.5" y="4" width="7" height="7" rx="1.5"/><rect x="3.5" y="14" width="7" height="6" rx="1.5"/><rect x="13.5" y="14" width="7" height="6" rx="1.5"/>',
  notes: '<path d="M6 3.5h9l3.5 3.5v13.5H6z"/><path d="M9 11h6M9 15h6"/>',
  decide: '<path d="M12 4v16M5 8h14M5 8l-2.5 6a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z"/>',
  report: '<path d="M5 4h11v16H6a1 1 0 0 1-1-1z"/><path d="M16 8h3v11a1 1 0 0 1-2 0M8 8h5M8 12h5M8 16h3"/>',
  fuel: '<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 0-3 3-3 7h3v11"/>',
  life: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  plan: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  jarvis: '<path d="M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3zM9.5 20.5h5"/>',
  jbrief: '<path d="M5 4h11v16H6a1 1 0 0 1-1-1z"/><path d="M16 8h3v11a1 1 0 0 1-2 0M8 8h5M8 12h5"/>',
  jrecs: '<path d="M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3zM9.5 20.5h5"/>',
  dxassign: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3"/>',
  jprojects: '<rect x="3.5" y="4" width="7" height="7" rx="1.5"/><rect x="13.5" y="4" width="7" height="7" rx="1.5"/><rect x="3.5" y="14" width="17" height="6" rx="1.5"/>',
  meetings: '<circle cx="9" cy="9" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 19a4 4 0 0 1 6 0"/>',
  decisions: '<path d="M12 4v16M5 8h14M5 8l-2.5 6a3 3 0 0 0 5 0zM19 8l-2.5 6a3 3 0 0 0 5 0z"/>',
  jintel: '<circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
  jactivity: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  jdirs: '<circle cx="9" cy="9" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 19a4 4 0 0 1 6 0"/>',
  create: '<path d="M12 5v14M5 12h14"/>', home: '<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  activity: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5h4"/>', routines: '<path d="M7 5v14l11-7z"/>',
  lifeline: '<path d="M12 21v-8M12 13c0-4 3-6 7-6 0 4-3 6-7 6zM12 15c0-3-2-5-6-5 0 3 2 5 6 5z"/>',
  history: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>', ecosystem: '<circle cx="12" cy="12" r="3"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="12" cy="20" r="2"/><path d="M7 7l3 3M17 7l-3 3M12 15v3"/>',
};
hubSafe(() => {
  for (const [k, p] of Object.entries(US_I)) if (!H3_I[k]) H3_I[k] = p;
  const ic = (k) => h3Ico(k);
  HM_T.forEach((t) => { t[1] = ic(t[0]); });
  for (const k of Object.keys(BN_IC)) BN_IC[k][0] = ic(k);
  const AK = { jarvis: 'directors', train: 'body', mind: 'life', cmd: 'command' };
  queueMicrotask(() => hubSafe(() => { for (const k of Object.keys(HAPPS)) HAPPS[k].ic = ic(AK[k] || k); }));
  NV_SEC.forEach((s) => { s[2] = s[0] === 'more' ? '⋯' : ic(s[0] === 'jarvis' ? 'directors' : s[0]); });
});
