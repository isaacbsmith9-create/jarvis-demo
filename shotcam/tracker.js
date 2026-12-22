// ShotCam tracker: pure logic (no DOM). Ball finding by colour + motion, shot state machine, court homography, zones.
// Coordinates: processing pixels (PW x PH). Court: feet, x = left/right of rim centre, y = distance from baseline.
(function (root) {
  'use strict';
  const RIM_Y_FT = 5.25, FT_LINE = 19;
  const COURTS = {
    hs: { name: 'High school', lane: 12, r3: 19.75, cx: 19.75 },
    college: { name: 'College', lane: 12, r3: 22.146, cx: 21.65 },
    nba: { name: 'NBA', lane: 16, r3: 23.75, cx: 22 },
  };

  // ---------- colour ----------
  function rgb2hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
    if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
    return [h, mx ? d / mx : 0, mx]; }
  const DEFAULT_COLOR = { h: 22, tol: 16, minS: 0.4, minV: 0.22 };
  function colorFromSample(px) { // px: array of [r,g,b]
    let sx = 0, sy = 0, ss = 0, sv = 0; for (const [r, g, b] of px) { const [h, s, v] = rgb2hsv(r, g, b); sx += Math.cos(h * Math.PI / 180) * s; sy += Math.sin(h * Math.PI / 180) * s; ss += s; sv += v; }
    const n = px.length || 1; let h = Math.atan2(sy, sx) * 180 / Math.PI; if (h < 0) h += 360; const s = ss / n, v = sv / n;
    return { h: Math.round(h), tol: 16, minS: +Math.max(0.22, s * 0.55).toFixed(2), minV: +Math.max(0.12, v * 0.45).toFixed(2) }; }
  const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

  // ---------- blobs ----------
  // mask from RGBA frame: colour match; motion from previous luminance
  // stat (optional Uint8Array): how long each pixel has matched the colour; long-static matches (an orange rim, a cone) are ignored
  function findBlobs(rgba, prevLum, W, H, col, lum, stat) {
    const N = W * H, mask = new Uint8Array(N), mot = new Uint8Array(N);
    for (let i = 0, p = 0; i < N; i++, p += 4) { const r = rgba[p], g = rgba[p + 1], b = rgba[p + 2]; const L = (r * 77 + g * 150 + b * 29) >> 8; lum[i] = L;
      if (prevLum && Math.abs(L - prevLum[i]) > 16) mot[i] = 1;
      const mx = r > g ? (r > b ? r : b) : (g > b ? g : b); if (mx < col.minV * 255) { if (stat && stat[i]) stat[i] = stat[i] > 6 ? stat[i] - 6 : 0; continue; } const mn = r < g ? (r < b ? r : b) : (g < b ? g : b); const s = mx ? (mx - mn) / mx : 0; if (s < col.minS) { if (stat && stat[i]) stat[i] = stat[i] > 6 ? stat[i] - 6 : 0; continue; }
      const [h] = rgb2hsv(r, g, b); if (hueDist(h, col.h) <= col.tol) { if (stat) { if (stat[i] < 255) stat[i]++; if (stat[i] > 45 && !mot[i]) continue; } mask[i] = 1; } else if (stat && stat[i]) stat[i] = stat[i] > 6 ? stat[i] - 6 : 0; }
    const lab = new Int32Array(N), blobs = [], st = []; let id = 0;
    for (let i = 0; i < N; i++) { if (!mask[i] || lab[i]) continue; id++; let n = 0, sx = 0, sy = 0, mv = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; st.push(i); lab[i] = id;
      while (st.length) { const j = st.pop(), x = j % W, y = (j - x) / W; n++; sx += x; sy += y; mv += mot[j]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && mask[j - 1] && !lab[j - 1]) { lab[j - 1] = id; st.push(j - 1); } if (x < W - 1 && mask[j + 1] && !lab[j + 1]) { lab[j + 1] = id; st.push(j + 1); }
        if (y > 0 && mask[j - W] && !lab[j - W]) { lab[j - W] = id; st.push(j - W); } if (y < H - 1 && mask[j + W] && !lab[j + W]) { lab[j + W] = id; st.push(j + W); } }
      if (n < 3) continue; const bw = x1 - x0 + 1, bh = y1 - y0 + 1; blobs.push({ x: sx / n, y: sy / n, n, r: Math.max(bw, bh) / 2, ar: bw / bh, fill: n / (bw * bh), motion: mv / n }); }
    return blobs; }

  // ---------- homography ----------
  function solve(A, b) { const n = b.length; for (let i = 0; i < n; i++) { let m = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]];
      const p = A[i][i]; if (Math.abs(p) < 1e-12) return null; for (let k = i + 1; k < n; k++) { const f = A[k][i] / p; for (let j = i; j < n; j++) A[k][j] -= f * A[i][j]; b[k] -= f * b[i]; } }
    const x = new Array(n); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; } return x; }
  function homography(src, dst) { const A = [], b = []; for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
    const h = solve(A, b); return h ? [...h, 1] : null; }
  const applyH = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
  function invertH(m) { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C; if (Math.abs(det) < 1e-12) return null;
    return [A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map((v) => v / det); }
  // lane corners in order: baseline-left, baseline-right, FT-right, FT-left (as seen from the court, facing the rim)
  const laneCorners = (court) => { const w = COURTS[court].lane / 2; return [[-w, 0], [w, 0], [w, FT_LINE], [-w, FT_LINE]]; };

  // ---------- zones ----------
  function isThree(x, y, court) { const C = COURTS[court], d = Math.hypot(x, y - RIM_Y_FT), yc = RIM_Y_FT + Math.sqrt(Math.max(0, C.r3 * C.r3 - C.cx * C.cx)); return Math.abs(x) >= C.cx && y <= yc ? true : d >= C.r3; }
  function zoneOf(x, y, court) { if (x == null) return 'unknown'; const C = COURTS[court], three = isThree(x, y, court), ang = Math.atan2(x, y - RIM_Y_FT) * 180 / Math.PI;
    if (three) { const yc = RIM_Y_FT + Math.sqrt(Math.max(0, C.r3 * C.r3 - C.cx * C.cx)); if (y <= Math.max(yc, 9) && Math.abs(x) > 15) return x < 0 ? 'c3l' : 'c3r'; return Math.abs(ang) < 22.5 ? 't3' : x < 0 ? 'w3l' : 'w3r'; }
    if (Math.abs(x) <= C.lane / 2 && y <= FT_LINE) return 'paint'; return Math.abs(ang) < 30 ? 'midc' : x < 0 ? 'midl' : 'midr'; }
  const ZONE_NAMES = { paint: 'Paint', midl: 'Left mid', midc: 'Middle mid', midr: 'Right mid', c3l: 'Left corner 3', c3r: 'Right corner 3', w3l: 'Left wing 3', w3r: 'Right wing 3', t3: 'Top 3', unknown: 'Spot not set' };

  // ---------- shot state machine ----------
  // rim: {l, r, y} in processing px. Feed update(t, ball|null) every frame; returns events.
  function ShotDetector(rim, opt = {}) {
    const w = rim.r - rim.l, cx = (rim.l + rim.r) / 2, ballR = w * 0.27;
    const S = { state: 'idle', track: [], lastSeen: 0, attempt: null, cooldownUntil: 0, events: [] };
    const above = (y) => y < rim.y - w * 0.35;
    function result(t, made, why) { const a = S.attempt; S.attempt = null; S.state = 'cool'; S.cooldownUntil = t + (opt.cooldown || 0.9); return { type: 'shot', made, why, t, origin: a ? a.origin : null, low: a ? a.low : null, off: a && a.close ? +a.close.off.toFixed(2) : null, rimW: w, startT: a ? a.t : t, apexY: a ? a.apexY : null }; }
    // net check: sig.net = share of net-area pixels that moved this frame (ball excluded). A make shakes the net; a ball dropping in front of the rim doesn't.
    const netH = []; let netOn = false, netTrusted = false; // trusted once a crossing has visibly shaken the net
    const netBase = (before) => { const v = netH.filter((h) => h.t < before).map((h) => h.v).sort((a, b) => a - b); return v.length >= 8 ? v[Math.floor(v.length * 0.6)] : null; };
    function judge(t, A, why) { const base = netBase(A.t - 0.1); if (!netOn || base == null) return result(t, true, why);
      const peak = Math.max(0, ...netH.filter((h) => h.t >= A.crossed.t - 0.05 && h.t <= A.crossed.t + 0.8).map((h) => h.v)), thr = Math.max(opt.netMin || 0.02, base * 2.5 + 0.01);
      let r; if (peak >= thr) { netTrusted = true; r = result(t, true, why + ' · net moved'); } else if (!netTrusted) r = result(t, true, why); else r = result(t, false, 'in front of the rim (net didn’t move)'); r.net = { peak: +peak.toFixed(3), base: +base.toFixed(3), trusted: netTrusted }; return r; }
    function update(t, ball, sig) {
      const out = []; if (sig && sig.net != null) { netOn = true; netH.push({ t, v: sig.net }); while (netH.length && t - netH[0].t > 4) netH.shift(); }
      if (ball) { const last = S.track[S.track.length - 1]; S.track.push({ t, x: ball.x, y: ball.y, r: ball.r }); S.lastSeen = t; while (S.track.length && t - S.track[0].t > 2.5) S.track.shift(); }
      const tr = S.track, n = tr.length, p = tr[n - 1], q = tr[n - 2];
      if (S.state === 'cool' && t >= S.cooldownUntil && (!p || t - S.lastSeen > 0.4 || p.y > rim.y + w * 0.5)) S.state = 'idle';
      if (S.state === 'idle' && ball && n >= 3) { const up = tr[n - 1].y < tr[n - 3].y - 1; if (above(p.y) && up && Math.abs(p.x - cx) < w * 12) {
          let k = n - 1; while (k > 0 && tr[k - 1].y >= tr[k].y - 0.5 && t - tr[k - 1].t <= 1.6 && tr[k].t - tr[k - 1].t < 0.3 && Math.hypot(tr[k].x - tr[k - 1].x, tr[k].y - tr[k - 1].y) < w * 2.5) k--; const o = tr[k]; // start of the continuous rise ≈ release point
          let low = o; for (let j = k; j > 0; j--) { const a = tr[j - 1], b = tr[j]; if (b.t - a.t > 0.25 || o.t - a.t > 1.5 || Math.hypot(b.x - a.x, b.y - a.y) > w * 2.5) break; if (a.y > low.y) low = a; } // lowest point of the same continuous motion before release (dribble bounce)
          S.attempt = { t, origin: { x: o.x, y: o.y, t: o.t }, low: low ? { x: low.x, y: low.y + (low.r || 0), t: low.t, approx: low.y < o.y + ballR * 2 } : null, apexY: p.y, crossed: null, nearRim: false }; S.state = 'flight'; out.push({ type: 'attempt', t }); } }
      if (S.state === 'flight') { const A = S.attempt;
        if (ball) { if (p.y < A.apexY) A.apexY = p.y; if (Math.abs(p.x - cx) < w * 1.2 && Math.abs(p.y - rim.y) < w * 1.2) A.nearRim = true; { const dd = Math.hypot(p.x - cx, (p.y - rim.y) * 1.5); if (!A.close || dd < A.close.d) A.close = { d: dd, off: (p.x - cx) / w }; }
          if (q && q.y < rim.y && p.y >= rim.y) { const f = (rim.y - q.y) / Math.max(1e-6, p.y - q.y), xc = q.x + (p.x - q.x) * f, inside = xc > rim.l + w * 0.08 && xc < rim.r - w * 0.08, sizeOk = !p.r || p.r < ballR * 2.2;
            if (inside && sizeOk && !A.crossed) A.crossed = { t, x: xc }; else if (!inside && !A.crossed) A.outside = true; }
          if (A.crossed) { const dy = p.y - rim.y; if (dy > w * 0.45 && !A.wait) { const inX = p.x > rim.l - w * 0.15 && p.x < rim.r + w * 0.15; if (!inX) { out.push(result(t, false, 'crossed then kicked out')); return out; } A.wait = { until: A.crossed.t + 0.8, why: 'through rim' }; }
            if (!A.wait && p.y < rim.y - w * 0.4 && t - A.crossed.t > 0.08) A.crossed = null; } // popped back up: keep watching (rim roll)
          else if (p.y > rim.y + w * 1.1 && tr.some((k) => k.t >= A.t && k.y < rim.y) && (A.nearRim || A.outside || Math.abs(p.x - cx) > w * 1.5)) { out.push(result(t, false, A.nearRim ? 'off the rim' : 'missed rim')); return out; } }
        if (A.crossed && !A.wait && t - A.crossed.t > 0.35 && t - S.lastSeen > 0.2) A.wait = { until: A.crossed.t + 0.8, why: 'through rim (lost in net)' };
        if (A.wait && (t >= A.wait.until || !netOn)) { out.push(judge(t, A, A.wait.why)); return out; }
        if (t - S.lastSeen > 1.4 || t - A.t > 4.5) { out.push(result(t, false, t - A.t > 4.5 ? 'timeout' : 'ball lost')); return out; } }
      return out; }
    return { update, S, rim, ballR };
  }

  // ---------- ball picker ----------
  function pickBall(blobs, track, t, expR, extra) {
    const cands = blobs.filter((b) => b.r >= Math.max(1.2, expR * 0.35) && b.r <= expR * 3.2 && b.ar > 0.35 && b.ar < 2.8 && b.fill > 0.35).concat(extra || []);
    if (!cands.length) return null; const last = track[track.length - 1], prev = track[track.length - 2];
    if (last && t - last.t < 0.5) { const dt = t - last.t, vx = prev ? (last.x - prev.x) / Math.max(1e-3, last.t - prev.t) : 0, vy = prev ? (last.y - prev.y) / Math.max(1e-3, last.t - prev.t) : 0;
      const px = last.x + vx * dt, py = last.y + vy * dt, gate = Math.max(expR * 4, 14) + Math.hypot(vx, vy) * dt * 0.8; let best = null, bd = 1e9;
      for (const c of cands) { const d = Math.hypot(c.x - px, c.y - py) - (c.motion || 0) * expR; if (d < bd) { bd = d; best = c; } } if (best && bd < gate) return best; }
    let best = null, bs = -1; for (const c of cands) { const s = (c.motion || 0) * 2 + (c.det ? 1.5 : 0) + Math.min(1, c.n / (Math.PI * expR * expR)); if ((c.motion > 0.2 || c.det) && s > bs) { bs = s; best = c; } } return best; }

  // ---------- stats ----------
  function stats(shots) { let m = 0, cur = 0, best = 0, curMiss = 0, longest = null; const zones = {}, dist = { '0–5 ft': [0, 0], '5–10 ft': [0, 0], '10–15 ft': [0, 0], '15–20 ft': [0, 0], '20+ ft': [0, 0] };
    for (const s of shots) { if (s.made) { m++; cur++; curMiss = 0; if (cur > best) best = cur; if (s.dist != null && (!longest || s.dist > longest)) longest = s.dist; } else { cur = 0; curMiss++; }
      const z = zones[s.zone] = zones[s.zone] || [0, 0]; z[1]++; if (s.made) z[0]++;
      if (s.dist != null) { const k = s.dist < 5 ? '0–5 ft' : s.dist < 10 ? '5–10 ft' : s.dist < 15 ? '10–15 ft' : s.dist < 20 ? '15–20 ft' : '20+ ft'; dist[k][1]++; if (s.made) dist[k][0]++; } }
    const arcM = shots.filter((s) => s.made && s.arc != null), arcX = shots.filter((s) => !s.made && s.arc != null), mo = shots.filter((s) => !s.made && s.off != null);
    const avg = (L, k) => (L.length ? L.reduce((a, s) => a + s[k], 0) / L.length : null), side = { left: mo.filter((s) => s.off < -0.35).length, right: mo.filter((s) => s.off > 0.35).length, center: mo.filter((s) => Math.abs(s.off) <= 0.35).length };
    const d = shots.filter((s) => s.dist != null); return { arcMake: avg(arcM, 'arc'), arcMiss: avg(arcX, 'arc'), side, made: m, att: shots.length, pct: shots.length ? Math.round(m / shots.length * 100) : null, streak: cur, best, missStreak: curMiss, longest, zones, dist, avgDist: d.length ? d.reduce((a, s) => a + s.dist, 0) / d.length : null }; }

  root.ShotCam = { COURTS, RIM_Y_FT, FT_LINE, DEFAULT_COLOR, rgb2hsv, colorFromSample, findBlobs, homography, applyH, invertH, laneCorners, isThree, zoneOf, ZONE_NAMES, ShotDetector, pickBall, stats };
})(typeof window !== 'undefined' ? window : globalThis);
