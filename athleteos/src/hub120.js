// ===== hub120: the Development Center (bdc.html, in a frame) saves to THE HUB database (doc hub-bdc) and shows Hub-logged training =====
// The frame is on the same site, so it calls these 2 functions on its parent. Nothing here copies data: the feed is read each time.
window.hubDocPut = (k, v) => { cache[k] = v; persist(k); };
const BDC_AREA = { shooting: 'Shooting', micro: 'Finishing', finishing: 'Finishing', handles: 'Ball Handling', live1: 'Game Situations', live2: 'Game Situations', live3: 'Game Situations', live5: 'Game Situations', speed: 'Conditioning', conditioning: 'Conditioning' };
const bdcArea = (x) => {
  if (x.type !== 'skill') return BDC_AREA[x.type] || null;
  const n = x.name || '';
  if (x.source === 'move-of-day' || /move of the day/i.test(n)) return 'Footwork';
  return /handl|dribbl/i.test(n) ? 'Ball Handling' : /finish|layup/i.test(n) ? 'Finishing' : /shoot|shot/i.test(n) ? 'Shooting' : 'Footwork';
};
window.bdcHubSessions = (days = 180) => {
  const out = [], t = todayIso();
  for (let i = 0; i < days; i++) {
    const d = shiftIso(t, -i), X = dayDoc(d);
    (X?.exercise || []).forEach((x, k) => {
      const area = bdcArea(x); if (!area) return;
      const att = +x.att || +x.attempts || 0, made = +x.made || 0, mins = +x.mins || 0;
      out.push({ id: 'hub-' + (x.id || d + '-' + k), date: d, name: x.name || area, minutes: mins, rpe: x.rpe ?? null, notes: x.note || '', hub: true,
        items: [{ drillId: 'hub-' + x.type, name: x.name || area, area, metric: att ? 'makes' : 'time', att, made: att ? made : 0, makes: made, minutes: mins }] });
    });
    // Move of the Day reps logged with no minutes are not in the day's exercise list: show them too
    (hubSafe(() => mvDay(d), []) || []).filter((m) => !(+m.mins > 0)).forEach((m, k) => out.push({ id: 'hubmv-' + d + '-' + k, date: d, name: 'Move of the Day', minutes: 0, notes: (+m.reps || 0) + ' reps', hub: true,
      items: [{ drillId: 'hub-mod', name: 'Move of the Day', area: 'Footwork', metric: 'time', att: 0, made: 0, makes: +m.makes || 0, minutes: 0 }] }));
  }
  return out;
};
// Move of the Day from inside the Development Center: the same log as hub95's mvLog (hub-moves, and the day's exercise list
// when there are minutes), without re-rendering the Hub page, so the frame stays open.
window.bdcMove = () => hubSafe(() => { const m = mvCur(); if (!m) return null; const t = todayIso(), L = mvDay(t, m.id);
  return { name: m.name, steps: m.steps || [], counters: m.counters || [], reps: mvSum(L, 'reps'), makes: mvSum(L, 'makes'), week: mvWeek(m.id), streak: mvStreak(m.id) }; }, null);
window.bdcMoveLog = (reps, makes, mins) => hubSafe(() => { const D = mvDoc(), m = mvCur(); if (!m || !(reps > 0)) return false; const t = todayIso();
  (D.log[t] = D.log[t] || []).push({ move: m.id, reps, makes: makes || 0, mins: mins || 0, at: Date.now() });
  if (mins > 0) { const X = dayDoc(t, true); X.exercise = X.exercise || []; X.exercise.push({ id: uid('ex'), type: 'skill', name: 'Move of the Day: ' + m.name.slice(0, 40), mins, made: makes || 0, intensity: 'moderate', rpe: 5, note: `${reps} reps`, source: 'move-of-day' }); persist('day-' + t); }
  persist('hub-moves'); return true; }, false);
