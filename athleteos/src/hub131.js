// ===== hub131: Daily Launch Briefing (Feature 1). Opens every time the Hub loads, then ENTER HUB or the X closes it.
// Reads only existing Hub data. Anything not logged shows as "not logged", never as missed or overdue.
(function () {
  const L = (fn, fb = null) => hubSafe(fn, fb);
  const dayOf = (iso) => isoDate(new Date(iso));

  function greeting(d) {
    const h = d.getHours();
    return h < 12 ? 'Good morning, Isaac.' : h < 17 ? 'Good afternoon, Isaac.' : 'Good evening, Isaac.';
  }

  function daySo_far(t) {
    if (window.hvProgress) return window.hvProgress(t);
    const all = L(() => tkAll(), []) || [];
    const doneToday = all.filter((x) => x.done && x.doneAt && dayOf(x.doneAt) === t).length;
    const open = all.filter((x) => !x.done).length;
    const H = L(() => hbDoc().list, []) || [];
    const habitsDone = H.filter((h) => L(() => hbDone(h, t), false)).length;
    const train = (L(() => exList(t), []) || []).reduce((a, x) => a + (+x.mins || 0), 0);
    const kcal = L(() => (hasFood(t) ? totalsOf(t).calories : null), null);
    const sleep = L(() => rb_slOf(t), null);
    const rows = [
      ['Tasks done', doneToday, 'today'],
      ['Tasks open', open, 'to go'],
      ['Habits', H.length ? `${habitsDone}/${H.length}` : null, 'done today'],
      ['Training', train ? `${train} min` : null, 'logged today'],
      ['Nutrition', kcal != null ? `${Math.round(kcal)} kcal` : null, 'logged today'],
      ['Sleep', sleep != null ? `${Math.round(sleep * 10) / 10} h` : null, 'last night'],
    ];
    return rows.map(([k, v, s]) => `<div class="lx-k"><span>${k}</span><b>${v == null ? 'not logged' : v}</b><small>${s}</small></div>`).join('');
  }

  function needsAttention(t) {
    const out = [];
    const all = L(() => tkAll(), []) || [];
    const late = all.filter((x) => !x.done && x.due && x.due < t);
    if (late.length) out.push(`${late.length} overdue task${late.length > 1 ? 's' : ''}: ${late.slice(0, 2).map((x) => x.title).join(', ')}`);
    const H = L(() => hbDoc().list, []) || [];
    const left = H.filter((h) => !h.auto && !L(() => hbDone(h, t), false));
    if (H.length && left.length) out.push(`${left.length} habit${left.length > 1 ? 's' : ''} not checked off yet`);
    const train = (L(() => exList(t), []) || []).reduce((a, x) => a + (+x.mins || 0), 0);
    if (!train) out.push('No training logged today yet');
    if (!L(() => hasFood(t), false)) out.push('No food logged today yet');
    if (L(() => rb_slOf(t), null) == null) out.push('Sleep not logged for last night');
    if (L(() => hpReady(t), null) == null) out.push('Readiness not logged today');
    if (!(Number(L(() => dayDoc(t)?.water, 0)) > 0)) out.push('Water not logged today');
    return out;
  }

  // Life balance: each area is On track, Needs attention, or Not enough information. Based only on the last 3 days of logs.
  function lifeBalance(t) {
    const days = [0, 1, 2].map((i) => shiftIso(t, -i));
    const cnt = (fn) => days.filter((d) => L(() => fn(d), false)).length;
    const status = (n, has) => (!has ? 'Not enough information' : n >= 2 ? 'On track' : n >= 1 ? 'Good' : 'Needs attention');
    const train = cnt((d) => (exList(d) || []).length > 0);
    const food = cnt((d) => hasFood(d));
    const sleep = cnt((d) => rb_slOf(d) != null);
    const school = cnt((d) => (wcEvents(d) || []).some((x) => x.ev && /school|study/i.test(`${x.ev.type || ''} ${x.ev.title || ''}`)));
    const bball = cnt((d) => (wcEvents(d) || []).some((x) => x.ev && /practice|game/i.test(`${x.ev.type || ''} ${x.ev.title || ''}`)));
    const all = L(() => tkAll(), []) || [];
    const openTasks = all.filter((x) => !x.done).length, late = all.filter((x) => !x.done && x.due && x.due < t).length;
    const org = !all.length ? 'Not enough information' : late ? 'Needs attention' : openTasks ? 'Good' : 'On track';
    const goals = L(() => doc('hub-g27')?.goals, []) || [];
    const goalCheck = L(() => (doc('hub-g27')?.checkins || []).filter((c) => c.date >= shiftIso(t, -6)).length, 0);
    const goalStatus = !goals.length ? 'Not enough information' : goalCheck ? 'On track' : 'Needs attention';
    return [
      ['Basketball', status(bball, bball > 0)],
      ['School', status(school, school > 0)],
      ['Recovery', status(sleep, sleep > 0)],
      ['Nutrition', status(food, food > 0)],
      ['Training', status(train, train > 0)],
      ['Organization', org],
      ['Personal goals', goalStatus],
    ].map(([k, s]) => `<div class="lx-lb" data-lx-go="${k === 'Basketball' || k === 'Training' ? 'workouts' : k === 'School' ? 'gschoold' : k === 'Recovery' ? 'recov' : k === 'Nutrition' ? 'fuel' : k === 'Organization' ? 'tasks' : 'g27'}"><span>${k}</span><em class="st s-${s.split(' ')[0].toLowerCase()}">${s}</em></div>`).join('');
  }

  function directorMessages() {
    const D = L(() => doc('aos-directors'), null) || {};
    const names = Object.fromEntries((D.directors || []).map((d) => [d.id, d.name]));
    const recs = (D.recs || []).filter((r) => r.status === 'new' || r.status === 'open').slice(0, 3);
    if (!recs.length) return '<p class="lx-quiet">Nothing from your directors needs a decision right now.</p>';
    return recs.map((r) => `<div class="lx-dm"><small>${esc(names[r.dir] || 'Director')}</small><b>${esc(r.title || '')}</b><span>${esc(r.desc || '')}</span></div>`).join('');
  }

  const ACTIONS = [
    ['Log workout', 'workouts'], ['Update nutrition', 'fuel'], ['Complete task', 'tasks'], ['Open schedule', 'wcal'],
    ['Log habit', 'habits'], ['Add task or reminder', 'tasks'], ['Director HQ', 'directors'],
  ];

  const ACT_ICON = {
    dumbbell: '<svg viewBox="0 0 24 24"><path d="M6 7v10M18 7v10M3 9.5v5M21 9.5v5M6 12h12"/></svg>',
    leaf: '<svg viewBox="0 0 24 24"><path d="M5 19c0-8 5-13 14-14-1 9-6 14-14 14z"/><path d="M5 19l7-7"/></svg>',
    check: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5l2 2M20 4v4h-4M20 12a8 8 0 0 1-14 5l-2-2M4 20v-4h4"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'
  };
  const ACT_META = {
    'Log workout': { c: '#a78bfa', i: 'dumbbell', cat: 'Training' },
    'Update nutrition': { c: '#3cc4b4', i: 'leaf', cat: 'Nutrition' },
    'Complete task': { c: '#818cf8', i: 'check', cat: 'Tasks' },
    'Open schedule': { c: '#f0b45a', i: 'calendar', cat: 'Plan' },
    'Log habit': { c: '#60a5fa', i: 'repeat', cat: 'Habits' },
    'Add task or reminder': { c: '#d98fb0', i: 'plus', cat: 'Capture' },
    'Director HQ': { c: '#9b7fe0', i: 'shield', cat: 'Directors' },
    default: { c: '#a78bfa', i: 'check', cat: 'Hub' }
  };
  function css() {
    if (document.getElementById('lx-css')) return;
    const st = document.createElement('style'); st.id = 'lx-css';
    st.textContent = `
#lx{position:fixed;inset:0;z-index:9999;background:radial-gradient(120% 60% at 50% -10%,rgba(139,123,255,.28),transparent 60%),#07060d;color:#f4f3ff;overflow:auto;padding:max(18px,env(safe-area-inset-top,0px)) 16px max(20px,env(safe-area-inset-bottom,0px));font:14px/1.4 Inter,system-ui,-apple-system,sans-serif;transition:opacity .25s}
#lx.out{opacity:0}
#lx .lx-top{display:flex;justify-content:space-between;align-items:center;color:#a7a4c4;font-size:12px;letter-spacing:.06em;text-transform:uppercase}
#lx .lx-x{background:rgba(255,255,255,.06);border:1px solid rgba(139,123,255,.3);color:#f4f3ff;width:36px;height:36px;border-radius:50%;font-size:18px;cursor:pointer}
#lx .lx-clock{font-size:50px;font-weight:800;font-variant-numeric:tabular-nums;margin:14px 0 2px;letter-spacing:-.02em;text-shadow:0 0 24px rgba(164,139,255,.6)}
#lx .lx-greet{font-size:28px;font-weight:700;margin:2px 0 12px;background:linear-gradient(90deg,#fff,#d9ceff 60%,#9fd3ff);-webkit-background-clip:text;background-clip:text;color:transparent}
#lx .lx-next{display:flex;align-items:center;gap:12px;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(139,123,255,.3);border-radius:16px;padding:12px 14px;margin:0 0 4px}
#lx .lx-next i{width:8px;height:40px;border-radius:6px;background:linear-gradient(180deg,#fb923c,#f59e0b);box-shadow:0 0 12px rgba(251,146,60,.7)}
#lx .lx-next small{display:block;color:#b9b3e0;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
#lx .lx-next b{font-size:16px}
#lx h2{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#8b7bff;margin:18px 0 8px;font-weight:700}
#lx .card{background:linear-gradient(180deg,rgba(255,255,255,.05),rgba(255,255,255,.02));border:1px solid rgba(139,123,255,.22);border-radius:16px;padding:12px 14px}
#lx .lx-day{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#lx .lx-k{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:9px 10px;display:grid;gap:1px}
#lx .lx-k span{font-size:10px;color:#a7a4c4;text-transform:uppercase;letter-spacing:.05em}
#lx .lx-k b{font-size:16px;font-variant-numeric:tabular-nums}
#lx .lx-k small{font-size:10px;color:#8d8aa8}
#lx .lx-att{margin:0;padding-left:18px;color:#d7d5f2;font-size:13px;display:grid;gap:6px}
#lx .lx-quiet{color:#a7a4c4;margin:0;font-size:13px}
#lx .lx-lbs{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#lx .lx-lb{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:12px;padding:9px 10px;display:grid;gap:4px;cursor:pointer}
#lx .lx-lb span{font-size:12px}
#lx .st{font-style:normal;font-size:10px;letter-spacing:.04em;text-transform:uppercase;border-radius:999px;padding:2px 7px;justify-self:start;border:1px solid}
#lx .s-on{color:#34d399;border-color:rgba(52,211,153,.5)}
#lx .s-good{color:#5aa9ff;border-color:rgba(90,169,255,.5)}
#lx .s-needs{color:#f5b301;border-color:rgba(245,179,1,.5)}
#lx .s-not{color:#8d8aa8;border-color:rgba(141,138,168,.4)}
#lx .lx-dm{padding:8px 0;border-top:1px solid rgba(255,255,255,.07);display:grid;gap:2px}
#lx .lx-dm:first-child{border-top:0}
#lx .lx-dm small{font-size:10px;color:#8b7bff;text-transform:uppercase;letter-spacing:.06em}
#lx .lx-dm b{font-size:14px}
#lx .lx-dm span{font-size:12px;color:#a7a4c4}
#lx .lx-act{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#lx .lx-act button{--ac:#a78bfa;position:relative;display:grid;grid-template-columns:38px 1fr;align-items:center;gap:12px;text-align:left;min-height:66px;padding:12px;border-radius:16px;border:1px solid color-mix(in srgb,var(--ac) 26%,rgba(255,255,255,.06));background:linear-gradient(160deg,color-mix(in srgb,var(--ac) 13%,#15131f) 0%,#0d0b15 75%);box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 10px 24px -16px rgba(0,0,0,.9);color:#f1efff;font:inherit;cursor:pointer;transition:transform .2s cubic-bezier(.2,.7,.2,1),box-shadow .25s ease,border-color .25s ease,background .25s ease}
#lx .lx-act button:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--ac) 52%,transparent);box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 16px 30px -18px color-mix(in srgb,var(--ac) 55%,transparent)}
#lx .lx-act button:active{transform:translateY(0) scale(.98);transition-duration:.08s}
#lx .lx-act button:focus-visible{outline:2px solid var(--ac);outline-offset:3px}
#lx .lx-act .ic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;color:var(--ac);background:color-mix(in srgb,var(--ac) 16%,transparent);border:1px solid color-mix(in srgb,var(--ac) 32%,transparent)}
#lx .lx-act .ic svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#lx .lx-act .cat{display:block;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#8e8aa8;font-weight:600}
#lx .lx-act .nm{display:block;font-size:14px;font-weight:650;letter-spacing:-.005em;margin-top:2px;color:#f6f5ff}
@media (prefers-reduced-motion:reduce){#lx .lx-act button{transition:none}#lx .lx-act button:hover{transform:none}}
#lx .lx-enter{position:sticky;bottom:0;margin-top:20px;width:100%;padding:16px;border-radius:16px;border:0;background:linear-gradient(135deg,#8b7bff,#5aa9ff);color:#fff;font:inherit;font-size:16px;font-weight:700;letter-spacing:.04em;cursor:pointer;box-shadow:0 0 24px rgba(139,123,255,.45)}
@media (prefers-reduced-motion:reduce){#lx{transition:none}}`;
    document.head.appendChild(st);
  }


  // Life score card: the average of the parts that have real data today. Unlogged parts are left out, not counted as zero.
  function lifeCard(t) {
    const sleepH = L(() => rb_slOf(t), null);
    const rec = L(() => hpReady(t), null);
    const trainMin = (L(() => exList(t), []) || []).reduce((a, x) => a + (+x.mins || 0), 0);
    const H = L(() => hbDoc().list, []) || [];
    const habitPct = H.length ? Math.round(H.filter((h) => L(() => hbDone(h, t), false)).length / H.length * 100) : null;
    const all = L(() => tkAll(), []) || [];
    const doneT = all.filter((x) => x.done && x.doneAt && dayOf(x.doneAt) === t).length, openT = all.filter((x) => !x.done).length;
    const taskPct = (doneT + openT) ? Math.round(doneT / (doneT + openT) * 100) : null;
    const parts = [['Sleep', sleepH == null ? null : Math.min(100, Math.round(sleepH / 8 * 100)), '#a78bfa'], ['Recovery', rec == null ? null : Math.round(rec), '#34d399'], ['Training', trainMin ? Math.min(100, Math.round(trainMin / 60 * 100)) : null, '#60a5fa'], ['Habits', habitPct, '#8b7bff'], ['Tasks', taskPct, '#f472b6']];
    const have = parts.filter(([, v]) => v != null);
    const score = have.length ? Math.round(have.reduce((a, [, v]) => a + v, 0) / have.length) : null;
    const R = 40, C = 2 * Math.PI * R;
    const ring = `<svg viewBox="0 0 96 96" width="104" height="104" aria-label="Life score ${score == null ? 'not logged' : score}"><circle cx="48" cy="48" r="${R}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="7"/>${score == null ? '' : `<circle cx="48" cy="48" r="${R}" fill="none" stroke="#8b7bff" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C * score / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 48 48)" style="filter:drop-shadow(0 0 6px rgba(139,123,255,.9))"/>`}<text x="48" y="50" text-anchor="middle" fill="#f4f3ff" font-size="24" font-weight="700">${score == null ? '—' : score}</text><text x="48" y="64" text-anchor="middle" fill="#b9b3e0" font-size="7" letter-spacing="1">LIFE SCORE</text></svg>`;
    const bars = parts.map(([k, v, c]) => `<div style="display:grid;grid-template-columns:62px minmax(0,1fr) 30px;gap:6px;align-items:center;font-size:11px;color:#b9b3e0"><span>${k}</span><span style="height:5px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden"><i style="display:block;height:100%;width:${v || 0}%;background:${c};box-shadow:0 0 8px ${c};border-radius:99px"></i></span><em style="font-style:normal;text-align:right;color:#f4f3ff">${v == null ? '—' : v}</em></div>`).join('');
    return `<div style="display:grid;grid-template-columns:104px minmax(0,1fr);gap:12px;align-items:center;background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(139,123,255,.3);border-radius:18px;padding:12px 14px;margin:8px 0">${ring}<div style="display:grid;gap:5px">${bars}</div></div>`;
  }


  // Habits for the last 7 days, one row per habit, from the same habit log the Habits app uses.
  function habitDotsCard(t) {
    const H = L(() => hbDoc().list, []) || [];
    if (!H.length) return '';
    const days = [0, 1, 2, 3, 4, 5, 6].map((i) => shiftIso(t, i - 6));
    const rows = H.slice(0, 8).map((h) => `<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;align-items:center;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)"><span style="font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(h.icon || '')} ${esc(h.name)}</span><span style="font-size:11px;color:#a48bff;font-weight:600">${days.filter((d) => L(() => hbDone(h, d), false)).length}/7</span><div style="grid-column:1/3;display:grid;grid-template-columns:repeat(7,1fr);gap:6px">${days.map((d, i) => `<i style="height:10px;border-radius:50%;border:1px solid rgba(255,255,255,.2);${L(() => hbDone(h, d), false) ? 'background:linear-gradient(135deg,#a48bff,#6fb6ff);border-color:transparent;box-shadow:0 0 6px rgba(164,139,255,.9)' : ''}${i === 6 ? ';outline:1px solid #6fb6ff;outline-offset:2px' : ''}"></i>`).join('')}</div></div>`).join('');
    return `<h2>Habits · last 7 days</h2><div class="card">${rows}</div>`;
  }
  // Director messages: open recommendations only, each with its director's name.
  function directorCard() {
    const D = L(() => doc('aos-directors'), null) || {};
    const names = Object.fromEntries((D.directors || []).map((d) => [d.id, d.name]));
    const recs = (D.recs || []).filter((r) => r.status === 'new' || r.status === 'open').slice(0, 3);
    if (!recs.length) return '';
    return `<h2>From your directors</h2><div class="card">${recs.map((r) => `<div class="lx-dm"><small>${esc(names[r.dir] || 'Director')}</small><b>${esc(r.title || '')}</b><span>${esc(r.desc || '')}</span></div>`).join('')}</div>`;
  }

  // the new briefing sections: each one shows only what is there
  const PROTECT_L = ['practice', 'train', 'game', 'school', 'sleep', 'meal'];
  function upcomingHtml(t) {
    const nowM = new Date().getHours() * 60 + new Date().getMinutes();
    const ev = (L(() => wcEvents(t), []) || []).filter((x) => x.st >= nowM && !x.done).slice(0, 3);
    if (!ev.length) return '<p class="lx-quiet">Nothing else on the calendar today.</p>';
    return ev.map((x) => `<div class="lx-row"><b>${esc(x.ev.title || 'Untitled')}</b><small>${wcHm(x.st)}${PROTECT_L.includes(x.ev.type) ? ' · protected' : ''}</small></div>`).join('');
  }
  function deadlinesHtml(t) {
    const end = shiftIso(t, 2);
    const tasks = (L(() => tkAll(), []) || []).filter((x) => !x.done && x.due && x.due >= t && x.due <= end).map((x) => ({ title: x.title, due: x.due }));
    const school = (L(() => doc('life-school')?.items, []) || []).filter((x) => !x.done && x.due && x.due >= t && x.due <= end).map((x) => ({ title: x.title, due: x.due }));
    const all = [...school, ...tasks].sort((a, b) => a.due.localeCompare(b.due)).slice(0, 4);
    if (!all.length) return '<p class="lx-quiet">No deadlines in the next three days.</p>';
    return all.map((x) => `<div class="lx-row"><b>${esc(x.title)}</b><small>due ${fmtD(x.due)}</small></div>`).join('');
  }
  function suggestion(t, attention) {
    if (attention.length) return `Start with: ${attention[0]}`;
    const p = (window.ExecPriorities ? window.ExecPriorities(t) : [])[0];
    if (p) return `Start with “${p.title}”.`;
    return 'Nothing urgent. A good time to plan tomorrow.';
  }

  function close() {
    const el = document.getElementById('lx'); if (!el) return;
    el.classList.add('out'); setTimeout(() => el.remove(), 260);
  }

  function show() {
    if (window.__lxShown || document.getElementById('lx')) return;
    window.__lxShown = true;
    css();
    const t = todayIso(), now = new Date();
    const attention = needsAttention(t);
    const el = document.createElement('div'); el.id = 'lx'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Daily launch briefing');
    el.innerHTML = `
      <div class="lx-top"><span>${now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span><button type="button" class="lx-x" aria-label="Dismiss">×</button></div>
      <div class="lx-clock" id="lx-clock">${now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</div>
      <p class="lx-greet">${greeting(now)}</p>
      ${(() => { try { const nowM = now.getHours() * 60 + now.getMinutes(); const nx = (wcEvents(t) || []).filter((x) => x.st >= nowM).sort((a, b) => a.st - b.st)[0]; return nx ? `<div class="lx-next"><i></i><div><small>Up next</small><b>${esc(nx.ev.title || 'Untitled')}</b><div style="font-size:12px;color:#b9b3e0">${wcHm(nx.st)} · ${Math.round(nx.en - nx.st)} min</div></div></div>` : ''; } catch (e) { return ''; } })()}
      <h2>Today’s priorities</h2>
      <div class="card">${(window.ExecPriorities ? window.ExecPriorities(t) : []).slice(0, 3).map((p, i) => `<div class="lx-row"><b>${i + 1}. ${esc(p.title)}</b><small>${esc(p.why || '')}</small></div>`).join('') || '<p class="lx-quiet">Nothing ranks yet. Add a task or a goal step.</p>'}</div>
      <h2>Coming up</h2>
      <div class="card">${upcomingHtml(t)}</div>
      <h2>Progress today</h2>
      <div class="lx-day">${daySo_far(t)}</div>
      <h2>Deadlines</h2>
      <div class="card">${deadlinesHtml(t)}</div>
      <h2>Life overview</h2>
      ${lifeCard(t)}
      <h2>Needs your attention</h2>
      <div class="card">${attention.length ? `<ul class="lx-att">${attention.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>` : '<p class="lx-quiet">Nothing needs attention right now.</p>'}</div>
      <h2>Suggested next step</h2>
      <div class="card"><p class="lx-quiet">${esc(suggestion(t, attention))}</p></div>
      <h2>Quick actions</h2>
      <div class="lx-act">${ACTIONS.map(([l, p]) => { const m = ACT_META[l] || ACT_META.default; return `<button type="button" data-lx-page="${p}" style="--ac:${m.c}"><span class="ic">${ACT_ICON[m.i]}</span><span><span class="cat">${m.cat}</span><span class="nm">${esc(l)}</span></span></button>`; }).join('')}</div>
      <button type="button" class="lx-enter" data-lx-enter="1">ENTER HUB →</button>`;
    document.body.appendChild(el);
    el.querySelector('.lx-x').onclick = close;
    el.querySelector('[data-lx-enter]').onclick = close;
    el.querySelectorAll('[data-lx-page]').forEach((b) => b.onclick = () => { close(); go('hub', b.dataset.lxPage); });
    el.querySelectorAll('[data-lx-go]').forEach((b) => b.onclick = () => { close(); go('hub', b.dataset.lxGo); });
    const tick = setInterval(() => {
      const c = document.getElementById('lx-clock'); if (!c) return clearInterval(tick);
      c.textContent = new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }, 1000);
  }

  // Show on each fresh load of the Hub, once the app has rendered.
  setTimeout(() => hubSafe(show), 400);
  // shared with the opening page (hub143): the same greeting, life score and habit dots
  window.LXHero = { greeting, lifeCard, habitDotsCard };
})();
