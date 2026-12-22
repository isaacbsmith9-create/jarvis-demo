// ===================== Study Lab (page "study") — decks, smart review, games, XP =====================
// Built to stand alone later (own app, share with friends): everything lives in doc "hub-study" and only uses a few
// Hub helpers (doc/persist/askAI/toast/refresh). AP Bio Units 1–3 is a built-in deck that reads AB_CARDS / AB_Q
// directly (no copy), and its review now powers the AP Bio "Cards" tab too (one schedule, not two).
// Doc "hub-study": { decks: [{id, name, color, exam, cards:[{id,f,b,t}], qs:[{id,q,o,a,why}], created}], srs: {cardId: {ease, ivl, due, reps, lapses, last}},
//   xp, days: {date: {xp, n, right}}, goal }
const slDoc = () => doc('hub-study') || (cache['hub-study'] = { v: 1, decks: [], srs: {}, xp: 0, days: {}, goal: 200 });
const SL_C = ['#3fd69b', '#22c3ee', '#8b7bff', '#f2b33d', '#ff6b8a', '#ff8a3d'];
const sl_save = () => persist('hub-study');
let sl = { deck: null, ses: null, make: null, busy: false };
// built-in deck (virtual)
const SL_AB = () => ({ id: 'apbio', name: 'AP Bio · Units 1–3', color: '#3fd69b', exam: typeof AB_EXAM === 'string' ? AB_EXAM : null, builtin: true,
  cards: AB_CARDS.map(([t, f, b], i) => ({ id: 'ab-c-' + i, f, b, t })), qs: AB_Q.map(([t, q, o, a, why], i) => ({ id: 'ab-q-' + i, q, o, a, why, t })) });
const sl_decks = () => [SL_AB(), ...(slDoc().decks || [])];
const sl_get = (id) => sl_decks().find((d) => d.id === id);

// ---------- scheduler: Again / Hard / Good / Easy (SM-2 style, minutes) + exam cap ----------
function sl_state(id) { return slDoc().srs[id] || null; }
function sl_isDue(id, now = Date.now()) { const s = sl_state(id); return !s || s.due <= now; }
function sl_rate(D, card, g) { const S = slDoc(), s = { ease: 2.5, ivl: 0, reps: 0, lapses: 0, ...(S.srs[card.id] || {}) }, now = Date.now();
  if (g === 1) { s.reps = 0; s.lapses++; s.ivl = 1; s.ease = Math.max(1.3, s.ease - 0.2); }
  else if (g === 2) { s.ivl = s.reps ? Math.max(6, Math.round(s.ivl * 1.2)) : 6; s.ease = Math.max(1.3, s.ease - 0.15); }
  else if (g === 3) { s.ivl = s.reps === 0 ? 10 : s.reps === 1 ? 1440 : Math.round(s.ivl * s.ease); s.reps++; }
  else { s.ivl = s.reps === 0 ? 4 * 1440 : Math.round(Math.max(s.ivl, 1440) * s.ease * 1.3); s.ease += 0.15; s.reps++; }
  let due = now + s.ivl * 60e3;
  if (D.exam && todayIso() < D.exam && g >= 3) { const cap = new Date(D.exam + 'T07:00:00').getTime(); if (due > cap) due = Math.max(now + 60 * 60e3, cap); } // everything comes back once on exam morning
  s.due = due; s.last = now; S.srs[card.id] = s; return s; }
const sl_ivlTxt = (m) => (m < 60 ? `${m}m` : m < 1440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`);
function sl_preview(card, g) { const s = { ease: 2.5, ivl: 0, reps: 0, ...(sl_state(card.id) || {}) }; return g === 1 ? 1 : g === 2 ? (s.reps ? Math.max(6, Math.round(s.ivl * 1.2)) : 6) : g === 3 ? (s.reps === 0 ? 10 : s.reps === 1 ? 1440 : Math.round(s.ivl * s.ease)) : (s.reps === 0 ? 4 * 1440 : Math.round(Math.max(s.ivl, 1440) * s.ease * 1.3)); }
const sl_dueCards = (D) => D.cards.filter((c) => sl_isDue(c.id)).sort((a, b) => (sl_state(a.id) ? 0 : 1) - (sl_state(b.id) ? 0 : 1) || (sl_state(a.id)?.due || 0) - (sl_state(b.id)?.due || 0));
const sl_mastery = (D) => { if (!D.cards.length) return 0; return Math.round(D.cards.filter((c) => (sl_state(c.id)?.reps || 0) >= 2 && (sl_state(c.id)?.lapses || 0) < 3).length / D.cards.length * 100); };

// ---------- XP, levels, streak ----------
function sl_xp(n, right) { const S = slDoc(), d = todayIso(); S.xp = (S.xp || 0) + n; const T = S.days[d] || { xp: 0, n: 0, right: 0 }; T.xp += n; T.n++; T.right += right ? 1 : 0; S.days[d] = T; }
const sl_level = (xp) => Math.floor(Math.sqrt((xp || 0) / 60)) + 1, sl_lvlXp = (l) => 60 * (l - 1) * (l - 1);
function sl_streak() { const S = slDoc(); let n = 0; for (let i = 0; i < 400; i++) { const d = shiftIso(todayIso(), -i); if ((S.days[d]?.xp || 0) >= 30) n++; else if (i > 0) break; } return n; }
function sl_tick(D) { if (D.id === 'apbio') return hubSafe(() => ab_tick()); hubSafe(() => { const S = slDoc(), now = Date.now(), d = todayIso(); S.sess = S.sess?.d === d ? S.sess : { d, acc: 0 }; if (S.sess.last && now - S.sess.last < 5 * 60e3) S.sess.acc += now - S.sess.last; S.sess.last = now; const mins = Math.round(S.sess.acc / 60e3); if (mins < 1) return; const T = tiDoc(); T.manual = T.manual || []; let e = T.manual.find((x) => x.id === 'tmsl' + d); if (!e) { e = { id: 'tmsl' + d, d, st: p8_hm ? p8_hm(nowM()) : '12:00', mins: 0, dom: 'school', note: 'Study Lab', src: 'study' }; T.manual.push(e); } if (e.mins !== mins) { e.mins = mins; persist('hub-time'); } }); }
// AP Bio deck answers also feed AP Bio mastery + mistake tracking
function sl_abHook(D, item, ok, pick) { if (D.id !== 'apbio' || !item.t) return; hubSafe(() => { const A = abDoc(); A.att[item.t] = [...(A.att[item.t] || []), ok ? 1 : 0].slice(-20);
  if (item.id.startsWith('ab-c-')) { const i = +item.id.slice(5), K = ab_k(), c = K.cmiss[i] || { n: 0, ok: 0 }; ok ? c.ok++ : c.n++; K.cmiss[i] = c; }
  if (item.id.startsWith('ab-q-') && pick != null) { const i = +item.id.slice(5), K = ab_k(); if (ok) K.miss.forEach((m) => { if (m.i === i && !m.fixed) m.fixed = Date.now(); }); else K.miss = [...K.miss.filter((m) => !(m.i === i && !m.fixed)), { i, pick, at: Date.now() }].slice(-80); }
  ab_save(); }); }

// ---------- answer checking for "Type it" ----------
const sl_norm = (s) => String(s || '').toLowerCase().replace(/[₀-₉]/g, (c) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c))).replace(/[^a-z0-9+\-−= ]/g, ' ').replace(/\s+/g, ' ').trim();
const SL_STOP = new Set('a an the of to in on and or is are be by for it its with that this as at from into than then your you'.split(' '));
function sl_match(ans, key) { const A = new Set(sl_norm(ans).split(' ').filter((w) => w && !SL_STOP.has(w))), K = sl_norm(key).split(' ').filter((w) => w && !SL_STOP.has(w)); if (!K.length) return 0;
  const hit = K.filter((w) => A.has(w) || [...A].some((a) => a.length > 3 && (a.startsWith(w.slice(0, 5)) || w.startsWith(a.slice(0, 5))))).length; return hit / K.length; }

// ---------- sessions ----------
const sl_shuffle = (L) => { const a = L.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function sl_mcFromCards(D) { return D.cards.map((c) => { const others = sl_shuffle(D.cards.filter((x) => x.id !== c.id && x.b !== c.b)).slice(0, 3).map((x) => x.b); if (others.length < 3) return null; const o = sl_shuffle([c.b, ...others]); return { id: c.id, q: c.f, o, a: o.indexOf(c.b), why: o.map((x) => (x === c.b ? 'Correct.' : 'That answer belongs to a different card.')), t: c.t }; }).filter(Boolean); }
function sl_start(id, mode) { const D = sl_get(id); if (!D) return; sl.deck = id; const pool = D.qs?.length ? D.qs : sl_mcFromCards(D);
  if (mode === 'review') { const L = sl_dueCards(D).slice(0, 40); if (!L.length) return toast('Nothing due. Try Type it or a game.'); sl.ses = { mode, list: L.map((c) => c.id), i: 0, flip: false, right: 0, combo: 0, xp: 0 }; }
  else if (mode === 'type') { const L = sl_shuffle(sl_dueCards(D).length >= 5 ? sl_dueCards(D) : D.cards).slice(0, 12); sl.ses = { mode, list: L.map((c) => c.id), i: 0, ans: null, res: null, right: 0, combo: 0, xp: 0 }; }
  else if (mode === 'speed') { if (pool.length < 4) return toast('Add at least 4 cards first'); sl.ses = { mode, pool: sl_shuffle(pool).map((q) => q.id), i: 0, end: Date.now() + 60e3, right: 0, combo: 0, best: 0, xp: 0, pick: null }; }
  else if (mode === 'match') { const L = sl_shuffle(D.cards).slice(0, 6); if (L.length < 3) return toast('Add at least 3 cards first'); sl.ses = { mode, tiles: sl_shuffle([...L.map((c) => ({ k: c.id, s: 'f', x: c.f })), ...L.map((c) => ({ k: c.id, s: 'b', x: c.b }))]), sel: null, gone: [], miss: 0, t0: Date.now(), xp: 0, wrong: null }; }
  else if (mode === 'quiz') { const L = sl_shuffle(pool).slice(0, 10); sl.ses = { mode, list: L.map((q) => q.id), i: 0, pick: null, right: 0, combo: 0, xp: 0 }; }
  sl_tick(D); refresh(); window.scrollTo?.(0, 0); }
const sl_item = (D, id) => D.cards.find((c) => c.id === id) || D.qs?.find((q) => q.id === id) || sl_mcFromCards(D).find((q) => q.id === id);
function sl_comboMul(c) { return c >= 10 ? 3 : c >= 5 ? 2 : 1; }
function sl_sessionHtml() { const D = sl_get(sl.deck), S = sl.ses; if (!D || !S) return '';
  const top = (lbl, i, n) => `<div class="sl-sh"><button type="button" class="linkish tiny" data-sl="end">✕ End</button><b>${esc(lbl)}</b><span>${n ? `${Math.min(i + 1, n)} / ${n}` : ''}${S.combo >= 3 ? ` · <em class="sl-combo">🔥 ×${sl_comboMul(S.combo)} combo ${S.combo}</em>` : ''}</span></div>${n ? `<i class="sl-bar"><i style="width:${i / n * 100}%"></i></i>` : ''}`;
  const done = (title, sub) => `<section class="sl-done"><small>${esc(D.name)}</small><h2>${title}</h2><p>${sub}</p><div class="sl-xpwin">+${S.xp} XP</div><div class="ab-row" style="justify-content:center"><button type="button" class="btn primary" data-sl="again">Go again</button><button type="button" class="btn" data-sl="end">Done</button></div></section>`;
  if (S.mode === 'review') { if (S.i >= S.list.length) return done(`${S.right}/${S.list.length} remembered`, 'Missed cards come back in a minute. The rest are scheduled.'); const c = sl_item(D, S.list[S.i]), st = sl_state(c.id);
    return `${top('Review', S.i, S.list.length)}<button type="button" class="ab-fc sl-fc${S.flip ? ' flip' : ''}" data-sl="flip" style="--c:${D.color}"><div class="f"><small>${st ? 'Review' : 'New card'}${c.t && AB_T[c.t] ? ' · ' + esc(AB_T[c.t].n) : ''}</small><b>${esc(c.f)}</b></div><div class="b"><b>${esc(c.b)}</b></div></button>
      ${S.flip ? `<div class="sl-rate">${[[1, 'Again', 'r'], [2, 'Hard', 'o'], [3, 'Good', 'g'], [4, 'Easy', 'b']].map(([g, l, k]) => `<button type="button" class="${k}" data-slr="${g}"><b>${l}</b><small>${sl_ivlTxt(sl_preview(c, g))}</small></button>`).join('')}</div>` : '<p class="tiny muted" style="text-align:center">Answer in your head (or out loud), then flip.</p>'}`; }
  if (S.mode === 'type') { if (S.i >= S.list.length) return done(`${S.right}/${S.list.length} correct`, 'Typing the answer is the strongest kind of practice: it forces recall instead of recognition.'); const c = sl_item(D, S.list[S.i]);
    return `${top('Type it', S.i, S.list.length)}<section class="sl-type"><small>${c.t && AB_T[c.t] ? esc(AB_T[c.t].n) : 'Prompt'}</small><h3>${esc(c.f)}</h3>
      ${S.res == null ? `<form data-sltype><textarea name="a" rows="3" maxlength="400" placeholder="Type what you remember…" autofocus></textarea><div class="ab-row"><button type="submit" class="btn primary">Check</button><button type="button" class="btn ghost" data-sl="idk">I don’t know</button></div></form>`
        : `<div class="sl-res ${S.res}"><b>${S.res === 'ok' ? '✓ Correct' : S.res === 'close' ? '≈ Close' : '✗ Not quite'}</b>${S.ans ? `<p><small>You wrote</small>${esc(S.ans)}</p>` : ''}<p><small>Answer</small>${esc(c.b)}</p></div>
        ${S.res === 'close' ? `<div class="ab-row"><button type="button" class="btn primary" data-sl="say" data-v="1">I had it</button><button type="button" class="btn" data-sl="say" data-v="0">I missed it</button>${typeof ai !== 'undefined' && ai ? `<button type="button" class="btn ghost" data-sl="aicheck"${sl.busy ? ' disabled' : ''}>${sl.busy ? 'Checking…' : 'Ask AI'}</button>` : ''}</div>` : `<div class="ab-row"><button type="button" class="btn primary" data-sl="next">Next</button></div>`}`}</section>`; }
  if (S.mode === 'quiz' || S.mode === 'speed') { const pool = D.qs?.length ? D.qs : sl_mcFromCards(D), id = S.mode === 'speed' ? S.pool[S.i % S.pool.length] : S.list[S.i], q = pool.find((x) => x.id === id);
    if (S.mode === 'quiz' && S.i >= S.list.length) return done(`${S.right}/${S.list.length}`, S.right === S.list.length ? 'Perfect run.' : 'Misses from the AP Bio deck go to your mistake list for the tutor.');
    if (S.mode === 'speed' && Date.now() >= S.end) return done(`${S.right} correct in 60 s`, `Best combo: ${S.best}. Beat it next time.`);
    const left = S.mode === 'speed' ? Math.max(0, Math.ceil((S.end - Date.now()) / 1000)) : null;
    return `${top(S.mode === 'speed' ? `Speed round · ${left}s` : 'Quiz', S.mode === 'speed' ? 0 : S.i, S.mode === 'speed' ? 0 : S.list.length)}${S.mode === 'speed' ? `<i class="sl-bar sl-timer"><i style="width:${left / 60 * 100}%"></i></i>` : ''}
      <section class="ab-q sl-q"><h3>${esc(q.q)}</h3><div class="ab-opts">${q.o.map((x, k) => `<button type="button" class="ab-o${S.pick == null ? '' : k === q.a ? ' ok' : k === S.pick ? ' no' : ' dim'}" data-slo="${k}"${S.pick == null ? '' : ' disabled'}><i>${'ABCD'[k]}</i><span>${esc(x)}${S.pick != null && S.mode === 'quiz' ? `<small>${esc(q.why?.[k] || '')}</small>` : ''}</span></button>`).join('')}</div>
      ${S.pick != null && S.mode === 'quiz' ? '<div class="ab-row"><button type="button" class="btn primary" data-sl="next">Next</button></div>' : ''}</section>`; }
  if (S.mode === 'match') { const n = S.tiles.length / 2; if (S.gone.length >= n) { const secs = Math.round((Date.now() - S.t0) / 1000); return done(`Matched in ${secs}s`, `${S.miss} wrong tap${S.miss === 1 ? '' : 's'}.`); }
    return `${top('Match', S.gone.length, n)}<div class="sl-match">${S.tiles.map((t, i) => S.gone.includes(t.k) ? '<span class="sl-tile gone"></span>' : `<button type="button" class="sl-tile${S.sel === i ? ' on' : ''}${S.wrong?.includes(i) ? ' bad' : ''} ${t.s}" data-slm="${i}">${esc(t.x.length > 64 ? t.x.slice(0, 62) + '…' : t.x)}</button>`).join('')}</div><p class="tiny muted" style="text-align:center">Tap a term, then its match.</p>`; }
  return ''; }
function sl_next() { const S = sl.ses; S.i++; S.flip = false; S.pick = null; S.res = null; S.ans = null; refresh(); }
function sl_score(D, item, ok, pick) { const S = sl.ses; S.combo = ok ? S.combo + 1 : 0; S.best = Math.max(S.best || 0, S.combo); if (ok) S.right++; const g = ok ? 10 * sl_comboMul(S.combo) : 2; S.xp += g; sl_xp(g, ok); sl_abHook(D, item, ok, pick); sl_save(); sl_tick(D); }

// ---------- AI deck maker ----------
async function sl_make(txt, img) { sl.busy = true; refresh(); const ask = `Make a study deck from the material below for a high-school student. Use ONLY facts in the material; do not invent. Return JSON: {"name":"short deck name","cards":[{"f":"question or term (short)","b":"answer (1–2 sentences)"}],"qs":[{"q":"multiple-choice question","o":["A","B","C","D"],"a":0,"why":["why A is right/wrong","…","…","…"]}]}. 12–30 cards, 6–15 questions; plausible wrong options; one clearly correct answer; vary which letter is correct.`;
  try { let R; if (img) { R = await askAI([{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: img.type, data: img.data } }, { type: 'text', text: ask + '\nMATERIAL: the photo (read all text in it).' + (txt ? ' Extra notes: ' + txt.slice(0, 4000) : '') }] }], true); }
    else R = await askAI(ask + '\nMATERIAL:\n' + txt.slice(0, 14000), true);
    const J = R && typeof R === 'object' && !('text' in R) ? R : JSON.parse(String(R?.text || R).replace(/^[^{]*/, '').replace(/[^}]*$/, ''));
    const cards = (J.cards || []).filter((c) => c && c.f && c.b).slice(0, 60).map((c) => ({ id: uid('c'), f: String(c.f).slice(0, 200), b: String(c.b).slice(0, 400) }));
    const qs = (J.qs || []).filter((q) => q && q.q && Array.isArray(q.o) && q.o.length === 4 && q.a >= 0 && q.a < 4).slice(0, 30).map((q) => ({ id: uid('q'), q: String(q.q).slice(0, 300), o: q.o.map((x) => String(x).slice(0, 160)), a: q.a, why: (q.why || []).slice(0, 4).map((x) => String(x).slice(0, 240)) }));
    if (!cards.length) throw new Error('empty'); const S = slDoc(), d = { id: uid('dk'), name: String(J.name || 'New deck').slice(0, 60), color: SL_C[(S.decks.length + 1) % SL_C.length], cards, qs, created: Date.now(), src: img ? 'photo' : 'notes' };
    S.decks = [...S.decks, d]; sl_save(); sl.make = null; sl.deck = d.id; toast(`Deck ready: ${cards.length} cards, ${qs.length} questions`);
  } catch (e) { toast(e?.message === 'empty' ? 'Could not find enough facts. Paste more text.' : hubSafe(() => aiError(e), 'AI could not make a deck. Try pasting text.')); }
  sl.busy = false; refresh(); }
const sl_code = (D) => { try { return btoa(unescape(encodeURIComponent(JSON.stringify({ sl: 1, name: D.name, cards: D.cards.map(({ f, b }) => ({ f, b })), qs: (D.qs || []).map(({ q, o, a, why }) => ({ q, o, a, why })) })))); } catch { return ''; } };
function sl_import(code) { try { const J = JSON.parse(decodeURIComponent(escape(atob(String(code).trim())))); if (!J || J.sl !== 1 || !Array.isArray(J.cards)) throw 0; const S = slDoc();
  S.decks = [...S.decks, { id: uid('dk'), name: String(J.name || 'Shared deck').slice(0, 60), color: SL_C[(S.decks.length + 2) % SL_C.length], cards: J.cards.slice(0, 300).map((c) => ({ id: uid('c'), f: String(c.f || '').slice(0, 200), b: String(c.b || '').slice(0, 400) })).filter((c) => c.f && c.b), qs: (J.qs || []).slice(0, 200).filter((q) => Array.isArray(q.o) && q.o.length === 4).map((q) => ({ id: uid('q'), q: String(q.q).slice(0, 300), o: q.o.map(String), a: +q.a || 0, why: (q.why || []).map(String) })), created: Date.now(), src: 'shared' }]; sl_save(); toast('Deck imported'); return true; } catch { toast('That share code is not valid'); return false; } }

// ---------- pages ----------
function sl_hero() { const S = slDoc(), lv = sl_level(S.xp), a = sl_lvlXp(lv), b = sl_lvlXp(lv + 1), td = S.days[todayIso()]?.xp || 0, g = S.goal || 200, st = sl_streak(), C = 2 * Math.PI * 24;
  return `<section class="sl-hero"><div class="sl-lv"><small>Level</small><b>${lv}</b></div><div class="sl-hm"><small>Study Lab</small><h1>${td >= g ? 'Daily goal hit 🎯' : 'Train your brain like your handle'}</h1><i class="sl-bar"><i style="width:${Math.min(100, ((S.xp || 0) - a) / Math.max(1, b - a) * 100)}%"></i></i><p>${S.xp || 0} XP · ${b - (S.xp || 0)} to level ${lv + 1}${st ? ` · 🔥 ${st}-day streak` : ''}</p></div>
    <div class="sl-goal"><svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="24"/><circle class="v" cx="28" cy="28" r="24" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - Math.min(1, td / g))).toFixed(1)}"/></svg><b>${td}<small>/${g}</small></b></div></section>`; }
function sl_home() { const L = sl_decks();
  return `${sl_hero()}<div class="sl-decks">${L.map((D) => { const due = sl_dueCards(D).length, m = sl_mastery(D); return `<article class="sl-deck" style="--c:${D.color}"><button type="button" class="sl-dk" data-sl="open" data-d="${D.id}"><small>${D.builtin ? 'Built in' : D.src === 'shared' ? 'Shared with you' : 'Your deck'}${D.exam ? ` · exam ${esc(fmtD(D.exam))}` : ''}</small><b>${esc(D.name)}</b><span>${D.cards.length} cards · ${(D.qs || []).length || 'auto'} questions · ${m}% mastered</span><i class="sl-bar"><i style="width:${m}%"></i></i></button>
      <div class="sl-dka"><button type="button" class="btn sm primary" data-sl="go" data-d="${D.id}" data-m="review"${due ? '' : ' disabled'}>Review ${due}</button><button type="button" class="btn sm" data-sl="go" data-d="${D.id}" data-m="speed">⚡ Speed</button><button type="button" class="btn sm" data-sl="go" data-d="${D.id}" data-m="match">Match</button></div></article>`; }).join('')}
    <button type="button" class="sl-new" data-sl="new"><b>＋ New deck</b><small>Paste notes or snap a photo of a study guide. AI builds the cards and quiz.</small></button></div>
    <section class="card sl-imp"><h3>Got a share code from a friend?</h3><form data-slimp class="ab-in"><textarea name="c" rows="2" placeholder="Paste the share code"></textarea><button type="submit" class="btn">Import</button></form></section>`; }
function sl_deckHtml(D) { const due = sl_dueCards(D).length, m = sl_mastery(D), nw = D.cards.filter((c) => !sl_state(c.id)).length;
  return `<button type="button" class="linkish tiny" data-sl="home">‹ All decks</button><section class="sl-dh" style="--c:${D.color}"><small>${D.builtin ? 'Built-in deck' : 'Deck'}</small><h2>${esc(D.name)}</h2><p>${D.cards.length} cards · ${due} due · ${nw} new · ${m}% mastered${D.exam ? ` · every card comes back on exam morning` : ''}</p></section>
    <div class="sl-modes">${[['review', '🧠', 'Review', `${due} due · Again/Hard/Good/Easy`], ['type', '⌨️', 'Type it', 'Recall, not recognition'], ['quiz', '✅', 'Quiz', '10 questions, all explained'], ['speed', '⚡', 'Speed round', '60 s, combos multiply XP'], ['match', '🧩', 'Match', 'Pair terms with answers']].map(([k, ic, l, s]) => `<button type="button" data-sl="go" data-d="${D.id}" data-m="${k}"${k === 'review' && !due ? ' disabled' : ''}><i>${ic}</i><b>${l}</b><small>${s}</small></button>`).join('')}</div>
    ${D.builtin ? `<p class="small muted">This deck is the same one as AP Bio prep: answers here update your mastery rings and the tutor’s mistake list.</p>` : `<section class="card"><div class="ab-h"><div><small>Share</small><h3>Send this deck to a friend</h3></div><button type="button" class="btn sm" data-sl="share" data-d="${D.id}">Copy share code</button></div><p class="tiny muted">They paste it into Study Lab → Import.</p></section>`}
    <section class="card sl-list"><div class="ab-h"><div><small>Cards</small><h3>${D.cards.length}</h3></div>${D.builtin ? '' : `<button type="button" class="btn sm" data-sl="addcard" data-d="${D.id}">＋ Card</button>`}</div>
      ${D.builtin ? '' : `<form data-sladd="${D.id}" class="sl-add" hidden><input name="f" maxlength="200" placeholder="Front (question/term)"><input name="b" maxlength="400" placeholder="Back (answer)"><button type="submit" class="btn sm primary">Add</button></form>`}
      ${D.cards.slice(0, 80).map((c) => { const s = sl_state(c.id); return `<div class="sl-row"><div><b>${esc(c.f)}</b><small>${esc(c.b)}</small></div><span class="sl-st ${!s ? 'n' : s.reps >= 2 ? 'g' : 'o'}">${!s ? 'new' : s.due <= Date.now() ? 'due' : sl_ivlTxt(Math.max(1, Math.round((s.due - Date.now()) / 60e3)))}</span>${D.builtin ? '' : `<button type="button" class="sl-x" data-sl="delcard" data-d="${D.id}" data-c="${c.id}" aria-label="Delete card">✕</button>`}</div>`; }).join('')}${D.cards.length > 80 ? `<p class="tiny muted">+${D.cards.length - 80} more</p>` : ''}
      ${D.builtin ? '' : `<button type="button" class="linkish tiny sl-del" data-sl="deldeck" data-d="${D.id}">Delete this deck</button>`}</section>`; }
function sl_makeHtml() { return `<button type="button" class="linkish tiny" data-sl="home">‹ All decks</button><section class="card sl-mk"><small>New deck</small><h2>Turn anything into a deck</h2>
    <form data-slmake><textarea name="t" rows="9" maxlength="14000" placeholder="Paste notes, a study guide, vocab list, textbook section…"></textarea>
      <label class="sl-photo"><input type="file" accept="image/*" name="img"><span>📷 Or add a photo of a worksheet / notes</span></label>
      <div class="ab-row"><button type="submit" class="btn primary"${sl.busy ? ' disabled' : ''}>${sl.busy ? 'Building your deck…' : 'Build deck with AI'}</button><button type="button" class="btn" data-sl="blank">Start empty</button></div></form>
    <p class="tiny muted">AI uses only what you give it. Needs THE HUB opened inside Claude; “Start empty” works anywhere.</p></section>`; }
HUB.study = (el) => { const D = sl.deck && sl_get(sl.deck); el.innerHTML = sl.ses && D ? sl_sessionHtml() : sl.make ? sl_makeHtml() : D ? sl_deckHtml(D) : sl_home();
  if (sl.ses?.mode === 'speed' && Date.now() < sl.ses.end) { clearTimeout(sl._t); sl._t = setTimeout(() => { if (h3Active() === 'study' || h3Active() === 'apbio') refresh(); }, 1000); } };

// ---------- events ----------
document.addEventListener('click', (e) => {
  const r = e.target.closest('[data-slr]'); if (r && sl.ses) { const D = sl_get(sl.deck), c = sl_item(D, sl.ses.list[sl.ses.i]), g = +r.dataset.slr; sl_rate(D, c, g); if (g === 1) { sl.ses.list.splice(Math.min(sl.ses.list.length, sl.ses.i + 4), 0, c.id); } sl_score(D, c, g >= 2); return sl_next(); }
  const o = e.target.closest('[data-slo]'); if (o && sl.ses && sl.ses.pick == null) { const S = sl.ses, D = sl_get(sl.deck), pool = D.qs?.length ? D.qs : sl_mcFromCards(D), id = S.mode === 'speed' ? S.pool[S.i % S.pool.length] : S.list[S.i], q = pool.find((x) => x.id === id), k = +o.dataset.slo; S.pick = k; sl_score(D, q, k === q.a, k);
    if (S.mode === 'speed') { refresh(); setTimeout(() => { if (sl.ses === S) { S.i++; S.pick = null; refresh(); } }, k === q.a ? 250 : 900); return; } return refresh(); }
  const m = e.target.closest('[data-slm]'); if (m && sl.ses?.mode === 'match') { const S = sl.ses, i = +m.dataset.slm; S.wrong = null; if (S.sel == null || S.sel === i) { S.sel = S.sel === i ? null : i; return refresh(); }
    const a = S.tiles[S.sel], b = S.tiles[i], D = sl_get(sl.deck); if (a.k === b.k && a.s !== b.s) { S.gone.push(a.k); S.xp += 8; sl_xp(8, true); sl_abHook(D, D.cards.find((c) => c.id === a.k), true); } else { S.miss++; S.wrong = [S.sel, i]; sl_xp(0, false); } S.sel = null; sl_save(); sl_tick(D); return refresh(); }
  const b = e.target.closest('[data-sl]'); if (!b) return; const k = b.dataset.sl, D = b.dataset.d ? sl_get(b.dataset.d) : sl.deck && sl_get(sl.deck);
  if (k === 'open') { sl.deck = b.dataset.d; sl.ses = null; sl.make = null; if (h3Active() !== 'study') go('hub', 'study'); else refresh(); return window.scrollTo?.(0, 0); }
  if (k === 'home') { sl.deck = null; sl.ses = null; sl.make = null; return refresh(); }
  if (k === 'go') { if (h3Active() === 'apbio' && b.dataset.d === 'apbio') ab.tab = 'cards'; else if (h3Active() !== 'study') go('hub', 'study'); return sl_start(b.dataset.d, b.dataset.m); }
  if (k === 'again') return sl_start(sl.deck, sl.ses.mode);
  if (k === 'end') { sl.ses = null; clearTimeout(sl._t); return refresh(); }
  if (k === 'flip') { sl.ses.flip = !sl.ses.flip; return refresh(); }
  if (k === 'next') return sl_next();
  if (k === 'idk') { const c = sl_item(D, sl.ses.list[sl.ses.i]); sl.ses.res = 'no'; sl.ses.ans = ''; sl_rate(D, c, 1); sl_score(D, c, false); return refresh(); }
  if (k === 'say') { const c = sl_item(D, sl.ses.list[sl.ses.i]), ok = b.dataset.v === '1'; sl_rate(D, c, ok ? 3 : 1); sl_score(D, c, ok); return sl_next(); }
  if (k === 'aicheck') { const c = sl_item(D, sl.ses.list[sl.ses.i]); sl.busy = true; refresh(); return askAI(`Grade a student's recall answer. Prompt: "${c.f}". Correct answer: "${c.b}". Student wrote: "${sl.ses.ans}". Is the student's answer correct in meaning (minor wording or spelling differences are fine)? Return JSON {"correct": true|false, "why": "one short sentence"}`, true).then((R) => { const J = R && typeof R === 'object' && !('text' in R) ? R : JSON.parse(String(R?.text || R)); toast(J.why || (J.correct ? 'Counts as correct' : 'Not quite')); sl.busy = false; sl_rate(D, c, J.correct ? 3 : 1); sl_score(D, c, !!J.correct); sl_next(); }).catch((er) => { sl.busy = false; toast(hubSafe(() => aiError(er), 'AI check failed')); refresh(); }); }
  if (k === 'new') { sl.make = true; sl.deck = null; sl.ses = null; if (h3Active() !== 'study') go('hub', 'study'); else refresh(); return; }
  if (k === 'blank') { const S = slDoc(), d = { id: uid('dk'), name: 'My deck', color: SL_C[(S.decks.length + 1) % SL_C.length], cards: [], qs: [], created: Date.now() }; S.decks = [...S.decks, d]; sl_save(); sl.make = null; sl.deck = d.id; refresh(); setTimeout(() => { const f = document.querySelector('[data-sladd]'); if (f) { f.hidden = false; f.f.focus(); } }, 60); return; }
  if (k === 'addcard') { const f = document.querySelector('[data-sladd]'); if (f) { f.hidden = !f.hidden; if (!f.hidden) f.f.focus(); } return; }
  if (k === 'delcard') { D.cards = D.cards.filter((c) => c.id !== b.dataset.c); delete slDoc().srs[b.dataset.c]; sl_save(); return refresh(); }
  if (k === 'deldeck') return confirmSheet(`Delete “${D.name}” and its progress?`, 'Delete', () => { const S = slDoc(); for (const c of D.cards) delete S.srs[c.id]; S.decks = S.decks.filter((x) => x.id !== D.id); sl.deck = null; sl_save(); refresh(); });
  if (k === 'share') { const code = sl_code(D); const done = () => toast('Share code copied'); try { navigator.clipboard.writeText(code).then(done, () => openSheet('Share code', `<p class="small">Copy this and send it:</p><textarea rows="6" style="width:100%" readonly>${esc(code)}</textarea>`)); } catch { openSheet('Share code', `<textarea rows="6" style="width:100%" readonly>${esc(code)}</textarea>`); } return; }
});
document.addEventListener('submit', (e) => {
  const t = e.target.closest('[data-sltype]'); if (t && sl.ses) { e.preventDefault(); const D = sl_get(sl.deck), c = sl_item(D, sl.ses.list[sl.ses.i]), a = t.a.value.trim(); if (!a) return; const sc = sl_match(a, c.b); sl.ses.ans = a;
    if (sc >= 0.6) { sl.ses.res = 'ok'; sl_rate(D, c, 3); sl_score(D, c, true); } else if (sc >= 0.3) sl.ses.res = 'close'; else { sl.ses.res = 'no'; sl_rate(D, c, 1); sl_score(D, c, false); } return refresh(); }
  const mk = e.target.closest('[data-slmake]'); if (mk) { e.preventDefault(); const txt = mk.t.value.trim(), f = mk.img.files?.[0]; if (!txt && !f) return toast('Paste notes or add a photo');
    if (f) { const rd = new FileReader(); rd.onload = () => { const s = String(rd.result), m = s.match(/^data:([^;]+);base64,(.*)$/); if (!m) return toast('Could not read that photo'); sl_make(txt, { type: m[1], data: m[2] }); }; rd.readAsDataURL(f); } else sl_make(txt); return; }
  const ad = e.target.closest('[data-sladd]'); if (ad) { e.preventDefault(); const D = sl_get(ad.dataset.sladd), f = ad.f.value.trim(), b = ad.b.value.trim(); if (!f || !b) return toast('Add a front and a back'); D.cards = [...D.cards, { id: uid('c'), f, b }]; sl_save(); ad.f.value = ''; ad.b.value = ''; ad.f.focus(); toast('Card added'); return refresh(); }
  const im = e.target.closest('[data-slimp]'); if (im) { e.preventDefault(); if (sl_import(im.c.value)) refresh(); }
});
document.addEventListener('keydown', (e) => { if (!sl.ses || /input|textarea|select/i.test(e.target.tagName)) return; const S = sl.ses;
  if (S.mode === 'review') { if (e.key === ' ') { e.preventDefault(); S.flip = !S.flip; refresh(); } else if (S.flip && /^[1-4]$/.test(e.key)) document.querySelector(`[data-slr="${e.key}"]`)?.click(); }
  if ((S.mode === 'quiz' || S.mode === 'speed') && /^[1-4a-d]$/i.test(e.key)) document.querySelector(`[data-slo="${'1234'.includes(e.key) ? +e.key - 1 : 'abcd'.indexOf(e.key.toLowerCase())}"]`)?.click(); });

// ---------- AP Bio uses this engine for its Cards tab (one schedule) ----------
hubSafe(() => { // carry over any cards already rated in the old 3-box system
  const A = abDoc(), S = slDoc(); for (const [i, c] of Object.entries(A.cards || {})) if (!S.srs['ab-c-' + i]) S.srs['ab-c-' + i] = { ease: 2.5, ivl: AB_BOX[c.box] || 10, reps: c.box, lapses: 0, due: c.due || 0 }; });
ab_due = function () { const now = Date.now(); return AB_CARDS.map((c, i) => i).filter((i) => sl_isDue('ab-c-' + i, now)); };
ab_cardsHtml = function () { if (sl.ses && sl.deck === 'apbio' && sl.ses.mode === 'speed' && Date.now() < sl.ses.end) { clearTimeout(sl._t); sl._t = setTimeout(() => { if (h3Active() === 'apbio') refresh(); }, 1000); } if (!sl.ses || sl.deck !== 'apbio') { const n = ab_due().length; return `<section class="card ab-card ab-done"><small>Flashcards · ${n} due</small><h2>${n ? 'Ready to review' : 'All caught up'}</h2><p>Again / Hard / Good / Easy scheduling. Every card comes back on exam morning.</p><div class="ab-row" style="justify-content:center">${n ? '<button type="button" class="btn primary" data-sl="go" data-d="apbio" data-m="review">Start review</button>' : ''}<button type="button" class="btn" data-sl="go" data-d="apbio" data-m="type">Type it</button><button type="button" class="btn" data-sl="go" data-d="apbio" data-m="speed">⚡ Speed round</button><button type="button" class="btn" data-sl="open" data-d="apbio">Open in Study Lab</button></div></section>`; } return sl_sessionHtml(); };
// (AP Bio's Cards tab shows any Study Lab session on the AP Bio deck)

// ---------- registration ----------
SUBS.hub.push(['study', 'Study Lab']); H3_I.study = APIC.student || APIC.home; HAPP_LBL.study = 'Study Lab';
hubSafe(() => { const g = HubApps.get('gschool'); if (g && !g.pages.includes('study')) { g.pages.push('study'); g.tabs.splice(1, 0, 'study'); }
  const n = { id: 'study', n: 'Study Lab', ic: 'student', c: '#22c3ee', k: ['study'], s: () => { const L = sl_decks(), due = L.reduce((a, D) => a + sl_dueCards(D).length, 0); return `${L.length} deck${L.length > 1 ? 's' : ''} · ${due} cards due · level ${sl_level(slDoc().xp)}`; } };
  const T = GR_TREE.gschool || []; const at = T.findIndex((x) => x.id === 'apbio'); GR_TREE.gschool = [...T.slice(0, at + 1), n, ...T.slice(at + 1).filter((x) => x.id !== 'study')]; hubSyncApps(); });
hubSafe(() => { const _c = cchCtx; cchCtx = function () { const o = _c(); hubSafe(() => { const S = slDoc(); o.studyLab = { decks: sl_decks().map((D) => ({ name: D.name, cards: D.cards.length, due: sl_dueCards(D).length, mastered: sl_mastery(D) })), xp: S.xp || 0, level: sl_level(S.xp), streakDays: sl_streak(), xpToday: S.days[todayIso()]?.xp || 0 }; }); return o; }; });
