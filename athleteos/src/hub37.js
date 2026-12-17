// ===================== Morning pulse off · "Didn't do" on the morning routine =====================
// Pulse: no more prompts or card (Right now, Body, quick actions). Old pulse data stays saved and unused.
// Morning routine (pinned on Today): each open step gets ✕ "didn't do"; the header gets "Didn't do it" (skips every open
// step). Skips live in day-<date>.rtSkip { "<routineId>|<stepIndex>": true }; done + skipped = handled, so the card closes.
hubSafe(() => { h6PulseCard = () => ''; });
hubSafe(() => { if (typeof RC_SC !== 'undefined') delete RC_SC.pulse; });
{ const _k = h4KItems; h4KItems = function () { return _k().filter((x) => !/pulse/i.test(x.t || '')); }; }
{ const _n = nwList; nwList = function (...a) { return (_n.apply(this, a) || []).filter((x) => x.id !== 'pulse' && !(String(x.id).startsWith('rt:') && rsHandled(String(x.id).slice(3)))); }; hubSafe(() => { if (window.Ecosystem?.now) Ecosystem.now.list = nwList; }); }

function rsHandled(rid, t = todayIso()) { const r = (hubSafe(() => routines(), []) || []).find((x) => x.id === rid), D = hubSafe(() => routineState(t, rid)?.done, []) || [], S = dayDoc(t)?.rtSkip || {}; return !!r && r.steps.every((_, i) => D[i] || S[`${rid}|${i}`]); }
const rsSkips = (t = todayIso()) => dayDoc(t)?.rtSkip || {};
function rsSet(t, key, on) { const d = dayDoc(t, true); d.rtSkip = d.rtSkip || {}; if (on) d.rtSkip[key] = true; else delete d.rtSkip[key]; persist('day-' + t); }
{ const _p = rtPinHtml; rtPinHtml = function () { const h = _p(); return hubSafe(() => { const t = todayIso(), S = rsSkips(t);
  return h.split(/(?=<section class="rt-pin)/).map((sec) => { const m = sec.match(/data-rtp="m\|([^|"]+)\|/); if (!m) return sec; const rid = m[1], D = hubSafe(() => routineState(t, rid)?.done, []) || [];
    const n = (sec.match(/data-rtp="m\|/g) || []).length, done = Array.from({ length: n }, (_, i) => !!D[i]), sk = done.map((d, i) => !d && !!S[`${rid}|${i}`]), k = done.filter(Boolean).length, s = sk.filter(Boolean).length, handled = k + s === n;
    let out = sec.replace(/<li><button type="button" class="rt-ck([^"]*)" data-rtp="m\|[^|"]+\|(\d+)"([\s\S]*?)<\/button><\/li>/g, (all, cls, i, rest) => { i = Number(i); const isS = sk[i];
      return `<li class="${isS ? 'rs-skip' : ''}"><button type="button" class="rt-ck${cls}" data-rtp="m|${rid}|${i}"${rest}</button>${done[i] ? '' : `<button type="button" class="rs-x${isS ? ' on' : ''}" data-rsx="${rid}|${i}" aria-pressed="${isS}" aria-label="${isS ? 'Undo didn’t do' : 'Didn’t do'}">${isS ? 'Skipped · undo' : '✕'}</button>`}</li>`; });
    if (handled && s) out = out.replace('<section class="rt-pin', '<section class="rt-pin done').replace(/<em>[^<]*<\/em>/, `<em>✓ ${k} done · ${s} skipped</em>`).replace(/<button type="button" class="btn sm" data-act="run-routine"[^>]*>▶ Run<\/button>/, '');
    else if (s) out = out.replace(/<em>([^<]*)<\/em>/, `<em>$1 · ${s} skipped</em>`);
    if (!handled) out = out.replace(/(<div class="rt-pin-h">[\s\S]*?)(<\/div>)/, `$1<button type="button" class="btn sm ghost rs-all" data-rsx="${rid}|all">Didn’t do it</button>$2`);
    else if (s) out = out.replace(/(<div class="rt-pin-h">[\s\S]*?)(<\/div>)/, `$1<button type="button" class="btn sm ghost" data-rsx="${rid}|undo">Undo</button>$2`);
    return out; }).join(''); }, h); }; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-rsx]'); if (!b) return; e.stopPropagation(); const [rid, w] = b.dataset.rsx.split('|'), t = todayIso(), D = hubSafe(() => routineState(t, rid)?.done, []) || [], r = (hubSafe(() => routines(), []) || []).find((x) => x.id === rid), n = r?.steps?.length || 0;
  if (w === 'all') { for (let i = 0; i < n; i++) if (!D[i]) rsSet(t, `${rid}|${i}`, true); toast('Marked as not done today'); }
  else if (w === 'undo') { for (let i = 0; i < n; i++) rsSet(t, `${rid}|${i}`, false); }
  else rsSet(t, `${rid}|${w}`, !rsSkips(t)[`${rid}|${w}`]);
  refresh(); }, true);
// checking a skipped step clears its skip
document.addEventListener('click', (e) => { const b = e.target.closest('[data-rtp^="m|"]'); if (!b) return; const [, rid, i] = b.dataset.rtp.split('|'); if (rsSkips()[`${rid}|${i}`]) rsSet(todayIso(), `${rid}|${i}`, false); }, true);
