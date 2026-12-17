// ===== hub121: Week board — a drag-and-drop week calendar, the big date card, and "Clear your head → Sort it" =====
// Not a second calendar: it shows dpItems(d) (calendar events, routines, Gameplan blocks) and moves them with the same
// rules as hub108 (p8_move): a one-off moves, a repeating thing gets that one day skipped and a one-day copy.
const WB_H0 = 6, WB_H1 = 24, WB_PPM = 0.9;   // 6 AM to midnight, 54 px an hour
let wb_anchor = null, wb_undo = null;
const wb_mon = () => mondayOf(wb_anchor || todayIso());
const wb_y = (m) => Math.round((m - WB_H0 * 60) * WB_PPM);
const wb_canMove = (x) => { const w = hubSafe(() => p8_what(x), {}) || {}; return (w.src === 'event' && w.E) || (w.src === 'routine' && w.R) || (w.src === 'repeat' && w.R) || w.src === 'block'; };
function wb_snap(keys) { const S = {}; for (const k of keys) S[k] = cache[k] === undefined ? undefined : JSON.parse(JSON.stringify(cache[k])); return () => { for (const k of keys) { if (S[k] === undefined) delete cache[k]; else cache[k] = S[k]; persist(k); } }; }

// move one item from day `from` to day `to` at hh:mm
function wb_moveTo(from, x, to, hhmm) {
  const w = p8_what(x), m = Math.max(5, x.mins || 30);
  if (to === from) return p8_move(from, x, hhmm, m);
  if (w.src === 'event' && w.E) {
    if (!w.E.recur) { Object.assign(w.E, { date: to, start: hhmm, end: addMin(hhmm, m), mins: m }); persist('aos-plan'); return; }
    w.E.skip = [...new Set([...(w.E.skip || []), from])]; plan().events.push({ id: uid('e'), date: to, start: hhmm, end: addMin(hhmm, m), mins: m, title: x.title, type: w.E.type, notes: w.E.notes || '', remind: w.E.remind ?? null, from: w.E.id }); persist('aos-plan'); return; }
  if (w.src === 'routine' && w.R) { w.R.skip = [...new Set([...(w.R.skip || []), from])]; plan().events.push({ id: uid('e'), date: to, start: hhmm, end: addMin(hhmm, m), mins: m, title: x.title, type: 'personal', notes: '', from: 'rt:' + w.R.id }); persist('aos-plan'); return; }
  const kt = 'gp-d-' + to, T = doc(kt) || (cache[kt] = { blocks: [] }); T.blocks = T.blocks || [];
  if (w.src === 'repeat' && w.R) { w.R.skip = [...new Set([...(w.R.skip || []), from])]; persist('gp-core'); T.blocks.push({ id: uid('b'), title: x.title, start: hhmm, mins: m, type: w.R.type || 'life', done: false, fixed: true }); }
  else { const kf = 'gp-d-' + from, F = doc(kf); const b = (F?.blocks || []).find((y) => y.id === x.id); if (!b) return; F.blocks = F.blocks.filter((y) => y.id !== x.id); persist(kf); T.blocks.push({ ...b, start: hhmm, mins: m }); }
  T.blocks.sort((a, z) => a.start.localeCompare(z.start)); persist(kt);
}

// ---------- the page ----------
function wb_hero() {
  const t = todayIso(), now = new Date(), mins = now.getHours() * 60 + now.getMinutes(), pct = Math.round(mins / 1440 * 100);
  const yEnd = new Date(now.getFullYear() + 1, 0, 1), days = Math.ceil((yEnd - now) / 864e5), yStart = new Date(now.getFullYear(), 0, 1), yPct = Math.round((now - yStart) / (yEnd - yStart) * 100);
  const next = (hubSafe(() => dpItems(t), []) || []).find((x) => x.st >= mins && !x.done);
  const name = hubSafe(() => (doc('core')?.profile?.name || '').split(' ')[0], '') || '';
  const hi = mins < 720 ? 'Good morning' : mins < 1020 ? 'Good afternoon' : 'Good evening';
  const R = 34, C = 2 * Math.PI * R;
  return `<section class="wb-hero"><div class="wb-hx"><small>${now.toLocaleString('en-US', { weekday: 'long' })}</small>
    <div class="wb-date">${now.toLocaleString('en-US', { month: 'short' }).toUpperCase()} <em>${now.getDate()}</em></div>
    <p>${hi}${name ? ', ' + esc(name) : ''}.</p><p class="wb-mut">${next ? `Next up: ${esc(next.title)} at ${p8_clk(next.st)}` : 'Nothing else on the clock today.'}</p>
    <p class="wb-mut">${days} days to ${now.getFullYear() + 1}</p></div>
    <svg class="wb-ring" viewBox="0 0 80 80" aria-label="${pct}% of today gone"><circle cx="40" cy="40" r="${R}" class="wb-rt"/><circle cx="40" cy="40" r="${R}" class="wb-rf" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"/><text x="40" y="44" fill="#fff" style="fill:#fff">${pct}%</text><text x="40" y="58" class="wb-rs" fill="#fff" style="fill:#fff">today</text></svg>
    <div class="wb-yr"><i style="width:${yPct}%"></i></div></section>`;
}
function wb_dump() {
  return `<section class="wb-card wb-dump"><div class="wb-h"><b>Clear your head</b><small>one thought per line</small></div>
    <textarea id="wb-dump" rows="4" placeholder="shoot thu 4pm 1h&#10;lift every day? just type it: lift fri 12:30&#10;buy grip socks&#10;film session sat 10am"></textarea>
    <div class="wb-row">${hubSafe(() => vxCan().listen, false) ? '<button type="button" class="wb-mic" data-wbmic aria-label="Talk it out">🎙</button>' : ''}
    <button type="button" class="wb-chip" data-wbchip="shoot tomorrow 4pm 90m">shoot tomorrow 4pm</button><button type="button" class="wb-chip" data-wbchip="film sat 10am 30m">film sat 10am</button>
    <button type="button" class="btn primary wb-sort" data-wbsort>Sort it →</button></div></section>`;
}
function wb_grid() {
  const mon = wb_mon(), t = todayIso(), now = new Date(), nowM = now.getHours() * 60 + now.getMinutes(), H = (WB_H1 - WB_H0) * 60 * WB_PPM;
  const days = Array.from({ length: 7 }, (_, i) => shiftIso(mon, i));
  const hours = Array.from({ length: WB_H1 - WB_H0 }, (_, i) => WB_H0 + i);
  const col = (d) => { const L = (hubSafe(() => dpItems(d), []) || []).filter((x) => x.end > WB_H0 * 60 && x.st < WB_H1 * 60);
    // side-by-side lanes for overlaps
    const lanes = []; for (const x of L) { let k = lanes.findIndex((e) => e <= x.st); if (k < 0) { k = lanes.length; lanes.push(0); } lanes[k] = x.end; x._lane = k; } const n = Math.max(1, lanes.length);
    return `<div class="wb-col${d === t ? ' today' : ''}" data-wbday="${d}" style="height:${H}px">${hours.map((h) => `<i class="wb-hl" style="top:${wb_y(h * 60)}px"></i>`).join('')}
      ${d === t && nowM > WB_H0 * 60 ? `<i class="wb-now" style="top:${wb_y(nowM)}px"></i>` : ''}
      ${L.map((x) => { const c = p8_color(x), top = wb_y(Math.max(x.st, WB_H0 * 60)), h = Math.max(22, wb_y(Math.min(x.end, WB_H1 * 60)) - top - 2), mv = wb_canMove(x), live = d === t && x.st <= nowM && x.end > nowM;
        return `<div class="wb-b${x.done ? ' done' : ''}${live ? ' live' : ''}${mv ? ' mv' : ''}" style="--c:${c};top:${top}px;height:${h}px;left:calc(${(x._lane / n) * 100}% + 2px);width:calc(${100 / n}% - 4px)" data-wbref="${esc(p8_ref(x))}" data-wbd="${d}" tabindex="0" role="button" aria-label="${esc(x.title)} ${p8_clk(x.st)}"><b>${esc(x.title)}</b>${h >= 34 ? `<small>${p8_clk(x.st)}</small>` : ''}</div>`; }).join('')}</div>`; };
  return `<section class="wb-card wb-cal"><div class="wb-h"><b>${fmtD(mon)} – ${fmtD(shiftIso(mon, 6))}</b><span class="wb-nav"><button type="button" data-wbwk="-1" aria-label="Last week">‹</button><button type="button" data-wbwk="0">Today</button><button type="button" data-wbwk="1" aria-label="Next week">›</button></span></div>
    <form class="wb-add" data-wbadd><input name="t" maxlength="90" placeholder="Type it like “shoot thu 4pm 90m”" autocomplete="off"><button class="btn primary" type="submit">Add</button></form>
    <p class="wb-tip">Drag a block to move it to another time or day. Tap it for done, skip or edit. Tap an empty spot to add there.</p>
    <div class="wb-scroll" id="wb-scroll"><div class="wb-wk">
      <div class="wb-gut"><div class="wb-dh"></div><div style="position:relative;height:${H}px">${hours.map((h) => `<span style="top:${wb_y(h * 60) - 6}px">${h % 12 || 12}${h < 12 ? 'a' : 'p'}</span>`).join('')}</div></div>
      ${days.map((d) => `<div class="wb-day"><div class="wb-dh${d === t ? ' today' : ''}"><small>${DOW[parseIso(d).getDay()].toUpperCase()}</small><b>${parseIso(d).getDate()}</b></div>${col(d)}</div>`).join('')}
    </div></div></section>`;
}
SUBS.hub.push(['board', 'Week board']); H3_I.board = APIC.calendar || APIC.home; HAPP_LBL.board = 'Week board';
HUB.board = (el) => { wb_css(); el.innerHTML = `<div class="wb">${wb_hero()}${wb_dump()}${wb_grid()}</div>`;
  // start the scroll at today's column and the current hour
  requestAnimationFrame(() => { const S = document.getElementById('wb-scroll'), c = S?.querySelector('.wb-col.today'); if (S && c) S.scrollLeft = Math.max(0, c.parentElement.getBoundingClientRect().left - S.getBoundingClientRect().left + S.scrollLeft - 40); }); };

// ---------- drag and drop ----------
let wb_drag = null;
function wb_target(x, y) { const S = document.getElementById('wb-scroll')?.getBoundingClientRect(); if (S && (y < S.top || y > S.bottom + 40)) return null; for (const c of document.querySelectorAll('.wb-col')) { const r = c.getBoundingClientRect(); if (x >= r.left && x < r.right && (!S || (x >= S.left && x <= S.right))) return c; } return null; }
function wb_minAt(colEl, y) { const r = colEl.getBoundingClientRect(); return Math.max(WB_H0 * 60, Math.min(WB_H1 * 60 - 15, Math.round(((y - r.top) / WB_PPM + WB_H0 * 60) / 15) * 15)); }
document.addEventListener('pointerdown', (e) => { const b = e.target.closest?.('.wb-b'); if (!b || e.button > 0) return;
  wb_drag = { el: b, x0: e.clientX, y0: e.clientY, t0: Date.now(), on: false, id: e.pointerId, grab: e.clientY - b.getBoundingClientRect().top, d: b.dataset.wbd, ref: b.dataset.wbref, touch: e.pointerType !== 'mouse' };
  if (wb_drag.touch && b.classList.contains('mv')) wb_drag.hold = setTimeout(() => { if (wb_drag && !wb_drag.on) wb_start(); }, 260); });
function wb_start() { const D = wb_drag; if (!D || !D.el.classList.contains('mv')) return; D.on = true; try { D.el.setPointerCapture(D.id); } catch {} D.el.classList.add('drag'); navigator.vibrate?.(12);
  const r = D.el.getBoundingClientRect(); D.w = r.width; D.ox = D.x0 - r.left; Object.assign(D.el.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', zIndex: 60 }); D.lab = document.createElement('em'); D.lab.className = 'wb-tm'; D.el.appendChild(D.lab); }
document.addEventListener('pointermove', (e) => { const D = wb_drag; if (!D || e.pointerId !== D.id) return; const dx = e.clientX - D.x0, dy = e.clientY - D.y0;
  if (!D.on) { if (Math.hypot(dx, dy) > 8) { if (D.touch) { clearTimeout(D.hold); wb_drag = null; return; } wb_start(); } else return; }
  if (!D.on) return; e.preventDefault(); D.el.style.left = e.clientX - D.ox + 'px'; D.el.style.top = e.clientY - D.grab + 'px';
  const c = wb_target(e.clientX, e.clientY - D.grab + 6); document.querySelectorAll('.wb-col.over').forEach((x) => x !== c && x.classList.remove('over')); if (c) { c.classList.add('over'); D.lab.textContent = `${DOW[parseIso(c.dataset.wbday).getDay()]} ${p8_clk(wb_minAt(c, e.clientY - D.grab + 6))}`; } else D.lab.textContent = '';
  // keep the board scrolling with the finger near an edge
  const S = document.getElementById('wb-scroll'), r = S?.getBoundingClientRect(); if (S && r) { if (e.clientX > r.right - 30) S.scrollLeft += 12; else if (e.clientX < r.left + 50) S.scrollLeft -= 12; } }, { passive: false });
document.addEventListener('pointerup', (e) => { const D = wb_drag; if (!D || e.pointerId !== D.id) return; clearTimeout(D.hold); wb_drag = null;
  if (!D.on) { if (Date.now() - D.t0 < 600) hubSafe(() => p8_menu(D.d, D.ref)); return; }
  const c = wb_target(e.clientX, e.clientY - D.grab + 6); document.querySelectorAll('.wb-col.over').forEach((x) => x.classList.remove('over'));
  const x = hubSafe(() => p8_find(D.d, D.ref), null); if (!c || !x) return refresh();
  const to = c.dataset.wbday, st = wb_minAt(c, e.clientY - D.grab + 6); if (to === D.d && st === x.st) return refresh();
  wb_undo = wb_snap(['aos-plan', 'gp-core', 'gp-d-' + D.d, 'gp-d-' + to]);
  hubSafe(() => wb_moveTo(D.d, x, to, p8_hm(st)));
  toast(`${x.title} → ${p8_dayName(to)} ${p8_clk(st)}`); refresh(); wb_undoBar(); });
document.addEventListener('pointercancel', () => { if (wb_drag) { clearTimeout(wb_drag.hold); const on = wb_drag.on; wb_drag = null; if (on) refresh(); } });
function wb_undoBar() { document.getElementById('wb-undo')?.remove(); const u = document.createElement('button'); u.id = 'wb-undo'; u.type = 'button'; u.className = 'wb-undo'; u.textContent = 'Undo move'; document.body.appendChild(u); setTimeout(() => u.remove(), 6000); }

// ---------- clicks and forms ----------
document.addEventListener('click', (e) => {
  if (e.target.id === 'wb-undo') { e.target.remove(); if (wb_undo) { wb_undo(); wb_undo = null; toast('Move undone'); refresh(); } return; }
  const wk = e.target.closest('[data-wbwk]'); if (wk) { const n = +wk.dataset.wbwk; wb_anchor = n ? shiftIso(wb_mon(), 7 * n) : null; return refresh(); }
  const ch = e.target.closest('[data-wbchip]'); if (ch) { const T = document.getElementById('wb-dump'); if (T) { T.value = (T.value.trim() ? T.value.trim() + '\n' : '') + ch.dataset.wbchip; T.focus(); } return; }
  if (e.target.closest('[data-wbmic]')) { const T = document.getElementById('wb-dump'); if (!T) return; const base = T.value.trim(); hubSafe(() => vxListen((txt) => { T.value = (base ? base + '\n' : '') + txt; })); return; }
  if (e.target.closest('[data-wbsort]')) return wb_sort();
  const col = e.target.closest('.wb-col'); if (col && !e.target.closest('.wb-b')) { const st = wb_minAt(col, e.clientY), I = document.querySelector('[data-wbadd] input'); if (I) { const d = col.dataset.wbday; I.value = `${d === todayIso() ? 'today' : DOW[parseIso(d).getDay()].toLowerCase()} ${p8_clk(st).replace(/\s/g, '').toLowerCase()} `; I.dataset.wbday = d; I.focus(); } }
});
// one line → a block on its day (with a time) or a task (no time)
function wb_line(raw) {
  const s = raw.trim(); if (!s) return null; const low = s.toLowerCase(), d = hubSafe(() => jx_date(low), null) || todayIso(), P = p8_parse(s.replace(/\b(?:today|tonight|tomorrow|(?:this|next)\s+\w+|(?:sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|rsday|urday|sday)?)\b/gi, ' '), null);
  const title = (P.title || s).replace(/^\w/, (c) => c.toUpperCase());
  if (P.st != null) { const k = 'gp-d-' + d, D = doc(k) || (cache[k] = { blocks: [] }); D.blocks = D.blocks || [];
    D.blocks.push({ id: uid('b'), title, start: p8_hm(P.st), mins: P.mins, type: /shoot|lift|work ?out|run|train|ball|hoop|gym|yoga|film|practice|handles/i.test(s) ? 'train' : /study|homework|hw|read|essay|test|exam|quiz/i.test(s) ? 'focus' : /eat|lunch|dinner|breakfast|snack/i.test(s) ? 'meal' : 'life', done: false, src: 'Sort it' });
    D.blocks.sort((a, z) => a.start.localeCompare(z.start)); persist(k); return { kind: 'block', title, d, st: P.st, key: k }; }
  const C = tkCore(); C.tasks = C.tasks || []; const due = hubSafe(() => jx_date(low), null) || '';
  C.tasks.push({ id: uid('t'), title: title.slice(0, 90), due, done: false, top: null, created: Date.now(), cat: /homework|essay|quiz|test|exam|bio|study/i.test(s) ? 'school' : /practice|shoot|workout|lift|game|film|handles/i.test(s) ? 'basketball' : 'personal', src: 'Sort it', u: false, i: true });
  persist('gp-core'); return { kind: 'task', title, d: due };
}
function wb_sort() { const T = document.getElementById('wb-dump'); const L = (T?.value || '').split(/\n+/).map((x) => x.trim()).filter(Boolean); if (!L.length) return T?.focus();
  const keys = new Set(['gp-core']); for (const l of L) { const d = hubSafe(() => jx_date(l.toLowerCase()), null) || todayIso(); keys.add('gp-d-' + d); }
  wb_undo = wb_snap([...keys]); const R = L.map((l) => hubSafe(() => wb_line(l), null)).filter(Boolean);
  const b = R.filter((x) => x.kind === 'block').length, k = R.length - b;
  toast(`Sorted: ${b} on the calendar${k ? `, ${k} to your tasks` : ''}`); refresh(); wb_undoBar(); }
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-wbadd]'); if (!f) return; e.preventDefault(); const v = f.t.value.trim(); if (!v) return f.t.focus();
  const keys = ['gp-core', 'gp-d-' + (hubSafe(() => jx_date(v.toLowerCase()), null) || todayIso())]; wb_undo = wb_snap(keys); const r = wb_line(v); f.t.value = '';
  if (r) toast(r.kind === 'block' ? `${r.title} · ${p8_dayName(r.d)} ${p8_clk(r.st)}` : `Task: ${r.title}`); refresh(); });

// ---------- look: dark glass, orange glow ----------
function wb_css() { if (document.getElementById('wb-css')) return; const s = document.createElement('style'); s.id = 'wb-css'; s.textContent = `
.wb{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:14px;--o:#ff7a1a;--o2:#ff9a3d;--g:rgba(255,255,255,.06);--gl:rgba(255,255,255,.1)}
.wb-hero{position:relative;overflow:hidden;border-radius:22px;padding:20px 20px 26px;display:flex;justify-content:space-between;gap:12px;background:radial-gradient(120% 140% at 0% 0%,#ff7a1a 0%,#c2410c 38%,#3a1406 75%,#160a05 100%);color:#fff;box-shadow:0 10px 40px -12px rgba(255,122,26,.55)}
.wb-hero small{opacity:.85;font-weight:600}.wb-date{font:900 54px/1 var(--display,system-ui);letter-spacing:-.02em;margin:4px 0 8px}.wb-date em{font-style:normal;color:#ffd0a3}
.wb-hero p{margin:2px 0;font-weight:600}.wb-mut{opacity:.8;font-weight:500!important;font-size:14px}
.wb-ring{width:92px;height:92px;flex:0 0 auto}.wb-rt{fill:none;stroke:rgba(255,255,255,.18);stroke-width:7}.wb-rf{fill:none;stroke:#fff;stroke-width:7;stroke-linecap:round;transform:rotate(-90deg);transform-origin:40px 40px}
.wb-ring text{fill:#fff;font:800 17px system-ui;text-anchor:middle}.wb-ring .wb-rs{font:600 9px system-ui;opacity:.8}
.wb-yr{position:absolute;left:20px;right:20px;bottom:12px;height:4px;border-radius:4px;background:rgba(255,255,255,.18)}.wb-yr i{display:block;height:100%;border-radius:4px;background:#fff}
.wb .wb-card{display:block!important;min-width:0;border-radius:20px;padding:16px;background:linear-gradient(180deg,#1b1410,#0f0b09);border:1px solid rgba(255,122,26,.18);box-shadow:inset 0 1px 0 rgba(255,255,255,.04)}
.wb-h{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px}.wb-h b{font-size:15px;letter-spacing:.02em}.wb-h small{opacity:.6}
.wb-dump textarea{width:100%;box-sizing:border-box;background:rgba(0,0,0,.35);border:1px solid var(--gl);border-radius:14px;color:inherit;padding:12px;font:15px/1.5 system-ui;resize:vertical}
.wb-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}.wb-chip{border:1px dashed rgba(255,255,255,.22);background:transparent;color:inherit;border-radius:999px;padding:6px 12px;font-size:13px}
.wb-mic{width:36px;height:36px;border-radius:50%;border:1px solid var(--gl);background:var(--g);color:inherit}.wb-sort{margin-left:auto;background:linear-gradient(90deg,#ff7a1a,#ff9a3d)!important;color:#1a0b02!important;border:0!important;box-shadow:0 0 18px rgba(255,122,26,.45)}
.wb-nav{display:flex;gap:6px}.wb-nav button{min-width:36px;height:32px;border-radius:10px;border:1px solid var(--gl);background:var(--g);color:inherit;font-weight:700}
.wb-add{display:flex;gap:8px;margin-bottom:6px}.wb-add input{flex:1;min-width:0;background:rgba(0,0,0,.35);border:1px solid var(--gl);border-radius:12px;color:inherit;padding:10px 12px;font-size:15px}
.wb-tip{font-size:12px;opacity:.55;margin:4px 0 10px}
.wb .wb-scroll{display:block!important;width:100%;overflow-x:auto;scroll-padding-left:40px;overscroll-behavior-x:contain;scroll-snap-type:x proximity;border-radius:14px;border:1px solid var(--gl);background:rgba(0,0,0,.25)}
.wb .wb-wk{display:flex!important;min-width:max-content;grid-template-columns:none}.wb .wb-gut{display:block!important;flex:0 0 40px;position:sticky;left:0;z-index:3;width:40px;background:#120d0a;border-right:1px solid var(--gl)}.wb-gut span{position:absolute;right:6px;font-size:10px;opacity:.5}
.wb .wb-day{display:block!important;flex:0 0 120px;width:120px;scroll-snap-align:start;border-right:1px solid rgba(255,255,255,.05)}.wb-dh{height:46px;display:flex;flex-direction:column;align-items:center;justify-content:center;border-bottom:1px solid var(--gl);position:sticky;top:0}
.wb-dh small{font-size:10px;letter-spacing:.12em;opacity:.55}.wb-dh b{font-size:20px}.wb-dh.today b,.wb-dh.today small{color:var(--o);opacity:1}
.wb .wb-col{position:relative;display:block!important;width:100%}.wb-col.today{background:linear-gradient(180deg,rgba(255,122,26,.06),transparent 60%)}.wb-col.over{background:rgba(255,122,26,.12)}
.wb-hl{position:absolute;left:0;right:0;border-top:1px solid rgba(255,255,255,.05)}.wb-now{position:absolute;left:0;right:0;border-top:2px solid var(--o);box-shadow:0 0 10px var(--o);z-index:2}.wb-now::before{content:'';position:absolute;left:-4px;top:-5px;width:8px;height:8px;border-radius:50%;background:var(--o)}
.wb-b{position:absolute;box-sizing:border-box;border-radius:10px;padding:5px 7px;overflow:hidden;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 30%,#14100d),color-mix(in srgb,var(--c) 16%,#0f0b09));border:1px solid color-mix(in srgb,var(--c) 55%,transparent);font-size:12px;line-height:1.25;cursor:pointer;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.wb-b.mv{touch-action:none;cursor:grab}.wb-b b{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wb-b small{opacity:.7}
.wb-b.done{opacity:.45}.wb-b.done b{text-decoration:line-through}.wb-b.live{box-shadow:0 0 0 1px var(--o),0 0 18px rgba(255,122,26,.55)}
.wb-b.drag{cursor:grabbing;box-shadow:0 14px 30px rgba(0,0,0,.6),0 0 24px rgba(255,122,26,.7);transform:scale(1.04);border-color:var(--o)}
.wb-tm{position:absolute;right:6px;bottom:4px;font-style:normal;font-size:11px;font-weight:800;color:var(--o2)}
.wb-undo{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:80;border:0;border-radius:999px;padding:10px 18px;font-weight:800;background:#ff7a1a;color:#1a0b02;box-shadow:0 6px 24px rgba(255,122,26,.5)}
`; document.head.appendChild(s); }

// group box, Home link, JARVIS
hubSafe(() => { const g = HubApps.get('gplan'); if (g && !g.pages.includes('board')) g.pages.unshift('board');
  GR_TREE.gplan = [{ id: 'board', n: 'Week board', ic: 'calendar', c: '#ff7a1a', k: ['board'], s: () => 'Drag-and-drop week · Sort it' }, ...(GR_TREE.gplan || []).filter((n) => n.id !== 'board')]; hubSyncApps(); });
hubSafe(() => { const i = JXI.findIndex((x) => x.id === 'nav'); JXI.splice(Math.max(0, i), 0, { id: 'board', test: (s) => /\b(week board|clear my head|brain ?dump)\b/.test(s), run: () => { go('hub', 'board'); return jx_ans('Opening your Week board.', { nav: true }); } }); });
