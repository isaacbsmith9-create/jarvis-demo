// ===================== Post-practice check-in + Night shutdown =====================
// 2. When a practice / game / lift on your calendar ends (within 4 h), "Right now" asks how it went: a 1–10 rating,
//    shots made (optional) and a note. Saved on that day's record: day-<date>.post[eventKey] = { title, rating, makes, note, at }.
// 3. From wind-down (Gameplan bed − wind-down, default 9:30 PM) a "Night shutdown" prompt opens a 60-second recap:
//    what got done, move unfinished work to tomorrow, pick tomorrow's Top 3 (Gameplan's Top 3 field), lights-out time.
//    Saved to "hub-shutdown" { date, at, text } so the 10:41 PM phone message can use the same summary.
const NS_TRAIN = /practice|game|lift|scrimmage|shooting|conditioning|workout|skill/i;
function nsPostDue() {
  const t = todayIso(), n = nowM(), D = dayDoc(t) || {};
  return (hubSafe(() => dpItems(t), []) || []).filter((x) => x.kind === 'cal' && NS_TRAIN.test(`${x.type} ${x.title}`) && x.end <= n && x.end > n - 240 && !D.post?.[x.key]).sort((a, b) => b.end - a.end)[0] || null;
}
function nsWind() { const R = doc('gp-core')?.routine; return R?.bed ? toMinT(R.bed) - (Number(R.wind) || 45) : 21 * 60 + 30; }
// add both prompts to the "Right now" list
{ const _l = nwList; nwList = function () { const L = _l(), t = todayIso(), n = nowM(), C = nwCfg();
  if (C.on.post !== false) { const e = nsPostDue(); if (e && !nwDone('post:' + e.key)) L.unshift({ id: 'post:' + e.key, c: '#ff7a1a', ic: /game/i.test(e.type) ? '🏀' : '💪', t: `How was ${e.title.replace(/^JV \+ sit varsity:\s*/i, '')}?`, s: `Ended ${tdClock(e.end)}. Rate it while it’s fresh.`, kind: 'post', ev: e }); }
  if (C.on.shutdown !== false && (n >= nsWind() || n < 120) && !nwDoc().shut?.[t] && !nwDone('shutdown')) L.unshift({ id: 'shutdown', c: '#6366f1', ic: '🌙', t: 'Night shutdown', s: '60 seconds: what got done, move the rest, pick tomorrow’s Top 3.', a: [['Start', 'ns:open'], ['Not tonight', 'skip']] });
  return L; }; }
let nsRate = {};
{ const _c = nwCard; nwCard = function (full) { let h = _c(full); if (!h) return h; const L = nwList(), P = L.find((x) => x.kind === 'post'); if (P) { const r = nsRate[P.ev.key];
  const body = `<div class="ns-rate">${[[2, '😫'], [4, '😕'], [6, '😐'], [8, '🙂'], [10, '🔥']].map(([v, e]) => `<button type="button" class="${r === v ? 'on' : ''}" data-nw="ns:r:${v}" data-k="${esc(P.ev.key)}">${e}<small>${v}</small></button>`).join('')}</div>
    <div class="ns-row"><input type="number" min="0" id="ns-makes" placeholder="Shots made (optional)"><input id="ns-note" placeholder="One thing to remember"></div><div class="nw-acts"><button type="button" class="nw-b" data-nw="ns:save" data-k="${esc(P.ev.key)}"${r ? '' : ' disabled'}>Save</button><button type="button" class="nw-b ghost" data-nw="skip" data-id="${esc(P.id)}">Skip</button></div>`;
  h = h.replace(`<b>${esc(P.t)}</b><small>${esc(P.s)}</small><div class="nw-acts"></div>`, `<b>${esc(P.t)}</b><small>${esc(P.s)}</small>${body}`); } return h; }; }
function nsSheet() {
  const t = todayIso(), tm = shiftIso(t, 1), DT = (tkCore().tasks || []).filter((x) => x.done && x.doneAt && isoDate(new Date(x.doneAt)) === t), BL = hubSafe(() => dpItems(t), []) || [], bd = BL.filter((x) => x.done).length;
  const left = tkAll().filter((x) => !x.done && x.src !== 'sl' && x.due && x.due <= t), openB = BL.filter((x) => x.kind === 'gp' && !x.fixed && !x.done && x.end <= nowM() + 60);
  const top = (tkCore().tasks || []).filter((x) => !x.done && x.top === tm), cands = (hubSafe(() => dpCands(tm), []) || []).filter((x) => x.src !== 'sl' && !top.some((y) => 'gp:' + y.id === x.key)).slice(0, 6), first = (hubSafe(() => dpItems(tm), []) || [])[0], bed = doc('gp-core')?.routine?.bed || '22:30';
  openSheet('🌙 Night shutdown', `<div class="ns">
    <section><h4>✅ Done today</h4><p>${DT.length ? DT.slice(0, 6).map((x) => esc(x.title)).join(' · ') : 'No tasks checked off'}${bd ? ` · ${bd} time block${bd > 1 ? 's' : ''} done` : ''}</p></section>
    <section><h4>➡️ Unfinished</h4>${left.length || openB.length ? `<p>${[...left.map((x) => x.title), ...openB.map((x) => x.title)].slice(0, 6).map(esc).join(' · ')}</p><button type="button" class="btn sm" data-nw="ns:move">Move all to tomorrow</button>` : '<p>Nothing left over 🎉</p>'}</section>
    <section><h4>🎯 Tomorrow’s Top 3</h4><div class="ns-top">${top.map((x) => `<span class="ns-chip on">${esc(x.title)}</span>`).join('')}${top.length < 3 ? cands.map((x) => `<button type="button" class="ns-chip" data-nw="ns:top" data-key="${esc(x.key)}">＋ ${esc(x.title)}</button>`).join('') : ''}</div>${!top.length && !cands.length ? '<p class="small muted">No open tasks due soon. Add one in Tasks.</p>' : ''}</section>
    <section><h4>🗓 Tomorrow starts</h4><p>${first ? `${tdClock(first.st)} ${esc(first.title)}` : 'Nothing planned yet'} · lights out ${fmtClock(bed)}</p></section>
    <button type="button" class="btn primary" data-nw="ns:done" style="width:100%">Done for the day</button></div>`);
}
function nsText() { const t = todayIso(), tm = shiftIso(t, 1), DT = (tkCore().tasks || []).filter((x) => x.done && x.doneAt && isoDate(new Date(x.doneAt)) === t).length, top = (tkCore().tasks || []).filter((x) => !x.done && x.top === tm).map((x) => x.title), bed = doc('gp-core')?.routine?.bed || '22:30';
  return [`🌙 Shutdown ${fmtDL(t)}`, `✅ ${DT} task${DT === 1 ? '' : 's'} done today`, top.length ? `🎯 Tomorrow: ${top.join(' · ')}` : '🎯 No Top 3 for tomorrow yet', `😴 Lights out ${fmtClock(bed)}`].join('\n'); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-nw^="ns:"]'); if (!b) return; e.stopImmediatePropagation(); const k = b.dataset.nw.slice(3), t = todayIso(), tm = shiftIso(t, 1);
  if (k.startsWith('r:')) { nsRate[b.dataset.k] = Number(k.slice(2)); const keep = [document.getElementById('ns-makes')?.value, document.getElementById('ns-note')?.value]; hubSafe(() => nwMount()); const m = document.getElementById('ns-makes'), n = document.getElementById('ns-note'); if (m) m.value = keep[0] || ''; if (n) n.value = keep[1] || ''; return; }
  if (k === 'save') { const key = b.dataset.k, ev = nsPostDue(), d = dayDoc(t, true), mk = Number(document.getElementById('ns-makes')?.value); d.post = { ...(d.post || {}), [key]: { title: ev?.title || '', type: ev?.type || '', rating: nsRate[key], makes: mk > 0 ? mk : null, note: (document.getElementById('ns-note')?.value || '').trim(), at: Date.now() } }; persist('day-' + t); toast('Saved to today’s training log'); return refresh(); }
  if (k === 'open') { const go2 = () => { const c = document.querySelector('.r3-night'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'start' }); c.classList.add('ns-flash'); setTimeout(() => c.classList.remove('ns-flash'), 1600); } else nsSheet(); }; if (h3Active() !== 'today') { go('hub', 'today'); return setTimeout(go2, 250); } return go2(); }
  if (k === 'move') { let n = 0; for (const x of tkCore().tasks || []) if (!x.done && x.due && x.due <= t) { x.due = tm; n++; } const bk = 'gp-d-' + t, D = doc(bk); if (D) { const ids = new Set((hubSafe(() => dpItems(t), []) || []).filter((x) => x.kind === 'gp' && !x.fixed && !x.done && x.end <= nowM() + 60).map((x) => x.id)); const before = (D.blocks || []).length; D.blocks = (D.blocks || []).filter((x) => !ids.has(x.id)); n += before - D.blocks.length; persist(bk); } persist('gp-core'); toast(`${n} moved to tomorrow`); if (document.querySelector('dialog[open] .ns')) { closeSheet(); return setTimeout(nsSheet, 60); } return refresh(); }
  if (k === 'top') { const x = (tkCore().tasks || []).find((y) => 'gp:' + y.id === b.dataset.key); if (x) { x.top = tm; persist('gp-core'); } if (document.querySelector('dialog[open] .ns')) { closeSheet(); return setTimeout(nsSheet, 60); } return refresh(); }
  if (k === 'done') { const D = nwDoc(); D.shut = { [t]: Date.now() }; persist('hub-now'); cache['hub-shutdown'] = { v: 1, date: t, at: Date.now(), text: nsText() }; persist('hub-shutdown'); hubSafe(() => closeSheet()); toast('Good night 🌙'); return refresh(); }
}, true);
// settings: two more toggles
{ const _s = nwSettings; nwSettings = function () { _s(); hubSafe(() => { const C = nwCfg(), box = document.querySelector('dialog[open] .tk-form [data-nwon="evening"]')?.closest('label'); box?.insertAdjacentHTML('afterend', `<label class="j-ck"><input type="checkbox" data-nwon="post"${C.on.post !== false ? ' checked' : ''}> After practice / games: how did it go?</label><label class="j-ck"><input type="checkbox" data-nwon="shutdown"${C.on.shutdown !== false ? ' checked' : ''}> Night shutdown at wind-down</label>`); }); }; }
window.Ecosystem = { ...(window.Ecosystem || {}), now: { ...(window.Ecosystem?.now || {}), list: () => nwList() }, shutdown: { text: nsText, postDue: nsPostDue } };

// the Hub's existing Night shutdown card (round3) gets the two extra actions, so there's one shutdown, not two
{ const _n = r3NightCard; r3NightCard = function () { const h = _n(); if (!h) return h; const t = todayIso(), done = !!nwDoc().shut?.[t], late = tkAll().filter((x) => !x.done && x.src !== 'sl' && x.due && x.due <= t).length;
  return h.replace(/<\/section>\s*$/, `<div class="ns-foot">${late ? `<button type="button" class="btn sm" data-nw="ns:move">➡️ Move ${late} unfinished to tomorrow</button>` : ''}<button type="button" class="btn sm ${done ? '' : 'primary'}" data-nw="ns:done">${done ? '✓ Shutdown done · update' : '✓ Done for the day'}</button></div></section>`); }; }
