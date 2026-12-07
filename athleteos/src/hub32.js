// ===================== Design system v5: muted palette for every color the app sets in JS =====================
// One restrained palette: charcoal surfaces (CSS), muted section accents, muted calendar / time-block / chart colors.
// Mental Performance hooks on Game Day (pregame: ask; postgame low rating: debrief) open that director's chat with a draft.
const DS_SEC = { today: '#c9a25a', life: '#6fae8f', plan: '#7393c9', habits: '#7fb07a', jarvis: '#9a8ccf', insights: '#b98aa2', more: '#8a8f9c' };
Object.assign(VB_SEC, DS_SEC);
const DS_EV = { practice: '#c98a52', game: '#c46a6f', shooting: '#5fa6b5', skill: '#9282c4', workout: '#9282c4', lift: '#7a83c4', conditioning: '#c4a35a', recovery: '#6fae8f', film: '#a18cc4', nutrition: '#93ad62', sleep: '#5f6675', personal: '#5fa69a', testing: '#c4b25a', routine: '#b98aa2', school: '#7393c9', social: '#b97fa0' };
Object.assign(VB_EV, DS_EV); hubSafe(() => { for (const t of EV_TYPES) if (DS_EV[t[0]]) t[2] = DS_EV[t[0]]; });
hubSafe(() => Object.entries({ school: '#7393c9', practice: '#c98a52', train: '#9282c4', focus: '#c4a35a', meal: '#6fae8f', work: '#5fa69a', life: '#b97fa0', free: '#5fa6b5' }).forEach(([k, c]) => { if (GP_TYPES[k]) GP_TYPES[k][1] = c; }));
HB_PAL.splice(0, HB_PAL.length, '#7fb07a', '#7393c9', '#c9a25a', '#b97fa0', '#9a8ccf', '#5fa6b5', '#c46a6f', '#93ad62');
Object.assign(H3_C, { purple: '#9a8ccf', blue: '#7393c9', cyan: '#5fa6b5', teal: '#5fa69a', pink: '#b98aa2', amber: '#c9a25a' });
hubSafe(() => { for (const c of TK_CATS) c[2] = { school: '#7393c9', basketball: '#c98a52', health: '#6fae8f', project: '#9a8ccf', personal: '#8a8f9c' }[c[0]] || c[2]; });
hubSafe(() => { for (const q of VB_QA) q[3] = { habits: '#7fb07a', capture: '#7393c9', planner: '#5fa6b5', jbrief: '#9a8ccf' }[q[0]] || q[3]; });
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
  const lay = () => { if (!vb.isConnected) return; vb.querySelectorAll('.h3-cols').forEach((c) => { c.querySelectorAll('.hx-prio, .hx-up, .h3-sched').forEach((x) => vb.appendChild(x)); if (!c.querySelector('section, .card')) c.remove(); }); const kids = [...vb.children].filter((x) => !/\b(nv|td-more|td-cols|hub-head|h5-off)\b/.test(x.className || '') && getComputedStyle(x).display !== 'none'); if (!kids.length) return;
    let wrap = vb.querySelector(':scope > .td-cols'); if (!wrap) { wrap = document.createElement('div'); wrap.className = 'td-cols'; wrap.innerHTML = '<div class="td-col td-main"></div><div class="td-col td-side"></div>'; } const [m, s] = wrap.children;
    for (const x of kids) (TD_SIDE.some((c) => x.classList.contains(c)) ? s : m).appendChild(x); const more = vb.querySelector(':scope > .td-more'); vb.insertBefore(wrap, more || null); };
  lay(); setTimeout(lay, 160); }); }; }
