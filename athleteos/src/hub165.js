// ===== hub165: the first page, redone from your notes. Progress today shows what is done and what is open, with rings for
// calories, water, protein, carbs, fat, training and sleep (each against its target; "not logged" when there is no entry).
// Home: Today has the top three on the left and a mini planner on the right; Life overview and Goals have real graphs; habits
// show every habit (automatic ones marked); tasks this week show done against open per day; quick access has colour.
// Everything reads the same stores the rest of the Hub reads. Nothing is invented: missing data reads "not logged".
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const PURPLE = '#8b6cf6', GOLD = '#d9a441', TEAL = '#3fb8a8', BLUE = '#4da3ff', GREEN = '#3fd69b', PINK = '#f472b6', CORAL = '#ff6b7a';
  const dayOfMs = (ms) => isoDate(new Date(ms));
  const hmt = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

  // ---- rings: value against target, drawn as an arc. val null = "not logged", no arc ----
  const ring = (val, target, label, unit, col) => {
    const has = val != null && val !== '' && !Number.isNaN(+val);
    const f = has && target ? Math.max(0, Math.min(1, +val / target)) : 0, C = 2 * Math.PI * 28;
    return `<div class="hv-ring"><svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="28" fill="none" stroke="currentColor" opacity=".13" stroke-width="7"/>${has ? `<circle cx="36" cy="36" r="28" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 36 36)"/>` : ''}</svg><div class="hv-rv"><b>${has ? (Math.round(+val) >= 1000 ? (Math.round(+val) / 1000).toFixed(1) + 'k' : Math.round(+val)) : 'not logged'}</b><small>${esc(label)}${has && unit ? ' · ' + esc(unit) : ''}</small>${has && target ? `<em>of ${Math.round(target)}</em>` : ''}</div></div>`;
  };

  // ---- Progress today: the overlay's card, with the full picture ----
  window.hvProgress = (t) => {
    const all = L(() => tkAll(), []) || [];
    const doneList = all.filter((x) => x.done && x.doneAt && dayOfMs(x.doneAt) === t);
    const openList = all.filter((x) => !x.done);
    const H = L(() => hbDoc().list, []) || [];
    const habitRows = H.map((h) => ({ name: h.name || h.title || 'Habit', auto: !!h.auto, on: !!L(() => hbDone(h, t), false) }));
    const hasF = L(() => hasFood(t), false);
    const tot = hasF ? L(() => totalsOf(t), null) : null, tg = L(() => targets(t), {}) || {};
    const water = L(() => (Number(dayDoc(t)?.water) > 0 ? Number(dayDoc(t).water) : null), null), waterGoal = L(() => wtGoal(t), 97);
    const train = (L(() => exList(t), []) || []).reduce((a, x) => a + (+x.mins || 0), 0);
    const sleep = L(() => rb_slOf(t), null);
    const rings = [
      ring(tot ? tot.calories : null, tg.calories, 'Calories', 'kcal', GOLD),
      ring(water, waterGoal, 'Water', 'oz', BLUE),
      ring(tot ? tot.protein : null, tg.protein, 'Protein', 'g', GREEN),
      ring(tot ? tot.carbs : null, tg.carbs, 'Carbs', 'g', PURPLE),
      ring(tot ? tot.fat : null, tg.fat, 'Fat', 'g', PINK),
      ring(train || null, 60, 'Training', 'min', TEAL),
      ring(sleep, 8, 'Sleep', 'h', CORAL),
    ].join('');
    const list = (items, empty) => items.length ? items.map((x) => `<li>${esc(x)}</li>`).join('') : `<li class="hv-none">${empty}</li>`;
    return `<div class="hv-prog">
      <div class="hv-cols">
        <div><h4>Tasks done <span>${doneList.length}</span></h4><ul class="hv-list">${list(doneList.slice(0, 6).map((x) => x.title), 'Nothing finished today yet.')}</ul></div>
        <div><h4>Tasks open <span>${openList.length}</span></h4><ul class="hv-list">${list(openList.slice(0, 6).map((x) => x.title + (x.due ? ' · due ' + fmtD(x.due) : '')), 'Nothing open.')}</ul></div>
      </div>
      <div class="hv-hab"><h4>Habits <span>${habitRows.filter((h) => h.on).length} of ${habitRows.length} done</span></h4>
        ${habitRows.length ? `<div class="hv-chips">${habitRows.map((h) => `<span class="hv-chip${h.on ? ' on' : ''}">${h.on ? '✓ ' : ''}${esc(h.name)}${h.auto ? ' <i>auto</i>' : ''}</span>`).join('')}</div>` : '<p class="hv-none">No habits yet.</p>'}
      </div>
      <h4 class="hv-h">Body today</h4>
      <div class="hv-rings">${rings}</div>
      ${!hasF ? '<p class="hv-none">Food is not logged today. Calories and macros stay "not logged" until you add a meal.</p>' : ''}
    </div>`;
  };

  // ---- home: one grid, rebuilt after each render with the new cards ----
  const weekDays = (t) => { const m = mondayOf(t); return Array.from({ length: 7 }, (_, i) => shiftIso(m, i)); };
  const planner = (t) => {
    const now = new Date().getHours() * 60 + new Date().getMinutes(), start = 8 * 60, end = 22 * 60, H = end - start;
    const ev = (L(() => wcEvents(t), []) || []);
    const blocks = ev.map((x) => { const s = Math.max(start, x.st), e = Math.min(end, x.en); if (e <= s) return ''; const top = (s - start) / H * 100, ht = Math.max(2.2, (e - s) / H * 100); const c = x.ev.type === 'school' ? BLUE : x.ev.type === 'practice' || x.ev.type === 'train' ? TEAL : x.ev.type === 'meal' ? GOLD : x.ev.type === 'sleep' ? PURPLE : PURPLE; return `<div class="hv-blk${x.done ? ' dn' : ''}" style="top:${top}%;height:${ht}%;--b:${c}"><b>${esc(x.ev.title || 'Untitled')}</b><small>${hmt(x.st)}</small></div>`; }).join('');
    const nowLine = now >= start && now <= end ? `<div class="hv-now" style="top:${(now - start) / H * 100}%"></div>` : '';
    const marks = [8, 10, 12, 14, 16, 18, 20, 22].map((h) => `<div class="hv-hr" style="top:${(h * 60 - start) / H * 100}%"><span>${(h % 12) || 12}${h < 12 ? 'a' : 'p'}</span></div>`).join('');
    return `<div class="hv-plan">${marks}${blocks}${nowLine}${ev.length ? '' : '<p class="hv-none hv-pe">Nothing scheduled today.</p>'}</div>`;
  };
  const bars = (vals, max, col) => `<div class="hv-bars">${vals.map((v) => `<div class="hv-bc"><div class="hv-bt"><i style="height:${max ? Math.round(v / max * 100) : 0}%;background:${col}"></i></div><small>${v}</small></div>`).join('')}</div>`;
  const spark = (vals, col) => { const max = Math.max(1, ...vals), W = 260, H = 64, n = vals.length, pts = vals.map((v, i) => [n > 1 ? i / (n - 1) * W : W / 2, H - (v / max) * (H - 12) - 6]); const seg = (a, b) => { const mx = (a[0] + b[0]) / 2; return 'C' + mx.toFixed(1) + ' ' + a[1].toFixed(1) + ' ' + mx.toFixed(1) + ' ' + b[1].toFixed(1) + ' ' + b[0].toFixed(1) + ' ' + b[1].toFixed(1); }; const d = pts.map((p, i) => (i ? seg(pts[i - 1], p) : 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1))).join(' '); const gid = 'sg' + Math.random().toString(36).slice(2, 7); const last = pts[pts.length - 1]; return '<svg class="hv-spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity=".38"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs><path d="' + d + ' L' + W + ' ' + H + ' L0 ' + H + ' Z" fill="url(#' + gid + ')"/><path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2.2" stroke-linecap="round"/>' + pts.map((p, i) => '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (i === n - 1 ? 3.6 : 2) + '" fill="' + (i === n - 1 ? col : 'var(--card-bg,#17151f)') + '" stroke="' + col + '" stroke-width="1.4"/>').join('') + '</svg>'; };

  const topHtml = (t) => { const all = L(() => tkAll(), []) || [], doneN = (L(() => tkCore().tasks, []) || []).filter((x) => x.done && x.doneAt && dayOfMs(x.doneAt) === t).length, openN = all.filter((x) => !x.done && x.due === t).length, tot = doneN + openN, f = tot ? doneN / tot : 0, C = 2 * Math.PI * 26; const pr = (L(() => window.ExecPriorities ? window.ExecPriorities(t) : [], []) || [])[0]; const hr = new Date().getHours(); const g = hr < 12 ? 'Good morning, Isaac.' : hr < 17 ? 'Good afternoon, Isaac.' : 'Good evening, Isaac.'; const d = parseIso(t).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }); return '<div class="hv-top"><div class="hv-tt"><span class="hv-kick">' + esc(d) + '</span><h2 class="hv-greet">' + esc(g) + '</h2>' + (pr ? '<p class="hv-focus"><span>Focus</span> ' + esc(pr.title) + '</p>' : '<p class="hv-focus hv-quiet">Nothing ranks first yet.</p>') + '</div><div class="hv-day" title="Tasks done of tasks due today"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" fill="none" stroke="currentColor" opacity=".12" stroke-width="6"/>' + (tot ? '<circle cx="32" cy="32" r="26" fill="none" stroke="#a78bfa" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + (C * f).toFixed(1) + ' ' + C.toFixed(1) + '" transform="rotate(-90 32 32)"/>' : '') + '</svg><b>' + (tot ? doneN + '/' + tot : '—') + '</b><small>' + (tot ? 'done today' : 'nothing due') + '</small></div></div>'; };

  const homeGrid = (t) => {
    const H = L(() => hbDoc().list, []) || [];
    const tasks = L(() => tkCore().tasks, []) || [], wk = weekDays(t);
    const doneOn = (d) => tasks.filter((x) => x.done && x.doneAt && dayOfMs(x.doneAt) === d).length;
    const dueOn = (d) => (L(() => tkAll(), []) || []).filter((x) => !x.done && x.due === d).length;
    const top = L(() => window.ExecPriorities ? window.ExecPriorities(t) : [], []) || [];
    const P = top.slice(0, 3), R = L(() => window.HubCore ? window.HubCore.recoveryState(t) : { overdue: [], missedBlocks: [] }, { overdue: [], missedBlocks: [] });
    const behind = (R.overdue || []).length + (R.missedBlocks || []).length;
    const G = L(() => g27Doc().goals, []) || [];
    const MS = L(() => window.MissionsNow ? window.MissionsNow(t) : null, null);
    const doneWk = wk.map(doneOn), openWk = wk.map(dueOn);
    const habitRows = H.map((h) => { const days = wk.map((d) => (d > t ? 'fut' : L(() => hbDone(h, d), false) ? 'on' : 'off')); return `<div class="hv-hr2"><span>${esc(h.name || 'Habit')}${h.auto ? ' <i>auto</i>' : ''}</span><div class="hv-dd">${days.map((c, i) => `<i class="${c}" title="${fmtD(wk[i])}"></i>`).join('')}</div><b>${days.filter((c) => c === 'on').length}/${days.filter((c) => c !== 'fut').length || 0}</b></div>`; }).join('');
    const ex = (d) => (L(() => exList(d), []) || []).length;
    const energy = wk.map((d) => ({ d, v: L(() => hpReady(d), null) }));
    const energyVals = energy.filter((e) => e.v != null);
    const card = (cls, col, h3, body) => `<section class="hv-card ${cls}" style="--c:${col}"><h3>${h3}</h3>${body}</section>`;
    const quick = [['Inbox', 'inbox', GREEN], ['Planner', 'wcal', BLUE], ['Goals', 'g27', GOLD], ['Track', 'day27', TEAL], ['Directors', 'jarvis', PURPLE], ['Apps', 'applib', PINK], ['Recovery', 'recov', CORAL]];
    const goalsHtml = G.length ? `<div class="hv-goals">${G.slice(0, 4).map((g) => { const p = L(() => g27Prog(g).pct, 0) || 0, C = 2 * Math.PI * 22; const next = (g.steps || []).find((s) => !s.done); return `<div class="hv-goal"><svg viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="22" fill="none" stroke="currentColor" opacity=".13" stroke-width="6"/><circle cx="28" cy="28" r="22" fill="none" stroke="${GOLD}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C * p / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 28 28)"/></svg><div><b>${esc(g.title || 'Goal')}</b><small>${p}% · ${next ? 'Next: ' + esc(next.text || 'step') : 'no open step'}</small></div></div>`; }).join('')}</div>` : '<p class="hv-none">No goals yet. Set them in 2027 Goals.</p>';
    const missions = MS && MS.length ? `<ul class="hv-ms">${MS.map((m) => `<li><span>${esc(m.text)}</span><small>${esc(m.label || '')}</small></li>`).join('')}</ul>` : '<p class="hv-none">No missions this week.</p>';
    const intel = L(() => window.FollowThrough.items(t), []) || [];
    const trackRows = (() => { const sl = L(() => rb_slOf(t), null), hp = L(() => hpReady(t), null), tr = (L(() => exList(t), []) || []).reduce((a, x) => a + (+x.mins || 0), 0), food = L(() => hasFood(t) ? totalsOf(t).calories : null, null); return [['Sleep', sl, sl == null ? null : sl.toFixed(1) + ' h', GOLD], ['Recovery', hp, hp == null ? null : Math.round(hp) + '%', GREEN], ['Training', tr || null, tr ? tr + ' min' : null, BLUE], ['Nutrition', food, food == null ? null : food.toLocaleString() + ' kcal', TEAL]].map(([n, v, txt, c]) => `<div class="hv-tr"><span>${n}</span><div class="hv-tk"><i style="width:${v == null ? 0 : Math.min(100, Math.round(n === 'Sleep' ? v / 8 * 100 : n === 'Recovery' ? v : n === 'Training' ? v / 60 * 100 : v / 2400 * 100))}%;background:${c}"></i></div><b>${txt || 'not logged'}</b></div>`).join(''); })();
    const todayNums = `<div class="hv-kpi"><div><b>${doneOn(t)}</b><span>done today</span></div><div><b>${dueOn(t)}</b><span>open today</span></div><div><b>${H.filter((h) => L(() => hbDone(h, t), false)).length}/${H.length || 0}</b><span>habits today</span></div><div><b>${behind ? behind : 'none'}</b><span>behind</span></div></div>`;
    return `
      ${card('hv-wide hv-hero', '#a78bfa', 'Today', `<div class="hv-today"><div class="hv-tl">
          <div class="hv-sub">Top three</div>
          ${P.length ? `<ol class="hv-top">${P.map((p) => `<li><button type="button" class="hh-check" data-hh="done" data-hhid="${esc(p.id)}" aria-label="Complete ${esc(p.title)}"></button><span><b>${esc(p.title)}</b><small>${esc(p.why)}</small></span><button type="button" class="hv-dis" data-ex-dismiss="${esc(p.id)}">Dismiss</button></li>`).join('')}</ol>` : '<p class="hv-none">Nothing ranks yet. Add a task or a goal step.</p>'}
          ${todayNums}
        </div><div class="hv-tr2"><div class="hv-sub">Planner</div>${planner(t)}</div></div>`)}
      ${card('', GOLD, 'Life overview', `${todayNums.replace('hv-kpi', 'hv-kpi hv-kpi2')}<div class="hv-sub" style="margin-top:12px">Tasks done, last 7 days</div>${spark(doneWk, GREEN)}<div class="hv-days">${wk.map((d) => `<span>${parseIso(d).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span>`).join('')}</div>`)}
      ${card('', '#9b7fe0', 'Goals and missions', `${goalsHtml}<div class="hv-sub" style="margin-top:10px">This week's missions</div>${missions}`)}
      ${card('hv-wide', '#3fb8a8', 'Life tracking', `<div class="hv-tr-wrap">${trackRows}</div>`)}
      ${intel.length ? card('hv-wide', '#e0766f', 'Hub intelligence', intel.slice(0, 3).map((i) => `<p class="hv-int"><b>${esc(i.title)}</b><small>${esc(i.why || '')}</small></p>`).join('')) : ''}
      ${card('', GREEN, 'Tasks this week', `${wk.some((d, i) => doneWk[i] || openWk[i]) ? bars(doneWk.map((d, i) => d + openWk[i] ? d : 0), Math.max(1, ...doneWk.map((d, i) => d + openWk[i])), GREEN) : ''}<ul class="hv-tw">${wk.map((d, i) => `<li><span>${parseIso(d).toLocaleDateString(undefined, { weekday: 'short' })}</span><b style="color:${GREEN}">${doneWk[i]} done</b><b style="color:${openWk[i] ? PINK : 'var(--mute)'}">${openWk[i]} open</b></li>`).join('')}</ul><small class="hv-none">Done is what you finished that day. Open is what is due that day and still not done.</small>`)}
      ${card('', PINK, 'Habits this week', H.length ? `<div class="hv-hwk"><div class="hv-hr2 hv-head"><span></span><div class="hv-dd">${wk.map((d) => `<i class="lbl">${parseIso(d).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 1)}</i>`).join('')}</div><b></b></div>${habitRows}</div>` : '<p class="hv-none">No habits yet. Add them in Habits.</p>')}
      ${card('', BLUE, 'Energy this week', `${energyVals.length ? bars(energy.map((e) => (e.v == null ? 0 : Math.round(e.v))), 100, BLUE) : '<p class="hv-none">Not logged this week.</p>'}<div class="hv-days">${wk.map((d) => `<span>${parseIso(d).toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2)}</span>`).join('')}</div>`)}
      ${card('hv-wide', CORAL, 'Quick access', `<div class="hv-qs">${quick.map(([l, g, c]) => `<button type="button" class="hv-q" style="--q:${c}" data-goto="${g}">${esc(l)}</button>`).join('')}</div>`)}`;
  };

  const style = document.createElement('style'); style.id = 'hv165-css';
  style.textContent = `.hv-prog{display:grid;gap:12px}.hv-prog h4{margin:0 0 6px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:var(--mute)}.hv-prog h4 span{color:var(--fg);margin-left:6px}
.hv-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}.hv-list{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:14px}.hv-list li{border-bottom:1px solid var(--line);padding:4px 0}.hv-none{color:var(--mute);font-size:13px;margin:0}
.hv-chips{display:flex;flex-wrap:wrap;gap:6px}.hv-chip{font-size:12px;border:1px solid var(--line);border-radius:99px;padding:4px 10px;color:var(--mute)}.hv-chip.on{border-color:${GREEN};color:${GREEN};background:color-mix(in srgb,${GREEN} 12%,transparent)}.hv-chip i{font-style:normal;opacity:.7}
.hv-h{margin:4px 0 0!important}.hv-rings{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:10px}.hv-ring{display:grid;justify-items:center;gap:2px;position:relative;text-align:center}.hv-ring svg{width:72px;height:72px}.hv-rv{position:absolute;top:24px;left:0;right:0;display:grid;gap:0;justify-items:center}.hv-rv b{font-size:13px;font-variant-numeric:tabular-nums}.hv-rv small{font-size:9px;color:var(--mute);line-height:1.1}.hv-rv em{font-style:normal;font-size:9px;color:var(--mute)}
.hv-card{background:var(--surface);border:1px solid color-mix(in srgb,var(--c) 30%,transparent);border-radius:16px;padding:14px;min-width:0;background-image:linear-gradient(160deg,color-mix(in srgb,var(--c) 9%,transparent),transparent 60%)}.hv-card h3{margin:0 0 10px;font-size:12px;text-transform:uppercase;letter-spacing:.12em;color:var(--c);font-weight:700;display:flex;gap:8px;align-items:center}.hv-card h3:before{content:"";width:8px;height:8px;border-radius:50%;background:var(--c);box-shadow:0 0 10px var(--c)}
.hv-wide{grid-column:1/-1}.hv-today{display:grid;gap:14px}@media (min-width:820px){.hv-today{grid-template-columns:1fr 1fr}}.hv-sub{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:var(--mute);margin:0 0 6px}
.hv-top{list-style:none;margin:0;padding:0;display:grid;gap:8px}.hv-top li{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;border-bottom:1px solid var(--line);padding-bottom:8px}.hv-top small{display:block;color:var(--mute);font-size:12px}.hv-dis{background:none;border:1px solid var(--line);color:var(--mute);border-radius:99px;padding:2px 8px;font:inherit;font-size:11px;cursor:pointer}
.hv-kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}.hv-kpi div{display:grid;gap:2px;background:color-mix(in srgb,var(--c,${PURPLE}) 8%,transparent);border-radius:12px;padding:8px}.hv-kpi b{font-size:20px;font-variant-numeric:tabular-nums}.hv-kpi span{font-size:11px;color:var(--mute)}.hv-kpi2{grid-template-columns:repeat(2,1fr)}
.hv-plan{position:relative;height:320px;border-left:1px solid var(--line);margin-left:34px;border-radius:0 8px 8px 0}.hv-hr{position:absolute;left:-34px;right:0;border-top:1px dashed color-mix(in srgb,var(--fg) 10%,transparent)}.hv-hr span{position:absolute;left:0;top:-7px;font-size:10px;color:var(--mute);width:30px;text-align:right}
.hv-blk{position:absolute;left:6px;right:6px;border-radius:8px;padding:4px 7px;background:color-mix(in srgb,var(--b) 22%,transparent);border-left:3px solid var(--b);overflow:hidden;font-size:11px;line-height:1.2}.hv-blk b{display:block;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hv-blk small{color:var(--mute)}.hv-blk.dn{opacity:.45;text-decoration:line-through}
.hv-now{position:absolute;left:-4px;right:0;height:2px;background:${CORAL};box-shadow:0 0 6px ${CORAL}}.hv-pe{position:absolute;top:40%;left:12px}
.hv-spark{width:100%;height:60px;display:block}.hv-days{display:grid;grid-template-columns:repeat(7,1fr);font-size:10px;color:var(--mute);text-align:center;margin-top:4px}
.hv-goals{display:grid;gap:10px}.hv-goal{display:grid;grid-template-columns:56px 1fr;gap:10px;align-items:center}.hv-goal svg{width:56px;height:56px}.hv-goal b{font-size:14px}.hv-goal small{display:block;font-size:12px;color:var(--mute)}.hv-ms{list-style:none;margin:0;padding:0;display:grid;gap:4px;font-size:13px}.hv-ms li{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line);padding:5px 0}.hv-ms small{color:var(--mute)}
.hv-tr-wrap{display:grid;gap:8px}.hv-tr{display:grid;grid-template-columns:80px 1fr 90px;gap:8px;align-items:center;font-size:13px}.hv-tk{height:8px;border-radius:99px;background:color-mix(in srgb,var(--fg) 9%,transparent);overflow:hidden}.hv-tk i{display:block;height:100%;border-radius:99px}.hv-tr b{text-align:right;font-variant-numeric:tabular-nums}
.hv-bars{display:flex;gap:6px;align-items:flex-end;height:90px}.hv-bc{flex:1;display:grid;justify-items:center;gap:3px;height:100%;align-content:end}.hv-bt{width:100%;max-width:24px;height:72px;border-radius:7px;background:color-mix(in srgb,var(--fg) 7%,transparent);display:flex;align-items:flex-end;overflow:hidden}.hv-bt i{display:block;width:100%;border-radius:7px}.hv-bc small{font-size:10px;color:var(--mute)}
.hv-tw{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:4px;font-size:13px}.hv-tw li{display:grid;grid-template-columns:1fr auto auto;gap:12px;border-bottom:1px solid var(--line);padding:4px 0}.hv-tw b{font-variant-numeric:tabular-nums;font-weight:600}
.hv-hr2{display:grid;grid-template-columns:1fr 130px 38px;gap:8px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px}.hv-hr2 i{font-style:normal;font-size:10px;color:var(--mute)}.hv-hr2 b{text-align:right;font-variant-numeric:tabular-nums}.hv-head{border-bottom:0}.hv-dd{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}.hv-dd i{height:14px;border-radius:4px;background:color-mix(in srgb,var(--fg) 8%,transparent)}.hv-dd i.on{background:${GREEN}}.hv-dd i.fut{border:1px dashed color-mix(in srgb,var(--fg) 20%,transparent);background:none}.hv-dd i.lbl{height:auto;background:none;text-align:center}
.hv-qs{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}.hv-q{font:inherit;font-size:14px;font-weight:600;color:var(--fg);border:1px solid color-mix(in srgb,var(--q) 55%,transparent);background:linear-gradient(135deg,color-mix(in srgb,var(--q) 22%,transparent),color-mix(in srgb,var(--q) 6%,transparent));border-radius:14px;padding:14px 10px;cursor:pointer;min-height:52px}.hv-q:hover{border-color:var(--q)}
.hv-int{margin:0 0 8px}.hv-int b{display:block;font-weight:600}.hv-int small{color:var(--mute)}`;
  if (!document.getElementById('hv165-css')) document.head.appendChild(style);

  const theme = document.createElement('style'); theme.id = 'hv165-theme';
  theme.textContent = `.hh-home{position:relative;isolation:isolate}
.hh-home::before{content:"";position:absolute;left:-18px;right:-18px;top:-28px;height:620px;z-index:-1;pointer-events:none;background:radial-gradient(55% 58% at 16% 0%,rgba(139,108,246,.20),transparent 72%),radial-gradient(38% 48% at 94% 6%,rgba(155,127,224,.12),transparent 70%),radial-gradient(70% 38% at 50% 100%,rgba(63,184,168,.05),transparent 80%)}
.hv-card{background:linear-gradient(165deg,color-mix(in srgb,var(--c) 11%,rgba(255,255,255,.035)) 0%,rgba(255,255,255,.012) 55%,rgba(0,0,0,.2) 100%);border:1px solid color-mix(in srgb,var(--c) 24%,rgba(255,255,255,.06));border-radius:18px;padding:16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 18px 40px -26px rgba(0,0,0,.85);transition:border-color .3s ease,box-shadow .3s ease,transform .3s ease}
.hv-card:hover{border-color:color-mix(in srgb,var(--c) 42%,rgba(255,255,255,.06));box-shadow:inset 0 1px 0 rgba(255,255,255,.06),0 22px 44px -28px color-mix(in srgb,var(--c) 40%,rgba(0,0,0,.9))}
.hv-card h3{letter-spacing:.14em;font-size:11px}
.hv-card h3:before{width:7px;height:7px}
.hv-hero{padding:18px}
.hv-top{display:grid;grid-template-columns:1fr auto;gap:16px;align-items:center;margin:4px 2px 2px}
.hv-kick{display:block;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#a78bfa;font-weight:650}
.hv-greet{margin:4px 0 6px;font-size:26px;font-weight:650;letter-spacing:-.02em;line-height:1.15}
.hv-focus{margin:0;font-size:15px;color:var(--fg)}
.hv-focus span{display:inline-block;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#a78bfa;border:1px solid rgba(167,139,250,.4);border-radius:99px;padding:1px 8px;margin-right:6px;vertical-align:2px}
.hv-quiet{color:var(--mute)}
.hv-day{position:relative;width:76px;height:76px;display:grid;place-items:center;align-content:center;color:#a78bfa}
.hv-day svg{position:absolute;inset:0;width:76px;height:76px}
.hv-day svg circle+circle{transition:stroke-dasharray .7s cubic-bezier(.2,.7,.2,1)}
.hv-day b{position:relative;font-size:15px;font-variant-numeric:tabular-nums;color:var(--fg)}
.hv-day small{position:absolute;bottom:-18px;font-size:10px;color:var(--mute);white-space:nowrap}
.hv-hero .hv-top li:first-child b{font-size:17px}
.hv-ring svg circle+circle,.hv-goal svg circle+circle{transition:stroke-dasharray .7s cubic-bezier(.2,.7,.2,1)}
.hv-tk i,.hv-bt i{transition:width .7s cubic-bezier(.2,.7,.2,1),height .7s cubic-bezier(.2,.7,.2,1)}
.hv-kpi div{border:1px solid color-mix(in srgb,var(--c,#a78bfa) 14%,transparent)}
.hv-kpi b{font-weight:650}
.hv-top li button,.hv-dis{transition:background .2s ease,border-color .2s ease,color .2s ease}
.hv-dis:hover{border-color:#a78bfa;color:var(--fg)}
@media (prefers-reduced-motion:reduce){.hv-card,.hv-day svg circle+circle,.hv-ring svg circle+circle,.hv-goal svg circle+circle,.hv-tk i,.hv-bt i{transition:none}}
`;
  if (!document.getElementById('hv165-theme')) document.head.appendChild(theme);

  // the first page: rebuild the home grid after every render (the top greeting stays as it was)
  const _r = render;
  render = function () {
    _r();
    hubSafe(() => {
      if (window.APP_MODE !== 'hub' || h3Active() !== 'home') return;
      const g = document.querySelector('#view-hub .hh-home .hh-grid');
      if (g) g.innerHTML = homeGrid(todayIso());
      let tp = document.querySelector('#view-hub .hh-home .hh-top'); if (!tp && g) { g.insertAdjacentHTML('beforebegin', '<section class="hh-top"></section>'); tp = document.querySelector('#view-hub .hh-home .hh-top'); } if (tp) tp.innerHTML = topHtml(todayIso());
    });
  };
})();
