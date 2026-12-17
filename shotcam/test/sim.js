require('/home/user/jarvis-demo/shotcam/tracker.js'); const SC = globalThis.ShotCam;
const rim = { l: 150, r: 170, y: 60 };
function shot(x0, y0, xEnd, opts = {}) { // parabola from (x0,y0) to land at (xEnd, rim.y) and continue falling
  const pts = [], T = 1.2, fps = 30, apex = opts.apex ?? 15; // y at apex
  // y(t)=a t^2 + b t + y0 ; choose time to apex ta
  const ta = 0.6, a = (y0 - apex) / (ta * ta), b = -2 * a * ta;
  const tHit = (-b + Math.sqrt(b * b - 4 * a * (y0 - rim.y))) / (2 * a); const vx = (xEnd - x0) / tHit;
  for (let i = 0; i <= fps * (tHit + 0.6); i++) { const t = i / fps; let x = x0 + vx * t, y = a * t * t + b * t + y0;
    if (opts.bounce && t > tHit) { const tt = t - tHit; x = xEnd + (opts.bounce) * tt * 60; y = rim.y - 40 * tt + 150 * tt * tt; }
    if (opts.net && t > tHit) { const tt = t - tHit; x = xEnd; y = rim.y + 45 * tt; }
    pts.push([t, x, y]); } return pts; }
const cases = [['swish', shot(60, 170, 160, { net: 1 }), true], ['make from right', shot(260, 160, 158, { net: 1 }), true], ['long miss right of rim', shot(60, 170, 185), false], ['short miss', shot(60, 170, 140), false], ['rim out bounce', shot(60, 170, 152, { bounce: -1.5 }), false], ['airball way left', shot(260, 160, 110), false]];
for (const [name, pts, exp] of cases) { const D = SC.ShotDetector(rim); let res = null, t0 = 0;
  // pre-roll: dribble below rim
  for (let i = 0; i < 20; i++) D.update(i / 30, { x: 60, y: 160 + (i % 6) * 3, r: 5 }); t0 = 20 / 30;
  for (const [t, x, y] of pts) { for (const e of D.update(t0 + t, y > 230 ? null : { x, y, r: 5 })) if (e.type === 'shot') res = e; }
  for (let i = 1; i < 90 && !res; i++) for (const e of D.update(t0 + pts.at(-1)[0] + i / 30, null)) if (e.type === 'shot') res = e;
  console.log((res && res.made === exp ? 'PASS' : 'FAIL'), name, res ? `${res.made ? 'MAKE' : 'MISS'} (${res.why})` : 'no result', res?.origin ? `origin ${res.origin.x.toFixed(0)},${res.origin.y.toFixed(0)}` : ''); }
// homography
const img = [[100, 200], [220, 200], [200, 120], [120, 120]], H = SC.homography(img, SC.laneCorners('hs'));
console.log('H map', SC.applyH(H, 160, 160).map((v) => v.toFixed(2)), SC.zoneOf(0, 25, 'hs'), SC.zoneOf(-20, 3, 'hs'), SC.zoneOf(3, 8, 'hs'), SC.zoneOf(-12, 14, 'hs'));
