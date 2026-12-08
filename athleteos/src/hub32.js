// ===================== Design system v6 (midnight + gold, bold): palette for every color the app sets in JS =====================
// One restrained palette: charcoal surfaces (CSS), muted section accents, muted calendar / time-block / chart colors.
// Mental Performance hooks on Game Day (pregame: ask; postgame low rating: debrief) open that director's chat with a draft.
const DS_SEC = { today: '#e0b44c', life: '#2fbf9b', plan: '#5b8def', habits: '#4cc26e', jarvis: '#9b7bff', insights: '#e86a92', more: '#8a97b0' };
Object.assign(VB_SEC, DS_SEC);
const DS_EV = { practice: '#f08a3c', game: '#ef5a5a', shooting: '#2bb7d9', skill: '#9b7bff', workout: '#9b7bff', lift: '#6c7cff', conditioning: '#f2b33d', recovery: '#2fbf9b', film: '#b48cff', nutrition: '#8ccf4d', sleep: '#6b7a99', personal: '#22c3a5', testing: '#e8cc45', routine: '#e86a92', school: '#5b8def', social: '#e45da8' };
Object.assign(VB_EV, DS_EV); hubSafe(() => { for (const t of EV_TYPES) if (DS_EV[t[0]]) t[2] = DS_EV[t[0]]; });
hubSafe(() => Object.entries({ school: '#5b8def', practice: '#f08a3c', train: '#9b7bff', focus: '#f2b33d', meal: '#2fbf9b', work: '#22c3a5', life: '#e45da8', free: '#2bb7d9' }).forEach(([k, c]) => { if (GP_TYPES[k]) GP_TYPES[k][1] = c; }));
HB_PAL.splice(0, HB_PAL.length, '#4cc26e', '#5b8def', '#e0b44c', '#e45da8', '#9b7bff', '#2bb7d9', '#ef5a5a', '#8ccf4d');
Object.assign(H3_C, { purple: '#9b7bff', blue: '#5b8def', cyan: '#2bb7d9', teal: '#22c3a5', pink: '#e86a92', amber: '#e0b44c' });
hubSafe(() => { for (const c of TK_CATS) c[2] = { school: '#5b8def', basketball: '#f08a3c', health: '#2fbf9b', project: '#9b7bff', personal: '#8a97b0' }[c[0]] || c[2]; });
hubSafe(() => { for (const q of VB_QA) q[3] = { habits: '#4cc26e', capture: '#5b8def', planner: '#2bb7d9', jbrief: '#9b7bff' }[q[0]] || q[3]; });
// Game Day ↔ Mental Performance
{ const _g = gdCard; gdCard = function () { let h = _g(); if (!h) return h; const G = gdToday(), saved = (doc('aos-games')?.games || []).find((x) => x.date === G?.t && x.from === 'hub-gd');
  if (!/class="gd-card post"/.test(h)) return h.replace(/<\/section>$/, `<button type="button" class="btn sm" data-mp="pre">🧠 Pregame mindset</button></section>`);
  if (saved) return h.replace(/<\/section>$/, `<button type="button" class="btn sm" data-mp="post">🧠 Debrief with Mental Performance</button></section>`); return h; }; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-mp]'); if (!b) return; const G = gdToday(), s = (doc('aos-games')?.games || []).find((x) => x.date === G?.t && x.from === 'hub-gd');
  const q = b.dataset.mp === 'pre' ? `Game tonight ${G?.g.home === 'away' ? 'at' : 'vs'} ${G?.opp || ''} at ${G ? fmtClock(G.g.time) : ''}. Give me a short pregame mental routine: one focus cue, how to handle nerves, and what to do after a mistake.` : `Debrief my game ${s?.opp ? 'vs ' + s.opp : ''}: ${s?.pts ?? '?'} pts, ${s?.fgm ?? '?'}/${s?.fga ?? '?'} FG, ${s?.tov ?? '?'} TO, I rated it ${s?.rating ?? '?'}/10.${s?.note ? ' Lesson: ' + s.note : ''} What went well mentally, what to fix, and one focus for practice?`;
  hubSafe(() => Ecosystem.dir.ask('mental', q)); });
// Desktop Today: two columns (plan on the left, glance on the right); phones keep one column.
const TD_SIDE = ['gd-card', 'vb-qa', 'hx-hero', 'hx-up', 'h3-sched'];
{ const _r = render; render = function () { _r(); hubSafe(() => { if (window.APP_MODE !== 'hub' || state.view !== 'hub' || h3Active() !== 'today') return; const vb = document.querySelector('#view-hub #vbody'); if (!vb || !H3_DESK()) return;
  const lay = () => { if (!vb.isConnected) return; vb.querySelectorAll('.h3-cols').forEach((c) => { c.querySelectorAll('.hx-prio, .hx-up, .h3-sched').forEach((x) => vb.appendChild(x)); if (!c.querySelector('section, .card')) c.remove(); }); const kids = [...vb.children].filter((x) => !/\b(nv|td-more|td-cols|hub-head|h5-off|tk-live|hf-tabs)\b/.test(x.className || '') && getComputedStyle(x).display !== 'none'); if (!kids.length) return;
    let wrap = vb.querySelector(':scope > .td-cols'); if (!wrap) { wrap = document.createElement('div'); wrap.className = 'td-cols'; wrap.innerHTML = '<div class="td-col td-main"></div><div class="td-col td-side"></div>'; } const [m, s] = wrap.children;
    for (const x of kids) (TD_SIDE.some((c) => x.classList.contains(c)) ? s : m).appendChild(x); const more = vb.querySelector(':scope > .td-more'); vb.insertBefore(wrap, more || null); };
  lay(); setTimeout(lay, 160); }); }; }
