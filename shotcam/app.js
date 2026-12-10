// ShotCam app: screens, camera, calibration, live loop, storage, stats.
(function () {
  'use strict';
  const SC = window.ShotCam, $ = (id) => document.getElementById(id), PW = 400;
  const KEY = 'shotcam.v1';
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // ---------- storage ----------
  let store = { sessions: [], calib: null, settings: { weeklyGoal: 500, fullVideo: false, clips: 'makes', court: 'hs', sound: 'beep', cam: 'environment', debug: false, mode: 'free', spotsSet: 'three', spotsN: 10, timedMin: 2, goalN: 50 } };
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) store = { ...store, ...s, settings: { ...store.settings, ...(s.settings || {}) } }; } catch (e) {}
  const saveStore = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { toast('Storage full: export and delete old sessions'); } };
  function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('show'), 2000); }
  function show(id) { for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id; if (id === 'home') renderHome(); }
  document.addEventListener('click', (e) => { const g = e.target.closest('[data-go]'); if (g) show(g.dataset.go); });

  // layups are tracked but kept out of your shooting numbers (FG%, streaks, zones) unless you turn that off
  const mainShots = (L) => (store.settings.layupSep === false ? L : (L || []).filter((s) => s.kind !== 'layup'));
  const statsOf = (L) => SC.stats(mainShots(L));
  const layupLine = (L) => { const u = (L || []).filter((s) => s.kind === 'layup'); return u.length ? `${u.filter((s) => s.made).length}/${u.length}` : ''; };
  // ---------- court drawing (feet → svg: x*10, y*10, rim at top) ----------
  function courtSvg(shots, court, opts = {}) {
    const C = SC.COURTS[court], R = C.r3 * 10, cx = C.cx * 10, yc = (SC.RIM_Y_FT + Math.sqrt(Math.max(0, C.r3 * C.r3 - C.cx * C.cx))) * 10, lw = C.lane * 5;
    const sweep = `M${-cx} 0V${yc.toFixed(1)}A${R} ${R} 0 0 0 ${cx} ${yc.toFixed(1)}V0`;
    let heat = ''; if (opts.heat) { const Z = opts.heat; for (let y = 0; y < 34; y++) for (let x = -25; x < 25; x++) { const z = SC.zoneOf(x + 0.5, y + 0.5, court), v = Z[z]; if (!v || !v[1]) continue; const p = v[0] / v[1]; heat += `<rect shape-rendering="crispEdges" x="${x * 10}" y="${y * 10}" width="10" height="10" fill="${heatCol(p)}" opacity="${Math.min(0.85, 0.35 + v[1] / 40)}"/>`; }
      heat += Object.entries(Z).filter(([k, v]) => k !== 'unknown' && v[1]).map(([k, [m, a]]) => { const c = ZC[k]; return c ? `<text x="${c[0] * 10}" y="${c[1] * 10}" class="hz">${Math.round(m / a * 100)}%</text><text x="${c[0] * 10}" y="${c[1] * 10 + 22}" class="hz2">${m}/${a}</text>` : ''; }).join(''); }
    const dots = (opts.heat ? [] : shots || []).filter((s) => s.x != null).map((s) => `<circle cx="${(s.x * 10).toFixed(1)}" cy="${(s.y * 10).toFixed(1)}" r="${opts.big ? 9 : 7}" fill="${s.made ? '#3ee08a' : 'none'}" stroke="${s.made ? '#0e0c0b' : '#ff4b4b'}" stroke-width="${s.made ? 2 : 3.5}"/>`).join('');
    const spot = opts.spot ? `<circle cx="${opts.spot.x * 10}" cy="${opts.spot.y * 10}" r="12" fill="#ff6a1a" stroke="#fff" stroke-width="3"/>` : '';
    return `<svg viewBox="-255 -12 510 ${Math.max(300, R + 90)}" ${opts.id ? `id="${opts.id}"` : ''}><rect x="-255" y="-12" width="510" height="${Math.max(300, R + 90) + 12}" fill="#2b2119"/>${heat}
      <g fill="none" stroke="#efe2cb" stroke-width="3"><line x1="-250" y1="0" x2="250" y2="0"/><rect x="${-lw}" y="0" width="${lw * 2}" height="190"/><circle cx="0" cy="190" r="60"/><path d="${sweep}"/><line x1="-30" y1="40" x2="30" y2="40"/></g>
      <circle cx="0" cy="52.5" r="9" fill="none" stroke="#ff6a1a" stroke-width="3"/>${dots}${spot}</svg>`; }
  const ZC = { paint: [0, 11], midl: [-14, 12], midc: [0, 21.5], midr: [14, 12], c3l: [-22.5, 5], c3r: [22.5, 5], w3l: [-19, 23], w3r: [19, 23], t3: [0, 29] };
  function heatCol(p) { const a = [63, 106, 168], m = [140, 110, 95], b = [255, 106, 26], t = Math.max(0, Math.min(1, (p - 0.25) / 0.4)), [c1, c2, u] = t < 0.5 ? [a, m, t * 2] : [m, b, (t - 0.5) * 2]; return `rgb(${c1.map((v, i) => Math.round(v + (c2[i] - v) * u)).join(',')})`; }
  function svgToFeet(svg, ev) { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse()); return { x: Math.max(-25, Math.min(25, p.x / 10)), y: Math.max(0, Math.min(40, p.y / 10)) }; }

  // ---------- home ----------
  function allShots() { return store.sessions.flatMap((s) => s.shots); }
  function renderHome() {
    const st = statsOf(allShots()); $('h-pct').textContent = st.pct == null ? '–' : st.pct + '%'; $('h-made').textContent = st.made; $('h-best').textContent = Math.max(0, ...store.sessions.map((s) => statsOf(s.shots).best));
    for (const [id, k] of [['wgoal', 'weeklyGoal'], ['clips', 'clips'], ['mode', 'mode'], ['spots-set', 'spotsSet'], ['spots-n', 'spotsN'], ['timed-min', 'timedMin'], ['goal-n', 'goalN']]) { const el = $(id), v = String(store.settings[k]); if (![...el.options].some((o) => o.value === v)) el.add(new Option(v, v)); el.value = v; } modeOpts(); renderProgress();
    $('court').value = store.settings.court; $('sound').value = store.settings.sound; $('fullvid').checked = !!store.settings.fullVideo; $('hasnet').checked = store.settings.net !== false; $('layupsep').checked = store.settings.layupSep !== false; $('debug').checked = store.settings.debug;
    const all = allShots(); $('h-court').innerHTML = courtSvg([], store.settings.court, all.some((s) => s.x != null) ? { heat: st.zones } : {}) + (all.length ? '' : '<p class="hc-empty">Your hot and cold zones show up here</p>');
    document.querySelectorAll('#modes [data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === store.settings.mode));
    const L = [...store.sessions].reverse();
    $('sessions').innerHTML = L.length ? L.map((s) => { const t = statsOf(s.shots), d = new Date(s.start); return `<li data-sid="${esc(s.id)}"><span><b>${t.made}/${t.att}</b> <small>${t.pct ?? 0}% · best streak ${t.best}</small><br><small>${d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · ${Math.max(1, Math.round(((s.end || s.start) - s.start) / 60000))} min</small></span><span>›</span></li>`; }).join('') : '<li class="empty">No sessions yet. Set your phone up and tap Start.</li>'; }
  $('court').onchange = (e) => { store.settings.court = e.target.value; saveStore(); };
  const MODE_D = { free: 'Shoot however you want. Every shot is tracked.', spots: 'Five spots around the arc. It tells you when to move.', timed: 'How many can you make before the clock runs out?', goal: 'Keep shooting until you hit your number.', ft: 'Free throws: spot set to the line.' };
  $('modes').onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; store.settings.mode = b.dataset.m; $('mode').value = b.dataset.m; saveStore(); modeOpts(); document.querySelectorAll('#modes [data-m]').forEach((x) => x.classList.toggle('on', x === b)); };
  function modeOpts() { const m = store.settings.mode; $('mode-desc').textContent = MODE_D[m] || ''; $('o-spots').hidden = m !== 'spots'; $('o-timed').hidden = m !== 'timed'; $('o-goal').hidden = m !== 'goal'; }
  for (const [id, k, num] of [['wgoal', 'weeklyGoal', 1], ['clips', 'clips'], ['mode', 'mode'], ['spots-set', 'spotsSet'], ['spots-n', 'spotsN', 1], ['timed-min', 'timedMin', 1], ['goal-n', 'goalN', 1]]) $(id).onchange = (e) => { store.settings[k] = num ? +e.target.value : e.target.value; saveStore(); modeOpts(); };
  // ---------- records + weekly goal ----------
  function recOf(S) { const r = { makes: null, pct: null, streak: null, longest: null }; for (const s of S) { const t = statsOf(s.shots); if (!t.att) continue;
      if (!r.makes || t.made > r.makes.v) r.makes = { v: t.made, s }; if (t.att >= 20 && (!r.pct || t.pct > r.pct.v)) r.pct = { v: t.pct, s }; if (!r.streak || t.best > r.streak.v) r.streak = { v: t.best, s }; if (t.longest != null && (!r.longest || t.longest > r.longest.v)) r.longest = { v: Math.round(t.longest), s }; } return r; }
  const REC_L = { makes: ['🏀', 'Most makes', ''], pct: ['🎯', 'Best FG% (20+ shots)', '%'], streak: ['🔥', 'Longest streak', ''], longest: ['📏', 'Longest make', ' ft'] };
  function renderRecords() { const r = recOf(store.sessions); $('records').innerHTML = Object.entries(REC_L).map(([k, [ic, l, u]]) => `<div class="rec-c"><span>${ic}</span><b>${r[k] ? r[k].v + u : '–'}</b><small>${l}</small>${r[k] ? `<em>${new Date(r[k].s.start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</em>` : ''}</div>`).join('');
    const d = new Date(), mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime(), wk = store.sessions.filter((s) => s.start >= mon), made = wk.reduce((a, s) => a + statsOf(s.shots).made, 0), g = store.settings.weeklyGoal || 500, p = Math.min(1, made / g), C = 2 * Math.PI * 34;
    $('weekgoal').innerHTML = `<svg viewBox="0 0 84 84" class="ring"><circle cx="42" cy="42" r="34" fill="none" stroke="#2a2420" stroke-width="10"/><circle cx="42" cy="42" r="34" fill="none" stroke="${p >= 1 ? '#3ee08a' : '#ff6a1a'}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 42 42)"/><text x="42" y="47" text-anchor="middle">${Math.round(p * 100)}%</text></svg><div><b>${made} / ${g}</b><small>makes this week (Mon–Sun)${p >= 1 ? ' · goal hit 🎉' : ` · ${g - made} to go`}</small><small>${wk.length} session${wk.length === 1 ? '' : 's'} this week</small></div>`; }
  function newPRs(s) { const before = recOf(store.sessions.filter((x) => x.start < s.start)), now2 = recOf([s]), out = [];
    for (const k of Object.keys(REC_L)) if (now2[k] && (!before[k] || now2[k].v > before[k].v) && store.sessions.some((x) => x.start < s.start)) out.push([k, now2[k].v]); return out; }
  function renderProgress() { renderRecords(); const S = store.sessions.filter((s) => s.shots.length).slice(-10), all = allShots(), t = statsOf(all);
    if (!S.length) { $('progress').innerHTML = '<p class="fine" style="margin:0">Your FG% per session, best zones and shot arc show up here after your first session.</p>'; return; }
    const ins = [], z = Object.entries(t.zones).filter(([k, v]) => k !== 'unknown' && v[1] >= 8).map(([k, [m, a]]) => [k, Math.round(m / a * 100), a]).sort((a, b) => b[1] - a[1]);
    if (z.length >= 2) ins.push(`Best zone: <b>${SC.ZONE_NAMES[z[0][0]]}</b> ${z[0][1]}% · weakest: <b>${SC.ZONE_NAMES[z.at(-1)[0]]}</b> ${z.at(-1)[1]}%`);
    if (t.arcMake != null && t.arcMiss != null) ins.push(`Arc: makes peak about <b>${t.arcMake.toFixed(1)} ft</b> above the rim, misses <b>${t.arcMiss.toFixed(1)} ft</b>${t.arcMiss < t.arcMake - 0.5 ? '. Your misses are flatter: get more lift' : ''}`);
    const sd = t.side; if (sd.left + sd.right >= 6) ins.push(sd.left > sd.right * 1.5 ? `Misses lean <b>left</b> (${sd.left} left, ${sd.right} right, as the camera sees it)` : sd.right > sd.left * 1.5 ? `Misses lean <b>right</b> (${sd.right} right, ${sd.left} left, as the camera sees it)` : `Misses are balanced left/right (${sd.left}/${sd.right})`);
    ins.push(`All-time: ${t.made}/${t.att} (${t.pct}%) over ${store.sessions.length} session${store.sessions.length === 1 ? '' : 's'}`);
    $('progress').innerHTML = `<div class="trend">${S.map((s) => { const p = statsOf(s.shots).pct || 0; return `<div title="${new Date(s.start).toLocaleDateString()}"><b>${p}%</b><i style="height:${p}%"></i><span>${new Date(s.start).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' })}</span></div>`; }).join('')}</div><p class="fine" style="margin:0">FG% per session (last ${S.length})</p><ul class="ins">${ins.map((x) => `<li>${x}</li>`).join('')}</ul>`; }
  $('layupsep').onchange = (e) => { store.settings.layupSep = e.target.checked; saveStore(); renderHome(); };
  $('hasnet').onchange = (e) => { store.settings.net = e.target.checked; saveStore(); if (!e.target.checked) toast('No net: makes are called from the ball alone'); };
  $('fullvid').onchange = (e) => { store.settings.fullVideo = e.target.checked; saveStore(); if (e.target.checked) toast('Records video only, never your mic, so your podcast keeps playing'); };
  $('sound').onchange = (e) => { store.settings.sound = e.target.value; saveStore(); if (e.target.value === 'voice') toast('Heads up: voice can pause your podcast on iPhone. Beeps won’t.'); };
  if (store.settings.voice === false && !store.settings._snd) { store.settings.sound = 'off'; } store.settings._snd = 1; delete store.settings.voice;
  // ---------- sound that mixes with other apps (podcasts, Hulu in picture-in-picture) instead of stopping them ----------
  let actx = null;
  function audioPrep() { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {} // iOS 16.4+: mix with other audio, never interrupt it
    if (store.settings.sound === 'beep' && !actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } try { actx?.resume(); } catch (e) {} }
  function beep(made, streak) { if (!actx) return; try { const t0 = actx.currentTime, tones = made ? (streak >= 3 ? [880, 1175, 1568] : [880, 1320]) : [330];
      tones.forEach((f, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f; const s = t0 + i * 0.09; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.25, s + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, s + (made ? 0.12 : 0.28)); o.connect(g).connect(actx.destination); o.start(s); o.stop(s + 0.3); }); } catch (e) {} }
  $('debug').onchange = (e) => { store.settings.debug = e.target.checked; saveStore(); };
  $('sessions').onclick = (e) => { const li = e.target.closest('[data-sid]'); if (li) openSummary(li.dataset.sid); };
  $('export').onclick = () => { const rows = [['session', 'time', 'made', 'x_ft', 'y_ft', 'distance_ft', 'zone', 'auto', 'court']]; for (const s of store.sessions) for (const h of s.shots) rows.push([s.id, new Date(h.t).toISOString(), h.made ? 1 : 0, h.x?.toFixed(1) ?? '', h.y?.toFixed(1) ?? '', h.dist?.toFixed(1) ?? '', SC.ZONE_NAMES[h.zone] || h.zone, h.auto ? 1 : 0, s.court]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv' })); a.download = 'shotcam-shots.csv'; a.click(); };

  // ---------- connect to THE HUB: a short code you paste there (the two apps can't share storage) ----------
  const HUB_URL = 'https://claude.ai/artifact/S1Zf6WYeUUPLCyMZc4Hf62#shotcam';
  const isoDay = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function hubPayload(list) { return list.filter((s) => s.shots.length).map((s) => { const t = statsOf(s.shots), lu = s.shots.filter((x) => x.kind === 'layup'), z = {}; for (const [k, v] of Object.entries(t.zones)) if (k !== 'unknown') z[k] = v;
      return { id: s.id, d: isoDay(s.start), tm: new Date(s.start).toTimeString().slice(0, 5), mins: Math.max(1, Math.round(((s.end || s.start) - s.start) / 60000)), m: t.made, a: t.att, lm: lu.filter((x) => x.made).length, la: lu.length, b: t.best, lg: t.longest != null ? Math.round(t.longest) : null, arc: t.arcMake != null ? +t.arcMake.toFixed(1) : null, z, dr: s.shots.find((x) => x.drill)?.drill || 'free' }; }); }
  async function sendToHub(list) { const P = hubPayload(list); if (!P.length) return toast('No shots to send yet');
    const code = 'SHOTCAM1:' + btoa(unescape(encodeURIComponent(JSON.stringify(P)))); let ok = false; try { await navigator.clipboard.writeText(code); ok = true; } catch (e) {}
    if (!ok) { prompt('Copy this code, then paste it in THE HUB:', code); } for (const s of list) s.hubSent = Date.now(); saveStore();
    toast(ok ? 'Code copied. Opening THE HUB: tap Import and paste' : 'Paste the code in THE HUB'); setTimeout(() => { location.href = HUB_URL; }, 900); }
  $('s-hub').onclick = () => { const s = store.sessions.find((x) => x.id === sumId); if (s) sendToHub([s]); };
  $('hub-all').onclick = () => { const L = store.sessions.filter((s) => !s.hubSent && s.shots.length); if (!L.length) return toast('Everything is already in THE HUB'); sendToHub(L); };
  // ---------- summary ----------
  let sumId = null, sumView = 'dots';
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-cv]'); if (!b) return; const s = store.sessions.find((x) => x.id === sumId); if (!s) return; sumView = b.dataset.cv; document.querySelectorAll('[data-cv]').forEach((x) => x.classList.toggle('on', x === b)); $('s-chart').innerHTML = courtSvg(s.shots, s.court, sumView === 'heat' ? { heat: statsOf(s.shots).zones } : { big: true }); });
  function zoneRows(obj, names) { const e = Object.entries(obj).filter(([, v]) => v[1]); if (!e.length) return '<p class="fine">No shots with a spot yet.</p>';
    return e.sort((a, b) => b[1][1] - a[1][1]).map(([k, [m, a]]) => `<div class="zr"><span>${esc(names ? names[k] || k : k)}</span><span class="b"><i style="width:${Math.round(m / a * 100)}%"></i></span><em>${m}/${a} · ${Math.round(m / a * 100)}%</em></div>`).join(''); }
  function openSummary(id) { const s = store.sessions.find((x) => x.id === id); if (!s) return; sumId = id; const t = statsOf(s.shots), d = new Date(s.start);
    $('s-title').textContent = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); $('s-pct').textContent = t.pct == null ? '–' : t.pct + '%'; $('s-ma').textContent = `${t.made}/${t.att}`; $('s-best').textContent = t.best;
    sumView = 'dots'; document.querySelectorAll('[data-cv]').forEach((b) => b.classList.toggle('on', b.dataset.cv === 'dots')); $('s-chart').innerHTML = courtSvg(s.shots, s.court, { big: true }); $('s-zones').innerHTML = zoneRows(t.zones, SC.ZONE_NAMES); $('s-dist').innerHTML = zoneRows(t.dist);
    $('s-extra').textContent = [t.longest != null ? `Longest make ${t.longest.toFixed(0)} ft` : '', t.avgDist != null ? `average shot ${t.avgDist.toFixed(0)} ft` : '', `${Math.max(1, Math.round(((s.end || s.start) - s.start) / 60000))} min`, layupLine(s.shots) && store.settings.layupSep !== false ? `layups ${layupLine(s.shots)} (not in FG%)` : '', `${s.shots.filter((x) => !x.auto).length} added by hand`, t.arcMake != null ? `arc on makes ${t.arcMake.toFixed(1)} ft above rim${t.arcMiss != null ? `, misses ${t.arcMiss.toFixed(1)} ft` : ''}` : '', t.side.left + t.side.right ? `misses: ${t.side.left} left, ${t.side.right} right, ${t.side.center} short/long` : ''].filter(Boolean).join(' · ');
    $('s-prs').innerHTML = newPRs(s).map(([k, v]) => `<span class="pr">🏆 New record · ${REC_L[k][1]}: <b>${v}${REC_L[k][2]}</b></span>`).join('');
    $('s-delete').textContent = 'Delete session'; show('sum'); renderClips(s); }
  let clipUrls = [];
  async function renderClips(s) { clipUrls.forEach((u) => URL.revokeObjectURL(u)); clipUrls = []; const L = s.shots.filter((x) => x.clip && x.id), box = $('s-clips'), sv = sessBlobs[s.id] || (s.video ? await clipGet('v:' + s.id) : null); $('s-clips-card').hidden = !L.length && !sv; box.innerHTML = '';
    if (sv) { const u = URL.createObjectURL(sv); clipUrls.push(u); const d = document.createElement('div'); d.className = 'clip full'; d.innerHTML = `<video src="${u}" playsinline controls preload="metadata"></video><div><span>Whole session</span><button class="linkbtn" data-sv>Save</button></div>`; d.querySelector('[data-sv]').onclick = () => saveVideo(sv, `shotcam-session.${/mp4/.test(sv.type) ? 'mp4' : 'webm'}`); box.appendChild(d); }
    if (!L.length) return;
    for (const [i, x] of L.entries()) { const b = await clipGet(x.id); if (!b) continue; const u = URL.createObjectURL(b); clipUrls.push(u); const ext = /mp4/.test(b.type) ? 'mp4' : 'webm', d = document.createElement('div'); d.className = 'clip ' + (x.made ? 'mk' : 'ms');
      d.innerHTML = `<video src="${u}" playsinline controls preload="metadata"></video><div><span>${x.made ? 'Make' : 'Miss'}${x.dist != null ? ' · ' + Math.round(x.dist) + ' ft' : ''}</span><button class="linkbtn">Save</button></div>`; d.querySelector('button').onclick = () => saveVideo(b, `shotcam-${i + 1}.${ext}`); box.appendChild(d); } }
  $('s-card').onclick = () => { const s = store.sessions.find((x) => x.id === sumId); if (!s) return; const t = statsOf(s.shots), cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350; const c = cv.getContext('2d');
    c.fillStyle = '#0e0c0b'; c.fillRect(0, 0, 1080, 1350); c.fillStyle = '#fbf3e6'; c.font = '900 84px system-ui,sans-serif'; c.fillText('Shot', 70, 150); c.fillStyle = '#ff6a1a'; c.fillText('Cam', 70 + c.measureText('Shot').width, 150);
    c.fillStyle = '#b8aa98'; c.font = '600 40px system-ui,sans-serif'; c.fillText(new Date(s.start).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }), 70, 215);
    const stat = (x, v, l, col) => { c.fillStyle = col; c.font = '900 120px system-ui,sans-serif'; c.fillText(v, x, 380); c.fillStyle = '#b8aa98'; c.font = '600 34px system-ui,sans-serif'; c.fillText(l, x, 430); };
    stat(70, (t.pct ?? 0) + '%', 'FG%', '#ff6a1a'); stat(420, `${t.made}/${t.att}`, 'Makes', '#3ee08a'); stat(800, String(t.best), 'Best streak', '#ff6a1a');
    const img = new Image(), svg = courtSvg(s.shots, s.court, { big: true }).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="940" height="700" ');
    img.onload = () => { c.drawImage(img, 70, 480, 940, 700); c.fillStyle = '#b8aa98'; c.font = '600 34px system-ui,sans-serif'; c.fillText([t.longest != null ? `Longest make ${Math.round(t.longest)} ft` : '', t.arcMake != null ? `arc ${t.arcMake.toFixed(1)} ft` : ''].filter(Boolean).join(' · '), 70, 1250);
      cv.toBlob(async (b) => { const f = new File([b], 'shotcam-session.png', { type: 'image/png' }); try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'ShotCam session' }); return; } } catch (e) { if (e.name === 'AbortError') return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'shotcam-session.png'; a.click(); }, 'image/png'); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); };
  $('s-copy').onclick = async () => { const s = store.sessions.find((x) => x.id === sumId); if (!s) return; const t = statsOf(s.shots);
    const txt = `ShotCam ${new Date(s.start).toLocaleDateString()}: ${t.made}/${t.att} (${t.pct ?? 0}%), best streak ${t.best}${t.longest != null ? `, longest make ${t.longest.toFixed(0)} ft` : ''}. Zones: ${Object.entries(t.zones).map(([k, [m, a]]) => `${SC.ZONE_NAMES[k]} ${m}/${a}`).join(', ')}.`;
    try { await navigator.clipboard.writeText(txt); toast('Copied. Paste it to Claude to log it in THE HUB'); } catch (e) { prompt('Copy this:', txt); } };
  $('s-delete').onclick = (e) => { const b = e.currentTarget; if (b.dataset.armed !== sumId) { b.dataset.armed = sumId; b.textContent = 'Tap again to delete'; return; } const gone = store.sessions.find((x) => x.id === sumId); if (gone) clipDel([...gone.shots.map((x) => x.id).filter(Boolean), 'v:' + gone.id]); store.sessions = store.sessions.filter((x) => x.id !== sumId); saveStore(); show('home'); };

  // ---------- clips: IndexedDB store of short videos, one per shot ----------
  const idb = () => new Promise((res, rej) => { const r = indexedDB.open('shotcam', 1); r.onupgradeneeded = () => r.result.createObjectStore('clips'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function clipPut(id, blob) { try { const d = await idb(); await new Promise((res, rej) => { const tx = d.transaction('clips', 'readwrite'); tx.objectStore('clips').put(blob, id); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); return true; } catch (e) { toast('Phone storage full: clip not saved'); return false; } }
  async function clipGet(id) { try { const d = await idb(); return await new Promise((res) => { const q = d.transaction('clips').objectStore('clips').get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } }
  async function clipDel(ids) { try { const d = await idb(); const tx = d.transaction('clips', 'readwrite'); for (const id of ids) tx.objectStore('clips').delete(id); } catch (e) {} }
  // one recorder, cut into segments only while nothing is happening, so a segment that ends with a shot contains the release
  const REC = { mr: null, chunks: [], at: 0, keep: null, stopAt: 0, type: '' };
  function recType() { for (const t of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) if (window.MediaRecorder?.isTypeSupported?.(t)) return t; return ''; }
  function recStart() { if (!stream || store.settings.clips === 'off' || !window.MediaRecorder) return; try { REC.type = recType(); const mr = new MediaRecorder(stream, REC.type ? { mimeType: REC.type, videoBitsPerSecond: 2500000 } : { videoBitsPerSecond: 2500000 }); REC.chunks = []; REC.keep = null; REC.at = now();
      mr.ondataavailable = (e) => { if (e.data && e.data.size) REC.chunks.push(e.data); }; mr.onstop = () => { const k = mr._keep, ch = mr._chunks; if (k && ch.length) { const blob = new Blob(ch, { type: mr.mimeType || REC.type || 'video/webm' }); clipPut(k.id, blob).then((ok) => { if (ok && sess) { const s = sess.shots.find((x) => x.id === k.id); if (s) { s.clip = 1; saveSess(); } } }); } };
      mr.start(500); REC.mr = mr; } catch (e) { REC.mr = null; } }
  function recStop(keep) { const mr = REC.mr; if (!mr) return; mr._keep = keep; mr._chunks = REC.chunks; REC.mr = null; try { mr.stop(); } catch (e) {} }
  function recTick(t) { if (store.settings.clips === 'off' || !live) return; if (!REC.mr) return recStart();
    if (REC.keep && t >= REC.stopAt) { const k = REC.keep; recStop(k); return recStart(); }
    if (!REC.keep && det && det.S.state === 'idle' && t - REC.at > 6) { recStop(null); recStart(); } }
  // whole-session video: one continuous recording, video only (the stream has no audio track)
  const SREC = { mr: null, chunks: [], sid: null };
  function srecStart() { if (!store.settings.fullVideo || !stream || !window.MediaRecorder || SREC.mr || SREC.sid === sess.id) return; try { const ty = recType(), mr = new MediaRecorder(stream, ty ? { mimeType: ty, videoBitsPerSecond: 1800000 } : { videoBitsPerSecond: 1800000 }); SREC.chunks = []; SREC.sid = sess.id;
      mr.ondataavailable = (e) => { if (e.data && e.data.size) SREC.chunks.push(e.data); }; mr.onstop = () => { const sid = mr._sid, ch = mr._chunks; if (!ch.length) return; const blob = new Blob(ch, { type: mr.mimeType || ty || 'video/webm' });
        sessBlobs[sid] = blob; clipPut('v:' + sid, blob).then(() => { const s = store.sessions.find((x) => x.id === sid); if (s) { s.video = 1; saveStore(); } if (sumId === sid) renderClips(s || { id: sid, shots: [] }); }); };
      mr.start(1000); SREC.mr = mr; toast('● Recording'); } catch (e) { toast('This phone can’t record here'); } }
  function srecStop() { const mr = SREC.mr; if (!mr) return; mr._sid = SREC.sid; mr._chunks = SREC.chunks; SREC.mr = null; try { mr.stop(); } catch (e) {} }
  const sessBlobs = {};
  async function saveVideo(blob, name) { const f = new File([blob], name, { type: blob.type }); try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; } } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); }
  function recMark(shot) { if (!REC.mr) return; const want = store.settings.clips === 'all' || (store.settings.clips === 'makes' && shot.made); if (!want) return; REC.keep = { id: shot.id }; REC.stopAt = now() + 1.3; }

  // ---------- camera session ----------
  const V = $('video'), OV = $('ov'), octx = OV.getContext('2d'), proc = document.createElement('canvas'), pctx = proc.getContext('2d', { willReadFrequently: true });
  let paused = false, pausedAt = 0, pausedTot = 0, drill = null, detLast = 0, detGap = 0.5, stream = null, PH = 225, lum = null, stat = null, prevLum = null, det = null, rimPx = null, H = null, Hinv = null, color = SC.DEFAULT_COLOR;
  let sess = null, step = 'idle', taps = [], live = false, loopOn = false, model = null, detBusy = false, persons = [], cocoBalls = [], spotLock = null, lastFeet = null, lastShot = null, blobsDbg = [], tStart = 0, wake = null;
  let fileMode = false, fileUrl = null; const now = () => (fileMode ? V.currentTime : performance.now() / 1000); const dbg = { frames: 0, seen: 0, log: null };
  async function loadModel() { if (model || !window.cocoSsd || /noai/.test(location.search)) return; try { model = await cocoSsd.load({ base: 'lite_mobilenet_v2', modelUrl: 'vendor/model/model.json' }); } catch (e) { console.warn('detector off', e); } }
  function setupMsg(msg, btns = []) { $('setup').hidden = false; $('setup').classList.toggle('up', step === 'lane' && taps.length >= 2); $('setup-msg').innerHTML = msg; $('setup-btns').innerHTML = btns.map(([id, l, go]) => `<button data-sb="${id}" class="${go ? 'go' : ''}">${l}</button>`).join(''); }
  $('setup-btns').onclick = (e) => { const b = e.target.closest('[data-sb]'); if (b) setupAction(b.dataset.sb); };
  // camera by facing: exact facingMode, then by device label (iPhones: "Front Camera"/"Back Camera"), then a soft hint. Re-asserts 'ambient' after, since iOS can reset the audio session when capture starts (that would pause your podcast/show).
  const camSize = { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } };
  const ambient = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) {} };
  async function openCam(facing) { facing = facing === 'user' ? 'user' : 'environment'; const gum = (v) => navigator.mediaDevices.getUserMedia({ video: { ...camSize, ...v }, audio: false }); ambient(); let st = null, err = null;
    try { st = await gum({ facingMode: { exact: facing } }); } catch (e) { err = e; }
    if (!st) try { const re = facing === 'user' ? /front|user|face/i : /back|rear|environment|world/i, d = (await navigator.mediaDevices.enumerateDevices()).filter((x) => x.kind === 'videoinput' && re.test(x.label)); if (d.length) st = await gum({ deviceId: { exact: d[0].deviceId } }); } catch (e) { err = e; }
    if (!st) try { st = await gum({ facingMode: { ideal: facing } }); } catch (e) { err = e; }
    ambient(); if (!st) throw err || new Error('no camera'); return st; }
  // front/back camera: each camera keeps its own setup (store.calib is the current camera's, store.calibAlt the other's)
  let flipping = false;
  async function flipCam() { if (fileMode || !stream || flipping) return; flipping = true; setTimeout(() => { flipping = false; }, 5000); const was = store.settings.cam === 'user' ? 'user' : 'environment', to = was === 'user' ? 'environment' : 'user';
    if (REC.mr) recStop(null); live = false; let ns = null, fell = false;
    try { stream.getTracks().forEach((t) => t.stop()); } catch (e) {}
    try { ns = await openCam(to); } catch (e) { fell = true; try { ns = await openCam(was); } catch (e2) {} toast(ns ? 'Couldn’t switch camera here' : 'Camera stopped. End and start again'); if (!ns) { flipping = false; return; } }
    const got = ns.getVideoTracks()[0]?.getSettings?.().facingMode, switched = !fell && (got ? got !== was : true);
    stream = ns; V.srcObject = ns; await V.play().catch(() => {}); await new Promise((r) => (V.videoWidth ? r() : V.addEventListener('loadedmetadata', r, { once: true })));
    PH = Math.round(PW * V.videoHeight / V.videoWidth); proc.width = PW; proc.height = PH; lum = new Uint8Array(PW * PH); stat = new Uint8Array(PW * PH); prevLum = null;
    if (switched) { store.settings.cam = to; const c = store.calib; store.calib = store.calibAlt || null; store.calibAlt = c; saveStore(); }
    flipping = false; toast(store.settings.cam === 'user' ? 'Front camera: the screen faces you' : 'Back camera');
    if (store.calib?.rim) setupMsg('Use the last setup for this camera? Check the orange lines still sit on the rim and lane.', [['reuse', 'Use last setup', true], ['redo', 'Set up again'], ['flip', 'Flip camera']]); else beginRim(); }
  async function startSession() {
    fileMode = false; $('flipcam').hidden = false; V.removeAttribute('src'); show('cam'); setupMsg('Starting camera…');
    try { stream = await openCam(store.settings.cam); }
    catch (e) { setupMsg('Camera isn’t available here. Record your shooting with the phone’s camera app, then analyze the video.', [['upload', 'Analyze a video', true], ['exit', 'Back']]); return; }
    V.srcObject = stream; await V.play().catch(() => {}); await new Promise((r) => (V.videoWidth ? r() : V.addEventListener('loadedmetadata', r, { once: true })));
    PH = Math.round(PW * V.videoHeight / V.videoWidth); proc.width = PW; proc.height = PH; lum = new Uint8Array(PW * PH); stat = new Uint8Array(PW * PH); prevLum = null;
    sess = { id: 's' + Date.now().toString(36), start: Date.now(), end: null, court: store.settings.court, shots: [] }; spotLock = null; lastFeet = null; lastShot = null; $('banner').hidden = true; $('spot').classList.remove('on');
    try { wake = await navigator.wakeLock?.request('screen'); } catch (e) {}
    try { if (screen.orientation?.lock) await screen.orientation.lock('landscape').catch(() => {}); } catch (e) {}
    startDrill(); loadModel(); hud(); if (!loopOn) { loopOn = true; requestAnimationFrame(loop); }
    if (store.calib?.rim) setupMsg('Use your last setup? Check the orange lines still sit on the rim and lane.', [['reuse', 'Use last setup', true], ['redo', 'Set up again'], ['flip', 'Flip camera']]); else beginRim(); }
  // ---------- analyze a recorded video (works anywhere, including inside Claude) ----------
  async function startFile(file) { if (!file) return; fileMode = true; $('flipcam').hidden = true; show('cam'); setupMsg('Loading video…'); try { stream?.getTracks().forEach((t) => t.stop()); } catch (e) {} stream = null; V.srcObject = null;
    if (fileUrl) URL.revokeObjectURL(fileUrl); fileUrl = URL.createObjectURL(file); V.src = fileUrl; V.muted = true; V.loop = false;
    await new Promise((r, j) => { V.onloadeddata = r; V.onerror = j; }).catch(() => null); if (!V.videoWidth) { setupMsg('Couldn’t open that video. Try an .mp4 or .mov from your camera.', [['exit', 'Back']]); return; }
    V.pause(); V.currentTime = Math.min(0.2, V.duration || 0);
    PH = Math.round(PW * V.videoHeight / V.videoWidth); proc.width = PW; proc.height = PH; lum = new Uint8Array(PW * PH); stat = new Uint8Array(PW * PH); prevLum = null;
    sess = { id: 's' + Date.now().toString(36), start: Date.now(), end: null, court: store.settings.court, shots: [], video: file.name || 'video' }; spotLock = null; lastFeet = null; lastShot = null; $('banner').hidden = true; $('spot').classList.remove('on');
    V.onended = () => { if (fileMode && live) { toast('Video done'); setTimeout(() => endSession(), 600); } };
    startDrill(); loadModel(); hud(); if (!loopOn) { loopOn = true; requestAnimationFrame(loop); }
    if (store.calib?.rim) setupMsg('Video paused on the first frame. Same camera spot as your last setup?', [['reuse', 'Use last setup', true], ['redo', 'Set up on this video']]); else beginRim(); }
  const fileIn = Object.assign(document.createElement('input'), { type: 'file', accept: 'video/*' }); fileIn.onchange = () => { const f = fileIn.files[0]; fileIn.value = ''; startFile(f); };
  let rimManual = false;
  function beginRim() { live = false; taps = []; step = 'rim'; store.calib = store.calib || {}; setupMsg(rimManual ? 'Tap the <b>left edge</b> of the rim (front).' : 'Tap <b>the rim</b>. I’ll find its edges.', rimManual ? [['exit', 'Cancel']] : [['manualrim', 'Tap edges myself'], ...(fileMode ? [] : [['flip', 'Flip camera']]), ['exit', 'Cancel']]); }
  // one-tap rim: from the tap, follow the rim's red/orange line left and right along the row (±3 rows) and take its ends
  function snapRim(px, py) { pctx.drawImage(V, 0, 0, PW, PH); const y0 = Math.max(0, Math.round(py) - 8), hh = Math.min(PH - y0, 17), d = pctx.getImageData(0, y0, PW, hh).data;
    const rimish = (x, y) => { const i = ((y - y0) * PW + x) * 4, [h, s, v] = SC.rgb2hsv(d[i], d[i + 1], d[i + 2]); return s > 0.45 && v > 0.3 && (h < 32 || h > 340); };
    let best = null; for (let y = y0; y < y0 + hh; y++) { let x = Math.round(px); let k = 0; while (k < 6 && !rimish(x, y)) { x += k % 2 ? k : -k; k++; } if (!rimish(x, y)) continue;
      let l = x, r = x, gap = 0; for (let xx = x - 1; xx >= 0 && gap < 3; xx--) { if (rimish(xx, y)) { l = xx; gap = 0; } else gap++; } gap = 0; for (let xx = x + 1; xx < PW && gap < 3; xx++) { if (rimish(xx, y)) { r = xx; gap = 0; } else gap++; }
      const sc = Math.abs(y - py) * 3 - Math.min(r - l, 40) * 0.2; if (r - l >= 6 && (!best || sc < best.sc)) best = { l, r, y, sc }; } // nearest line to the tap wins (not the backboard's longer stripe)
    return best && best.r - best.l >= 6 && best.r - best.l < PW * 0.4 ? best : null; }
  function beginLane() { taps = []; step = 'lane'; setupMsg(laneMsg(), [['undo', 'Undo'], ['skiplane', 'Skip (no lines)']]); }
  const LANE_N = ['baseline-left corner of the lane', 'baseline-right corner', 'free-throw line, right end', 'free-throw line, left end'];
  const laneMsg = () => `Lane ${taps.length + 1}/4: tap the <b>${LANE_N[taps.length]}</b>.`;
  function beginBall() { step = 'ball'; setupMsg('Hold the ball up in view and <b>tap it</b> so I learn its colour in this light.', [['defball', 'Use default orange'], ['undo', 'Back']]); }
  function elapsed() { return (paused ? pausedAt : now()) - tStart - pausedTot; }
  function goLive() { step = 'live'; live = true; paused = false; pausedTot = 0; tStart = now(); applyCalib(); $('setup').hidden = true; if (fileMode) { det.S.track.length = 0; V.playbackRate = 1; V.play().catch(() => {}); toast('Analyzing… let it play to the end'); } else { toast('Tracking. Start shooting!'); srecStart(); } }
  function applyCalib() { const c = store.calib; rimPx = { l: Math.min(c.rim[0][0], c.rim[1][0]) * PW, r: Math.max(c.rim[0][0], c.rim[1][0]) * PW, y: (c.rim[0][1] + c.rim[1][1]) / 2 * PH };
    det = SC.ShotDetector(rimPx); color = c.color || SC.DEFAULT_COLOR; H = c.lane ? SC.homography(c.lane.map(([x, y]) => [x * PW, y * PH]), SC.laneCorners(sess.court)) : null; Hinv = H ? SC.invertH(H) : null; }
  function setupAction(k) {
    if (k === 'upload') { endSession(true); return fileIn.click(); }
    if (k === 'manualrim') { rimManual = true; return beginRim(); }
    if (k === 'exit') return endSession(true);
    if (k === 'flip') return flipCam();
    if (k === 'reuse') { if (!store.calib?.rim) return beginRim(); return goLive(); }
    if (k === 'redo') return beginRim();
    if (k === 'undo') { if (step === 'lane' && taps.length) { taps.pop(); return setupMsg(laneMsg(), [['undo', 'Undo'], ['skiplane', 'Skip (no lines)']]); } if (step === 'ball') return beginLane(); return beginRim(); }
    if (k === 'skiplane') { store.calib.lane = null; saveStore(); toast('No lane: use Lock spot to set where you shoot from'); return beginBall(); }
    if (k === 'defball') { store.calib.color = SC.DEFAULT_COLOR; saveStore(); return goLive(); }
    if (k === 'cancelcolor') { step = 'live'; $('setup').hidden = true; } }
  // map a screen tap to normalized video coords (object-fit: contain)
  function vidRect() { const cw = OV.clientWidth, ch = OV.clientHeight, s = Math.min(cw / V.videoWidth, ch / V.videoHeight), w = V.videoWidth * s, h = V.videoHeight * s; return { x: (cw - w) / 2, y: (ch - h) / 2, w, h }; }
  OV.addEventListener('pointerdown', (e) => { if (!['rim', 'lane', 'ball', 'recolor'].includes(step)) return; const r = OV.getBoundingClientRect(), vr = vidRect(), nx = (e.clientX - r.left - vr.x) / vr.w, ny = (e.clientY - r.top - vr.y) / vr.h; if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return;
    if (step === 'rim' && !rimManual && !taps.length) { const R = snapRim(nx * PW, ny * PH); if (R) { store.calib.rim = [[R.l / PW, R.y / PH], [R.r / PW, R.y / PH]]; saveStore(); toast('Rim found ✓'); return beginLane(); } toast('Couldn’t find the rim edges. Tap them yourself'); rimManual = true; return beginRim(); }
    if (step === 'rim') { taps.push([nx, ny]); if (taps.length === 1) setupMsg('Now tap the <b>right edge</b> of the rim (front).', [['undo', 'Start over']]); else { if (Math.abs(taps[0][0] - taps[1][0]) * PW < 4) { toast('Rim too small. Move the phone closer or tap the edges again'); return beginRim(); } store.calib.rim = taps.slice(); saveStore(); beginLane(); } return; }
    if (step === 'lane') { taps.push([nx, ny]); if (taps.length < 4) return setupMsg(laneMsg(), [['undo', 'Undo'], ['skiplane', 'Skip (no lines)']]); const Ht = SC.homography(taps.map(([x, y]) => [x * PW, y * PH]), SC.laneCorners(sess.court)); if (!Ht) { toast('Those points don’t make a lane. Try again'); return beginLane(); } store.calib.lane = taps.slice(); saveStore(); return beginBall(); }
    if (step === 'ball' || step === 'recolor') { const px = sample(nx * PW, ny * PH); const c = SC.colorFromSample(px); if (c.minS < 0.25 && step === 'ball') { toast('That doesn’t look like the ball. Tap right on it'); return; } store.calib.color = c; saveStore(); color = c; if (step === 'ball') return goLive(); step = 'live'; $('setup').hidden = true; toast('Ball colour updated'); } });
  function sample(x, y) { pctx.drawImage(V, 0, 0, PW, PH); const r = 2, d = pctx.getImageData(Math.max(0, Math.round(x) - r), Math.max(0, Math.round(y) - r), r * 2 + 1, r * 2 + 1).data, out = []; for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]); return out; }

  // ---------- live loop ----------
  function loop() { if (!loopOn) return; requestAnimationFrame(loop); if (!V.videoWidth) return; const t = now();
    sizeOverlay(); if (live && !paused) { pctx.drawImage(V, 0, 0, PW, PH); const img = pctx.getImageData(0, 0, PW, PH).data; const cur = lum; const blobs = SC.findBlobs(img, prevLum, PW, PH, color, cur, stat); prevLum = new Uint8Array(cur); blobsDbg = blobs;
      const extra = cocoBalls.filter((b) => t - b.t < 0.2); const ball = SC.pickBall(blobs, det.S.track, t, det.ballR, extra);
      const net = netMotion(cur, ball); if (dbg.log) dbg.net = (dbg.net || []).concat([[+t.toFixed(2), +net.toFixed(3)]]).slice(-3000);
      for (const ev of det.update(t, ball, store.settings.net === false ? null : { net })) if (ev.type === 'shot') onShot(ev, true);
      dbg.frames++; if (ball) dbg.seen++; if (dbg.log) dbg.log.push([+t.toFixed(3), ball ? +ball.x.toFixed(1) : null, ball ? +ball.y.toFixed(1) : null, det.S.state]);
      if (model && !detBusy && det.S.state !== 'flight' && t - detLast > detGap) runDetector(t); }
    if (live && sess && (!loop._b || t - loop._b > 0.3 || t < loop._b)) { loop._b = t; hudExtra(); }
    recTick(t); draw(t); if (live && Math.floor(t) !== loop._s) { loop._s = Math.floor(t); hud(); drillHud(); if (drill?.mode === 'timed' && elapsed() >= drill.secs) { say('Time'); toast('Time!'); endSession(); } } }
  // the person detector is the heavy part: run it on a small frame, never while the ball is in the air, and back off on slow phones
  const dcan = document.createElement('canvas'), dctx = dcan.getContext('2d');
  async function runDetector(t) { detBusy = true; detLast = t; const t1 = performance.now(); try { const DW = 320, DH = Math.round(DW * V.videoHeight / V.videoWidth); if (dcan.width !== DW) { dcan.width = DW; dcan.height = DH; } dctx.drawImage(V, 0, 0, DW, DH); const r = await model.detect(dcan, 10, 0.3), s = PW / DW; const P = [], B = [];
      for (const d of r) { const [x, y, w, h] = d.bbox.map((v) => v * s); if (d.class === 'person' && d.score > 0.4) P.push({ x, y, w, h }); if (d.class === 'sports ball') B.push({ x: x + w / 2, y: y + h / 2, r: Math.max(w, h) / 2, n: w * h, ar: 1, fill: 1, motion: 0.4, det: true, t }); }
      persons.push({ t, list: P }); while (persons.length && t - persons[0].t > 4) persons.shift(); cocoBalls = B; if (P.length) { const f = feetOf(P, null); if (f) lastFeet = { ...f, t }; } } catch (e) {} const ms = performance.now() - t1; detGap = Math.min(3, Math.max(0.4, ms / 1000 * 5)); dbg.detMs = Math.round(ms); detBusy = false; }
  function feetOf(list, origin) { if (!list.length) return null; let best = list[0], bs = 1e9; for (const p of list) { const cx = p.x + p.w / 2, s = origin ? Math.abs(cx - origin.x) + (origin.y < p.y - p.h * 0.6 || origin.y > p.y + p.h ? p.h : 0) : -p.h; if (s < bs) { bs = s; best = p; } } return { x: best.x + best.w / 2, y: best.y + best.h }; }
  // share of pixels in the net area (just under the rim) that changed since last frame, ignoring the ball and its edges
  let netPrev = null, netBall = null;
  function netMotion(cur, ball) { if (!rimPx) return 0; const w = rimPx.r - rimPx.l, x0 = Math.max(0, Math.floor(rimPx.l + w * 0.05)), x1 = Math.min(PW - 1, Math.ceil(rimPx.r - w * 0.05)), y0 = Math.max(0, Math.floor(rimPx.y + w * 0.12)), y1 = Math.min(PH - 1, Math.ceil(rimPx.y + w * 0.85));
    let n = 0, m = 0; const keep = [ball, netBall].filter(Boolean).map((b) => [b.x, b.y, Math.pow(Math.max(b.r || 3, 3) * 2.2, 2)]);
    if (netPrev) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { let skip = false; for (const [bx, by, r2] of keep) if ((x - bx) ** 2 + (y - by) ** 2 < r2) { skip = true; break; } if (skip) continue; n++; const i = y * PW + x; if (Math.abs(cur[i] - netPrev[i]) > 14) m++; }
    netPrev = netPrev && netPrev.length === cur.length ? netPrev : new Uint8Array(cur.length); netPrev.set(cur); netBall = ball; return n ? m / n : 0; }
  function locate(ev) { // court spot for a shot
    if (spotLock) return { ...spotLock, src: 'spot' }; if (!H) return null; let f = null;
    if (ev && ev.origin) { let bd = 1e9, bl = null; for (const p of persons) { const d = Math.abs(p.t - ev.origin.t); if (d < bd && p.list.length) { bd = d; bl = p.list; } } if (bl && bd < 0.9) f = feetOf(bl, ev.origin); }
    if (!f && ev && ev.low) f = ev.low; // lowest point of the dribble before the shot ≈ the floor at your feet
    if (!f && lastFeet && now() - lastFeet.t < 3) f = lastFeet; if (dbg.log) dbg.locs = (dbg.locs || []).concat([{ f, o: ev?.origin }]); if (!f) return null; const [x, y] = SC.applyH(H, f.x, f.y); if (!isFinite(x) || !isFinite(y) || Math.abs(x) > 30 || y < -3 || y > 50) return null; return { x, y: Math.max(0, y), src: 'auto' }; }
  function spotList() { const C = SC.COURTS[sess.court], three = store.settings.spotsSet === 'three', r = three ? C.r3 + 1 : 15, R = SC.RIM_Y_FT;
    const at = (deg) => ({ x: +(r * Math.sin(deg * Math.PI / 180)).toFixed(1), y: +(R + r * Math.cos(deg * Math.PI / 180)).toFixed(1) });
    const corner = (sgn) => (three ? { x: sgn * (C.cx + 1), y: 3 } : at(sgn * 80));
    return [['Left corner', corner(-1)], ['Left wing', at(-45)], ['Top of the key', at(0)], ['Right wing', at(45)], ['Right corner', corner(1)]]; }
  function startDrill() { const m = store.settings.mode; drill = { mode: m, i: 0, n: 0 };
    if (m === 'ft') { spotLock = { x: 0, y: SC.FT_LINE }; drill.label = 'Free throws'; }
    if (m === 'spots') { drill.spots = spotList(); drill.per = store.settings.spotsN; spotLock = { ...drill.spots[0][1] }; }
    if (m === 'timed') drill.secs = store.settings.timedMin * 60; if (m === 'goal') drill.goal = store.settings.goalN;
    $('spot').classList.toggle('on', !!spotLock); $('spot').textContent = spotLock ? 'Spot set' : 'Lock spot'; drillHud(); }
  function drillHud() { const e = $('drill'); if (!drill || drill.mode === 'free' || !live) { e.hidden = true; return; } e.hidden = false; const t = statsOf(sess.shots), el = elapsed();
    if (drill.mode === 'spots') e.textContent = `Spot ${drill.i + 1}/5 · ${drill.spots[drill.i][0]} · ${drill.n}/${drill.per}`;
    else if (drill.mode === 'timed') { const l = Math.max(0, Math.ceil(drill.secs - el)); e.textContent = `⏱ ${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')} left · ${t.made} makes`; }
    else if (drill.mode === 'goal') e.textContent = `🎯 ${Math.max(0, drill.goal - t.made)} makes to go`;
    else if (drill.mode === 'ft') e.textContent = `Free throws · ${t.made}/${t.att}`; }
  function drillAfterShot() { if (!drill) return; const t = statsOf(sess.shots);
    if (drill.mode === 'spots') { drill.n++; if (drill.n >= drill.per) { drill.i++; drill.n = 0; if (drill.i >= drill.spots.length) { say('Rotation done'); toast('Rotation complete!'); return setTimeout(() => endSession(), 900); } spotLock = { ...drill.spots[drill.i][1] }; say(`Move to ${drill.spots[drill.i][0]}`); toast(`Move to ${drill.spots[drill.i][0]}`); } }
    if (drill.mode === 'goal' && t.made >= drill.goal) { const el = Math.round(elapsed()); say('Goal reached'); toast(`Goal! ${drill.goal} makes in ${Math.floor(el / 60)}:${String(el % 60).padStart(2, '0')}`); return setTimeout(() => endSession(), 1200); }
    drillHud(); }
  function say(msg) { if (store.settings.sound === 'beep') return beep(true, 3); if (store.settings.sound !== 'voice' || !window.speechSynthesis) return; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(msg); u.rate = 1.1; speechSynthesis.speak(u); } catch (e) {} }
  function isLayup(s, ev) { if (s.dist != null && !spotLock) return s.dist <= 5.5; if (spotLock) return s.dist != null && s.dist <= 5.5;
    if (!ev || !ev.origin || !rimPx) return false; const w = rimPx.r - rimPx.l; return Math.abs(ev.origin.x - (rimPx.l + rimPx.r) / 2) < w * 2.5 && ev.origin.y - rimPx.y < w * 3 && (s.arc == null || s.arc < 2.5); }
  function addShot(made, loc, auto, why, ev) { const s = { id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), t: Date.now(), made, auto, why: why || '', x: loc ? +loc.x.toFixed(2) : null, y: loc ? +loc.y.toFixed(2) : null }; s.dist = loc ? +Math.hypot(loc.x, loc.y - SC.RIM_Y_FT).toFixed(1) : null; s.zone = SC.zoneOf(s.x, s.y, sess.court);
    if (ev && ev.apexY != null && ev.rimW) s.arc = +Math.max(0, Math.min(25, (rimPx.y - ev.apexY) / (ev.rimW / 1.5))).toFixed(1); if (ev && ev.off != null) s.off = ev.off; if (drill && drill.mode !== 'free') s.drill = drill.mode;
    s.kind = drill?.mode === 'ft' ? 'ft' : isLayup(s, ev) ? 'layup' : 'jumper';
    flash(s); sess.shots.push(s); lastShot = s; if (auto) recMark(s); saveSess(); banner(); hud(); speak(s); drillAfterShot(); }
  function flash(s) { const f = $('flash'); f.hidden = false; f.className = 'flash ' + (s.made ? 'mk' : 'ms'); f.textContent = s.made ? 'MAKE' : 'MISS'; void f.offsetWidth; f.classList.add('go'); clearTimeout(flash._t); flash._t = setTimeout(() => { f.hidden = true; }, 900); }
  function onShot(ev) { addShot(ev.made, locate(ev), true, ev.why, ev); }
  function saveSess() { const i = store.sessions.findIndex((x) => x.id === sess.id); if (i >= 0) store.sessions[i] = sess; else store.sessions.push(sess); saveStore(); }
  function banner() { const s = lastShot, b = $('banner'); if (!s) { b.hidden = true; return; } b.hidden = false; b.classList.toggle('miss', !s.made);
    $('b-text').textContent = `${s.kind === 'layup' ? (s.made ? 'LAYUP ✓' : 'LAYUP ✗') : s.made ? 'MAKE' : 'MISS'}${s.dist != null ? ` · ${Math.round(s.dist)} ft` : ''}${s.kind === 'layup' ? '' : ` · ${SC.ZONE_NAMES[s.zone]}`}${s.arc != null && s.kind !== 'layup' ? ` · arc ${s.arc} ft` : ''}${!s.made && s.off != null && Math.abs(s.off) > 0.35 ? (s.off < 0 ? ' · left' : ' · right') : ''}`; $('b-kind').textContent = s.kind === 'layup' ? 'Jumper' : 'Layup'; clearTimeout(banner._t); banner._t = setTimeout(() => { b.hidden = true; }, 6000); }
  $('b-kind').onclick = () => { if (!lastShot) return; lastShot.kind = lastShot.kind === 'layup' ? 'jumper' : 'layup'; saveSess(); banner(); hud(); };
  $('b-flip').onclick = () => { if (!lastShot) return; lastShot.made = !lastShot.made; lastShot.auto = false; saveSess(); banner(); hud(); };
  $('b-del').onclick = () => { if (!lastShot) return; if (lastShot.id) clipDel([lastShot.id]); sess.shots = sess.shots.filter((x) => x !== lastShot); lastShot = null; saveSess(); banner(); hud(); toast('Shot deleted'); };
  $('m-make').onclick = () => { if (sess) addShot(true, locate(null), false, 'added by hand'); };
  $('m-miss').onclick = () => { if (sess) addShot(false, locate(null), false, 'added by hand'); };
  $('flipcam').onclick = flipCam;
  $('recolor').onclick = () => { if (!live) return; step = 'recolor'; setupMsg('Tap the ball to re-learn its colour.', [['cancelcolor', 'Cancel']]); };
  $('pause').onclick = () => { if (!live) return; paused = !paused; if (paused) { pausedAt = now(); if (fileMode) V.pause(); $('pause').textContent = 'Resume'; $('pause').classList.add('on'); toast('Paused'); }
    else { pausedTot += now() - pausedAt; prevLum = null; netPrev = null; det.S.track.length = 0; if (fileMode) V.play().catch(() => {}); $('pause').textContent = 'Pause'; $('pause').classList.remove('on'); toast('Tracking again'); } hud(); };
  $('strip').onclick = (e) => { const b = e.target.closest('[data-si]'); if (!b || !sess) return; const s = sess.shots.find((x) => x.id === b.dataset.si); if (s) { lastShot = s; banner(); } };
  $('spot').onclick = () => { if (!sess) return; $('spotpick').hidden = false; $('spot-svg').innerHTML = courtSvg([], sess.court, { spot: spotLock, id: 'spot-court' }); };
  $('spot-svg').onclick = (e) => { const svg = $('spot-court'); if (!svg) return; spotLock = svgToFeet(svg, e); $('spot').classList.add('on'); $('spot').textContent = `Spot ${Math.round(Math.hypot(spotLock.x, spotLock.y - SC.RIM_Y_FT))} ft`; $('spotpick').hidden = true; };
  $('spot-auto').onclick = () => { if (drill && (drill.mode === 'spots' || drill.mode === 'ft')) drill.mode = 'free'; spotLock = null; $('spot').classList.remove('on'); $('spot').textContent = 'Lock spot'; $('spotpick').hidden = true; if (!H) toast('No lane set: shots will log without a spot'); };
  $('spot-close').onclick = () => { $('spotpick').hidden = true; };
  $('end').onclick = (e) => { const b = e.currentTarget; if (sess && sess.shots.length && !b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap to end'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'End'; }, 2500); return; } delete b.dataset.armed; b.textContent = 'End'; endSession(); };
  function endSession(cancel) { if (fileMode) { V.pause(); V.onended = null; } if (!sess && !stream) { show('home'); return; } $('drill').hidden = true; live = false; loopOn = false; step = 'idle'; paused = false; $('pause').textContent = 'Pause'; $('pause').classList.remove('on'); $('ballst').hidden = true; $('strip').innerHTML = ''; if (REC.mr) recStop(REC.keep); srecStop(); try { stream?.getTracks().forEach((t) => t.stop()); } catch (e) {} stream = null; try { wake?.release(); } catch (e) {} wake = null; try { screen.orientation?.unlock?.(); } catch (e) {}
    if (sess) { sess.end = Date.now(); if (sess.shots.length) { saveSess(); const id = sess.id; sess = null; return openSummary(id); } store.sessions = store.sessions.filter((x) => x.id !== sess.id); saveStore(); sess = null; } show('home'); }
  function hudExtra() { const st = $('ballst'), seen = det && now() - det.S.lastSeen < 1.2; st.hidden = !live; if (live) { st.className = 'ballst ' + (paused ? 'p' : seen ? 'ok' : 'no'); st.textContent = paused ? 'Paused' : seen ? 'Ball ✓' : 'Looking for the ball…'; }
    const L = sess.shots.slice(-10); $('strip').innerHTML = L.map((x) => `<button data-si="${x.id}" class="${x.made ? 'mk' : 'ms'}${x === lastShot ? ' sel' : ''}" aria-label="${x.made ? 'make' : 'miss'}">${x.kind === 'layup' ? 'L' : x.kind === 'ft' ? 'FT' : ''}</button>`).join(''); }
  function hud() { if (!sess) return; hudExtra(); const t = statsOf(sess.shots); $('l-made').textContent = t.made; $('l-att').textContent = t.att; $('l-pct').textContent = t.pct == null ? '–' : t.pct + '%'; $('l-streak').textContent = t.streak ? t.streak + '🔥' : t.missStreak >= 3 ? `−${t.missStreak}` : '0';
    const el = live ? Math.round(elapsed()) : 0; $('l-time').textContent = `${Math.floor(el / 60)}:${String(el % 60).padStart(2, '0')}`; const lu = layupLine(sess.shots); $('l-status').textContent = lu && store.settings.layupSep !== false ? `Layups ${lu}` : !live ? 'Setting up' : spotLock ? 'Spot locked' : H ? (model ? 'Auto spot' : 'Loading AI…') : 'No lane'; }
  let lastSpoken = 0; function speak(s) { const t = statsOf(sess.shots); if (store.settings.sound === 'beep') return beep(s.made, t.streak); if (store.settings.sound !== 'voice' || !window.speechSynthesis) return; const msg = s.made ? (t.streak >= 3 ? `${t.streak} straight` : 'Make') : 'Miss'; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(msg); u.rate = 1.15; speechSynthesis.speak(u); } catch (e) {} }

  // ---------- overlay ----------
  function sizeOverlay() { const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(OV.clientWidth * dpr), h = Math.round(OV.clientHeight * dpr); if (OV.width !== w || OV.height !== h) { OV.width = w; OV.height = h; } octx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function draw(t) { octx.clearRect(0, 0, OV.clientWidth, OV.clientHeight); const vr = vidRect(), sx = vr.w / PW, sy = vr.h / PH, P = (x, y) => [vr.x + x * sx, vr.y + y * sy];
    octx.lineWidth = 3; octx.strokeStyle = '#ff6a1a'; octx.fillStyle = '#ff6a1a';
    const c = store.calib || {}, pts = step === 'rim' || step === 'lane' ? taps : null;
    const rimPts = step === 'rim' ? taps : c.rim; if (rimPts && rimPts.length) { const a = P(rimPts[0][0] * PW, rimPts[0][1] * PH); if (rimPts[1]) { const b = P(rimPts[1][0] * PW, rimPts[1][1] * PH); octx.beginPath(); octx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[0] - a[0]) / 7, 0, 0, Math.PI * 2); octx.stroke(); } else { octx.beginPath(); octx.arc(a[0], a[1], 6, 0, 7); octx.fill(); } }
    const lanePts = step === 'lane' ? taps : step === 'rim' ? null : c.lane; if (lanePts && lanePts.length) { octx.beginPath(); lanePts.forEach(([x, y], i) => { const [X, Y] = P(x * PW, y * PH); i ? octx.lineTo(X, Y) : octx.moveTo(X, Y); }); if (lanePts.length === 4) octx.closePath(); octx.stroke(); for (const [x, y] of lanePts) { const [X, Y] = P(x * PW, y * PH); octx.beginPath(); octx.arc(X, Y, 5, 0, 7); octx.fill(); } }
    if (live && Hinv && step !== 'lane') { // projected 3-point line for a visual check
      const C = SC.COURTS[sess.court]; octx.strokeStyle = '#ffffff99'; octx.lineWidth = 2; octx.beginPath(); for (let a = -90; a <= 90; a += 6) { const r = C.r3, fx = r * Math.sin(a * Math.PI / 180), fy = SC.RIM_Y_FT + r * Math.cos(a * Math.PI / 180); if (!SC.isThree(fx, fy, sess.court) && Math.abs(fx) > C.cx) continue; const [ix, iy] = SC.applyH(Hinv, fx, fy), [X, Y] = P(ix, iy); a === -90 ? octx.moveTo(X, Y) : octx.lineTo(X, Y); } octx.stroke(); }
    if (live && det) { const tr = det.S.track; octx.strokeStyle = det.S.state === 'flight' ? '#3ee08a' : '#ffd24a'; octx.lineWidth = 3; octx.beginPath(); tr.forEach((p, i) => { if (t - p.t > 1.2) return; const [X, Y] = P(p.x, p.y); i ? octx.lineTo(X, Y) : octx.moveTo(X, Y); }); octx.stroke(); const last = tr[tr.length - 1];
      if (last && t - last.t < 0.3) { const [X, Y] = P(last.x, last.y); octx.beginPath(); octx.arc(X, Y, Math.max(8, last.r * sx * 1.3), 0, 7); octx.stroke(); }
      if (store.settings.debug) { octx.strokeStyle = '#5aa2ff'; octx.lineWidth = 1; for (const b of blobsDbg) { const [X, Y] = P(b.x, b.y); octx.strokeRect(X - b.r * sx, Y - b.r * sy, b.r * 2 * sx, b.r * 2 * sy); }
        octx.strokeStyle = '#ffffff'; for (const p of (persons[persons.length - 1]?.list || [])) { const [X, Y] = P(p.x, p.y); octx.strokeRect(X, Y, p.w * sx, p.h * sy); }
        octx.fillStyle = '#fff'; octx.font = '600 14px system-ui'; octx.fillText(`${det.S.state} · blobs ${blobsDbg.length} · ${model ? 'AI on' : 'AI off'} · hue ${color.h}`, vr.x + 8, vr.y + vr.h - 10); } } }

  // ---------- boot ----------
  $('upload').onclick = () => { audioPrep(); fileIn.click(); };
  $('start').onclick = () => { audioPrep(); if (!navigator.mediaDevices?.getUserMedia) { toast('No camera here: pick a video instead'); return fileIn.click(); } startSession(); };
  document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && sess && !wake) { try { wake = await navigator.wakeLock?.request('screen'); } catch (e) {} } });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__shotcam = { addShot: (...a) => addShot(...a), dbg, get sess() { return sess; }, get det() { return det; }, store, startSession, setupAction, goLive };
  renderHome();
})();
