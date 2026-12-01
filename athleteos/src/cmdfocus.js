// ===================== Hub: Command Center, Round 3: Focus Mode · study time per class · "I have X minutes" =====================
// Focus Mode: a full-screen timer for one thing (from a radar row ▶, a suggestion, or Plan my work). Clock-based, so it
// survives reloads; pause / resume / stop; at the end "Finished it?" → Yes marks it done (radar ccMark) or Not yet keeps it.
// Every session is logged in doc "hub-focus" { running: {key,title,cls,mins,startAt,pausedAt,pausedMs} | null,
// log: [{date,key,title,cls,mins,at}] } (last 400). Class = the Student Lens class, or one guessed from the title.
// Study time: minutes per class over the last 7 days (Command tab card). "I have X minutes": pick 15/30/45/60 and get the
// 3 most urgent things that fit (a chunk of a bigger job counts), each with ▶ Start.
let cfPick = null, cfTick = null, cfEnd = false;
const cfDoc = () => doc('hub-focus') || (cache['hub-focus'] = { v: 1, running: null, log: [] });
const cfClsOf = (x) => x.cls || hubSafe(() => ccCls(x.title.replace(/.*\(([^)]+)\).*/, '$1'))?.name || ccCls(x.title)?.name, '') || '';
function cfLeft(R = cfDoc().running) { if (!R) return 0; const el = (R.pausedAt || Date.now()) - R.startAt - (R.pausedMs || 0); return Math.max(0, R.mins * 60000 - el); }
function cfStart(x, mins) {
  const F = cfDoc(); F.running = { key: x.key || null, title: x.title, cls: cfClsOf(x), mins: Number(mins) || 30, startAt: Date.now(), pausedAt: null, pausedMs: 0 }; cfEnd = false;
  persist('hub-focus'); hubSafe(() => navigator.wakeLock?.request('screen').catch(() => {})); cfShow();
}
function cfLog(done) {
  const F = cfDoc(), R = F.running; if (!R) return;
  const mins = Math.round((R.mins * 60000 - cfLeft(R)) / 60000);
  if (mins >= 1) F.log = [...(F.log || []), { date: todayIso(), key: R.key, title: R.title, cls: R.cls, mins, at: Date.now() }].slice(-400);
  F.running = null; persist('hub-focus'); clearInterval(cfTick); document.querySelector('.cf-ov')?.remove();
  if (done && R.key) ccMark(R.key, 'done'); else { toast(mins >= 1 ? `Logged ${mins} min of focus${R.cls ? ' · ' + R.cls : ''}` : 'Stopped'); refresh(); }
}
const cfFmt = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function cfShow() {
  const R = cfDoc().running; if (!R) return;
  let ov = document.querySelector('.cf-ov'); if (!ov) { ov = document.createElement('div'); ov.className = 'cf-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Focus mode'); document.body.appendChild(ov); }
  const draw = () => {
    const R = cfDoc().running; if (!R) return; const left = cfLeft(R), pct = 100 - (left / (R.mins * 60000)) * 100;
    if (left <= 0 && !cfEnd) { cfEnd = true; hubSafe(() => navigator.vibrate?.([200, 100, 200])); }
    ov.innerHTML = `<div class="cf-in"><p class="cf-lbl">FOCUS${R.cls ? ' · ' + esc(R.cls.toUpperCase()) : ''}</p><h2>${esc(R.title)}</h2>
      <div class="cf-ring" style="--p:${pct}"><b>${left > 0 ? cfFmt(left) : '0:00'}</b><small>${R.pausedAt ? 'Paused' : left > 0 ? `of ${R.mins} min` : 'Time’s up'}</small></div>
      ${left > 0 ? `<p class="cf-tip">Phone face down. One thing only.</p><div class="cf-btns"><button type="button" class="btn" data-cf="${R.pausedAt ? 'resume' : 'pause'}">${R.pausedAt ? '▶ Resume' : '❚❚ Pause'}</button><button type="button" class="btn" data-cf="plus">+5 min</button><button type="button" class="btn primary" data-cf="done">✓ Finished</button></div><button type="button" class="btn sm ghost cf-stop" data-cf="stop">Stop (log time)</button>`
        : `<p class="cf-tip">Finished it?</p><div class="cf-btns"><button type="button" class="btn primary" data-cf="done">Yes, done</button><button type="button" class="btn" data-cf="stop">Not yet</button><button type="button" class="btn" data-cf="plus">+10 min</button></div>`}</div>`;
  };
  draw(); clearInterval(cfTick); cfTick = setInterval(() => { if (!document.querySelector('.cf-ov')) return clearInterval(cfTick); draw(); }, 1000);
}
// ---------- study time per class ----------
function cfStudy(days = 7) {
  const from = shiftIso(todayIso(), -(days - 1)), by = {};
  for (const l of cfDoc().log || []) if (l.date >= from) { const k = l.cls || 'Other'; by[k] = (by[k] || 0) + l.mins; }
  return Object.entries(by).sort((a, b) => b[1] - a[1]);
}
function cfStudyHtml() {
  const L = cfStudy(), tot = L.reduce((s, x) => s + x[1], 0), max = Math.max(1, ...L.map((x) => x[1]));
  const today = (cfDoc().log || []).filter((l) => l.date === todayIso()).reduce((s, l) => s + l.mins, 0);
  return `<section class="card cf-study"><div class="row" style="justify-content:space-between"><h3>📚 Study time</h3><span class="tag">${fmtDur(tot)} this week</span></div>
    ${L.length ? `<p class="small muted" style="margin:2px 0 8px">Focus sessions, last 7 days · ${today ? fmtDur(today) + ' today' : 'none yet today'}</p><ul class="cf-bars">${L.map(([c, m]) => `<li><span>${esc(c)}</span><i style="--w:${(m / max) * 100}%"></i><b>${fmtDur(m)}</b></li>`).join('')}</ul>`
      : '<p class="small muted" style="margin:2px 0 0">Start a focus session (▶ on any deadline) and your time per class shows up here.</p>'}</section>`;
}
// ---------- I have X minutes ----------
function cfSuggest(mins) {
  const rank = { overdue: 0, today: 1, soon: 2, week: 3, later: 4 }, out = [];
  for (const x of ccRadar().sort((a, b) => rank[a.bucket] - rank[b.bucket] || a.due.localeCompare(b.due) || (b.late === 'none') - (a.late === 'none'))) {
    const est = Number(x.est) || 30; out.push({ ...x, mins: Math.min(mins, est), part: est > mins });
    if (out.length === 3) break;
  }
  if (out.length < 3) {
    const H = hubSafe(() => doc('hub-habits')?.list || [], []), done = (h) => hubSafe(() => hbDone(h, todayIso()), false);
    for (const h of H) { if (out.length >= 3) break; if (!done(h)) out.push({ key: null, title: h.name || h.title, mins, bucket: 'habit', habit: true }); }
    if (!out.length) out.push({ key: null, title: 'Get shots up (Training Center)', mins, bucket: 'habit', habit: true });
  }
  return out;
}
function cfHaveHtml() {
  const S = cfPick ? cfSuggest(cfPick) : null;
  return `<section class="card cf-have"><h3>⏱ I have…</h3><div class="hab-add" style="margin:6px 0 0">${[15, 30, 45, 60].map((m) => `<button type="button" class="chip${cfPick === m ? ' on' : ''}" data-cfhave="${m}">${m} min</button>`).join('')}</div>
    ${S ? `<ol class="cf-sug">${S.map((x, i) => `<li><div class="cc-rm"><b>${esc(x.title)}</b><small>${x.habit ? 'Habit not done yet today' : `${CC_B[x.bucket][1]}${x.cls ? ' · ' + esc(x.cls) : ''}`}${x.part ? ` · first ${x.mins} min of ~${x.est}` : ''}</small></div><button type="button" class="btn sm${i ? '' : ' primary'}" data-cfgo="${i}">▶ Start ${x.mins}</button></li>`).join('')}</ol>` : ''}</section>`;
}
// ---------- wiring ----------
{ const _row = ccRow; ccRow = (x) => _row(x).replace('<button type="button" class="btn sm" data-ccdone', `<button type="button" class="btn sm" data-cffoc="${esc(x.key)}" aria-label="Focus on ${esc(x.title)}">▶</button><button type="button" class="btn sm" data-ccdone`); }
{ const _c = HUB.command; HUB.command = (el) => { _c(el); hubSafe(() => { el.querySelector('.cc-dump')?.insertAdjacentHTML('beforebegin', cfHaveHtml()); el.insertAdjacentHTML('beforeend', cfStudyHtml()); }); }; }
document.addEventListener('click', (e) => {
  const h = e.target.closest('[data-cfhave]'); if (h) { cfPick = cfPick === +h.dataset.cfhave ? null : +h.dataset.cfhave; return refresh(); }
  const g = e.target.closest('[data-cfgo]'); if (g) { const x = cfSuggest(cfPick)[+g.dataset.cfgo]; if (x) cfStart(x, x.mins); return; }
  const f = e.target.closest('[data-cffoc]'); if (f) { const x = ccRadar().find((y) => y.key === f.dataset.cffoc); if (x) cfStart(x, Math.min(60, Number(x.est) || 30)); return; }
  const b = e.target.closest('[data-cf]'); if (!b) return; const F = cfDoc(), R = F.running; if (!R) return;
  const k = b.dataset.cf;
  if (k === 'pause') { R.pausedAt = Date.now(); persist('hub-focus'); cfShow(); }
  else if (k === 'resume') { R.pausedMs = (R.pausedMs || 0) + Date.now() - R.pausedAt; R.pausedAt = null; persist('hub-focus'); cfShow(); }
  else if (k === 'plus') { if (cfLeft(R) > 0) R.mins += 5; else R.mins = Math.ceil(((R.pausedAt || Date.now()) - R.startAt - (R.pausedMs || 0)) / 60000) + 10; cfEnd = false; persist('hub-focus'); cfShow(); }
  else if (k === 'done') cfLog(true);
  else if (k === 'stop') cfLog(false);
});
RC_SC.focus = ['⏱', 'I have time', () => { cfPick = cfPick || 30; go('hub', 'command'); }];
// resume a running session after reload / tab switch
setTimeout(() => hubSafe(() => { if (cfDoc().running && !document.querySelector('.cf-ov')) cfShow(); }), 1500);
window.Ecosystem = { ...(window.Ecosystem || {}), focus: { start: cfStart, suggest: cfSuggest, study: cfStudy } };
