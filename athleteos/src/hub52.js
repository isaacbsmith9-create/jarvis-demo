// ===================== AI Coach · phase 1: Ask the Coach =====================
// One chat that sees everything THE HUB logs: training + targets, lifts, ShotCam, games, food, sleep/energy, schedule, school.
// Uses Claude (the page's sample capability) only when you send a question. History in hub-coach {msgs:[{r:'u'|'c', t, at}]}.
const cchDoc = () => doc('hub-coach') || (cache['hub-coach'] = { msgs: [] });
function cchCtx() { const t = todayIso(), mon = mondayOf(t), days = Array.from({ length: 14 }, (_, i) => shiftIso(t, -13 + i)), r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);
  const train = days.map((d) => ({ d, s: (exList(d) || []).map((x) => `${x.type}${x.mins ? ' ' + x.mins + 'm' : ''}${x.made ? ' ' + x.made + (x.att ? '/' + x.att : '') + ' makes' : ''}`) })).filter((x) => x.s.length);
  const food = days.slice(-7).map((d) => { const T = hubSafe(() => totalsOf(d), null), ok = hubSafe(() => hasFood(d), false); return ok ? { d, kcal: Math.round(T.calories), protein: Math.round(T.protein) } : null; }).filter(Boolean);
  const feel = days.slice(-7).map((d) => ({ d, ...(dayDoc(d)?.feel || {}) })).filter((x) => x.sleepH != null || x.energy != null);
  const games = (doc('aos-games')?.games || []).slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((g) => ({ d: g.date, opp: g.opp, pts: g.pts, fg: g.fga != null ? `${g.fgm}-${g.fga}` : null, tp: g.tpa != null ? `${g.tpm}-${g.tpa}` : null, ft: g.fta != null ? `${g.ftm}-${g.fta}` : null, reb: g.reb, ast: g.ast, tov: g.tov, min: g.min, rating: g.rating, note: g.note }));
  const sc = hubSafe(() => scRecent().slice(0, 6).map((x) => ({ d: x.d, made: x.made, att: x.att, zones: x.sc?.z, arc: x.sc?.arc })), []);
  const lifts = hubSafe(() => { const A = llAll(), ex = [...new Set(A.map((s) => s.ex))]; return ex.map((e) => ({ ex: e, best1RM: Math.max(0, ...A.filter((s) => s.ex === e).map((s) => e1rm(+s.wt, +s.reps))) })); }, []);
  const next = Array.from({ length: 8 }, (_, i) => shiftIso(t, i)).map((d) => ({ d, items: (hubSafe(() => dpItems(d), []) || []).filter((x) => !/sleep/.test(x.type || '')).slice(0, 10).map((x) => `${tdClock(x.st)} ${x.title}`) }));
  const school = (hubSafe(() => tkAll(), []) || []).filter((x) => !x.done && x.due && x.due <= shiftIso(t, 7)).slice(0, 10).map((x) => ({ title: x.title, due: x.due }));
  const facts = hubSafe(() => (doc('aos-directors')?.memory || doc('aos-directors')?.facts || []).slice(-25).map((m) => m.text || m.fact || m).filter((x) => typeof x === 'string'), []);
  return { today: t, now: tdClock(nowM()), athlete: 'JV guard, 16. Goals: elite guard, shooting consistency, handles, athleticism, make varsity next.', weeklyTargets: { unit: weN() ? 'sessions' : 'minutes', targets: weT(), doneThisWeek: weBy(mon) },
    trainingLast14: train, liftsBest: lifts, shotcam: sc, makesThisWeek: hubSafe(() => mkSum(mon), null), games, food7: food, proteinGoal: hubSafe(() => targets(t).protein, null), sleepEnergy7: feel, next8days: next, schoolDue: school, directorMemory: facts, loadWarnings: hubSafe(lwWarnings, []) }; }
const CCH_SYS = `You are THE HUB's basketball coach for a 16-year-old JV guard. You get their real logged data as JSON. Rules:
- Use their numbers. Cite specifics (dates, makes, FG%, protein grams, sleep hours). Never invent data; if something isn't logged, say so in one line.
- Be direct and practical: short answer first, then a structured plan with bullets, sets/reps/durations when relevant.
- Respect game days: nothing heavy the day before or of a game. Keep advice safe and age-appropriate; for pain or injury, say to see a trainer or doctor.
- Under 220 words unless they ask for a full plan. Default to 2–6 short lines: lead with the answer, then the one or two reasons that matter.
- If they ask you to log, move, add or delete something, say the exact phrase to type (for example “16 oz water”, “move bio review to 8”) since you can’t change data from chat.`;
let cchBusy = false;
function cchFmt(s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/^#{1,3} (.+)$/gm, '<b>$1</b>').replace(/^[-•] (.+)$/gm, '<span class="cb">• $1</span>').replace(/\n/g, '<br>').replace(/<\/span><br>/g, '</span>').replace(/(<br>){3,}/g, '<br><br>'); }
const CCH_Q = ['What should I focus on this week?', 'Plan my next 3 days around my games', 'How is my shooting trending?', 'Am I eating enough protein?', 'What should my game-day look like tomorrow?', 'Build me a 20-min micro skill session'];
function cchHtml() { const M = cchDoc().msgs || [];
  return `<section class="hub-head h5-head"><p class="h5-kick">🧠 AI COACH</p><h1>Ask the Coach</h1><p class="hub-sum">Sees your training, lifts, ShotCam, games, food, sleep, schedule and school. Each question uses a little Claude usage.</p></section>
    <section class="card cch"><div class="cch-log" id="cch-log">${M.length ? M.slice(-20).map((m) => `<div class="cm ${m.r}"><div>${m.r === 'c' ? cchFmt(m.t) : esc(m.t)}</div></div>`).join('') : '<p class="small muted" style="margin:0">Ask anything about your game, training, food or schedule. Try one below.</p>'}${cchBusy ? '<div class="cm c"><div id="cch-pend">Thinking…</div></div>' : ''}</div>
    <div class="cch-q">${CCH_Q.map((q) => `<button type="button" class="chip" data-cq2="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <form id="cch-f" class="cch-f"><input id="cch-in" placeholder="Ask your coach…" autocomplete="off" maxlength="500"><button class="btn primary" ${cchBusy ? 'disabled' : ''}>Send</button></form>
    ${M.length ? '<button type="button" class="linkish tiny" data-cclear>Clear conversation</button>' : ''}</section>`; }
async function cchAsk(q) { q = String(q || '').trim(); if (!q || cchBusy) return; const D = cchDoc(); D.msgs = [...(D.msgs || []), { r: 'u', t: q.slice(0, 500), at: Date.now() }].slice(-40); cchBusy = true; refresh();
  const hist = D.msgs.slice(-7, -1).map((m) => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t.slice(0, 1500) }));
  const msgs = [{ role: 'user', content: `${CCH_SYS}\n\nMY DATA:\n${JSON.stringify(cchCtx()).slice(0, 14000)}` }, { role: 'assistant', content: 'Got it. I have your data.' }, ...hist, { role: 'user', content: q }];
  try { const r = await askAI(msgs, false, { onText: ({ text }) => { const p = document.getElementById('cch-pend'); if (p) p.innerHTML = cchFmt(text); } }); D.msgs.push({ r: 'c', t: String(r?.text || r || '').slice(0, 6000), at: Date.now() }); }
  catch (e) { D.msgs.push({ r: 'c', t: hubSafe(() => aiError(e), null) || 'Coach couldn’t answer right now. Try again in a minute.', at: Date.now() }); }
  cchBusy = false; persist('hub-coach'); refresh(); setTimeout(() => { const l = document.getElementById('cch-log'); if (l) l.scrollTop = l.scrollHeight; }, 50); }
document.addEventListener('submit', (e) => { if (e.target.id !== 'cch-f') return; e.preventDefault(); const i = document.getElementById('cch-in'); const v = i.value; i.value = ''; cchAsk(v); });
document.addEventListener('click', (e) => { const q = e.target.closest('[data-cq2]'); if (q) return cchAsk(q.dataset.cq2); if (e.target.closest('[data-cclear]')) { const b = e.target.closest('[data-cclear]'); if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again to clear'; return; } cchDoc().msgs = []; persist('hub-coach'); refresh(); } });
SUBS.hub.push(['aicoach', 'Coach']); HUB.aicoach = (el) => { el.innerHTML = cchHtml(); const l = el.querySelector('#cch-log'); if (l) l.scrollTop = l.scrollHeight; };
hubSafe(() => { const L = NV_SEC.find((s) => s[0] === 'life'); if (L && !L[3].includes('aicoach')) L[3].unshift('aicoach'); BN_IC.aicoach = ['🧠', '#e9b949']; H3_I.aicoach = '<circle cx="12" cy="9" r="5"/><path d="M5 21c1-4 4-6 7-6s6 2 7 6"/>';
  HAPPS.train.tabs.unshift('aicoach'); HAPP_LBL.aicoach = 'Coach'; HM_T.splice(1, 0, ['aicoach', '🧠', 'Ask the Coach', 'wide', '#e9b949', () => { const M = cchDoc().msgs || [], last = [...M].reverse().find((m) => m.r === 'u'); return last ? `Last: “${last.t.slice(0, 50)}”` : 'Your coach sees all your data. Ask anything.'; }]); });
// JARVIS brief gets an "Ask Coach" shortcut
{ const _b = jbBrief; jbBrief = function () { return _b().replace('</section>', '<button type="button" class="btn sm" data-h3go="aicoach" style="margin-top:10px">🧠 Ask the Coach</button></section>'); }; }
