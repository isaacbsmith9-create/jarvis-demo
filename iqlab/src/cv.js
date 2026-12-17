// ===================== Court Vision: play by touch, from any camera =====================
// A real-time five-on-five possession where you control the ball handler with your finger, seen from a camera you
// pick: behind you (third person), through your eyes (first person), the TV sideline angle, or the classic top view.
// The defense uses the same rule-based engine as the Coverage Sim (defend()), re-run several times a second with a
// short reaction delay, so angles and change of direction beat defenders the way they do in a game.
// Every possession is logged per camera, so you can see which view you actually play best in.

const CAMS = {
  behind: { name: 'Behind you', desc: 'Third person: the camera follows over your shoulder, facing the rim.' },
  eye: { name: 'Your eyes', desc: 'First person: you see the floor the way you would on the court. You don\'t see yourself.' },
  side: { name: 'Broadcast', desc: 'TV angle from the sideline, following the ball.' },
  top: { name: 'Top-down', desc: 'The coaching view used everywhere else in the app.' },
};
const CTRLS = {
  drag: { name: 'Drag yourself', desc: 'Touch the court and drag: your player runs to wherever your finger is. Let go to stop.' },
  stick: { name: 'Thumb stick', desc: 'Touch anywhere and drag a direction like a joystick. Farther = faster. Let go to stop.' },
};
const CV_DEF = { man: 'Man-to-man', packline: 'Pack-line', pressure: 'Heavy pressure', switch: 'Switch everything', zone23: '2-3 zone' };
const CV_FOLLOW = { me: { name: 'Stay as me', desc: 'You always control your own player (PG). Pass, then cut, relocate and call for it: your teammate gives it back when you\'re open.' }, ball: { name: 'Follow the ball', desc: 'Control jumps to whoever catches the pass, like a video game.' } };
const CV = { follow: uiGet('cvFollow', 'me'), cam: uiGet('cvCam', 'behind'), ctrl: uiGet('cvCtrl', 'drag'), cov: uiGet('cvCov', 'man'), pnr: uiGet('cvPnr', 'mixed'), G: null, raf: 0, last: 0, keys: {}, ptr: null };
const CV_PNR = { mixed: 'Mixed (read it live)', drop: 'Drop', switch: 'Switch', hedge: 'Hedge / show', blitz: 'Blitz (trap)', ice: 'Ice', under: 'Go under' };
const CV_PNR_READ = { drop: ['DROP', 'The big sagged to the paint: pull up, or hit the pocket pass to the roller.'], switch: ['SWITCH', 'Their big is on you now: attack his feet, or post the mismatch inside.'], hedge: ['HEDGE', 'The big jumped out high: hit the roller as he recovers, or turn the corner.'], blitz: ['BLITZ', 'Two on the ball: get rid of it fast. The roller (or the 4-on-3 behind) is open.'], ice: ['ICE', 'You\'re forced away from the screen: reject it baseline, or hit the big sliding out.'], under: ['UNDER', 'Your man went under the screen: shoot it right off the screen.'] };
const CV_PLAYS = { b: ['pnr', 'Ball screen'], p: ['post', 'Post up'], f: ['flare', 'Flare'], n: ['pindown', 'Pin-down'], c: ['iso', 'Clear out (iso)'] };
const CV_SPOTS = { O1: [0, 30], O2: [-19, 19], O3: [19, 19], O4: [-21, 5], O5: [7, 9] };

function renderCV() {
  const el = $('#view-cv');
  if (CV.G) return renderCVPlay(el);
  const L = doc('cv').list;
  el.innerHTML = `<div class="page-head"><span class="eyebrow green">Court Vision</span><h1>Play it from the floor</h1><p>Control the ball with your finger and see the court from different cameras. Drag to dribble, tap a teammate to pass, tap the rim to shoot. This mode is for experimenting: the defense reacts live, and every possession is logged by camera so you can see which view you actually play best in.</p></div>
    <div class="card"><div class="section-title"><h2>Camera</h2></div><div class="mode-pick">${Object.entries(CAMS).map(([k, c]) => `<button type="button" class="mode-card" data-cam="${k}" aria-pressed="${CV.cam === k}"><b>${c.name}</b><span>${c.desc}</span></button>`).join('')}</div>
      <div class="section-title" style="margin-top:14px"><h2>Movement</h2></div><div class="mode-pick">${Object.entries(CTRLS).map(([k, c]) => `<button type="button" class="mode-card" data-ctrl="${k}" aria-pressed="${CV.ctrl === k}"><b>${c.name}</b><span>${c.desc}</span></button>`).join('')}</div>
      <div class="section-title" style="margin-top:14px"><h2>After you pass</h2></div><div class="mode-pick">${Object.entries(CV_FOLLOW).map(([k, c]) => `<button type="button" class="mode-card" data-follow="${k}" aria-pressed="${CV.follow === k}"><b>${c.name}</b><span>${c.desc}</span></button>`).join('')}</div>
      <label class="fld" style="margin-top:14px"><span>Defense</span><select id="cv-cov">${Object.entries(CV_DEF).map(([k, n]) => `<option value="${k}" ${CV.cov === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="fld" style="margin-top:10px"><span>Ball-screen coverage</span><select id="cv-pnr">${Object.entries(CV_PNR).map(([k, n]) => `<option value="${k}" ${CV.pnr === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="row" style="margin-top:12px"><button type="button" class="btn green" id="cv-go">${icon('play')} Play</button></div>
      <p class="hint" style="margin-top:10px"><b>Controls:</b> drag on the court to move · tap a teammate to pass · tap the backboard (it says SHOOT) or double-tap yourself to shoot · without the ball, tap the backboard or double-tap yourself to call for it · near the rim a shot is a layup. Defenders who leave their man to help light up red with HELP. Keyboard: WASD or arrows to move, Space to shoot, E to call for it, 2–5 to pass.</p></div>
    ${cvStatsCard(L)}`;
  for (const b of $$('[data-cam]', el)) b.onclick = () => { CV.cam = b.dataset.cam; uiSet('cvCam', CV.cam); renderCV(); };
  for (const b of $$('[data-follow]', el)) b.onclick = () => { CV.follow = b.dataset.follow; uiSet('cvFollow', CV.follow); renderCV(); };
  for (const b of $$('[data-ctrl]', el)) b.onclick = () => { CV.ctrl = b.dataset.ctrl; uiSet('cvCtrl', CV.ctrl); renderCV(); };
  $('#cv-cov').onchange = (e) => { CV.cov = e.target.value; uiSet('cvCov', CV.cov); };
  $('#cv-pnr').onchange = (e) => { CV.pnr = e.target.value; uiSet('cvPnr', CV.pnr); };
  $('#cv-go').onclick = () => { cvNewGame(); renderCV(); };
}
function cvStatsCard(L) {
  if (!L.length) return `<div class="card"><div class="section-title"><h2>Which camera works for you?</h2></div><p class="muted small" style="margin-top:8px">After you play, this compares cameras: points per possession, shot quality (how open your shots were, separate from whether they went in) and turnovers.</p></div>`;
  const rows = Object.keys(CAMS).map((k) => { const a = L.filter((x) => x.cam === k); if (!a.length) return null; const sh = a.filter((x) => x.q != null); return { k, n: a.length, ppp: (a.reduce((s, x) => s + (x.pts || 0), 0) / a.length).toFixed(2), q: sh.length ? Math.round(100 * mean(sh.map((x) => x.q))) : null, tov: Math.round(100 * a.filter((x) => x.res === 'tov').length / a.length), dr: mean(a.map((x) => x.drib || 0)) }; }).filter(Boolean);
  const best = rows.filter((r) => r.n >= 5 && r.q != null).sort((a, b) => b.q - a.q - (b.tov - a.tov) * 0.3)[0];
  return `<div class="card"><div class="section-title"><h2>Which camera works for you?</h2><span class="muted small">${L.length} possessions</span></div>
    <div class="tbl-wrap"><table class="ts-tbl"><thead><tr><th>Camera</th><th>Poss.</th><th>Pts / poss.</th><th>Avg shot quality</th><th>Turnovers</th><th>Avg dribble time</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${CAMS[r.k].name}</td><td>${r.n}</td><td>${r.ppp}</td><td>${r.q == null ? '—' : r.q + '%'}</td><td>${r.tov}%</td><td>${r.dr.toFixed(1)}s</td></tr>`).join('')}</tbody></table></div>
    <p class="small" style="margin-top:8px">${best ? `So far your best decisions come from <b>${CAMS[best.k].name}</b>: the most open shots (${best.q}% average make chance) with ${best.tov}% turnovers.` : 'Play at least 5 possessions with a camera to compare it.'} Shot quality is the make chance at release: it measures your decision, not your luck.</p></div>`;
}

// ---------- game state ----------
function cvNewGame() { CV.G = { score: 0, poss: 0, log: [], msg: '' }; cvNewPoss(); }
function cvNewPoss() {
  const G = CV.G, pos = {}, vel = {};
  for (const o of OFF) { const p = CV_SPOTS[o]; pos[o] = [p[0] + (Math.random() - 0.5) * 2, p[1] + (Math.random() - 0.5) * 2]; vel[o] = [0, 0]; }
  const S = { cov: CV.cov, intensity: 2, assign: Object.fromEntries(DEF.map((d, i) => [d, OFF[i]])), size: { O1: 1, O2: 2, O3: 3, O4: 4, O5: 5 }, names: Object.fromEntries(OFF.map((o) => [o, ROLE[o]])), pos };
  const d0 = defend(S, pos, 'O1', []); for (const d of DEF) { pos[d] = d0.m[d]; vel[d] = [0, 0]; }
  Object.assign(G, { burstT: -9, dirHist: [], moves: 0, close: null, helpLog: [], review: null, flash: '', flashT: -9, pos, vel, S, holder: 'O1', ball: { kind: 'hold' }, t: 0, clock: 24, tgt: {}, hist: [], defT: 0, caught: 0, call: 0, spot: { ...CV_SPOTS }, set: null, ov: {}, tag: {}, scr: {}, setT: null, setsRun: [], pnrCov: [], over: null, passes: 0, drib: 0, q: null, face: {}, camYaw: null, lastTap: 0, stick: null, dragAt: null });
  G.face = Object.fromEntries([...OFF, ...DEF].map((id) => [id, norm(sub(T_HOOP, pos[id]))]));
  G.tgt = { ...d0.m };
}
function cvEnd(res, pts) {
  const G = CV.G; if (G.over) return;
  if (res !== 'make' && res !== 'miss') cvReview(G.holder, 0, res);
  G.over = { res, pts, at: G.t };
  G.score += pts; G.poss++;
  const rec = { ts: Date.now(), sets: (G.setsRun || []).slice(0, 8), pnr: (G.pnrCov || []).slice(0, 4), cam: CV.cam, ctrl: CV.ctrl, follow: CV.follow, cov: CV.cov, res, pts, q: G.q, passes: G.passes, drib: r1(G.drib), best: G.review ? r1(G.review.bestEV) : null, ev: G.review ? r1(G.review.ev) : null, moves: G.moves };
  G.lastReview = G.review;
  const D = doc('cv'); D.list.push(rec); if (D.list.length > 400) D.list.splice(0, D.list.length - 400); persist('cv');
  G.msg = { make: pts === 3 ? 'Three!' : 'Bucket!', miss: 'Miss', tov: 'Turnover', violation: 'Shot-clock violation' }[res];
  cvPanel();
  setTimeout(() => { if (CV.G === G && current === 'cv') { cvNewPoss(); G.msg = ''; cvPanel(); } }, 2300);
}

// ---------- simulation step ----------
// "Stay as me" (default): you always control your own player (PG). After you pass you can cut, relocate and
// call for it; the teammate with the ball reads you and gives it back when you're open.
// "Follow the ball": control jumps to whoever catches it (video-game style).
const CV_SPEED = { ball: 16, me: 17, off: 14, onBall: 15, def: 13.5 };
const cvMe = () => (CV.follow === 'ball' ? CV.G.holder : 'O1');
function cvStep(dt) {
  const G = CV.G; if (!G || G.over && G.ball.kind !== 'shot' && G.ball.kind !== 'reb') { if (G) G.t += dt; return; }
  G.t += dt; const pos = G.pos, H = G.holder, ME = cvMe(), iHave = H === ME && G.ball.kind === 'hold';
  if (!G.over && G.ball.kind !== 'shot') { G.clock -= dt; if (G.clock <= 0) return cvEnd('violation', 0); }
  // --- your player (with or without the ball)
  let want = [0, 0]; const vmax = iHave ? (G.t - G.burstT < 0.35 ? 19.5 : CV_SPEED.ball) : CV_SPEED.me;
  if (G.ball.kind !== 'shot' || !iHave) {
    const me = pos[ME];
    if (CV.ctrl === 'drag' && G.dragAt) { const v = sub(G.dragAt, me), L = Math.hypot(v[0], v[1]); if (L > 0.6) want = mul(v, Math.min(1, L / 4) * vmax / L); }
    if (CV.ctrl === 'stick' && G.stick) want = mul(G.stick, vmax);
    const kv = cvKeyVec(); if (kv) want = mul(kv, vmax);
  }
  const k = 1 - Math.exp(-dt * 9);
  if (iHave && Math.hypot(...want) > 6) {
    const dir = norm(want), old = G.dirHist.find((h) => h.t >= G.t - 0.22);
    if (old && dir[0] * old.d[0] + dir[1] * old.d[1] < -0.15 && Math.hypot(...G.vel[ME]) > 5 && G.t - G.burstT > 0.8) { G.burstT = G.t; G.moves++; G.flash = 'Crossover!'; G.flashT = G.t; }
    G.dirHist.push({ t: G.t, d: dir }); while (G.dirHist.length && G.dirHist[0].t < G.t - 0.5) G.dirHist.shift();
  }
  G.vel[ME] = lerpP(G.vel[ME], want, G.t - G.burstT < 0.12 ? 0.6 : k);
  if (iHave && Math.hypot(...G.vel[ME]) > 2) G.drib += dt;
  cvSets(dt);
  // --- teammates: hold spots, clear out of the driver's way, drift to open space; the AI handler holds and reads you
  for (const o of OFF) {
    if (o === ME) continue;
    let home = G.spot[o] || CV_SPOTS[o]; const p = pos[o];
    if (o !== H) {
      if (dist(p, pos[H]) < 9) home = add(p, mul(norm(sub(p, pos[H])), 6));
      if (dist(p, pos[ME]) < 7) home = add(p, mul(norm(sub(p, pos[ME])), 6)); // make room for your cut / relocation
      if (distHoop(pos[H]) < 14 && sgn(pos[H][0]) === sgn(home[0]) && home[1] > 12 && home[1] < 22) home = [sgn(home[0]) * 21, 6]; // drift to the corner on a drive
    } else home = p; // the AI handler stays put and looks for you
    const sv = G.ov && G.ov[o] && o !== H ? G.ov[o] : null; if (sv) home = sv.p;
    const v = sub(home, p), L = Math.hypot(v[0], v[1]);
    G.vel[o] = lerpP(G.vel[o], L > 0.8 ? mul(v, Math.min(sv ? sv.sp : CV_SPEED.off, L * (sv ? 3 : 2)) / L) : [0, 0], k);
  }
  // --- defense: re-run the coverage engine with a reaction delay
  G.hist.push({ t: G.t, p: [...pos[H]], m: [...pos[ME]] }); while (G.hist.length && G.hist[0].t < G.t - 0.6) G.hist.shift();
  G.defT -= dt;
  if (G.defT <= 0 && G.ball.kind !== 'shot') {
    G.defT = 0.14;
    const crossed = G.t - G.burstT < 0.45, lag = G.hist.find((h) => h.t >= G.t - (crossed ? 0.44 : 0.24)) || G.hist[0], seen = { ...pos, [H]: lag.p, [ME]: lag.m };
    const dH = DEF.find((d) => G.S.assign[d] === H), hv = G.vel[H], sp = Math.hypot(hv[0], hv[1]);
    const behind = dH && distHoop(pos[dH]) > distHoop(pos[H]) + 0.8, ev = [];
    if (G.ball.kind === 'hold' && sp > 8 && distHoop(pos[H]) < 22 && (hv[0] * (0 - pos[H][0]) + hv[1] * (T_HOOP[1] - pos[H][1])) > 0) ev.push({ type: 'drive', user: H, from: G.hist[0].p, contained: !behind });
    // your cut off the ball: fast and toward the rim
    const mv = G.vel[ME]; if (ME !== H && Math.hypot(...mv) > 9 && (mv[0] * -pos[ME][0] + mv[1] * (T_HOOP[1] - pos[ME][1])) > 0) ev.push({ type: 'cut', user: ME, from: G.hist[0].m, basket: distHoop(pos[ME]) < 13 });
    G.S.pos = pos;
    const D = defend(G.S, seen, G.ball.kind === 'pass' ? G.ball.to : H, ev);
    G.S.assign = D.assign; G.tgt = D.m; G.roles = D.roles;
    // a drive that beat its man: the whole defense rotates (low man helps, the next man helps the helper, the strong-side corner stays home)
    const drv = ev.find((e) => e.type === 'drive' && !e.contained);
    if (drv && CV_DEF_ROT[G.S.cov]) {
      const sit = { pos: { ...pos }, ball: H, assign: { ...D.assign }, scheme: G.S.cov === 'packline' ? 'pack' : 'man', drive: { who: H, from: drv.from, at: pos[H], beaten: true } };
      try {
        const T = teamSpots(sit);
        for (const d of DEF) { if (d === dH || !T.spots[d]) continue; G.tgt[d] = T.spots[d].p; G.roles[d] = CV_JOB_ROLE[T.spots[d].job] || JOBS[T.spots[d].job].name.toLowerCase(); }
        if (T.helper && !G.helpLog.some((h) => h.d === T.helper)) G.helpLog.push({ d: T.helper, left: D.assign[T.helper], rot: T.rotator, t: G.t });
      } catch (e) { /* keep the base coverage */ }
    }
    cvPnrCover();
    // a hard closeout runs at the catch spot and can't change direction yet: that's the window to attack it
    if (G.close && G.t - G.close.t < 0.75 && G.holder === G.close.o) { G.tgt[G.close.d] = G.close.at; G.roles[G.close.d] = 'closing out'; }
  }
  for (const d of DEF) {
    const t = G.tgt[d] || pos[d], v = sub(t, pos[d]), L = Math.hypot(v[0], v[1]), onBall = G.S.assign[d] === H;
    const vm = G.close && G.close.d === d && G.t - G.close.t < 0.75 ? CV_SPEED.onBall + 2 : onBall ? CV_SPEED.onBall : CV_SPEED.def;
    G.vel[d] = lerpP(G.vel[d], L > 0.3 ? mul(v, Math.min(vm, L * 3.2) / L) : [0, 0], 1 - Math.exp(-dt * (onBall ? 7 : 5)));
  }
  for (const id of [...OFF, ...DEF]) { pos[id] = clampCourt(add(pos[id], mul(G.vel[id], dt))); }
  // bodies don't overlap: offense vs defense push apart (the ball handler is slowed by a set defender)
  for (const o of OFF) for (const d of DEF) {
    const v = sub(pos[o], pos[d]), L = Math.hypot(v[0], v[1]) || 0.01, min = 2.3;
    if (L < min && G.scr && G.scr[o] && G.S.assign[d] !== o) { const over = mul(v, (min - L) / L); pos[d] = sub(pos[d], mul(over, 0.95)); G.vel[d] = mul(G.vel[d], 0.35); if (!G.hitT || G.t - G.hitT > 1.5) { G.hitT = G.t; G.flash = `X${d[1]} hit the screen!`; G.flashT = G.t; } continue; }
    if (L < min) { const over = mul(v, (min - L) / L), you = o === ME, wO = you ? 0.3 : 0.5; pos[o] = add(pos[o], mul(over, wO)); pos[d] = sub(pos[d], mul(over, 1 - wO)); if (o === H || you) G.vel[o] = mul(G.vel[o], you ? 0.92 : 0.6); } // you lean through contact: slowed, never stopped
  }
  // facing
  for (const id of [...OFF, ...DEF]) {
    const v = G.vel[id], sp = Math.hypot(v[0], v[1]);
    let f = id[0] === 'D' ? norm(sub(cvBallXY(), pos[id])) : id === H ? (sp > 3 ? norm(v) : norm(sub(T_HOOP, pos[id]))) : id === ME && sp > 4 ? norm(v) : norm(sub(cvBallXY(), pos[id]));
    G.face[id] = norm(lerpP(G.face[id], f, 1 - Math.exp(-dt * 8)));
  }
  // --- the AI ball handler: gives it back when you're open (or when you call for it), shoots late in the clock
  if (G.ball.kind === 'hold' && H !== ME && !G.over && cvSetBall()) { /* handled by the set */ }
  else if (G.ball.kind === 'hold' && H !== ME && !G.over) {
    const mp = pos[ME], sep = Math.min(...DEF.map((d) => dist(pos[d], mp))), lane = Math.min(...DEF.map((d) => (dist(pos[d], pos[H]) < 3 ? 99 : segDist(pos[d], toward(pos[H], mp, 2), toward(mp, pos[H], 2.5)))));
    const held = G.t - G.caught, called = G.call && G.t - G.call < 1.5;
    if (held > 0.4 && ((lane > 2.2 && (sep > 4.5 || (distHoop(mp) < 7 && sep > 2.6))) || (called && lane > 1.4))) { G.call = 0; cvPass(ME, true); }
    else if (G.clock < 3.5) cvShoot();
  }
  // --- ball
  const B = G.ball;
  if (B.kind === 'hold') {
    // strip chance when a defender is on the ball side and you dribble into him
    const bp = cvBallXY();
    for (const d of DEF) if (dist(pos[d], bp) < 1.5 && Math.hypot(...G.vel[H]) > 4 && Math.random() < dt * 0.9) { G.msg = `Stripped by X${d[1]}`; return cvEnd('tov', 0); }
  } else if (B.kind === 'pass') {
    B.u += dt / B.dur;
    if (B.u >= 1 && B.to[0] === 'D') { G.ball = { kind: 'dead' }; }
    else if (B.u >= 1) {
      const cd = DEF.find((d) => G.S.assign[d] === B.to);
      if (cd && dist(pos[cd], pos[B.to]) > 6.5) { G.close = { d: cd, o: B.to, t: G.t, at: toward(pos[B.to], pos[cd], 1.2) }; if (B.to === ME) { G.flash = 'Hard closeout: attack it!'; G.flashT = G.t; } }
      G.holder = B.to; G.ball = { kind: 'hold' }; G.passes++; G.caught = G.t; if (CV.follow === 'ball' || B.to === ME) { G.dragAt = null; G.stick = null; } cvPanel(); }
  } else if (B.kind === 'shot') {
    B.u += dt / B.dur;
    if (B.u >= 1 && !B.done) { B.done = true; if (B.make) cvEnd('make', B.three ? 3 : 2); else { cvEnd('miss', 0); G.ball = { kind: 'reb', u: 0, to: DEF.slice().sort((a, b) => distHoop(pos[a]) - distHoop(pos[b]))[0] }; } }
  } else if (B.kind === 'reb') B.u = Math.min(1, B.u + dt / 0.8);
}
function cvKeyVec() {
  const K = CV.keys; let x = (K.ArrowRight || K.d ? 1 : 0) - (K.ArrowLeft || K.a ? 1 : 0), y = (K.ArrowUp || K.w ? 1 : 0) - (K.ArrowDown || K.s ? 1 : 0);
  if (!x && !y) return null;
  // keys are camera-relative: "up" = the way the camera looks
  const fw = cvCamForward(), rt = [-fw[1], fw[0]];
  return norm(add(mul(fw, y), mul(rt, -x)));
}
function cvCamForward() { const G = CV.G; if (CV.cam === 'top') return [0, -1]; if (CV.cam === 'side') return [1, 0]; return G.camF || [0, -1]; }
function cvBallXY() { const G = CV.G, B = G.ball; if (B.kind === 'hold') { const p = G.pos[G.holder], f = G.face[G.holder] || [0, -1]; return add(p, add(mul([-f[1], f[0]], -1.0), mul(f, 0.6))); } if (B.kind === 'pass') return lerpP(G.pos[B.from], G.pos[B.to], B.u); if (B.kind === 'shot') return lerpP(B.from, T_HOOP, B.u); if (B.kind === 'reb') return lerpP(T_HOOP, G.pos[B.to], B.u); return T_HOOP; }
function cvBallZ() { const G = CV.G, B = G.ball; if (B.kind === 'hold') return 0.4 + Math.abs(Math.sin(G.t * Math.PI * 2.1)) * 2.7; if (B.kind === 'pass') return 4.2 + 2 * 4 * B.u * (1 - B.u); if (B.kind === 'shot') { const d = distHoop(B.from); return lerp(7.5, 10, B.u) + (4.5 + d * 0.32) * 4 * B.u * (1 - B.u); } if (B.kind === 'reb') return lerp(10, 5, B.u) + 4 * 4 * B.u * (1 - B.u); return 0; }


// ---------- off-ball play engine: your AI teammates run real sets on their own ----------
// Pin-down (curl or pop), flare screen, post seal + entry, backdoor cut vs an overplay, down screen into a slip.
// A set gives teammates temporary targets (G.ov), tags (shown on their labels) and screeners (G.scr): a defender who runs into
// a screener he isn't guarding is slowed hard, so a well-timed screen really frees someone. Your player is never moved for you.
const CV_SET_NAME = { pnr: 'Ball screen', iso: 'Clear out', pindown: 'Pin-down', flare: 'Flare screen', post: 'Post entry', backdoor: 'Backdoor cut', slip: 'Down screen + slip' };
function cvSetsPick() { const G = CV.G, pos = G.pos, H = G.holder, ME = cvMe(), free = OFF.filter((o) => o !== ME && o !== H && !(G.ov && G.ov[o])), bx = pos[H][0], wing = Math.abs(bx) > 11, opts = [];
  const bigs = free.filter((o) => o === 'O4' || o === 'O5'), guards = free.filter((o) => o === 'O2' || o === 'O3' || o === 'O1');
  if (wing && bigs.length) { const P = bigs.sort((a, b) => dist(pos[a], [sgn(bx) * 7.5, 7]) - dist(pos[b], [sgn(bx) * 7.5, 7]))[0]; opts.push(['post', { P, s: sgn(bx) }, 3]); }
  if (guards.length && bigs.length) { const R = guards.slice().sort((a, b) => Math.abs(pos[a][0] - bx) - Math.abs(pos[b][0] - bx))[0], S = bigs[0], s = sgn(pos[R][0]) || 1; /* ball side: a short, safe pass */ opts.push(['pindown', { R, S, s }, 3]); opts.push(['slip', { R, S, s }, 1.5]); }
  if (guards.length && free.length >= 2) { const R = guards.sort((a, b) => Math.abs(pos[b][0] - bx) - Math.abs(pos[a][0] - bx))[0], S = free.find((o) => o !== R && (o === 'O4' || o === 'O5' || o === 'O1')), s = sgn(pos[R][0]) || 1; if (S && sgn(bx) !== s) opts.push(['flare', { R, S, s }, 2]); }
  for (const R of guards) { const d = DEF.find((x) => G.S.assign[x] === R); if (!d) continue; const deny = segDist(pos[d], pos[H], pos[R]) < 2.2 && dist(pos[d], pos[R]) < 4.5 && Math.abs(pos[R][0]) > 10; if (deny) opts.push(['backdoor', { R, s: sgn(pos[R][0]) || 1 }, 4]); }
  if (!opts.length) return null; let w = opts.reduce((a, o) => a + o[2], 0) * Math.random(); for (const o of opts) { w -= o[2]; if (w <= 0) return o; } return opts[0]; }
function cvSetStart(kind, a) { const G = CV.G; G.set = { kind, a, t0: G.t, ph: 0 }; G.setsRun = [...(G.setsRun || []), kind];
  const lbl = (o) => `${o[1]} ${ROLE[o]}`; if (kind === 'pnr' || kind === 'iso') return; G.flash = kind === 'post' ? `${CV_SET_NAME[kind]}: ${lbl(a.P)} seals: hit him with ${a.P[1]}` : kind === 'backdoor' ? `Backdoor! ${lbl(a.R)} is overplayed: lead him with ${a.R[1]}` : `${CV_SET_NAME[kind]}: ${lbl(a.S)} screens for ${lbl(a.R)}`; G.flashT = G.t; }
function cvSetEnd() { const G = CV.G; if (G.set) for (const o of Object.keys(G.ov || {})) { G.spot[o] = G.ov[o].p; } G.set = null; G.ov = {}; G.tag = {}; G.scr = {}; G.setT = G.t + 1.1 + Math.random() * 1.4; }
function cvSets(dt) { const G = CV.G; if (G.over || G.ball.kind === 'shot' || G.ball.kind === 'reb') return; G.ov = G.ov || {}; G.tag = G.tag || {}; G.scr = G.scr || {}; if (G.setT == null) G.setT = 1.2 + Math.random();
  const pos = G.pos, ME = cvMe(), H = G.holder, at = (o, p, r = 1.3) => dist(pos[o], p) < r, X = G.set;
  if (!X) { if (G.t < G.setT || G.clock < 4 || Math.hypot(...G.vel[H]) > 9) return; const pk = cvSetsPick(); if (pk) cvSetStart(pk[0], pk[1]); else G.setT = G.t + 1; return; }
  const a = X.a, el = G.t - X.t0, s = a.s;
  if (X.kind === 'pnr') { if (el > 9) return cvSetEnd(); return cvSetPnr(X); }
  if (X.kind === 'iso') return cvSetIso(X);
  if ([a.R, a.S, a.P].includes(ME) || el > 6) return cvSetEnd(); // you took that player over, or it ran long
  if (X.kind === 'pindown' || X.kind === 'slip') { const block = [s * 12, 6.5], scr = [s * 12.5, 10.5], up = [s * 19, 20], curl = [s * 6, 15];
    if (X.ph === 0) { G.ov[a.R] = { p: block, sp: 12 }; G.ov[a.S] = { p: scr, sp: 13 }; G.tag[a.R] = 'set up'; G.tag[a.S] = X.kind === 'slip' ? 'screen' : 'pin-down'; if ((at(a.S, scr) && at(a.R, block, 2)) || el > 2.4) { X.ph = 1; X.t1 = G.t; G.scr[a.S] = true; } }
    else if (X.ph === 1) { const dR = DEF.find((x) => G.S.assign[x] === a.R), trail = dR && pos[dR][1] < pos[a.R][1] && dist(pos[dR], pos[a.R]) < 3.2; if (X.read == null) X.read = trail ? 'curl' : 'pop';
      G.ov[a.R] = { p: X.read === 'curl' ? curl : up, sp: 17 }; G.tag[a.R] = X.read === 'curl' ? 'curl' : 'pop'; if (X.kind === 'slip' && G.t - X.t1 > 0.35) { G.scr[a.S] = false; G.ov[a.S] = { p: [s * 3, 6], sp: 16 }; G.tag[a.S] = 'slip'; }
      if (G.t - X.t1 > 0.7 && X.kind !== 'slip') { G.scr[a.S] = false; G.ov[a.S] = { p: [s * 8, 7], sp: 12 }; G.tag[a.S] = 'seal'; } if (at(a.R, X.read === 'curl' ? curl : up, 1.8) || G.t - X.t1 > 2.4) { X.ph = 2; X.t2 = G.t; } }
    else if (G.t - X.t2 > 1.2) cvSetEnd(); }
  else if (X.kind === 'flare') { const scr = [s * 11, 23], fade = [s * 22, 17];
    if (X.ph === 0) { G.ov[a.S] = { p: scr, sp: 13 }; G.tag[a.S] = 'flare screen'; G.tag[a.R] = 'wait'; G.ov[a.R] = { p: [s * 15, 22], sp: 8 }; if (at(a.S, scr) || el > 2.2) { X.ph = 1; X.t1 = G.t; G.scr[a.S] = true; } }
    else if (X.ph === 1) { G.ov[a.R] = { p: fade, sp: 16 }; G.tag[a.R] = 'flare'; if (G.t - X.t1 > 0.8) { G.scr[a.S] = false; G.ov[a.S] = { p: [s * 4, 27], sp: 12 }; G.tag[a.S] = 'pop'; } if (at(a.R, fade, 1.8) || G.t - X.t1 > 2.2) { X.ph = 2; X.t2 = G.t; } }
    else if (G.t - X.t2 > 1.2) cvSetEnd(); }
  else if (X.kind === 'post') { const blk = [s * 7.5, 7]; G.ov[a.P] = { p: blk, sp: 13 }; G.tag[a.P] = at(a.P, blk, 1.6) ? 'POST ▲' : 'seal'; if (Math.abs(pos[H][0]) < 8 && el > 1.5) cvSetEnd(); }
  else if (X.kind === 'backdoor') { const rim = [s * 2.5, 5.5], fill = [-s * 21, 4];
    if (X.ph === 0) { G.ov[a.R] = { p: rim, sp: 18 }; G.tag[a.R] = 'backdoor'; if (at(a.R, rim, 1.6) || el > 1.8) { X.ph = 1; X.t1 = G.t; } }
    else { G.ov[a.R] = { p: fill, sp: 14 }; G.tag[a.R] = 'fill'; if (G.t - X.t1 > 2) cvSetEnd(); } } }

// ---------- plays you call (keys B P F N C, or the PLAYS button) ----------
function cvCallPlay(k) { const G = CV.G; if (!G || G.over) return; const pl = CV_PLAYS[k]; if (!pl) return; const [kind, name] = pl, pos = G.pos, ME = cvMe(), H = G.holder, bx = pos[H][0];
  const free = OFF.filter((o) => o !== ME && o !== H), bigs = free.filter((o) => o === 'O4' || o === 'O5'), guards = free.filter((o) => o === 'O2' || o === 'O3' || o === 'O1'), no = (why) => { G.flash = `${name}: ${why}`; G.flashT = G.t; };
  let a = null;
  if (kind === 'pnr') { if (H !== ME) return no('you need the ball. Press 1 to call for it first.'); const S = bigs.sort((x, y) => dist(pos[x], pos[ME]) - dist(pos[y], pos[ME]))[0] || free.sort((x, y) => dist(pos[x], pos[ME]) - dist(pos[y], pos[ME]))[0]; const sd = Math.abs(pos[ME][0]) < 4 ? (Math.random() < 0.5 ? 1 : -1) : -sgn(pos[ME][0]); a = { H: ME, S, s: sd }; }
  else if (kind === 'post') { const P = bigs.sort((x, y) => dist(pos[x], [sgn(bx) * 7.5, 7]) - dist(pos[y], [sgn(bx) * 7.5, 7]))[0]; if (!P) return no('no big available.'); a = { P, s: sgn(bx) || 1 }; }
  else if (kind === 'flare' || kind === 'pindown') { const R = guards.slice().sort((x, y) => kind === 'flare' ? Math.abs(pos[y][0] - bx) - Math.abs(pos[x][0] - bx) : Math.abs(pos[x][0] - bx) - Math.abs(pos[y][0] - bx))[0], S = free.find((o) => o !== R && (o === 'O4' || o === 'O5')) || free.find((o) => o !== R); if (!R || !S) return no('not enough teammates off the ball.'); a = { R, S, s: sgn(pos[R][0]) || 1 }; }
  else if (kind === 'iso') a = { s: sgn(bx) || 1 };
  cvSetEnd(); cvSetStart(kind, a); G.set.called = true; if (kind === 'iso') { G.flash = `Clear out: the floor is yours`; G.flashT = G.t; } else if (kind === 'pnr') { G.flash = `Ball screen: ${a.S[1]} ${ROLE[a.S]} is coming. Use it to your ${(a.s > 0) === (CV.cam !== 'side') ? 'right' : 'left'}`; G.flashT = G.t; } cvPanel(); }
function cvSetPnr(X) { const G = CV.G, pos = G.pos, a = X.a, el = G.t - X.t0, s = a.s, at = (o, p, r = 1.3) => dist(pos[o], p) < r; const dH = DEF.find((x) => G.S.assign[x] === a.H) || DEF[0];
  if (X.ph === 0) { const spot = add(pos[dH], [s * 1.9, pos[dH][1] > pos[a.H][1] ? -0.4 : 0.4]); G.ov[a.S] = { p: spot, sp: 15 }; G.tag[a.S] = 'ball screen';
    if (at(a.S, spot, 1.5) || el > 2.6) { X.ph = 1; X.t1 = G.t; X.setAt = [...pos[a.S]]; X.from = [...pos[a.H]]; G.scr[a.S] = true; const ks = Object.keys(CV_PNR_READ); X.cov = CV.pnr === 'mixed' ? ks[Math.floor(Math.random() * ks.length)] : CV.pnr; G.pnrCov = [...(G.pnrCov || []), X.cov]; G.flash = `Screen set · they're in ${CV_PNR_READ[X.cov][0]}`; G.flashT = G.t; } }
  else if (X.ph === 1) { G.ov[a.S] = { p: X.setAt, sp: 4 }; G.tag[a.S] = 'screen'; if (dist(pos[a.H], X.from) > 5 || G.holder !== a.H || G.t - X.t1 > 2.4) { X.ph = 2; X.t2 = G.t; G.scr[a.S] = false; X.roll = a.S === 'O5' || (a.S !== 'O4' && Math.random() < 0.7) || (a.S === 'O4' && Math.random() < 0.35) || X.cov === 'blitz'; G.ov[a.S] = X.roll ? { p: [s * 2, 6], sp: 16 } : { p: [s * 16, 21], sp: 14 }; G.tag[a.S] = X.roll ? 'roll' : 'pop'; G.msg = `${CV_PNR_READ[X.cov][0]}: ${CV_PNR_READ[X.cov][1]}`; setTimeout(() => { if (CV.G === G && G.msg && G.msg.startsWith(CV_PNR_READ[X.cov][0])) { G.msg = ''; cvPanel(); } }, 3200); cvPanel(); } }
  else if (G.t - X.t2 > 2.6) cvSetEnd(); }
function cvSetIso(X) { const G = CV.G, s = X.a.s, ME = cvMe(), el = G.t - X.t0, spots = [[-s * 22, 3.5], [s * 22, 3.5], [-s * 19, 20], [-s * 8, 6]]; OFF.filter((o) => o !== ME && o !== G.holder).forEach((o, i) => { G.ov[o] = { p: spots[i % 4], sp: 13 }; G.tag[o] = 'clear'; }); if (el > 5.5 || G.holder !== ME) cvSetEnd(); }
// ball-screen coverage: overrides the two defenders in the action after the base coverage runs
function cvPnrCover() { const G = CV.G, X = G.set; if (!X || X.kind !== 'pnr' || X.ph < 1 || !X.cov) return; const pos = G.pos, a = X.a, s = a.s, ph = pos[a.H], sp = pos[a.S], el = G.t - X.t1;
  const dH = DEF.find((d) => G.S.assign[d] === a.H), dS = DEF.find((d) => G.S.assign[d] === a.S); if (!dH || !dS) return; const set = (d, p, role) => { G.tgt[d] = clampCourt(p); if (G.roles) G.roles[d] = role; };
  if (X.cov === 'drop') { set(dS, toward(T_HOOP, ph, Math.max(5, Math.min(12, distHoop(ph) - 4))), 'drop coverage'); }
  else if (X.cov === 'hedge') { if (el < 1.0) set(dS, add(toward(ph, T_HOOP, 2.6), [s * 1.4, 0]), 'hedging'); else set(dS, toward(sp, T_HOOP, 1.2), 'recovering'); }
  else if (X.cov === 'blitz') { set(dH, add(toward(ph, T_HOOP, 1.8), [-s * 1.3, 0]), 'trapping'); set(dS, add(toward(ph, T_HOOP, 1.8), [s * 1.3, 0]), 'trapping'); }
  else if (X.cov === 'ice') { set(dH, add(ph, [s * 2.3, -0.4]), 'icing (forcing away)'); set(dS, [ph[0] - s * 5, Math.max(6, ph[1] - 8)], 'ice: big low'); }
  else if (X.cov === 'under') { set(dH, toward(sp, T_HOOP, 3), 'going under'); }
  else if (X.cov === 'switch' && !X.switched) { X.switched = true; G.S.assign[dH] = a.S; G.S.assign[dS] = a.H; } }

// AI teammates with the ball inside a set: entry pass, hit the cutter/curl, finish at the rim
function cvSetBall() { const G = CV.G, pos = G.pos, H = G.holder, ME = cvMe(); if (G.ball.kind !== 'hold' || H === ME || G.over) return false; if (G.call && G.t - G.call < 1.5) return false; /* you called for it: that wins */ const held = G.t - G.caught;
  const open = (o) => { const sep = Math.min(...DEF.map((d) => dist(pos[d], pos[o]))), lane = Math.min(...DEF.map((d) => (dist(pos[d], pos[H]) < 3 ? 99 : segDist(pos[d], toward(pos[H], pos[o], 2), toward(pos[o], pos[H], 2.5))))); return { sep, lane }; };
  const near = distHoop(pos[H]), q = open(H); if (held > 0.45 && near < 9 && q.sep > 2.4) { cvShoot(); return true; } // finish (post move, layup off a cut)
  if (held > 0.35 && G.tag && near < 9 && Math.abs(pos[H][0]) < 11 && held > 1.1) { const out = OFF.filter((o) => o !== H).map((o) => [o, open(o)]).filter(([, v]) => v.lane > 1.6).sort((a, b) => b[1].sep - a[1].sep)[0]; if (out && out[1].sep > 4) { cvPass(out[0], true); return true; } } // post kick-out
  // ball movement: an AI handler who has held it ~3 s swings it to the most open teammate (you included)
  if (held > 2.8 && G.clock > 4) { const best = OFF.filter((o) => o !== H).map((o) => [o, open(o)]).filter(([, v]) => v.lane > 1.8 && v.sep > 3.2).sort((x, y) => y[1].sep - x[1].sep)[0]; if (best) { cvPass(best[0], true); G.flash = `Swing → ${best[0][1]} ${ROLE[best[0]]}`; G.flashT = G.t; return true; } }
  const X = G.set; if (!X || held < 0.5) return false;
  for (const o of [X.a.P, X.a.R].filter(Boolean)) { if (o === H) continue; const v = open(o), tg = G.tag[o] || ''; if ((tg === 'POST ▲' && v.lane > 1.6) || ((tg === 'backdoor' || tg === 'curl' || tg === 'slip') && v.lane > 1.8 && v.sep > 2.6) || ((tg === 'pop' || tg === 'flare') && ((v.sep > 5 && v.lane > 2) || (v.sep > 6.5 && v.lane > 0.9)))) { cvPass(o, true); return true; } } /* over-the-top skip to a wide-open flare/pop */
  return false; }

// ---------- possession review ----------
const CV_DEF_ROT = { man: 1, packline: 1, pressure: 1, switch: 1 };
const CV_JOB_ROLE = { helpDrive: 'helping on the drive', rotate: 'rotating (help the helper)', stayHome: 'staying home', stunt: 'stunting', showHelp: 'showing help', low: 'low man' };
/** Snapshot at the shot (or turnover): the value of what you did vs the best option on the floor at that moment. */
function cvReview(shooter, ev, res) {
  const G = CV.G, pos = G.pos, out = [];
  for (const o of OFF) {
    if (o === shooter) continue;
    const p = pos[o], d = distHoop(p), sep = Math.min(...DEF.map((x) => dist(pos[x], p))), three = d >= 22 || (Math.abs(p[0]) >= 22 && p[1] <= 14.2);
    const lane = Math.min(...DEF.map((x) => (dist(pos[x], pos[shooter]) < 3 ? 99 : segDist(pos[x], toward(pos[shooter], p, 2), toward(p, pos[shooter], 2.5)))));
    if (d > 27) continue;
    // the pass loses a little to the defender closing during the flight; a crowded lane is a turnover risk
    const q = shotProb(d, Math.max(0, sep - dist(pos[shooter], p) / 32 * 5), three, 2), comp = lane < 1.5 ? 0.6 : lane < 3 ? 0.85 : 0.97;
    out.push({ o, ev: comp * q * (three ? 3 : 2), sep: r1(sep), q, d: r1(d) });
  }
  out.sort((a, b) => b.ev - a.ev);
  G.review = { shooter, ev, res, best: out[0] || null, bestEV: out[0]?.ev || 0, help: G.helpLog.slice() };
}
function cvReviewHtml(R) {
  if (!R) return '';
  const who = (o) => (o === cvMe() ? 'you' : ROLE[o]);
  const mine = R.res ? `${R.res === 'tov' ? 'Turnover' : 'Shot-clock violation'}: 0 points.` : `${who(R.shooter)} shot it: ${(R.ev).toFixed(2)} expected points.`;
  const b = R.best, better = b && b.ev > R.ev + 0.12;
  const help = R.help.length ? R.help.map((h) => `X${h.d[1]} left ${ROLE[h.left]} to help${h.rot ? `, and X${h.rot[1]} rotated behind him` : ''}.`).join(' ') : 'Nobody had to help: the drive never beat its man.';
  return `<div class="bd ${better ? 'miss' : 'good'}"><h4>Last possession</h4><p class="small">${mine}</p>
    <p class="small">${b ? (better ? `<b>Better option:</b> ${ROLE[b.o]} was ${b.sep} ft open at ${b.d} ft (${b.ev.toFixed(2)} expected points).` : `<b>Good choice:</b> nobody else had a better look (best was ${ROLE[b.o]} at ${b.ev.toFixed(2)}).`) : ''}</p>
    <p class="small"><b>The help:</b> ${help}</p></div>`;
}

// ---------- actions ----------
function cvPass(to, ai) {
  const G = CV.G; if (!G || G.over || G.ball.kind !== 'hold' || to === G.holder) return;
  if (!ai && CV.follow !== 'ball' && G.holder !== cvMe()) return cvCall();
  const a = G.pos[G.holder], b = G.pos[to], L = dist(a, b);
  // a defender sitting in the lane can deflect it
  let steal = null;
  for (const d of DEF) { const k = segDist(G.pos[d], toward(a, b, 2), toward(b, a, 2.5)); if (k < 1.4 && Math.random() < 0.55) { steal = d; break; } }
  if (steal) { G.msg = `Picked off by X${steal[1]}`; G.ball = { kind: 'pass', from: G.holder, to: steal, u: 0, dur: L / 60 + 0.1 }; return setTimeout(() => cvEnd('tov', 0), 250); }
  G.ball = { kind: 'pass', from: G.holder, to, u: 0, dur: L / 45 + 0.15 }; if (CV.follow === 'ball') { G.dragAt = null; G.stick = null; }
}
function cvCall() { const G = CV.G; if (!G || G.over) return; G.call = G.t; G.msg = 'Ball! (calling for it)'; cvPanel(); setTimeout(() => { if (CV.G === G && G.msg.startsWith('Ball!')) { G.msg = ''; cvPanel(); } }, 1200); }
function cvShoot(fromUser) {
  const G = CV.G; if (!G || G.over || G.ball.kind !== 'hold') return;
  if (fromUser && G.holder !== cvMe()) return cvCall();
  const p = G.pos[G.holder], d = distHoop(p), closest = Math.min(...DEF.map((x) => dist(G.pos[x], p)));
  const three = d >= 22 || (Math.abs(p[0]) >= 22 && p[1] <= 14.2);
  const q = d > 30 ? 0.04 : shotProb(d, closest, three, 2);
  G.q = q; cvReview(G.holder, q * (three ? 3 : 2)); G.ball = { kind: 'shot', from: [...p], u: 0, dur: 0.85 + d * 0.022, make: Math.random() < q, three, q };
  G.msg = `${d < 6 ? 'Layup' : three ? 'Three' : 'Jumper'} · ${Math.round(q * 100)}% shot (closest defender ${closest.toFixed(1)} ft)`;
  cvPanel();
}

// ---------- 3D renderer ----------
class Court3D {
  constructor(canvas) { this.c = canvas; this.ctx = canvas.getContext('2d'); this.resize(); this.hits = []; }
  resize() {
    const w = Math.max(280, Math.round(this.c.parentElement.clientWidth)), dpr = Math.min(2.5, window.devicePixelRatio || 1);
    const h = Math.round(w < 700 ? w * 1.05 : w * 0.62);
    this.W = w; this.H = h; this.dpr = dpr; this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr); this.c.style.width = w + 'px'; this.c.style.height = h + 'px';
  }
  setCam(eye, target, fovK = 0.85) {
    this.eye = eye; const f = norm3(sub3(target, eye)); let r = cross3(f, [0, 0, 1]); r = norm3(r); const u = cross3(r, f);
    this.f = f; this.r = r; this.u = u; this.F = Math.max(this.W, this.H) * fovK;
  }
  cam(p) { const v = sub3(p, this.eye); return [dot3(v, this.r), dot3(v, this.u), dot3(v, this.f)]; }
  proj(c) { return [this.W / 2 + (c[0] / c[2]) * this.F, this.H / 2 - (c[1] / c[2]) * this.F]; }
  P(p) { const c = this.cam(p); return c[2] > 0.3 ? this.proj(c) : null; }
  /** polygon on the floor (or anywhere), clipped to the near plane */
  poly(pts, fill, stroke) {
    const N = 0.4, C = pts.map((p) => this.cam(p)), out = [];
    for (let i = 0; i < C.length; i++) { const a = C[i], b = C[(i + 1) % C.length]; const ai = a[2] >= N, bi = b[2] >= N; if (ai) out.push(a); if (ai !== bi) { const t = (N - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N]); } }
    if (out.length < 3) return; const g = this.ctx; g.beginPath(); out.forEach((c, i) => { const s = this.proj(c); i ? g.lineTo(s[0], s[1]) : g.moveTo(s[0], s[1]); }); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); }
  }
  line(pts, col, w) {
    const g = this.ctx, N = 0.4; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); let pen = false;
    for (let i = 0; i < pts.length - 1; i++) {
      let a = this.cam(pts[i]), b = this.cam(pts[i + 1]);
      if (a[2] < N && b[2] < N) { pen = false; continue; }
      if (a[2] < N) { const t = (N - a[2]) / (b[2] - a[2]); a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N]; pen = false; }
      let cut = false; if (b[2] < N) { const t = (N - a[2]) / (b[2] - a[2]); b = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N]; cut = true; }
      const sa = this.proj(a), sb = this.proj(b); if (!pen) g.moveTo(sa[0], sa[1]); g.lineTo(sb[0], sb[1]); pen = !cut;
    }
    g.stroke();
  }
  floorAt(sx, sy) { const dx = (sx - this.W / 2) / this.F, dy = -(sy - this.H / 2) / this.F; const d = add3(this.f, add3(mul3(this.r, dx), mul3(this.u, dy))); if (d[2] >= -1e-3) return null; const t = -this.eye[2] / d[2]; return [this.eye[0] + d[0] * t, this.eye[1] + d[1] * t]; }
  draw(G, hideYou) {
    const g = this.ctx, { W, H } = this; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // arena: dark crowd above the horizon
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#05081a'); sky.addColorStop(0.5, '#0d1636'); sky.addColorStop(1, '#070b1d'); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const hz = this.proj([0, 1e-6 + 0, 1]); void hz;
    this.poly([[-40, -12, 0], [40, -12, 0], [40, 64, 0], [-40, 64, 0]], '#0b1330');
    // stands: rows of dots along the far sides to give depth
    g.fillStyle = 'rgba(120,140,200,.10)';
    for (let x = -38; x <= 38; x += 3) for (const y of [-10, 62]) for (let z = 1; z < 14; z += 3) { const s = this.P([x, y, z]); if (s) g.fillRect(s[0], s[1], 2, 2); }
    for (let y = -8; y <= 60; y += 3) for (const x of [-38, 38]) for (let z = 1; z < 14; z += 3) { const s = this.P([x, y, z]); if (s) g.fillRect(s[0], s[1], 2, 2); }
    // hardwood
    this.poly([[-25, 0, 0], [25, 0, 0], [25, 47, 0], [-25, 47, 0]], '#c98d52');
    g.globalAlpha = 0.18; for (let x = -24; x < 25; x += 2) this.line([[x, 0, 0], [x, 47, 0]], '#7a4a1e', 1); g.globalAlpha = 1;
    this.poly([[-8, 0, 0], [8, 0, 0], [8, 19, 0], [-8, 19, 0]], 'rgba(30,64,170,.9)');
    const arc = (cx, cy, r, a0, a1, n = 36) => { const a = []; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * (i / n); a.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r, 0.01]); } return a; };
    const LW = 2, LC = 'rgba(255,255,255,.92)';
    this.line([[-25, 0, 0.01], [25, 0, 0.01], [25, 47, 0.01], [-25, 47, 0.01], [-25, 0, 0.01]], LC, LW);
    this.line([[-8, 0, 0.01], [-8, 19, 0.01], [8, 19, 0.01], [8, 0, 0.01]], LC, LW);
    this.line(arc(0, 19, 6, 0, Math.PI * 2, 40), LC, LW);
    const a = Math.atan2(14.2 - 5.25, 22); this.line([[-22, 0, 0.01], [-22, 14.2, 0.01], ...arc(0, 5.25, 23.75, Math.PI - a, a, 48), [22, 14.2, 0.01], [22, 0, 0.01]], LC, LW);
    this.line(arc(0, 5.25, 4, 0, Math.PI, 20), LC, LW);
    this.line(arc(0, 47, 6, Math.PI, Math.PI * 2, 24), LC, LW);
    // objects sorted far to near: players, ball, hoop
    const objs = [];
    for (const id of [...OFF, ...DEF]) { if (hideYou && id === cvMe()) continue; const p = G.pos[id]; const c = this.cam([p[0], p[1], 3]); if (c[2] > 0.8) objs.push({ z: c[2], fn: () => this.player(G, id) }); }
    const bxy = cvBallXY(), bz = cvBallZ(), bc = this.cam([bxy[0], bxy[1], bz]); if (bc[2] > 0.5) objs.push({ z: bc[2] - 0.3, fn: () => this.ball(bxy, bz) });
    const hc = this.cam([0, 5, 10]); objs.push({ z: hc[2], fn: () => this.hoop() });
    objs.sort((p, q) => q.z - p.z); this.hits = []; for (const o of objs) o.fn();
    if (hideYou && G.ball.kind === 'hold' && G.holder === cvMe()) this.firstPersonBall(G);
  }
  hoop() {
    const g = this.ctx;
    this.line([[0, -2.5, 0], [0, -2.5, 11.5], [0, 4, 11.5]], '#8892ad', 3);
    this.poly([[-3, 4, 9], [3, 4, 9], [3, 4, 12.5], [-3, 4, 12.5]], 'rgba(220,235,255,.22)', 'rgba(255,255,255,.9)');
    this.poly([[-1, 4, 10], [1, 4, 10], [1, 4, 11.5], [-1, 4, 11.5]], null, 'rgba(255,255,255,.9)');
    const rim = [], net = []; for (let i = 0; i <= 20; i++) { const t = (i / 20) * Math.PI * 2; rim.push([Math.cos(t) * 0.75, 5.25 + Math.sin(t) * 0.75, 10]); net.push([Math.cos(t + 0.3) * 0.45, 5.25 + Math.sin(t + 0.3) * 0.45, 8.6]); }
    g.globalAlpha = 0.75; for (let i = 0; i < 20; i += 2) this.line([rim[i], net[i]], '#ffffff', 1); this.line(net, '#ffffff', 1); g.globalAlpha = 1;
    this.line(rim, '#ff6a1f', 3);
    const s = this.P([0, 5.25, 10]); if (s) this.hits.push({ id: 'RIM', x: s[0], y: s[1], r: 40 });
    // the whole backboard is a shoot button, with a label so you know where to tap
    const cs = [[-3.6, 4, 8.4], [3.6, 4, 8.4], [3.6, 4, 13], [-3.6, 4, 13], [0, 5.25, 10]].map((p) => this.P(p)).filter(Boolean);
    if (cs.length >= 3) {
      const xs = cs.map((c) => c[0]), ys = cs.map((c) => c[1]), box = [Math.min(...xs) - 14, Math.min(...ys) - 14, Math.max(...xs) + 14, Math.max(...ys) + 18];
      this.hits.push({ id: 'RIM', box, x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 });
      const lt = this.P([0, 4, 13.6]); if (lt) { const G2 = CV.G, mine = G2 && G2.holder === cvMe() && G2.ball.kind === 'hold'; const t = mine ? 'SHOOT' : 'CALL FOR IT'; g.font = '800 12px Inter, sans-serif'; const w = g.measureText(t).width + 16; g.fillStyle = mine ? 'rgba(255,106,31,.92)' : 'rgba(47,214,138,.9)'; roundRect(g, lt[0] - w / 2, lt[1] - 22, w, 20, 10); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, lt[0], lt[1] - 12); }
    }
  }
  ball(xy, z) {
    const g = this.ctx, s = this.P([xy[0], xy[1], z]); if (!s) return; const c = this.cam([xy[0], xy[1], z]), r = Math.max(2.5, (0.39 / c[2]) * this.F);
    const sh = this.P([xy[0], xy[1], 0]); if (sh) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(sh[0], sh[1], r, r * 0.4, 0, 0, Math.PI * 2); g.fill(); }
    const gr = g.createRadialGradient(s[0] - r * 0.3, s[1] - r * 0.3, r * 0.1, s[0], s[1], r); gr.addColorStop(0, '#ffb067'); gr.addColorStop(0.6, '#f0731f'); gr.addColorStop(1, '#a8420c');
    g.fillStyle = gr; g.beginPath(); g.arc(s[0], s[1], r, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(40,15,5,.7)'; g.lineWidth = Math.max(0.8, r * 0.12); g.beginPath(); g.moveTo(s[0] - r, s[1]); g.lineTo(s[0] + r, s[1]); g.moveTo(s[0], s[1] - r); g.lineTo(s[0], s[1] + r); g.stroke();
  }
  firstPersonBall(G) {
    // your hands and the ball at the bottom of the screen, bouncing with the dribble
    const g = this.ctx, W = this.W, H = this.H, z = cvBallZ(), y = H - 30 - (z / 3.2) * H * 0.16, r = W * 0.06;
    const gr = g.createRadialGradient(W * 0.68 - r * 0.3, y - r * 0.3, r * 0.1, W * 0.68, y, r); gr.addColorStop(0, '#ffb067'); gr.addColorStop(0.6, '#f0731f'); gr.addColorStop(1, '#a8420c');
    g.fillStyle = gr; g.beginPath(); g.arc(W * 0.68, y, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = SKIN[1]; g.beginPath(); g.ellipse(W * 0.68, y - r * 1.05, r * 0.7, r * 0.35, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(W * 0.22, H + 10, r * 0.9, r * 1.6, 0.3, 0, Math.PI * 2); g.fill();
    this.hits.push({ id: G.holder, x: W * 0.68, y, r: r * 1.4 });
  }
  player(G, id) {
    const g = this.ctx, p = G.pos[id], off = id[0] === 'O', kit = off ? OFF_KIT : DEF_KIT, n = Number(id[1]);
    const hgt = off ? 6.4 : 6.0, F = this.P([p[0], p[1], 0]), Hd = this.P([p[0], p[1], hgt]); if (!F || !Hd) return;
    const k = (F[1] - Hd[1]) / hgt; if (k <= 0.5) return;
    const sp = Math.hypot(...G.vel[id]), run = Math.sin(G.t * 11 + n) * clamp(sp / 12, 0, 1);
    const face = G.face[id] || [0, -1], toCam = norm([this.eye[0] - p[0], this.eye[1] - p[1]]), back = face[0] * toCam[0] + face[1] * toCam[1] < 0;
    const lat = (face[0] * this.r[0] + face[1] * this.r[1]); // + = facing screen-right
    const x = F[0], y = F[1], skin = SKIN[(n + (off ? 0 : 5)) % SKIN.length];
    const contest = !off && G.ball.kind === 'shot' && dist(p, G.ball.from) < 7;
    // shadow
    g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(x, y, 1.3 * k, 0.45 * k, 0, 0, Math.PI * 2); g.fill();
    if (id === cvMe() && !G.over) { g.strokeStyle = 'rgba(80,220,140,.95)'; g.lineWidth = Math.max(2, k * 0.18); g.beginPath(); g.ellipse(x, y, 1.6 * k, 0.6 * k, 0, 0, Math.PI * 2); g.stroke(); }
    const hipY = y - (off ? 3.2 : 2.7) * k, shY = y - (off ? 5.2 : 4.7) * k, stance = off ? 0.42 : 0.85;
    g.lineCap = 'round';
    // legs
    for (const s of [-1, 1]) {
      const fx = x + s * stance * k + run * s * 0.5 * k, kx = x + s * stance * 0.75 * k, ky = y - (off ? 1.6 : 1.3) * k;
      g.strokeStyle = skin; g.lineWidth = 0.42 * k; g.beginPath(); g.moveTo(x + s * 0.32 * k, hipY); g.lineTo(kx, ky); g.lineTo(fx, y - 0.25 * k); g.stroke();
      g.fillStyle = '#111827'; g.beginPath(); g.ellipse(fx + lat * 0.2 * k, y - 0.15 * k, 0.38 * k, 0.2 * k, 0, 0, Math.PI * 2); g.fill();
    }
    // shorts + torso
    g.fillStyle = kit.b; roundRect(g, x - 0.75 * k, hipY - 0.2 * k, 1.5 * k, 1.1 * k, 0.25 * k); g.fill();
    const tg = g.createLinearGradient(x - k, shY, x + k, hipY); tg.addColorStop(0, kit.a); tg.addColorStop(1, kit.b);
    g.fillStyle = tg; roundRect(g, x - 0.82 * k, shY, 1.64 * k, hipY - shY + 0.1 * k, 0.4 * k); g.fill(); g.strokeStyle = kit.trim; g.lineWidth = Math.max(1, 0.08 * k); g.stroke();
    // arms
    const arm = (sx, hx, hy) => { g.strokeStyle = skin; g.lineWidth = 0.32 * k; g.beginPath(); g.moveTo(x + sx * 0.75 * k, shY + 0.3 * k); g.lineTo(x + hx * k, y - hy * k); g.stroke(); g.fillStyle = skin; g.beginPath(); g.arc(x + hx * k, y - hy * k, 0.18 * k, 0, Math.PI * 2); g.fill(); };
    if (!off) { if (contest) { arm(-1, -0.5, 7.4); arm(1, 0.5, 7.4); } else { arm(-1, -1.7, 4.1 + run * 0.2); arm(1, 1.7, 4.3 - run * 0.2); } }
    else if (id === G.holder && G.ball.kind === 'hold') { const bs = lat >= 0 ? -1 : 1; arm(bs, bs * 1.05, 2.4); arm(-bs, -bs * 0.9, 3.6); }
    else { arm(-1, -1.0 - run * 0.3, 3.3); arm(1, 1.0 + run * 0.3, 3.3); }
    // number
    g.fillStyle = kit.num; g.font = `800 ${Math.max(7, (back ? 0.95 : 0.6) * k)}px "Space Grotesk", Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), x, shY + (back ? 0.9 : 0.6) * k);
    // head
    const hy = shY - 0.55 * k; g.fillStyle = skin; g.beginPath(); g.arc(x, hy, 0.45 * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(20,14,10,.92)'; g.beginPath(); if (back) g.arc(x, hy, 0.46 * k, 0, Math.PI * 2); else g.arc(x, hy - 0.12 * k, 0.42 * k, Math.PI, 0); g.fill();
    if (off) { g.fillStyle = kit.trim; g.fillRect(x - 0.42 * k, hy - 0.2 * k, 0.84 * k, 0.1 * k); }
    // label
    const role = !off && G.roles?.[id] || '', helping = /helping|showing help|pack-line help|tag|trap|rotating|closing/.test(role) && G.S.assign[id] !== G.holder || /closing/.test(role);
    const tag = /rotating/.test(role) ? ' ROTATE' : /closing/.test(role) ? ' CLOSEOUT' : /staying home/.test(role) ? ' HOME' : helping ? ' HELP' : '';
    const lab = id === cvMe() && off ? `YOU · ${id[1]}` : off ? `${id[1]} ${ROLE[id]}` + (id === G.holder ? ' ●' : '') + (G.tag && G.tag[id] ? ` · ${G.tag[id]}` : '') : 'X' + n + tag;
    g.font = `700 ${clamp(0.75 * k, 9, 13)}px Inter, sans-serif`; const tw = g.measureText(lab).width + 8;
    g.fillStyle = off ? (lab.startsWith('YOU') ? 'rgba(40,190,110,.92)' : 'rgba(18,40,110,.85)') : helping ? 'rgba(255,90,110,.95)' : 'rgba(60,18,32,.8)'; roundRect(g, x - tw / 2, hy - 0.9 * k - 16, tw, 15, 7); g.fill();
    g.fillStyle = '#fff'; g.fillText(lab, x, hy - 0.9 * k - 8.5);
    this.hits.push({ id, x, y: (y + hy) / 2, r: Math.max(18, 1.4 * k), top: hy - 0.6 * k, bot: y, w: Math.max(20, 1.2 * k) });
  }
}
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (v) => { const L = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / L, v[1] / L, v[2] / L]; };

// ---------- play view ----------
function renderCVPlay(el) {
  if (!el.querySelector('.cv-run')) {
    el.innerHTML = `<div class="cv-run"><div class="play-head"><button type="button" class="btn ghost sm" id="cv-back">‹ Court Vision</button><div class="ph-title"><span class="eyebrow green" id="cv-eyebrow"></span><h2>Live possession</h2></div></div>
      <div class="play-grid"><div class="stage-col"><div class="stage cv-stage" id="cv-stage" tabindex="0" aria-label="Court: arrow keys move, Space shoots, 1 to 5 pass"><canvas id="cv-3d" aria-label="Live five-on-five possession"></canvas><canvas id="cv-top" hidden aria-label="Live possession, top view"></canvas>
        <div class="hud"><div class="hud-mode" data-m="live" id="cv-hud">LIVE</div><div class="hud-clock" id="cv-clock"><small>SHOT CLOCK</small><b>24.0</b></div><div class="hud-prompt" id="cv-msg" hidden></div></div>
        <div class="cv-cams" role="group" aria-label="Camera">${Object.entries(CAMS).map(([k, c]) => `<button type="button" data-cvcam="${k}" aria-pressed="${CV.cam === k}">${c.name}</button>`).join('')}</div>
        <div class="cv-pad" role="group" aria-label="Move your player (hold)"><button type="button" data-cvk="ArrowUp" aria-label="Up">▲</button><button type="button" data-cvk="ArrowLeft" aria-label="Left">◀</button><button type="button" data-cvk="ArrowDown" aria-label="Down">▼</button><button type="button" data-cvk="ArrowRight" aria-label="Right">▶</button></div>
        <button type="button" class="cv-shoot" id="cv-shoot" aria-label="Shoot (Space)">SHOOT</button>
        <div class="cv-plays"><button type="button" class="cv-pl-btn" id="cv-pl" aria-expanded="false">PLAYS</button><div class="cv-pl-menu" id="cv-plm" hidden>${Object.entries(CV_PLAYS).map(([k, [, n]]) => `<button type="button" data-cvplay="${k}"><kbd>${k.toUpperCase()}</kbd>${n}</button>`).join('')}</div></div>
        <div class="cv-focus" id="cv-focus">⌨️ Click the court to use your keyboard</div><div class="cv-keys" aria-hidden="true"><span><kbd>←</kbd><kbd>↑</kbd><kbd>↓</kbd><kbd>→</kbd> move</span><span><kbd>Space</kbd> shoot</span><span><kbd>1</kbd>–<kbd>5</kbd> pass</span><span><kbd>B</kbd> screen <kbd>P</kbd> post <kbd>F</kbd> flare <kbd>N</kbd> pin-down <kbd>C</kbd> clear</span></div></div>
        <div class="row small muted cv-help" id="cv-help"></div></div>
      <aside class="panel" id="cv-panel" aria-live="polite"></aside></div></div>`;
    CV.v3 = new Court3D($('#cv-3d')); CV.v2 = new CourtView($('#cv-top'));
    // on-screen arrows: hold to move (same camera-relative directions as the keyboard arrows)
    for (const b of $$('[data-cvk]', el)) { const k = b.dataset.cvk, on = (e) => { CV.keys[k] = true; try { $('#cv-stage').focus({ preventScroll: true }); } catch {} b.classList.add('on'); b.setPointerCapture?.(e.pointerId); }, off = () => { delete CV.keys[k]; b.classList.remove('on'); };
      b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); b.addEventListener('contextmenu', (e) => e.preventDefault()); }
    $('#cv-pl').addEventListener('click', () => { const m = $('#cv-plm'); m.hidden = !m.hidden; $('#cv-pl').setAttribute('aria-expanded', String(!m.hidden)); try { $('#cv-stage').focus({ preventScroll: true }); } catch {} });
    for (const b of $$('[data-cvplay]', el)) b.addEventListener('click', () => { cvCallPlay(b.dataset.cvplay); $('#cv-plm').hidden = true; $('#cv-pl').setAttribute('aria-expanded', 'false'); try { $('#cv-stage').focus({ preventScroll: true }); } catch {} });
    $('#cv-shoot').addEventListener('pointerdown', (e) => { try { $('#cv-stage').focus({ preventScroll: true }); } catch {} const G = CV.G; if (!G || G.over) return; if (G.holder === cvMe()) cvShoot(true); else cvCall(); });
    const stage = $('#cv-stage'), grab = () => { try { window.focus(); stage.focus({ preventScroll: true }); } catch {} };
    stage.addEventListener('pointerdown', grab, true); setTimeout(grab, 50);
    for (const b of $$('[data-cvcam]', el)) b.addEventListener('click', () => setTimeout(grab, 0));
    $('#cv-back').onclick = () => { cancelAnimationFrame(CV.raf); CV.raf = 0; CV.G = null; renderCV(); };
    for (const b of $$('[data-cvcam]', el)) b.onclick = () => { CV.cam = b.dataset.cvcam; uiSet('cvCam', CV.cam); for (const x of $$('[data-cvcam]', el)) x.setAttribute('aria-pressed', String(x === b)); cvShowCanvas(); cvPanel(); };
    for (const c of [$('#cv-3d'), $('#cv-top')]) cvBindInput(c);
  }
  cvShowCanvas(); cvPanel(); cvLoop();
}
function cvShowCanvas() { const top = CV.cam === 'top'; $('#cv-3d').hidden = top; $('#cv-top').hidden = !top; if (top) CV.v2.resize(); else CV.v3.resize(); $('#cv-help').innerHTML = `<span>${CTRLS[CV.ctrl].name}: ${CTRLS[CV.ctrl].desc}</span>`; }
function cvPanel() {
  const P = $('#cv-panel'), G = CV.G; if (!P || !G) return;
  $('#cv-eyebrow').textContent = `${CAMS[CV.cam].name} · ${CTRLS[CV.ctrl].name} · ${CV_FOLLOW[CV.follow].name} · vs ${CV_DEF[CV.cov]} · PnR: ${CV_PNR[CV.pnr]}`;
  const m = $('#cv-msg'); m.hidden = !G.msg; m.textContent = G.msg || '';
  const rv = cvReviewHtml(G.over ? G.review : G.lastReview);
  const L = doc('cv').list.filter((x) => x.cam === CV.cam), sh = L.filter((x) => x.q != null);
  P.innerHTML = `<div class="decide-head"><span class="eyebrow">Score</span><h3>${G.score} pts · ${G.poss} possession${G.poss === 1 ? '' : 's'}</h3></div>
    <p class="small">${G.holder === cvMe() ? `You have the ball. Move: arrows (keyboard or on-screen) or drag your player. Pass: tap a teammate or press 1–5 (1 PG · 2 SG · 3 SF · 4 PF · 5 C). Shoot: SHOOT button or Space.` : `${ROLE[G.holder]} has it. Cut, relocate or space out; he passes back when you're open. Tap the backboard or double-tap yourself to call for it.`}</p>
    ${rv}
    <div class="bd"><h4>This camera so far</h4><p class="small">${L.length ? `${L.length} possessions · ${(L.reduce((s, x) => s + (x.pts || 0), 0) / L.length).toFixed(2)} pts each · avg shot quality ${sh.length ? Math.round(100 * mean(sh.map((x) => x.q))) + '%' : '—'} · ${Math.round(100 * L.filter((x) => x.res === 'tov').length / L.length)}% turnovers` : 'No possessions with this camera yet.'}</p></div>
    <div class="bd"><h4>Your team runs sets</h4><p class="small">Teammates run plays on their own and their tags show it: <b>pin-down</b> (a big screens down, the shooter <b>pops</b> or <b>curls</b>), <b>flare</b> (screen away from the ball, shooter fades), <b>post</b> seal (enter it with that number), <b>backdoor</b> cut when a wing is overplayed, and a down screen into a <b>slip</b>. Defenders who run into a screen get stuck. Hit the open man with 1–5.</p><p class="small"><b>Call your own:</b> B ball screen · P post up · F flare · N pin-down · C clear out (or the PLAYS button). Ball-screen coverage: <b>${esc(CV_PNR[CV.pnr])}</b>${G.pnrCov?.length ? ` · seen: ${G.pnrCov.map((c) => CV_PNR_READ[c][0]).join(', ')}` : ''}.</p>${G.setsRun?.length ? `<p class="small muted">This possession: ${G.setsRun.map((k) => CV_SET_NAME[k]).join(' → ')}</p>` : ''}</div>
    <div class="bd def"><h4>How the defense plays</h4><p class="small">${esc(COVERAGES[CV.cov].desc)} The defenders react about a quarter-second after you move. A sharp change of direction (drag back the other way) is a crossover: a burst, and your man reacts late. When a pass gets to you and your man is sprinting at you, attack that closeout right away: he can't change direction for a moment.</p></div>
    <p class="hint">Shot quality = make chance at release (distance + closest defender). It grades the decision, not the result.</p>`;
}
function cvBindInput(cv) {
  cv.style.touchAction = 'none';
  const hitTest = (sx, sy) => {
    const G = CV.G;
    if (CV.cam === 'top') {
      const p = CV.v2.toCourt(sx, sy); if (Math.abs(p[0]) < 5 && p[1] > 1 && p[1] < 8.5) return { id: 'RIM' };
      let best = null, bd = 2.8; for (const o of OFF) { const d = dist(G.pos[o], p); if (d < bd) { bd = d; best = o; } } return best ? { id: best } : { floor: p };
    }
    const V = CV.v3; let best = null, bd = 1e9;
    // players first (a teammate standing under the rim is a pass, not a shot), then the rim
    for (const h of V.hits) { if (h.id === 'RIM' || h.id[0] !== 'O') continue; const inBox = h.top != null ? (Math.abs(sx - h.x) < h.w && sy > h.top - 18 && sy < h.bot + 6) : Math.hypot(sx - h.x, sy - h.y) < h.r; if (inBox) { const d = Math.hypot(sx - h.x, sy - h.y); if (d < bd) { bd = d; best = h.id; } } }
    if (best) return { id: best };
    for (const h of V.hits) if (h.id === 'RIM' && (h.box ? sx > h.box[0] && sx < h.box[2] && sy > h.box[1] && sy < h.box[3] : Math.hypot(sx - h.x, sy - h.y) < h.r)) return { id: 'RIM' };
    const f = V.floorAt(sx, sy); return f ? { floor: f } : {};
  };
  cv.addEventListener('pointerdown', (e) => {
    const G = CV.G; if (!G || G.over) return; const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    const h = hitTest(sx, sy);
    if (h.id === 'RIM') return cvShoot(true);
    const ME = cvMe();
    if (h.id && h.id !== ME && h.id !== G.holder) return cvPass(h.id);
    if (h.id && h.id === G.holder && h.id !== ME) return; // the teammate with the ball
    if (h.id === ME) { const now = performance.now(); if (now - G.lastTap < 350) return G.holder === ME ? cvShoot(true) : cvCall(); G.lastTap = now; }
    cv.setPointerCapture?.(e.pointerId);
    CV.ptr = { x0: sx, y0: sy, id: e.pointerId };
    if (CV.ctrl === 'drag' && h.floor) G.dragAt = clampCourt(h.floor);
    if (CV.ctrl === 'drag' && h.id === ME) { G.grab = true; G.dragAt = [...G.pos[ME]]; }
  });
  cv.addEventListener('pointermove', (e) => {
    const G = CV.G; if (!G || !CV.ptr || CV.ptr.id !== e.pointerId) return; const r = cv.getBoundingClientRect(), sx = e.clientX - r.left, sy = e.clientY - r.top;
    if (CV.ctrl === 'drag') { const f = CV.cam === 'top' ? CV.v2.toCourt(sx, sy) : CV.v3.floorAt(sx, sy); if (f) G.dragAt = clampCourt(f); }
    else {
      const dx = sx - CV.ptr.x0, dy = sy - CV.ptr.y0, L = Math.hypot(dx, dy); if (L < 6) { G.stick = null; return; }
      const fw = cvCamForward(), rt = CV.cam === 'top' ? [1, 0] : CV.cam === 'side' ? [0, -1] : [-fw[1], fw[0]];
      const right = CV.cam === 'top' ? [1, 0] : CV.cam === 'side' ? [0, -1] : [CV.v3.r[0], CV.v3.r[1]];
      const fwd = CV.cam === 'top' ? [0, -1] : CV.cam === 'side' ? [1, 0] : norm([CV.v3.f[0], CV.v3.f[1]]);
      void rt; G.stick = mul(norm(add(mul(right, dx), mul(fwd, -dy))), Math.min(1, L / 60));
    }
  });
  const up = (e) => { if (CV.ptr && CV.ptr.id === e.pointerId) { CV.ptr = null; const G = CV.G; if (G) { G.stick = null; G.dragAt = null; G.grab = false; } } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
}
const CV_CODE = { ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', KeyW: 'w', KeyA: 'a', KeyS: 's', KeyD: 'd' };
function cvKeyName(e) { if (CV_CODE[e.code]) return CV_CODE[e.code]; const m = /^(?:Digit|Numpad)([1-5])$/.exec(e.code || ''); if (m) return m[1]; if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') return ' '; const k = e.key || ''; if (/^Arrow/.test(k)) return k; if (/^[1-5]$/.test(k)) return k; if (k === ' ' || k === 'Spacebar' || k === 'Enter') return ' '; return k.length === 1 ? k.toLowerCase() : k; }
document.addEventListener('keydown', (e) => {
  if (current !== 'cv' || !CV.G || /input|select|textarea/i.test(e.target.tagName)) return;
  const k = cvKeyName(e), G = CV.G, ME = cvMe();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(k)) { CV.keys[k] = true; e.preventDefault(); e.stopPropagation(); return; }
  if (k === ' ') { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (G.holder === ME) cvShoot(true); else cvCall(); return; }
  // 1–5 = positions (1 PG, 2 SG, 3 SF, 4 PF, 5 C): pass to that player; your own number calls for the ball
  if (/^[1-5]$/.test(k)) { e.preventDefault(); e.stopPropagation(); if (e.repeat || G.over) return; const o = 'O' + k;
    if (o === ME) { if (G.holder !== ME) cvCall(); return; }
    if (G.holder !== ME) { G.flash = `You don't have it: press ${ME[1]} to call for the ball`; G.flashT = G.t; return; }
    if (G.ball.kind !== 'hold') return; cvPass(o); G.flash = `Pass → ${k} ${ROLE[o]}`; G.flashT = G.t; return; }
  if (k === 'e') cvCall();
  if (CV_PLAYS[k]) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) cvCallPlay(k); }
}, true);
document.addEventListener('keyup', (e) => { delete CV.keys[cvKeyName(e)]; }, true);
window.addEventListener('blur', () => { for (const k of Object.keys(CV.keys)) delete CV.keys[k]; });
function cvLoop() {
  if (CV.raf) return; CV.last = performance.now();
  const step = (now) => {
    CV.raf = 0; if (current !== 'cv' || !CV.G) return;
    const dt = Math.min(0.04, (now - CV.last) / 1000); CV.last = now;
    cvStep(dt); cvDraw();
    const fl = $('#cv-msg'); if (fl && CV.G.flash && !CV.G.msg) { const on = CV.G.t - CV.G.flashT < 1.1; fl.hidden = !on; if (on) fl.textContent = CV.G.flash; }
    const fh = $('#cv-focus'); if (fh) fh.classList.toggle('on', !document.hasFocus() || !$('#cv-stage')?.contains(document.activeElement) && document.activeElement !== $('#cv-stage'));
    const sb = $('#cv-shoot'); if (sb) { const mine = CV.G.holder === cvMe() && CV.G.ball.kind === 'hold', live = !CV.G.over && CV.G.ball.kind !== 'shot'; const t = mine ? 'SHOOT' : 'CALL FOR IT'; if (sb.textContent !== t) sb.textContent = t; sb.classList.toggle('call', !mine); sb.disabled = !live; }
    const c = $('#cv-clock b'); if (c) { c.textContent = Math.max(0, CV.G.clock).toFixed(1); $('#cv-clock').classList.toggle('low', CV.G.clock < 5); }
    CV.raf = requestAnimationFrame(step);
  };
  CV.raf = requestAnimationFrame(step);
}
function cvDraw() {
  const G = CV.G;
  if (CV.cam === 'top') {
    const B = G.ball, ball = B.kind === 'hold' ? G.holder : B.kind === 'pass' ? { pass: [B.from, B.to] } : B.kind === 'shot' ? { shot: G.holder, make: B.make, three: B.three } : B.kind === 'reb' ? { reb: G.pos[B.to] } : null;
    const from = { ...G.pos }; if (B.kind === 'shot') from[G.holder] = B.from;
    const tr = { segs: [{ t0: 0, t1: 1, from, to: { ...G.pos }, ball, beat: {} }], t1: 1 };
    const u = B.kind === 'hold' ? (G.t % 1) * 0.98 : clamp(B.u ?? 1, 0, 0.999);
    CV.v2.draw(tr, u, { you: cvMe(), labels: { [cvMe()]: 'YOU' }, captions: false });
    if (G.dragAt) { const V = CV.v2, c = V.ctx; c.save(); c.strokeStyle = 'rgba(80,220,140,.8)'; c.setLineDash([4, 4]); c.beginPath(); c.arc(V.X(G.dragAt[0]), V.Y(G.dragAt[1]), V.s * 1.2, 0, Math.PI * 2); c.stroke(); c.restore(); }
    return;
  }
  const V = CV.v3, ME = cvMe(), me = G.pos[ME], phone = V.W < 700;
  // the camera turns to the action: toward the rim when you have the ball, toward the ball (and the rim) when you don't
  const look = G.holder === ME && G.ball.kind === 'hold' ? T_HOOP : lerpP(cvBallXY(), T_HOOP, 0.35);
  const want = dist(look, me) > 2 ? norm(sub(look, me)) : (G.camF || [0, -1]); G.camF = G.camF ? norm(lerpP(G.camF, want, G.holder === ME ? 0.07 : 0.11)) : want;
  if (CV.cam === 'behind') { const f = G.camF, back = phone ? 18 : 16, up = phone ? 13 : 11; V.setCam([me[0] - f[0] * back, me[1] - f[1] * back, up], [me[0] + f[0] * 13, me[1] + f[1] * 13, 2.5], phone ? 0.5 : 0.62); }
  else if (CV.cam === 'eye') { const fv = G.face[ME], f = norm(lerpP(G.camF, fv, 0.35)); V.setCam([me[0] - f[0] * 0.4, me[1] - f[1] * 0.4, 6.2], [me[0] + f[0] * 12, me[1] + f[1] * 12, 4.3], phone ? 0.5 : 0.62); }
  else { const by = clamp((cvBallXY()[1] + 5.25) / 2, 9, 21); G.sideY = G.sideY == null ? by : lerp(G.sideY, by, 0.05); V.setCam([-40, G.sideY + 1, 27], [1, G.sideY, 0], V.W < 700 ? 0.62 : 0.78); }
  V.draw(G, CV.cam === 'eye');
  if (G.dragAt && CV.ctrl === 'drag') { const s = V.P([G.dragAt[0], G.dragAt[1], 0.02]); if (s) { const g = V.ctx; g.strokeStyle = 'rgba(80,220,140,.85)'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.ellipse(s[0], s[1], 16, 6, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); } }
  if (CV.ptr && CV.ctrl === 'stick') { const g = V.ctx; g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(CV.ptr.x0, CV.ptr.y0, 44, 0, Math.PI * 2); g.stroke(); }
}
