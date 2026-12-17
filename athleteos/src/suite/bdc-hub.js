/* ==================== THE HUB bridge ====================
   The Development Center lives in a frame inside THE HUB (same site). It keeps its data in the Hub database
   (doc hub-bdc), so it is the same on the phone and the Chromebook. What it had saved on this device is
   merged in once, by id (nothing is deleted). Training logged in the Hub (shooting, skill work, Move of the Day,
   finishing, live play) shows here too: read from the Hub each time, never copied, marked "From the Hub". */
var HUB = (function () { try { return window.parent !== window && parent.hubDocPut && parent.doc ? parent : null; } catch (e) { return null; } })();
var _bdcLoad = load, _bdcSave = save;
function bdcUnion(a, b) { var seen = {}, out = []; (a || []).concat(b || []).forEach(function (x) { var k = x && x.id; if (k && seen[k]) return; if (k) seen[k] = 1; out.push(x); }); return out; }
function bdcOwn(s) { var c = JSON.parse(JSON.stringify(s)); c.sessions = (c.sessions || []).filter(function (x) { return !x.hub; }); return c; }
function bdcHubFeed(s) {
  if (!HUB || !HUB.bdcHubSessions) return s;
  var feed = []; try { feed = HUB.bdcHubSessions(180) || []; } catch (e) {}
  s.sessions = (s.sessions || []).filter(function (x) { return !x.hub; }).concat(JSON.parse(JSON.stringify(feed)));
  return s;
}
load = function () {
  var local = _bdcLoad();
  if (!HUB) return local;
  var s = local;
  try {
    var D = HUB.doc('hub-bdc');
    if (D && D.state) {
      s = Object.assign(blank(), JSON.parse(JSON.stringify(D.state)));
      if (!local.hubMerged) ['workouts', 'sessions', 'customDrills', 'plan', 'programs'].forEach(function (k) { s[k] = bdcUnion(s[k], local[k]); });
    }
    s.hubMerged = true;
    HUB.hubDocPut('hub-bdc', {v: 1, state: bdcOwn(s), at: Date.now()});
    try { localStorage.setItem(KEY, JSON.stringify(bdcOwn(s))); } catch (e) {}
  } catch (e) {}
  return bdcHubFeed(s);
};
save = function () {
  var own = bdcOwn(S);
  try { localStorage.setItem(KEY, JSON.stringify(own)); } catch (e) {}
  if (HUB) { try { HUB.hubDocPut('hub-bdc', {v: 1, state: own, at: Date.now()}); setSync('Saved to THE HUB'); return; } catch (e) {} }
  setSync('Saved on this device');
};
var _bdcRender = render;
render = function () {
  _bdcRender();
  try {
    if (!HUB) return;
    document.querySelectorAll('.li .t').forEach(function (t) {
      var s = (S.sessions || []).find(function (x) { return x.hub && x.name === t.textContent && !t.dataset.hubTagged; });
      if (s) { t.dataset.hubTagged = 1; var made = (s.items || []).reduce(function (a, i) { return a + (i.makes || 0); }, 0);
        var sub = t.parentNode.querySelector('.s'); if (sub && made && sub.textContent.indexOf('makes') < 0) sub.textContent += ' · ' + made + ' makes';
        t.insertAdjacentHTML('beforeend', ' <span class="pill" style="font-size:11px">From the Hub</span>'); }
    });
  } catch (e) {}
};

/* ==================== My game: how Isaac sees the game (the interview) ==================== */
var MG_Q = [
  ['me', 'Your game', 'Describe yourself as a player in 2–3 sentences. What does your coach use you for, and what do you want to be known for by Jan 6?'],
  ['best', 'Your game', 'Your 3 best skills right now, and the 3 things that cost you the most (minutes, shots, turnovers)?'],
  ['moves', 'Your game', 'Your go-to moves today: where on the floor, which hand? What move do you wish you had?'],
  ['catch', 'How you think', 'You catch the ball on the wing in a game. What goes through your head in the first second?'],
  ['passive', 'How you think', 'What makes you hesitate or play passive?'],
  ['study', 'How you think', 'Who do you watch or study, and what do you steal from them?'],
  ['works', 'How you train', 'Which workouts actually make you better, and which just make you tired? A drill you love, one you hate?'],
  ['setup', 'How you train', 'Over break: solo or with a rebounder or partner? Gym hours, and what equipment (shooting machine, cones, weights)?'],
  ['shot', 'How you train', 'Catch-and-shoot or off the dribble? Where are you most comfortable, and does anything feel off in your form?'],
  ['goal', 'Goals', 'What does a successful break look like by Jan 6: minutes, numbers, how you feel?']
];
function mgDoc() { S.mygame = S.mygame || {answers: {}, at: 0}; S.mygame.answers = S.mygame.answers || {}; return S.mygame; }
function mgCount() { var A = mgDoc().answers; return MG_Q.filter(function (q) { return (A[q[0]] || '').trim(); }).length; }
function mgCard() {
  var A = mgDoc().answers, n = mgCount(), h = '<section class="card"><div class="card-head"><h3>My game</h3><span class="tiny muted">' + n + ' of ' + MG_Q.length + ' answered</span></div>';
  h += '<p class="tiny muted" style="margin:0 0 10px">How you see the game, in your own words. The Builder, Break Camp and JARVIS read this, so plans fit how you think.</p>';
  if (!UI.mgEdit && n) {
    var g = ''; MG_Q.forEach(function (q) { var a = (A[q[0]] || '').trim(); if (!a) return; if (q[1] !== g) { g = q[1]; h += '<div class="tiny muted" style="margin:12px 0 4px;text-transform:none;font-weight:700">' + esc(g) + '</div>'; }
      h += '<div class="princ"><b>' + esc(q[2]) + '</b><p style="white-space:pre-wrap">' + esc(a) + '</p></div>'; });
    return h + '<button class="btn primary" data-act="mgEdit">' + (n < MG_Q.length ? 'Answer the rest' : 'Edit my answers') + '</button></section>';
  }
  h += '<form data-form="mygame" class="fields">'; var g2 = '';
  MG_Q.forEach(function (q) { if (q[1] !== g2) { g2 = q[1]; h += '<div class="full tiny muted" style="margin-top:8px;font-weight:700">' + esc(g2) + '</div>'; }
    h += '<label class="full">' + esc(q[2]) + '<textarea name="' + q[0] + '" rows="3" placeholder="Type or use the mic on your keyboard">' + esc(A[q[0]] || '') + '</textarea></label>'; });
  return h + '<div class="full" style="display:flex;gap:8px"><button class="btn primary" type="submit">Save my game</button>' + (n ? '<button class="btn" data-act="mgCancel">Cancel</button>' : '') + '</div></form></section>';
}
ACTS.mgEdit = function () { UI.mgEdit = true; render(); };
ACTS.mgCancel = function () { UI.mgEdit = false; render(); };
FORMS.mygame = function (f) { var D = mgDoc(); MG_Q.forEach(function (q) { D.answers[q[0]] = String(f[q[0]] || '').trim(); }); D.at = Date.now(); UI.mgEdit = false; save(); render(); toast('Saved: ' + mgCount() + ' of ' + MG_Q.length + ' answered'); };
var _rPhil = rPhil; rPhil = function () { return mgCard() + _rPhil(); };
TABS.forEach(function (t) { if (t[0] === 'philosophy') t[1] = 'My game'; });

/* ==================== Break Camp (Dec 17 – Jan 5), the same plan as the Break Camp widget ==================== */
var BC_FIRST = '2026-12-17', BC_LEN = 20;
var BC_S = {
  skill: {name: 'Skill', what: 'Handles, finishing, footwork, Move of the Day'},
  lift: {name: 'Lift', what: 'Strength, jumps, speed (log it in the Hub)'},
  shoot: {name: 'Shooting', what: '300 to 400 makes'},
  light: {name: 'Light', what: 'Form shots, free throws, film, mobility'},
  prac: {name: 'Team practice', what: 'Practice and team lift'},
  game: {name: 'Game', what: 'JV game, then sit varsity'},
  around: {name: 'Tune-up', what: '150 easy makes, stay fresh'},
  sit: {name: 'Sit varsity', what: 'Watch, learn, stay loose'}
};
// built around the team schedule in THE HUB (practices, games); [kind, start minute, minutes]
function bcT(k, h, m, n) { return [k, h * 60 + m, n]; }
function bcAMP(h, m) { return [bcT('prac', h || 9, m || 0, 150), bcT('shoot', 15, 0, 75), bcT('light', 19, 30, 30)]; }
var BC_OPEN = [bcT('skill', 9, 30, 90), bcT('lift', 12, 30, 60), bcT('shoot', 16, 0, 90), bcT('light', 19, 30, 30)], BC_GAME = [bcT('around', 10, 0, 45), bcT('game', 17, 45, 195)];
var BC_DAYS = [
  [bcT('skill', 11, 0, 75), bcT('prac', 15, 0, 150), bcT('light', 19, 30, 30)], BC_GAME, [bcT('around', 10, 0, 45)], BC_OPEN, bcAMP(), BC_GAME, bcAMP(),
  [bcT('prac', 9, 30, 120)], [], bcAMP(), [bcT('skill', 10, 0, 75), bcT('shoot', 14, 0, 60), bcT('sit', 19, 0, 120)],
  bcAMP(9, 30), bcAMP(), bcAMP(9, 30), bcAMP(9, 30), bcAMP(9, 30), [bcT('light', 19, 30, 30)],
  [bcT('skill', 10, 0, 60), bcT('shoot', 15, 0, 60)], [bcT('shoot', 10, 30, 45), bcT('prac', 15, 0, 150)], [bcT('skill', 10, 0, 45), bcT('shoot', 15, 0, 45)]
];
function bcIndex(d) { return Math.round((keyDate(d) - keyDate(BC_FIRST)) / 86400000); }
function bcRow(d, id) { var r = (BC_DAYS[bcIndex(d)] || []).find(function (x) { return x[0] === id; }); return r || [id, 0, 0]; }
function bcClock(m) { var h = Math.floor(m / 60), mm = m % 60; return (h % 12 || 12) + ':' + (mm < 10 ? '0' : '') + mm + (h < 12 ? ' AM' : ' PM'); }
function bcAt(d, id) { return bcClock(bcRow(d, id)[1]); }
function bcPlan(d) { var i = bcIndex(d); if (i < 0 || i >= BC_LEN) return []; return (BC_DAYS[i] || []).map(function (x) { return x[0]; }); }
// ready-made workouts from the drill library; Lift is not a court workout
var BC_WK = {
  skill: {id: 'bc-wk-skill', name: 'Break Camp: Skill', type: 'Comprehensive Development', style: 'Game-Realistic Training', difficulty: 'Challenging', duration: 90, setup: 'Solo', objective: 'Handle under speed, finish through contact, and own the Move of the Day.',
    items: [['tight-handle', 3, 0, 'Warm-up: low and fast'], ['separation-series', 3, 0, 'Create space for the shot'], ['bh-pullup', 3, 10, 'Handle into a pull-up'], ['layup-package', 3, 8, 'Six spots, both hands'], ['floater-ladder', 3, 8, 'Touch over length'], ['wrong-foot', 3, 6, 'Finishes defenders do not expect'], ['jump-stop-rise', 3, 0, 'Footwork for the Move of the Day']]},
  shoot: {id: 'bc-wk-shoot', name: 'Break Camp: Shooting', type: 'Shooting', style: 'High-Repetition Training', difficulty: 'Challenging', duration: 90, setup: 'Solo', objective: '400 to 500 makes: rhythm first, then game shots off movement and the dribble.',
    items: [['form-shots-close', 1, 25, 'Groove the release'], ['cs-5-spots', 4, 25, 'Catch-and-shoot volume'], ['cs-hop-wing', 3, 15, 'Hop into the shot'], ['movement-shooting', 3, 15, 'Shots off movement'], ['off-dribble-threes', 3, 15, 'Off the bounce'], ['midrange-elbows', 3, 10, 'Pull-ups'], ['ft-timed', 2, 10, 'Free throws tired']]},
  light: {id: 'bc-wk-light', name: 'Break Camp: Light', type: 'Micro Workout', style: 'Feel-Good Shooting', difficulty: 'Easy', duration: 45, setup: 'Solo', objective: 'Easy reps that feel good. No fatigue.',
    items: [['form-shots-close', 2, 20, 'Easy release'], ['form-shots-3-steps', 2, 20, 'Back up slowly'], ['ft-timed', 2, 10, 'Calm free throws']]}
};
BC_WK.around = BC_WK.light;
function bcWorkout(id) { var W = BC_WK[id]; if (!W) return null;
  return {id: W.id, name: W.name, type: W.type, style: W.style, difficulty: W.difficulty, duration: W.duration, setup: W.setup, objective: W.objective,
    items: W.items.filter(function (x) { return drillById('d-' + x[0]); }).map(function (x) { return {drillId: 'd-' + x[0], sets: x[1], att: x[2], rest: 30, constraint: '', why: x[3]}; }), created: Date.now(), breakCamp: true}; }
function bcAdded() { return (S.plan || []).some(function (p) { return p.breakCamp; }); }
ACTS.bcAdd = function () {
  ['skill', 'shoot', 'light'].forEach(function (id) { if (!S.workouts.some(function (w) { return w.id === BC_WK[id].id; })) S.workouts.push(bcWorkout(id)); });
  var n = 0;
  for (var i = 0; i < BC_LEN; i++) { var d = addDays(BC_FIRST, i); if (d < today()) continue;
    bcPlan(d).forEach(function (id) { if (!BC_WK[id]) return; var pid = 'bc-' + d + '-' + id; if (S.plan.some(function (p) { return p.id === pid; })) return;
      S.plan.push({id: pid, date: d, title: BC_WK[id].name + ' · ' + bcAt(d, id), workoutId: BC_WK[id].id, status: 'planned', breakCamp: true}); n++; }); }
  save(); render(); toast('Added ' + n + ' sessions to your Planner');
};
ACTS.bcLog = function (b) { var id = b.dataset.id, d = today(), p = (S.plan || []).find(function (x) { return x.id === 'bc-' + d + '-' + id; });
  logSheet({workoutId: BC_WK[id] ? BC_WK[id].id : null, planId: p ? p.id : '', date: d, name: BC_S[id].name}); };
ACTS.bcPeek = function (b) { var W = bcWorkout(b.dataset.id); if (!W) return;
  sheet(W.name, '<p class="tiny muted">' + esc(W.objective) + '</p>' + W.items.map(function (it) { var dr = drillById(it.drillId); return '<div class="li"><div><div class="t">' + esc(dr.name) + '</div><div class="s">' + it.sets + ' sets' + (it.att ? ' × ' + it.att : '') + ' · ' + esc(it.why) + '</div></div></div>'; }).join('')); };
function bcCard() {
  var t = today(), i = bcIndex(t), ids = bcPlan(t);
  if (i >= BC_LEN) return '';
  var head = i < 0 ? 'Break Camp starts ' + fmtDay(BC_FIRST) : 'Break Camp · day ' + (i + 1) + ' of ' + BC_LEN;
  var h = '<section class="card" style="border:1px solid var(--accent,#e0b44c)"><div class="card-head"><h3>' + esc(head) + '</h3><span class="tiny muted">' + (BC_LEN - Math.max(0, i)) + ' days to Jan 6</span></div>';
  var show = ids.length ? ids : i < 0 ? bcPlan(BC_FIRST) : [];
  if (!show.length) h += '<div class="empty">Rest day. Recover, eat, sleep: you come back sharper.</div>';
  show.forEach(function (id) { var s = {name: BC_S[id].name, what: BC_S[id].what, at: bcAt(t, id)}, done = (S.sessions || []).some(function (x) { return x.date === t && !x.hub && x.workoutId === (BC_WK[id] && BC_WK[id].id); });
    h += '<div class="li" style="gap:8px"><div style="min-width:0;flex:1"><div class="t">' + esc(s.at + ' · ' + s.name) + (done ? ' <span class="pill ok">Done</span>' : '') + '</div><div class="s">' + esc(s.what) + '</div></div>' +
      (BC_WK[id] ? '<div style="display:flex;gap:6px;flex-shrink:0"><button class="btn sm" data-act="bcPeek" data-id="' + id + '">Drills</button>' + (ids.length && !done ? '<button class="btn sm primary" data-act="bcLog" data-id="' + id + '">Log</button>' : '') + '</div>' : '') + '</div>'; });
  if (!bcAdded()) h += '<button class="btn primary" style="margin-top:10px;width:100%" data-act="bcAdd">Add break camp to my Planner</button>';
  return h + '</section>';
}

/* ==================== Move of the Day: fast log, saved in THE HUB ==================== */
function mvCard() {
  var m = HUB && HUB.bdcMove ? HUB.bdcMove() : null; if (!m) return '';
  return '<section class="card"><div class="card-head"><h3>Move of the Day</h3><span class="tiny muted">' + m.reps + ' reps today · ' + m.week + ' this week' + (m.streak ? ' · ' + m.streak + '-day streak' : '') + '</span></div>' +
    '<div class="t" style="font-weight:700;margin-bottom:6px">' + esc(m.name) + '</div>' +
    '<form data-form="mvLog" class="fields"><label>Reps<input name="reps" type="number" inputmode="numeric" min="1" required placeholder="25"></label><label>Makes<input name="makes" type="number" inputmode="numeric" min="0" placeholder="15"></label><label>Minutes<input name="mins" type="number" inputmode="numeric" min="0" placeholder="15"></label>' +
    '<div class="full"><button class="btn primary" type="submit">Log reps</button></div></form></section>';
}
FORMS.mvLog = function (f) { var r = +f.reps || 0, mk = +f.makes || 0, mn = +f.mins || 0; if (!(r > 0) || !HUB || !HUB.bdcMoveLog) return;
  if (HUB.bdcMoveLog(r, mk, mn)) { S = bdcHubFeed(S); render(); toast('+' + r + ' reps on your move'); } };

var _rHome = rHome; rHome = function () { return bcCard() + mvCard() + _rHome(); };
