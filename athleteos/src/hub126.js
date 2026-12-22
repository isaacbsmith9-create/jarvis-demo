// ===== hub126: Week calendar page — the calendar from apps/calendar, inside the Hub.
// It reads and writes the Hub's own plan (doc aos-plan, events), so every block shows on the Week board and Today too.
// Plan / Actual / Both: Actual counts only events marked done. Nothing is pre-filled.
const WC = { weekStart: null, view: 'plan', cat: 'work', editId: null, scrolled: false, mode: 'week' };
const WC_CATS_RAW = [['work', 'School & study', 'school', '#3b82f6'], ['practice', 'Practice', 'practice', '#f97316'], ['train', 'Training', 'train', '#22c55e'], ['drive', 'Driving', 'drive', '#06b6d4'], ['food', 'Food & family meals', 'meal', '#f59e0b'], ['chore', 'Cleaning / chores', 'chore', '#a3e635'], ['church', 'Church', 'church', '#a78bfa'], ['watch', 'Watch college basketball', 'watch', '#f43f5e'], ['family', 'Family & friends', 'life', '#f0abfc'], ['free', 'Free time', 'free', '#64748b'], ['sleep', 'Sleep', 'sleep', '#4338ca'], ['personal', 'Personal', 'personal', '#94a3b8']];
// merged categories: older blocks saved as familymeal / focus still show under their new category
const WC_ALIAS = { familymeal: 'meal', focus: 'school' };
const WC_CATS = WC_CATS_RAW;
const wcCatOf = (type) => { const t = WC_ALIAS[type] || type; return WC_CATS.find((c) => c[2] === t) || WC_CATS.find((c) => c[0] === 'personal'); };
// by type first; if the type is unknown, read the title
const WC_KEYS = [[/\b(drive|driving|commute)\b/i, 'drive'], [/\b(watch|film|game film|film study)\b/i, 'watch'], [/\b(eat|lunch|dinner|breakfast|snack|meal prep)\b/i, 'food'], [/\b(practice|pre-game|game|scrimmage)\b/i, 'practice'], [/\b(lift|gym|train|workout|shoot|shooting)\b/i, 'train'], [/\b(church|service|sunday school)\b/i, 'church'], [/\b(clean|chore|laundry|dishes|vacuum)\b/i, 'chore'], [/\b(school|class|homework|study hall|test)\b/i, 'work'], [/\b(sleep|bed|wind[- ]?down)\b/i, 'sleep'], [/\b(family|dinner with|mom|dad)\b/i, 'fmeal']];
const wcCatOfEv = (ev) => { const t = WC_ALIAS[ev.type] || ev.type; const byType = WC_CATS.find((c) => c[2] === t); if (byType) return byType; const hit = WC_KEYS.find(([re]) => re.test(ev.title || '')); const k = hit ? hit[1] : null; return WC_CATS.find((c) => c[0] === k) || WC_CATS.find((c) => c[0] === 'personal'); };
const WC_H0 = 6, WC_H1 = 24, WC_PPM = 0.9;

function wcCss() { if (document.getElementById('wc-css')) return; const s = document.createElement('style'); s.id = 'wc-css'; s.textContent = `
.wc{display:grid;gap:12px;color:var(--fg)}
.wc-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.wc-top h1{margin:0;font-size:24px;font-weight:700}
.wc-top small{display:block;color:var(--muted);font-size:13px;margin-top:2px}
.wc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.wc-b{background:var(--surface);border:1px solid var(--line);border-radius:10px;padding:7px 12px;cursor:pointer;min-height:34px;color:var(--fg);font:inherit}
.wc-b.pri{background:var(--accent);border-color:var(--accent);color:#16130a;font-weight:600}
.wc-seg{display:flex;background:var(--surface);border:1px solid var(--line);border-radius:11px;padding:3px}
.wc-seg button{background:none;border:0;color:var(--muted);padding:6px 11px;border-radius:8px;cursor:pointer;font:inherit;font-weight:600;font-size:13px}
.wc-seg button.on{background:var(--surface-2);color:var(--fg)}
.wc-days{display:grid;grid-template-columns:repeat(7,minmax(84px,1fr));gap:8px;overflow-x:auto;scrollbar-width:none}
.wc-day{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 8px;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}
.wc-day.today{border-color:var(--accent)}
.wc-day .dow{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;font-weight:600}
.wc-day .dn{font-size:16px;font-weight:700}
.wc-ring{width:40px;height:40px;border-radius:50%;background:conic-gradient(var(--accent) calc(var(--p) * 1%),var(--line) 0);display:grid;place-items:center;position:relative;margin:2px 0}
.wc-ring::after{content:"";position:absolute;inset:4px;border-radius:50%;background:var(--surface)}
.wc-ring b{position:relative;z-index:1;font-size:11px;font-variant-numeric:tabular-nums}
.wc-day .sub{font-size:11px;color:var(--muted);text-align:center;line-height:1.25;min-height:28px}
.wc-leg{display:flex;gap:12px;flex-wrap:wrap;color:var(--muted);font-size:12px}
.wc-leg i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:5px;vertical-align:0}
.wc-canvas{background:var(--surface);border:1px solid var(--line);border-radius:16px;overflow:auto;max-height:70vh;-webkit-overflow-scrolling:touch}
.wc-grid{display:grid;grid-template-columns:52px repeat(7,minmax(92px,1fr));position:relative;min-width:700px}
.wc-hdr{position:sticky;top:0;z-index:3;background:var(--surface);border-bottom:1px solid var(--line);padding:8px 6px;font-size:12px;color:var(--muted);text-align:center;font-weight:600}
.wc-hdr.today{color:var(--accent)}
.wc-tl{position:absolute;left:0;width:44px;font-size:11px;color:var(--muted);text-align:right;padding-right:8px;font-variant-numeric:tabular-nums;transform:translateY(-6px)}
.wc-col{position:relative;border-left:1px solid var(--line)}
.wc-slot{position:absolute;left:0;right:0;border-top:1px solid var(--line);cursor:pointer}
.wc-slot:hover{background:rgba(127,140,170,.08)}
.wc-now{position:absolute;left:0;right:0;height:2px;background:#ff5d5d;z-index:2;pointer-events:none}
.wc-blk{position:absolute;left:4px;right:4px;border-radius:9px;padding:5px 7px;font:inherit;font-size:12px;cursor:pointer;overflow:hidden;color:#fff;border:0;text-align:left;box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);z-index:1}
.wc-blk.done{opacity:.45}.wc-blk.dim{opacity:.35}
.wc-blk b{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wc-blk span{display:block;font-size:11px;opacity:.9;font-variant-numeric:tabular-nums;white-space:nowrap}
.wc-cats{display:flex;gap:6px;flex-wrap:wrap}
.wc-cat{border:1px solid var(--line);background:transparent;border-radius:99px;padding:6px 11px;cursor:pointer;font:inherit;font-size:13px;color:var(--fg);display:inline-flex;gap:6px;align-items:center}
.wc-cat i{width:9px;height:9px;border-radius:50%;background:var(--c)}
.wc-cat.on{border-color:var(--fg);background:var(--surface-2)}
.wc-form{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:14px;display:grid;gap:10px}
.wc-form h2{margin:0;font-size:16px}
.wc-form label{display:grid;gap:4px;color:var(--muted);font-size:12px}
.wc-form input{font:inherit;color:var(--fg);background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:9px 10px;min-width:0;width:100%}
.wc-err{color:var(--muted);font-size:12px;margin:0}
.wc-p{color:var(--muted);font-size:13px;margin:0}
`; document.head.appendChild(s); }

const wcEsc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wcMin = (t) => { if (!t) return 0; const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
const wcHm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; const h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0'); return `${h % 12 || 12}:${mm} ${h < 12 ? 'AM' : 'PM'}`; };
const wcDur = (m) => { const h = Math.floor(m / 60), mm = m % 60; return (h ? h + 'h' : '') + (mm ? (h ? ' ' : '') + mm + 'm' : ''); };

// Events on a day (one-off and repeating), each with its start/end in minutes.
function wcEvents(d) {
  return (plan().events || []).filter((e) => e && typeof occursOn === 'function' && occursOn(e, d)).map((e) => {
    const st = wcMin(e.start), en = e.end ? wcMin(e.end) : st + (e.mins || 30);
    return { ev: e, st, en: en > st ? en : st + (e.mins || 30), done: !!(e.done || (e.checks && e.checks[d])) };
  }).filter((x) => x.en > x.st).sort((a, b) => a.st - b.st);
}
// Did you watch the college game on a day? Set from the top of the Hub (doc hub-film).
const filmDoc = () => doc('hub-film') || (cache['hub-film'] = { v: 1, days: {} });
const filmOn = (d) => !!(filmDoc().days || {})[d];
const filmSet = (d, on) => { const F = filmDoc(); F.days = { ...(F.days || {}), [d]: !!on }; persist('hub-film'); };
const wcPlanned = (d) => wcEvents(d).reduce((a, x) => a + (x.en - x.st), 0);
const wcDone = (d) => wcEvents(d).filter((x) => x.done).reduce((a, x) => a + (x.en - x.st), 0);
const wcVisible = (x) => WC.view === 'plan' || (WC.view === 'actual' ? x.done : true);

function wcRender(el) {
  wcCss();
  const t = todayIso();
  if (!WC.weekStart) WC.weekStart = mondayOf(t);
  if (!WC.day) WC.day = t;
  const dev = f27Device(), phone = dev === 'phone';
  const days = Array.from({ length: 7 }, (_, i) => shiftIso(WC.weekStart, i));
  const dayOnly = phone || WC.mode === 'day';
  const cols = dayOnly ? [WC.day] : days;
  const first = parseIso(days[0]), last = parseIso(days[6]);
  const dayCards = days.map((d) => {
    const pm = wcPlanned(d), dm = wcDone(d), shown = Math.round((WC.view === 'actual' ? dm : pm) / 1440 * 100);
    const label = WC.view === 'actual' ? (dm ? wcDur(dm) + ' done' : 'Nothing done') : (pm ? wcDur(pm) + ' planned' : 'Nothing planned');
    return `<button type="button" class="wc-day ${d === t ? 'today' : ''} ${d === WC.day ? 'sel' : ''}" data-wcday="${d}"><span class="dow">${parseIso(d).toLocaleDateString(undefined, { weekday: 'short' })}</span><span class="dn">${parseIso(d).getDate()}</span><div class="wc-ring" style="--p:${shown}"><b>${shown}%</b></div><span class="sub">${label}</span></button>`;
  }).join('');
  const gridH = (WC_H1 - WC_H0) * 60 * WC_PPM;
  const colW = dayOnly ? 'minmax(0,1fr)' : 'minmax(92px,1fr)';
  const hdr = cols.map((d) => `<div class="wc-hdr ${d === t ? 'today' : ''}">${parseIso(d).toLocaleDateString(undefined, { weekday: 'short' })} ${parseIso(d).getDate()}</div>`).join('');
  const labels = Array.from({ length: WC_H1 - WC_H0 }, (_, i) => { const h = WC_H0 + i; return `<div class="wc-tl" style="top:${i * 60 * WC_PPM}px">${h % 12 || 12}${h < 12 ? 'am' : 'pm'}</div>`; }).join('');
  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const colsHtml = cols.map((d) => {
    const slots = Array.from({ length: WC_H1 - WC_H0 }, (_, i) => { const m = (WC_H0 + i) * 60; return `<div class="wc-slot" data-date="${d}" data-min="${m}" style="top:${(m - WC_H0 * 60) * WC_PPM}px;height:${60 * WC_PPM}px"></div>`; }).join('');
    const bl = wcEvents(d).filter(wcVisible).map((x) => { const c = wcCatOfEv(x.ev), cls = WC.view === 'both' ? (x.done ? 'done' : 'dim') : '';
      return `<button class="wc-blk ${cls}" data-id="${wcEvId(x.ev)}" data-date="${d}" style="top:${(x.st - WC_H0 * 60) * WC_PPM}px;height:${Math.max(22, (x.en - x.st) * WC_PPM)}px;background:${c[3]}"><b>${wcEsc(x.ev.title || 'Untitled')}</b><span>${wcHm(x.st)} – ${wcHm(x.en)}</span></button>`; }).join('');
    const now = d === t && nowM >= WC_H0 * 60 && nowM < WC_H1 * 60 ? `<div class="wc-now" style="top:${(nowM - WC_H0 * 60) * WC_PPM}px"></div>` : '';
    return `<div class="wc-col" data-date="${d}" style="height:${gridH}px">${slots}${bl}${now}</div>`;
  }).join('');
  // where the time goes: planned minutes per category for the selected day
  const byCat = {};
  for (const x of wcEvents(WC.day)) { const k = wcCatOfEv(x.ev)[0]; byCat[k] = (byCat[k] || 0) + (x.en - x.st); }
  const tot = Object.values(byCat).reduce((a, b) => a + b, 0);
  const filmRow = `<div class="wc-row2"><i style="background:#f43f5e"></i><b>Watched college basketball</b><span>${filmOn(WC.day) ? 'Yes' : 'No'}</span><span></span></div>`;
  const breakdown = tot ? `<div class="wc-bar" role="img" aria-label="Time by category">${WC_CATS.filter(([k]) => byCat[k]).map(([k, , , c]) => `<i style="width:${(byCat[k] / 1440 * 100).toFixed(2)}%;background:${c}"></i>`).join('')}</div>
      <div class="wc-brk">${filmRow}${WC_CATS.filter(([k]) => byCat[k]).map(([k, n, , c]) => `<div class="wc-row2"><i style="background:${c}"></i><b>${n}</b><span>${wcDur(byCat[k])}</span><span>${Math.round(byCat[k] / 1440 * 100)}%</span></div>`).join('')}<div class="wc-row2 mute"><i style="background:transparent;border:1px solid var(--line)"></i><b>Not planned</b><span>${wcDur(1440 - tot)}</span><span>${Math.round((1440 - tot) / 1440 * 100)}%</span></div></div>`
    : `<div class="wc-brk">${filmRow}</div><p class="wc-p">Nothing planned on this day. Drag or tap the calendar to add blocks.</p>`;
  el.innerHTML = `<div class="wc ${phone ? 'wc-phone' : 'wc-desk'}">
    <header class="wc-top"><div><h1>Week calendar</h1><small>${first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</small></div>
      <div class="wc-row"><button class="wc-b" data-wcw="-1" aria-label="Previous week">‹</button><button class="wc-b" data-wcw="1" aria-label="Next week">›</button><button class="wc-b" data-wcw="0">This week</button>
      <div class="wc-seg">${[['day', 'Today'], ['week', 'Week']].map(([v, n]) => `<button data-wcm="${v}" class="${WC.mode === v ? 'on' : ''}">${n}</button>`).join('')}</div><div class="wc-seg">${['plan', 'actual', 'both'].map((v) => `<button data-wcv="${v}" class="${WC.view === v ? 'on' : ''}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div></div></header>
    <section class="wc-days">${dayCards}</section>
    <div class="wc-leg">${WC_CATS.map(([k, n, , c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')}</div>
    <section class="wc-canvas" style="--cols:${cols.length}"><div class="wc-grid" style="grid-template-columns:52px repeat(${cols.length},${colW})"><div class="wc-hdr">&nbsp;</div>${hdr}<div style="position:relative;height:${gridH}px">${labels}</div>${colsHtml}</div></section>
    <section class="wc-sum" aria-label="Where the time goes"><h2>Where the time goes · ${parseIso(WC.day).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</h2>${breakdown}</section>
    <p class="wc-p">Tap a slot to add a block. Drag a block to move it. Drag its top or bottom edge to change its start or length.</p>
    <div id="wc-sheet"></div>
  </div>`;
  // on a phone, the calendar uses the whole screen: the Home panel above it is hidden while this page is open
  document.body.classList.toggle('wc-full', phone);
  wcBind(el);
  const can = el.querySelector('.wc-canvas');
  if (can && !WC.scrolled) { can.scrollTop = Math.max(0, (new Date().getHours() - WC_H0 - 1) * 60 * WC_PPM); WC.scrolled = true; }
}

// Stable id for an event (the Hub gives every event one; repeating events keep their id)
const wcEvId = (e) => String(e.id || '');

function wcSheet(el, opts) {
  const sheet = el.querySelector('#wc-sheet'); const b = opts.id ? (plan().events || []).find((x) => x.id === opts.id) : null;
  const date = b ? b.date : opts.date, st = b ? wcMin(b.start) : (opts.start ?? 540), en = b ? wcMin(b.end) || st + (b.mins || 60) : st + 60;
  const hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  WC.cat = b ? wcCatOf(b.type)[0] : WC.cat;
  sheet.innerHTML = `<form class="wc-form" id="wc-f"><h2>${b ? 'Edit block' : 'New block'}</h2>
    <label>Title<input name="title" maxlength="60" required value="${b ? wcEsc(b.title || '') : ''}" placeholder="e.g. Practice"></label>
    <div class="wc-cats">${WC_CATS.map(([k, n, , c]) => `<button type="button" class="wc-cat ${WC.cat === k ? 'on' : ''}" data-wcc="${k}" style="--c:${c}"><i></i>${n}</button>`).join('')}</div>
    <label>Date<input type="date" name="date" required value="${date}"></label>
    <label>Start<input type="time" name="start" required value="${hhmm(st)}"></label>
    <label>End<input type="time" name="end" required value="${hhmm(en)}"></label>
    <label style="display:flex;gap:8px;align-items:center;color:var(--fg)"><input type="checkbox" name="done" ${b && b.done ? 'checked' : ''} style="width:auto"> Done (counts in Actual)</label>
    <p class="wc-err" id="wc-err"></p>
    <div class="wc-row" style="justify-content:flex-end">${b ? '<button type="button" class="wc-b" id="wc-del">Delete</button>' : ''}<button type="button" class="wc-b" id="wc-cancel">Cancel</button><button type="submit" class="wc-b pri">Save</button></div></form>`;
  const f = sheet.querySelector('#wc-f');
  sheet.querySelectorAll('[data-wcc]').forEach((c) => c.onclick = () => { WC.cat = c.dataset.wcc; sheet.querySelectorAll('[data-wcc]').forEach((x) => x.classList.toggle('on', x === c)); });
  sheet.querySelector('#wc-cancel').onclick = () => { sheet.innerHTML = ''; };
  const del = sheet.querySelector('#wc-del');
  if (del) del.onclick = () => { const P = plan(); P.events = (P.events || []).filter((x) => x.id !== opts.id); persist('aos-plan'); sheet.innerHTML = ''; wcRender(el); };
  f.onsubmit = (e) => {
    e.preventDefault();
    const s = wcMin(f.start.value), n = wcMin(f.end.value), err = sheet.querySelector('#wc-err');
    if (!f.title.value.trim()) return;
    if (!(n > s)) { err.textContent = 'End must be after start.'; return; }
    const type = WC_CATS.find((c) => c[0] === WC.cat)?.[2] || 'personal';
    const P = plan(); P.events = P.events || [];
    const rec = { date: f.date.value, start: f.start.value, end: f.end.value, mins: n - s, title: f.title.value.trim().slice(0, 60), type, notes: '', done: f.done.checked };
    if (opts.id) { const x = P.events.find((y) => y.id === opts.id); if (x) Object.assign(x, rec); }
    else P.events.push({ id: uid('e'), remind: null, ...rec });
    persist('aos-plan'); sheet.innerHTML = ''; wcRender(el);
  };
}

function wcBind(el) {
  el.querySelectorAll('[data-wcday]').forEach((b) => b.onclick = () => { WC.day = b.dataset.wcday; wcRender(el); });
  el.querySelectorAll('[data-wcw]').forEach((b) => b.onclick = () => { WC.weekStart = b.dataset.wcw === '0' ? mondayOf(todayIso()) : shiftIso(WC.weekStart, +b.dataset.wcw * 7); WC.scrolled = false; wcRender(el); });
  el.querySelectorAll('[data-wcv]').forEach((b) => b.onclick = () => { WC.view = b.dataset.wcv; wcRender(el); });
  el.querySelectorAll('[data-wcm]').forEach((b) => b.onclick = () => { WC.mode = b.dataset.wcm; if (WC.mode === 'day') WC.day = todayIso(); wcRender(el); });
  const g = el.querySelector('.wc-grid');
  g.onclick = (e) => {
    const blk = e.target.closest('.wc-blk'); if (blk) { wcSheet(el, { id: blk.dataset.id }); return; }
    const slot = e.target.closest('.wc-slot'); if (slot) wcSheet(el, { date: slot.dataset.date, start: +slot.dataset.min });
  };
}

HUB.wcal = (el) => wcRender(el);
SUBS.hub.push(['wcal', 'Week calendar']);
H3_I.wcal = APIC.calendar || APIC.today;
{ const g = H3_GROUPS.find((x) => x[0] === 'Overview'); if (g && !g[1].includes('wcal')) g[1].splice(g[1].indexOf('calendar') + 1 || g[1].length, 0, 'wcal'); }

// Reason line style for the sub-app tiles (hub85).
{ const st = document.createElement('style'); st.id = 'gt-why-css'; st.textContent = '.gt-why{display:block;font-style:normal;font-size:12px;line-height:1.35;color:var(--muted);margin:2px 0 4px}'; if (!document.getElementById('gt-why-css')) document.head.appendChild(st); }
// Calendar styles for the phone (fits the screen) and the breakdown.
{ const st = document.createElement('style'); st.id = 'wc-fit-css'; st.textContent = `
.wc-day{cursor:pointer;font:inherit;color:inherit}
.wc-day.sel{border-color:var(--fg)}
.wc-phone .wc-days{grid-template-columns:repeat(7,minmax(54px,1fr))}
.wc-phone .wc-day{padding:6px 4px}.wc-phone .wc-ring{width:30px;height:30px}.wc-phone .wc-ring b{font-size:9px}.wc-phone .wc-day .sub{display:none}
.wc-phone .wc-canvas{max-height:calc(100dvh - 430px);min-height:260px}
.wc-phone .wc-grid{min-width:0}
.wc-phone .wc-blk{left:4px;right:4px}
.wc-bar{display:flex;height:12px;border-radius:99px;overflow:hidden;background:var(--line);margin:6px 0 10px}
.wc-bar i{display:block;height:100%}
.wc-brk{display:grid;gap:6px}
.wc-row2{display:grid;grid-template-columns:12px 1fr auto 44px;gap:8px;align-items:center;font-size:13px}
.wc-row2 i{width:10px;height:10px;border-radius:50%}
.wc-row2 span{color:var(--muted);font-variant-numeric:tabular-nums;text-align:right}
.wc-row2.mute{color:var(--muted)}
.wc-sum{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:12px}
.wc-sum h2{margin:0;font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.wc-blk{touch-action:none;user-select:none}
`; if (!document.getElementById('wc-fit-css')) document.head.appendChild(st); }

// full-screen calendar on a phone: remove the full-screen state when another page opens
setInterval(() => { if (document.body.classList.contains('wc-full') && !document.querySelector('.wc-phone')) document.body.classList.remove('wc-full'); }, 400);
{ const st = document.createElement('style'); st.id = 'wc-full-css'; st.textContent = `
body.wc-full #view-hub > :not(#vbody){display:none!important}
body.wc-full #vbody{padding-top:4px!important}
body.wc-full .h3 .nv-panel,body.wc-full .h3 .h3-top,body.wc-full .h3 .topbar header,body.wc-full .h3 header.hub-head{display:none!important}
body.wc-full #vbody > *:not(.wc){display:none!important}
body.wc-full #vbody .ap-h,body.wc-full #vbody .ap-bar,body.wc-full #vbody .hub-head,body.wc-full #vbody .subnav{display:none!important}
body.wc-full #vbody .view{padding-top:0!important}
.wc-phone .wc-top h1{display:none}
.wc-phone .wc-top{margin:0}
.wc-phone .wc-top small{font-size:12px}
.wc-phone .wc-days{gap:6px}
.wc-phone .wc-day{padding:4px 2px;gap:1px}
.wc-phone .wc-day .dn{font-size:14px}
.wc-phone .wc-day .wc-ring{display:none}
.wc-phone .wc-day .sub{display:none}
.wc-phone .wc-leg{display:none}
.wc-phone .wc-sum{display:none}
.wc-phone .wc-p{display:none}
.wc-phone .wc-canvas{max-height:calc(100dvh - 250px);min-height:300px}
`; if (!document.getElementById('wc-full-css')) document.head.appendChild(st); }
