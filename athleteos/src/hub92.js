// ===== hub92: practice & games log themselves — when one on your calendar ends, a few quick questions and one tap =====
const pc_doc = () => doc('hub-pcheck') || (cache['hub-pcheck'] = { v: 1, skip: {} });
let pc_st = {};
function pc_pending() { const t = todayIso(), n = nowM(), out = [];
  for (const d of [shiftIso(t, -1), t]) for (const x of hubSafe(() => itemsOn(d), []) || []) { if (x.type !== 'practice' && x.type !== 'game') continue; const st = x.time ? toMinT(x.time) : null, mins = +x.mins || (x.type === 'game' ? 90 : 120), key = x.key || `${d}|${x.title}`;
    if (st == null || (d === t && st + mins > n) || pc_doc().skip[key]) continue; if ((hubSafe(() => exList(d), []) || []).some((e) => e.calKey === key || (e.type === x.type && e.source !== 'voice'))) continue; out.push({ d, key, title: x.title || (x.type === 'game' ? 'Game' : 'Practice'), type: x.type, st, mins }); }
  return out.slice(-2); }
const PC_INT = [['easy', 'Easy', 3], ['moderate', 'Moderate', 5], ['hard', 'Hard', 7], ['max', 'Very hard', 9]], PC_GO = ['Rough', 'Meh', 'OK', 'Good', 'Great'], PC_F = ['Shooting', 'Ball handling', 'Defense', 'Scrimmage', 'Conditioning', 'Plays / IQ', 'Finishing', 'Film'];
function pc_card(p) { const s = pc_st[p.key] || (pc_st[p.key] = { mins: p.mins, int: (dayDoc(p.d)?.practice?.int === 'hard' || p.type === 'game') ? 'hard' : 'moderate', go: null, focus: [], note: '' }), yest = p.d !== todayIso();
  return `<section class="pc" data-pck="${esc(p.key)}"><div class="pc-h"><small>${yest ? 'Yesterday' : 'Just ended'} · ${esc(hubSafe(() => dy_hm(p.st), ''))}</small><h3>${p.type === 'game' ? 'How was the game?' : 'Practice done?'}</h3><b>${esc(p.title)}</b></div>
    <div class="pc-q"><span>How long?</span><div class="pc-row"><button type="button" class="ql-b" data-pcm="-15">−15</button><b class="sp-num">${s.mins} min</b><button type="button" class="ql-b" data-pcm="15">+15</button></div></div>
    <div class="pc-q"><span>How hard?</span><div class="pc-row">${PC_INT.map(([k, l]) => `<button type="button" class="ql-hab${s.int === k ? ' on' : ''}" data-pci="${k}"><i>${s.int === k ? '✓' : ''}</i><span>${l}</span></button>`).join('')}</div></div>
    <div class="pc-q"><span>How did it go?</span><div class="pc-row">${PC_GO.map((l, i) => `<button type="button" class="pc-go${s.go === i + 1 ? ' on' : ''}" data-pcg="${i + 1}"><b>${i + 1}</b><small>${l}</small></button>`).join('')}</div></div>
    ${p.type === 'practice' ? `<div class="pc-q"><span>What did you work on?</span><div class="pc-row">${PC_F.map((f) => `<button type="button" class="ql-hab${s.focus.includes(f) ? ' on' : ''}" data-pcf="${esc(f)}"><i>${s.focus.includes(f) ? '✓' : ''}</i><span>${esc(f)}</span></button>`).join('')}</div></div>` : ''}
    <input class="pc-n" data-pcn placeholder="${p.type === 'game' ? 'Quick note: what worked, what to fix' : 'Quick note (optional): what clicked, what to work on'}" maxlength="160" value="${esc(s.note)}">
    <div class="pc-a"><button type="button" class="btn pc-ok" data-pcsave>Log it</button>${p.type === 'game' ? '<button type="button" class="btn sm ghost" data-h3go="gamelab">Add game stats</button>' : ''}<button type="button" class="btn sm ghost" data-pcskip>Didn’t happen</button></div></section>`; }
function pc_save(p) { const s = pc_st[p.key], I = PC_INT.find((x) => x[0] === s.int) || PC_INT[1], D = dayDoc(p.d, true); D.exercise = D.exercise || [];
  D.exercise.push({ id: uid('ex'), type: p.type, name: p.title, mins: s.mins, rpe: I[2], intensity: I[1].toLowerCase(), rating: s.go, focus: s.focus.slice(), note: s.note || '', time: `${String(Math.floor(p.st / 60)).padStart(2, '0')}:${String(p.st % 60).padStart(2, '0')}`, calKey: p.key, source: 'practice-check' }); persist('day-' + p.d);
  HubEvents.emit(p.type === 'game' ? 'game.logged' : 'workout.logged', { app: 'gbb', page: 'today', title: `${p.title}: ${s.mins} min, ${I[1].toLowerCase()}${s.go ? `, went ${PC_GO[s.go - 1].toLowerCase()}` : ''}` }); delete pc_st[p.key]; }
document.addEventListener('click', (e) => { const c = e.target.closest('.pc'); if (!c) return; const key = c.dataset.pck, p = pc_pending().find((x) => x.key === key); if (!p) return; const s = pc_st[key]; let ch = false;
  const m = e.target.closest('[data-pcm]'); if (m) { s.mins = Math.max(15, Math.min(300, s.mins + +m.dataset.pcm)); ch = true; }
  const i = e.target.closest('[data-pci]'); if (i) { s.int = i.dataset.pci; ch = true; }
  const g = e.target.closest('[data-pcg]'); if (g) { s.go = +g.dataset.pcg; ch = true; }
  const f = e.target.closest('[data-pcf]'); if (f) { const v = f.dataset.pcf; s.focus = s.focus.includes(v) ? s.focus.filter((x) => x !== v) : [...s.focus, v]; ch = true; }
  if (e.target.closest('[data-pcsave]')) { s.note = c.querySelector('[data-pcn]')?.value.trim() || ''; pc_save(p); toast(`${p.title} logged`); return refresh(); }
  if (e.target.closest('[data-pcskip]')) { pc_doc().skip[key] = Date.now(); persist('hub-pcheck'); delete pc_st[key]; toast('Marked as didn’t happen'); return refresh(); }
  if (ch) { s.note = c.querySelector('[data-pcn]')?.value || s.note; c.outerHTML = pc_card(p); } });
// Home: right at the top when one is waiting
{ const _h = HUB.home; HUB.home = (el) => { _h(el); hubSafe(() => { const P = pc_pending(); if (!P.length) return; const html = P.map(pc_card).join(''), at = el.querySelector('.dy-am, .dy-pm, .dy-tl, .ql'); if (at) at.insertAdjacentHTML('beforebegin', html); else el.insertAdjacentHTML('afterbegin', html); }); }; }
// the practice block in the planner / notifications also counts as done
hubSafe(() => { const _l = nwList; nwList = function () { const L = _l() || [], P = pc_pending(); return P.length ? L.filter((x) => !/practice|game/i.test(x.t || '')) : L; }; });
