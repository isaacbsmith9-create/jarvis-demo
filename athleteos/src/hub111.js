// ===================== AP Bio tutor (page "apbio") =====================
// Doc "hub-apbio": { att: {topic: [0|1,...]}, q: {idx: [ts, ok]}, cards: {idx: {box, due}}, diag: {at, res}, frq: [...], chat: [...], sess: {d, last} }
// Study time → hub-time.manual entry "tmab<date>" (dom school), counted only between interactions < 5 min apart.
// Plan blocks → Gameplan day blocks (gp-d-<date>) titled "AP Bio: …", so Planning, Time OS and Home all see them.
const AB_EXAM = '2026-12-16';
const abDoc = () => doc('hub-apbio') || (cache['hub-apbio'] = { v: 1, att: {}, q: {}, cards: {}, diag: null, frq: [], chat: [], sess: {} });
let ab = { tab: 'plan', topic: null, quiz: null, card: null, frq: null, busy: false };
const ab_save = () => persist('hub-apbio');
function ab_tick() { const D = abDoc(), now = Date.now(), d = todayIso(); D.sess = D.sess || {}; const gap = D.sess.d === d && D.sess.last ? now - D.sess.last : null; D.sess = { d, last: now, acc: (D.sess.d === d ? D.sess.acc || 0 : 0) + (gap && gap < 5 * 60e3 ? gap : 0) };
  const mins = Math.round(D.sess.acc / 60e3); if (mins >= 1) hubSafe(() => { const T = tiDoc(); T.manual = T.manual || []; let e = T.manual.find((x) => x.id === 'tmab' + d); if (!e) { const n = new Date(); e = { id: 'tmab' + d, d, st: `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`, mins: 0, dom: 'school', note: 'AP Bio study (Hub tutor)', src: 'apbio' }; T.manual.push(e); } if (e.mins !== mins) { e.mins = mins; persist('hub-time'); } }); }
function ab_mast(t) { const a = (abDoc().att[t] || []).slice(-8); if (!a.length) return null; return Math.round(a.reduce((s, x) => s + x, 0) / a.length * 100); }
function ab_pri(t) { const m = ab_mast(t), T = AB_T[t]; return T.w * (m == null ? 0.8 : 1.15 - m / 100); }
const ab_rank = () => AB_TOPICS.map(([k]) => k).sort((a, b) => ab_pri(b) - ab_pri(a));
const ab_ring = (v, c = '#3fd69b', s = 44) => { const r = s / 2 - 4, C = 2 * Math.PI * r; return `<span class="ab-ring" style="width:${s}px;height:${s}px"><svg viewBox="0 0 ${s} ${s}"><circle cx="${s / 2}" cy="${s / 2}" r="${r}"/><circle class="v" cx="${s / 2}" cy="${s / 2}" r="${r}" style="stroke:${v == null ? 'transparent' : v >= 80 ? '#3fd69b' : v >= 55 ? '#f2b33d' : '#ff6b6b'}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - (v || 0) / 100)).toFixed(1)}"/></svg><b>${v == null ? '–' : v}</b></span>`; };
const ab_hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m) % 60).padStart(2, '0')}`;
const ab_clk = (m) => hubSafe(() => tdClock(m), ab_hm(m));
const ab_examLeft = () => { const t = todayIso(); if (t > AB_EXAM) return null; const n = daysBetween(t, AB_EXAM); return n === 0 ? 'Exam is TODAY' : n === 1 ? 'Exam tomorrow' : `Exam in ${n} days`; };

// ---------- tonight's plan ----------
function ab_plan() { const t = todayIso(), n = nowM(), bed = hubSafe(() => dy_bed(t), 22 * 60 + 30), stop = bed - 45, I = hubSafe(() => dpItems(t), []) || [];
  const busy = I.filter((x) => !/^AP Bio/.test(x.title)).map((x) => [x.st - (x.type === 'game' ? 120 : 10), x.end + (x.type === 'game' ? 20 : 5)]);
  const gaps = dpGaps(busy, Math.max(n + 5, 6 * 60), stop, 25), have = (doc('gp-d-' + t)?.blocks || []).filter((b) => /^AP Bio/.test(b.title));
  const rank = ab_rank(), out = []; let total = 0, ti = 0; const cap = 150;
  if (!abDoc().diag) { const g = gaps.find((g) => g[1] - g[0] >= 15); if (g) { out.push({ st: g[0], mins: 12, title: 'AP Bio: Diagnostic (13 Qs)', kind: 'diag' }); g[0] += 15; total += 12; } }
  for (const g of gaps) { let s = Math.ceil(g[0] / 5) * 5; while (g[1] - s >= 25 && total + 25 <= cap) { const tp = rank[ti++ % rank.length]; out.push({ st: s, mins: 25, title: `AP Bio: ${AB_T[tp].n}`, topic: tp, kind: 'topic' }); total += 25; s += 30; } }
  const tm = shiftIso(t, 1), mr = (hubSafe(() => itemsOn(tm), []) || []).find((x) => x.type === 'routine' && /morning/i.test(x.title)), mst = mr?.time ? toMinT(mr.time) + (mr.mins || 20) + 5 : 8 * 60;
  return { out, total, bed, have, morning: { d: tm, st: Math.min(mst, 8 * 60 + 20), mins: 15 } }; }
function ab_planHtml() { const P = ab_plan(), t = todayIso();
  return `<section class="card ab-card"><div class="ab-h"><div><small>Tonight’s plan · bed ${esc(ab_clk(P.bed))}</small><h3>${P.out.length ? `${P.out.length} study block${P.out.length > 1 ? 's' : ''} · ${P.total} min` : 'No open time left today'}</h3></div>${P.out.length ? `<button type="button" class="btn sm primary" data-ab="putplan">Put on my plan</button>` : ''}</div>
    <p class="small muted">Built from your calendar: game-day prep and the game are protected, and study stops 45 min before bed. Sleep is when memory locks in, so no all-nighter. Each block is 25 min focus + 5 min break, weakest topics first.</p>
    ${P.have.length ? `<p class="small ab-ok">✓ ${P.have.length} AP Bio block${P.have.length > 1 ? 's are' : ' is'} already on today’s plan.</p>` : ''}
    <ol class="ab-plan">${P.out.map((b) => `<li><time>${esc(ab_clk(b.st))}</time><div><b>${esc(b.title.replace('AP Bio: ', ''))}</b><small>${b.mins} min${b.topic ? ` · mastery ${ab_mast(b.topic) ?? 'new'}` : ''}</small></div><button type="button" class="btn sm" data-ab="${b.kind === 'diag' ? 'diag' : 'go'}" data-t="${b.topic || ''}">Start</button></li>`).join('')}
      <li class="am"><time>${esc(ab_clk(P.morning.st))}</time><div><b>Tomorrow: morning review</b><small>15 min · flashcards, 8 quick Qs, top traps</small></div><button type="button" class="btn sm" data-ab="tab" data-v="morning">Preview</button></li></ol></section>`; }
function ab_putPlan() { const P = ab_plan(), t = todayIso(), k = 'gp-d-' + t, D = doc(k) || (cache[k] = { blocks: [] }); D.blocks = D.blocks || [];
  let n = 0; for (const b of P.out) { if (D.blocks.some((x) => x.title === b.title && x.start === ab_hm(b.st))) continue; D.blocks.push({ id: uid('b'), title: b.title, start: ab_hm(b.st), mins: b.mins, type: 'focus', done: false, src: 'AP Bio tutor' }); n++; }
  D.blocks.sort((a, z) => a.start.localeCompare(z.start)); persist(k);
  const k2 = 'gp-d-' + P.morning.d, D2 = doc(k2) || (cache[k2] = { blocks: [] }); D2.blocks = D2.blocks || []; if (!D2.blocks.some((x) => /AP Bio: Morning review/.test(x.title))) { D2.blocks.push({ id: uid('b'), title: 'AP Bio: Morning review', start: ab_hm(P.morning.st), mins: 15, type: 'focus', done: false, src: 'AP Bio tutor' }); persist(k2); n++; }
  toast(n ? `${n} study block${n > 1 ? 's' : ''} added to Planning` : 'Already on your plan'); refresh(); }

// ---------- quizzes ----------
function ab_pick(mode, topic) { const D = abDoc(), idx = AB_Q.map((q, i) => i), score = (i) => { const r = D.q[i]; return r ? (r[1] ? 2 : 0) + Math.random() * 0.5 : 1 + Math.random() * 0.5; };
  if (mode === 'diag') return AB_TOPICS.map(([k]) => idx.find((i) => AB_Q[i][0] === k)).filter((i) => i != null);
  if (mode === 'topic') return idx.filter((i) => AB_Q[i][0] === topic).sort((a, b) => score(a) - score(b)).slice(0, 5);
  if (mode === 'morning') { const R = ab_rank().slice(0, 5); return R.flatMap((t) => idx.filter((i) => AB_Q[i][0] === t).sort((a, b) => score(a) - score(b)).slice(0, 2)).slice(0, 8); }
  const R = ab_rank().slice(0, 4); return R.flatMap((t, j) => idx.filter((i) => AB_Q[i][0] === t).sort((a, b) => score(a) - score(b)).slice(0, j < 2 ? 3 : 2)).slice(0, 10); }
function ab_start(mode, topic) { ab.quiz = { mode, topic, list: ab_pick(mode, topic), i: 0, pick: null, right: 0, res: {} }; ab.tab = 'practice'; ab_tick(); refresh(); }
function ab_quizHtml() { const Q = ab.quiz, i = Q.list[Q.i];
  if (Q.i >= Q.list.length) { const by = {}; for (const [k, v] of Object.entries(Q.res)) { const t = AB_Q[k][0]; (by[t] = by[t] || [0, 0])[0] += v; by[t][1]++; }
    const weak = Object.entries(by).filter(([, v]) => v[0] < v[1]).map(([t]) => t);
    return `<section class="card ab-card ab-done"><small>${Q.mode === 'diag' ? 'Diagnostic' : 'Quiz'} complete</small><h2>${Q.right} / ${Q.list.length}</h2><p>${Q.right === Q.list.length ? 'Perfect. That topic is locked in.' : weak.length ? `Work on: ${weak.map((t) => AB_T[t].n).join(', ')}` : ''}</p>
      <div class="ab-res">${Object.entries(by).map(([t, v]) => `<button type="button" data-ab="lesson" data-t="${t}"><span>${esc(AB_T[t].n)}</span><b class="${v[0] === v[1] ? 'g' : 'r'}">${v[0]}/${v[1]}</b></button>`).join('')}</div>
      <div class="ab-row"><button type="button" class="btn primary" data-ab="mix">Next: weak-topic mix</button>${weak[0] ? `<button type="button" class="btn" data-ab="lesson" data-t="${weak[0]}">Learn ${esc(AB_T[weak[0]].n)}</button>` : ''}<button type="button" class="btn ghost" data-ab="quitq">Done</button></div></section>`; }
  const [t, q, o, a, why] = AB_Q[i], P = Q.pick;
  return `<section class="card ab-card ab-q"><div class="ab-qh"><small>${esc(AB_T[t].n)} · ${Q.mode === 'diag' ? 'Diagnostic' : Q.mode === 'topic' ? 'Topic quiz' : Q.mode === 'morning' ? 'Morning review' : 'Weak-topic mix'}</small><span>${Q.i + 1} / ${Q.list.length}</span></div><i class="ab-qbar"><i style="width:${Q.i / Q.list.length * 100}%"></i></i>
    <h3>${esc(q)}</h3><div class="ab-opts">${o.map((x, k) => `<button type="button" class="ab-o${P == null ? '' : k === a ? ' ok' : k === P ? ' no' : ' dim'}" data-abo="${k}"${P == null ? '' : ' disabled'}><i>${'ABCD'[k]}</i><span>${esc(x)}${P != null ? `<small>${esc(why[k])}</small>` : ''}</span></button>`).join('')}</div>
    ${P != null ? `<div class="ab-row"><button type="button" class="btn primary" data-ab="nextq">${Q.i + 1 < Q.list.length ? 'Next question' : 'See results'}</button>${P !== a ? `<button type="button" class="btn" data-ab="lesson" data-t="${t}">Review the lesson</button>` : ''}</div>` : '<p class="tiny muted">Pick one. Every option gets explained after.</p>'}
    <button type="button" class="linkish tiny" data-ab="quitq">Stop quiz</button></section>`; }
function ab_answer(k) { const Q = ab.quiz; if (!Q || Q.pick != null) return; const i = Q.list[Q.i], q = AB_Q[i], ok = k === q[3] ? 1 : 0, D = abDoc(); Q.pick = k; Q.right += ok; Q.res[i] = ok;
  D.att[q[0]] = [...(D.att[q[0]] || []), ok].slice(-20); D.q[i] = [Date.now(), ok];
  if (Q.mode === 'diag' && Q.i + 1 >= Q.list.length) D.diag = { at: Date.now(), score: Q.right, n: Q.list.length };
  ab_save(); ab_tick(); refresh(); }

// ---------- flashcards (Leitner: 0 now · 1 10 min · 2 1 h · 3 8 h · 4 1 day) ----------
const AB_BOX = [0, 10, 60, 480, 1440];
function ab_due() { const D = abDoc(), now = Date.now(), R = ab_rank(); return AB_CARDS.map((c, i) => i).filter((i) => (D.cards[i]?.due || 0) <= now).sort((a, b) => R.indexOf(AB_CARDS[a][0]) - R.indexOf(AB_CARDS[b][0]) || (abDoc().cards[a]?.box || 0) - (abDoc().cards[b]?.box || 0)); }
function ab_cardsHtml() { const due = ab_due(), D = abDoc(), learned = Object.values(D.cards).filter((c) => c.box >= 3).length;
  if (!ab.card || !due.includes(ab.card.i)) ab.card = due.length ? { i: due[0], flip: false } : null;
  if (!ab.card) return `<section class="card ab-card ab-done"><small>Flashcards</small><h2>All caught up</h2><p>${learned} of ${AB_CARDS.length} cards are solid. Missed cards come back in 10 minutes; known ones come back tomorrow morning.</p><button type="button" class="btn" data-ab="cardreset">Study all again</button></section>`;
  const [t, f, bk] = AB_CARDS[ab.card.i];
  return `<section class="ab-fc-wrap"><div class="ab-qh"><small>${due.length} due · ${learned}/${AB_CARDS.length} solid</small><span>${esc(AB_T[t].n)}</span></div>
    <button type="button" class="ab-fc${ab.card.flip ? ' flip' : ''}" data-ab="flip"><div class="f"><small>Tap to flip</small><b>${esc(f)}</b></div><div class="b"><b>${esc(bk)}</b></div></button>
    ${ab.card.flip ? `<div class="ab-row ab-fcb"><button type="button" class="btn" data-abc="0">✗ Missed it</button><button type="button" class="btn primary" data-abc="1">✓ Knew it</button></div>` : '<p class="tiny muted" style="text-align:center">Say the answer out loud first, then flip.</p>'}</section>`; }
function ab_grade(ok) { const D = abDoc(), i = ab.card.i, c = D.cards[i] || { box: 0 }; c.box = ok ? Math.min(4, c.box + 1) : 0; c.due = Date.now() + AB_BOX[ok ? c.box : 1] * 60e3; D.cards[i] = c; const t = AB_CARDS[i][0]; D.att[t] = [...(D.att[t] || []), ok ? 1 : 0].slice(-20); ab.card = null; ab_save(); ab_tick(); refresh(); }

// ---------- lessons ----------
function ab_lessonHtml(t) { const L = AB_LESSON[t], T = AB_T[t], m = ab_mast(t);
  return `<section class="ab-les"><button type="button" class="linkish tiny" data-ab="tab" data-v="learn">‹ All topics</button>
    <header class="ab-les-h"><div><small>${T.u ? `Unit ${T.u}` : 'Skills'} · lesson</small><h2>${esc(T.n)}</h2></div>${ab_ring(m, '#3fd69b', 54)}</header>
    <div class="ab-big"><small>Big idea</small><p>${esc(L.big)}</p></div>
    <h4>Step by step</h4><ol class="ab-steps">${L.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <div class="ab-ana"><small>🏀 Basketball version</small><p>${esc(L.analogy)}</p></div>
    ${L.svg ? `<figure class="ab-fig">${AB_SVG[L.svg]}</figure>` : ''}${L.svg2 ? `<figure class="ab-fig">${AB_SVG[L.svg2]}</figure>` : ''}
    <h4>Key vocab</h4><dl class="ab-voc">${L.vocab.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
    <h4>Common traps</h4><ul class="ab-traps">${L.traps.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    <h4>Check yourself</h4><div class="ab-chk">${L.checks.map(([q, a], i) => `<details><summary>${i + 1}. ${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
    <div class="ab-row"><button type="button" class="btn primary" data-ab="topicq" data-t="${t}">Quiz me (5 Qs)</button><button type="button" class="btn" data-ab="ask" data-q="Teach me ${esc(T.n)} from zero, one step at a time.">Ask the tutor</button><button type="button" class="btn" data-ab="explain" data-t="${t}">Explain it back</button></div></section>`; }
function ab_learnHtml() { return [1, 2, 3, 0].map((u) => `<section class="card ab-card"><h3>${u ? `Unit ${u} · ${['', 'Chemistry of Life', 'Cell Structure & Function', 'Cellular Energetics'][u]}` : 'AP skills'}</h3><div class="ab-tl">${AB_TOPICS.filter((x) => x[1] === u).map(([k, , n]) => `<button type="button" data-ab="lesson" data-t="${k}">${ab_ring(ab_mast(k), '', 40)}<span><b>${esc(n)}</b><small>${(abDoc().att[k] || []).length ? `${(abDoc().att[k] || []).length} answers` : 'Not started'}</small></span><i>›</i></button>`).join('')}</div></section>`).join(''); }

// ---------- AI tutor ----------
const AB_SYS = `You are an AP Biology tutor inside a student's Hub app. Student: 16-year-old basketball guard, exam on AP Bio Units 1–3 (Chemistry of Life, Cell Structure & Function, Cellular Energetics) on ${AB_EXAM}. Assume he knows very little.
Rules: teach ONE concept at a time; be direct and step by step (numbered steps, every step shown); short chunks; use a basketball analogy when it helps; after each concept ask ONE quick check question and wait. When he answers, say clearly if it is right, fix misconceptions, then continue. For water potential, show every step of Ψs = −iCRT. When asked for practice, write original AP-style questions (not copied from College Board or prep books) and grade his answer. If he writes an explanation, grade it like an AP reader: what earned credit, what was missing, a better version. Stay inside AP Bio Units 1–3; if asked something else, steer back. Never invent facts; if unsure, say so. Use plain text with short headings and bullets, no tables.`;
function ab_ctx() { const D = abDoc(); return { examDate: AB_EXAM, today: todayIso(), mastery: Object.fromEntries(AB_TOPICS.map(([k, , n]) => [n, ab_mast(k)])), weakestTopics: ab_rank().slice(0, 4).map((t) => AB_T[t].n), diagnostic: D.diag ? `${D.diag.score}/${D.diag.n}` : 'not taken' }; }
async function ab_chat(q) { q = String(q || '').trim(); if (!q || ab.busy) return; const D = abDoc(); D.chat = [...(D.chat || []), { r: 'u', t: q.slice(0, 1500), at: Date.now() }].slice(-30); ab.busy = true; ab.tab = 'tutor'; ab_tick(); refresh();
  try { const hist = D.chat.slice(-14, -1).map((m) => ({ role: m.r === 'u' ? 'user' : 'assistant', content: m.t }));
    const msgs = [{ role: 'user', content: `${AB_SYS}\n\nSTUDENT PROGRESS: ${JSON.stringify(ab_ctx())}` }, { role: 'assistant', content: 'Got it. Ready to teach.' }, ...hist, { role: 'user', content: q }];
    const r = await askAI(msgs, false, { onText: ({ text }) => { const p = document.getElementById('ab-pend'); if (p) p.innerHTML = cchFmt(text); } });
    D.chat.push({ r: 'c', t: String(r?.text || r || '').slice(0, 8000), at: Date.now() }); hubSafe(() => jv_talk(D.chat[D.chat.length - 1].t));
  } catch (e) { D.chat.push({ r: 'c', t: hubSafe(() => aiError(e), 'The tutor could not answer. Try again.'), at: Date.now(), err: 1 }); }
  ab.busy = false; ab_save(); ab_tick(); refresh(); setTimeout(() => { const L = document.querySelector('.ab-chat'); if (L) L.scrollTop = L.scrollHeight; }, 50); }
function ab_tutorHtml() { const D = abDoc(), R = ab_rank(), w = AB_T[R[0]].n;
  const qs = [`Teach me ${w} from zero`, `Quiz me on ${AB_T[R[1]].n}, one question at a time`, 'Walk me through a water potential problem step by step', 'Explain photosynthesis vs respiration like a basketball game', 'Give me an AP-style data question and grade my answer'];
  return `<section class="card ab-card ab-tut"><div class="ab-h"><div><small>AI tutor · Units 1–3 only</small><h3>Ask anything. It teaches one step at a time.</h3></div>${(D.chat || []).length ? '<button type="button" class="linkish tiny" data-ab="clearchat">Clear</button>' : ''}</div>
    <div class="ab-chat">${(D.chat || []).length ? D.chat.map((m) => `<div class="ab-m ${m.r}">${m.r === 'u' ? esc(m.t) : cchFmt(m.t)}</div>`).join('') : `<p class="small muted">It knows your weakest topics (${esc(R.slice(0, 3).map((t) => AB_T[t].n).join(', '))}). Try one of these:</p>`}${ab.busy ? '<div class="ab-m c" id="ab-pend"><span class="ab-dots">Thinking…</span></div>' : ''}</div>
    <div class="ab-qs">${qs.map((x) => `<button type="button" class="chip sm" data-ab="ask" data-q="${esc(x)}">${esc(x)}</button>`).join('')}</div>
    <form class="ab-in" data-abchat><textarea name="q" rows="2" maxlength="1500" placeholder="Ask, or answer the tutor’s question…"></textarea><button type="submit" class="btn primary"${ab.busy ? ' disabled' : ''}>Send</button></form>
    ${typeof ai === 'undefined' || !ai ? '<p class="tiny muted">The tutor needs THE HUB opened inside Claude. Lessons, quizzes, cards and the cheat sheet all work without it.</p>' : ''}</section>`; }

// ---------- free response ----------
function ab_frqHtml() { const F = ab.frq; if (F == null) return `<section class="card ab-card"><div class="ab-h"><div><small>Free response</small><h3>Write it like the real test</h3></div></div><p class="small muted">Write your answer, then the tutor grades it against a rubric and shows a model answer. No AI? You can self-grade with the rubric.</p><div class="ab-tl">${AB_FRQ.map((f, i) => { const last = (abDoc().frq || []).filter((x) => x.i === i).pop(); return `<button type="button" data-ab="frq" data-i="${i}"><span class="ab-pill">${f.pts} pts</span><span><b>${esc(AB_T[f.t].n)}</b><small>${esc(f.q.slice(0, 90))}…</small></span>${last ? `<b class="ab-sc">${last.score}/${f.pts}</b>` : '<i>›</i>'}</button>`; }).join('')}</div></section>`;
  const f = AB_FRQ[F.i], G = F.grade;
  return `<section class="card ab-card ab-frq"><button type="button" class="linkish tiny" data-ab="frqback">‹ All prompts</button><small>${esc(AB_T[f.t].n)} · ${f.pts} points</small><h3>${esc(f.q)}</h3>
    ${G ? '' : `<form data-abfrq="${F.i}"><textarea name="a" rows="8" maxlength="3000" placeholder="Answer every part. Label (a), (b), (c).">${esc(F.a || '')}</textarea><div class="ab-row"><button type="submit" class="btn primary"${ab.busy ? ' disabled' : ''}>${ab.busy ? 'Grading…' : 'Grade my answer'}</button><button type="button" class="btn" data-ab="selfgrade">Self-grade with rubric</button></div></form>`}
    ${G ? `<div class="ab-grade"><div class="ab-gs"><b>${G.score}/${f.pts}</b><span>${esc(G.feedback || '')}</span></div><ul>${(G.points || f.rubric.map((r) => ({ rubric: r, earned: null }))).map((p) => `<li class="${p.earned === true ? 'y' : p.earned === false ? 'n' : ''}"><i>${p.earned === true ? '✓' : p.earned === false ? '✗' : '•'}</i><span>${esc(p.rubric)}${p.why ? `<small>${esc(p.why)}</small>` : ''}</span></li>`).join('')}</ul>${G.fix ? `<p class="small"><b>Fix:</b> ${esc(G.fix)}</p>` : ''}</div>` : ''}
    ${G || F.self ? `<details class="ab-model" open><summary>Model answer</summary><p>${esc(f.model)}</p></details>` : ''}
    ${F.self && !G ? `<div class="ab-self"><p class="small">Tick each rubric point your answer clearly earned:</p>${f.rubric.map((r, i) => `<label><input type="checkbox" data-abself="${i}"> ${esc(r)}</label>`).join('')}<button type="button" class="btn primary" data-ab="selfsave">Save score</button></div>` : ''}
    ${G ? `<div class="ab-row"><button type="button" class="btn" data-ab="frq" data-i="${F.i}">Try again</button><button type="button" class="btn" data-ab="ask" data-q="${esc(`I got ${G.score}/${f.pts} on this free response: "${f.q}". Teach me what I missed, step by step.`)}">Teach me what I missed</button></div>` : ''}</section>`; }
async function ab_frqGrade(i, a) { const f = AB_FRQ[i]; ab.frq = { i, a }; ab.busy = true; refresh();
  try { const R = await askAI(`You are an AP Biology free-response reader. Grade the student's answer STRICTLY against this rubric. Award a point only if the answer clearly states the idea (correct biology, not just keywords).
PROMPT: ${f.q}
RUBRIC (${f.pts} points): ${f.rubric.map((r, k) => `${k + 1}. ${r}`).join(' | ')}
STUDENT ANSWER: ${a.slice(0, 3000)}
Return JSON: {"score": number, "points": [{"rubric": "rubric line", "earned": true|false, "why": "short reason quoting or citing the answer"}], "feedback": "one sentence, direct", "fix": "the single most important thing to add next time"}`, true);
    const G = R && typeof R === 'object' ? R : JSON.parse(String(R?.text || R)); G.score = Math.max(0, Math.min(f.pts, Math.round(Number(G.score) || 0)));
    ab.frq.grade = G; const D = abDoc(); D.frq = [...(D.frq || []), { i, score: G.score, at: Date.now() }].slice(-40); D.att[f.t] = [...(D.att[f.t] || []), G.score / f.pts >= 0.75 ? 1 : 0].slice(-20); ab_save();
  } catch (e) { toast(hubSafe(() => aiError(e), 'Grading needs AI. Use the rubric to self-grade.')); ab.frq.self = true; }
  ab.busy = false; ab_tick(); refresh(); }

// ---------- cheat sheet + morning ----------
function ab_cheatHtml() { const C = AB_CHEAT;
  return `<section class="card ab-card"><h3>Formulas</h3><dl class="ab-voc">${C.formulas.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd><code>${esc(b)}</code></dd></div>`).join('')}</dl></section>
    <section class="card ab-card"><h3>Water potential in 7 steps</h3><ol class="ab-steps">${C.wp.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p class="small"><b>Example:</b> 0.2 M sucrose, 22 °C, open beaker → −(1)(0.2)(0.0831)(295) = <b>−4.90 bar</b>.</p></section>
    <section class="card ab-card"><h3>Photosynthesis vs respiration</h3><div class="ab-tbl"><table>${C.table.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${esc(c)}</td>` : `<th>${esc(c)}</th>`)).join('')}</tr>`).join('')}</table></div></section>
    <section class="card ab-card"><h3>Top 15 traps</h3><ol class="ab-traps n">${C.traps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>`; }
function ab_morningHtml() { const due = ab_due().length, R = ab_rank();
  return `<section class="card ab-card ab-morn"><small>Morning of · 15 minutes</small><h2>Warm-up, not cramming</h2><p class="small muted">Like a pregame shootaround: short, confident reps on the stuff you already learned.</p>
    <ol class="ab-mor"><li><b>5 min · Flashcards</b><span>${due} due, weakest topics first</span><button type="button" class="btn sm" data-ab="tab" data-v="cards">Go</button></li>
      <li><b>7 min · 8 quick questions</b><span>From ${esc(R.slice(0, 3).map((t) => AB_T[t].n).join(', '))}</span><button type="button" class="btn sm primary" data-ab="mornq">Start</button></li>
      <li><b>3 min · Read the traps</b><span>The 15 mistakes that cost the most points</span><button type="button" class="btn sm" data-ab="tab" data-v="cheat">Open</button></li></ol>
    <p class="small"><b>Then:</b> eat breakfast with protein, drink water, and walk in calm. On the test: read every option before picking, and underline what the question actually asks (describe vs explain vs predict).</p></section>`; }

// ---------- page ----------
const AB_TABS = [['plan', 'Plan'], ['learn', 'Learn'], ['practice', 'Practice'], ['cards', 'Cards'], ['tutor', 'Tutor'], ['cheat', 'Cheat sheet'], ['morning', 'Morning']];
HUB.apbio = (el) => { ab_tick(); const D = abDoc(), R = ab_rank(), ms = AB_TOPICS.map(([k]) => ab_mast(k)).filter((v) => v != null), avg = ms.length ? Math.round(ms.reduce((a, b) => a + b, 0) / ms.length) : null, left = ab_examLeft(), mins = Math.round((D.sess?.d === todayIso() ? D.sess.acc || 0 : 0) / 60e3);
  let body = '';
  if (ab.tab === 'plan') body = `${ab_planHtml()}<section class="card ab-card"><div class="ab-h"><div><small>${D.diag ? `Diagnostic ${D.diag.score}/${D.diag.n}` : 'Start here'}</small><h3>${D.diag ? 'Weakest topics right now' : 'Take the 13-question diagnostic'}</h3></div><button type="button" class="btn sm${D.diag ? '' : ' primary'}" data-ab="diag">${D.diag ? 'Retake' : 'Start (10 min)'}</button></div>
      <div class="ab-tl">${R.slice(0, 5).map((k) => `<button type="button" data-ab="lesson" data-t="${k}">${ab_ring(ab_mast(k), '', 40)}<span><b>${esc(AB_T[k].n)}</b><small>Unit ${AB_T[k].u || '–'} · ${ab_mast(k) == null ? 'not tested yet' : ab_mast(k) + '% recent'}</small></span><i>›</i></button>`).join('')}</div></section>`;
  else if (ab.tab === 'learn') body = ab.topic ? ab_lessonHtml(ab.topic) : ab_learnHtml();
  else if (ab.tab === 'practice') body = ab.quiz ? ab_quizHtml() : `<section class="card ab-card"><div class="ab-h"><div><small>Multiple choice · ${AB_Q.length} original questions</small><h3>Pick a drill</h3></div></div><div class="ab-drills"><button type="button" data-ab="mix"><b>Weak-topic mix</b><small>10 Qs from your 4 weakest</small></button><button type="button" data-ab="diag"><b>Diagnostic</b><small>13 Qs, one per topic</small></button>${AB_TOPICS.map(([k, , n]) => `<button type="button" data-ab="topicq" data-t="${k}"><b>${esc(n)}</b><small>5 Qs · ${ab_mast(k) ?? '–'}%</small></button>`).join('')}</div></section>${ab_frqHtml()}`;
  else if (ab.tab === 'cards') body = ab_cardsHtml();
  else if (ab.tab === 'tutor') body = ab_tutorHtml();
  else if (ab.tab === 'cheat') body = ab_cheatHtml();
  else if (ab.tab === 'morning') body = ab_morningHtml();
  el.innerHTML = `${AB_DEFS}<section class="ab-hero"><div><small>AP Biology · Units 1–3${left ? ` · ${left}` : ''}</small><h1>Bio exam prep</h1><p>${avg == null ? 'Start with the diagnostic, then follow the plan.' : `Average mastery ${avg}% · weakest: ${esc(AB_T[R[0]].n)}`}${mins ? ` · ${mins} min studied today` : ''}</p></div>${ab_ring(avg, '', 66)}</section>
    <div class="ab-units">${[1, 2, 3].map((u) => { const v = AB_TOPICS.filter((x) => x[1] === u).map(([k]) => ab_mast(k)).filter((x) => x != null); return `<div><small>Unit ${u}</small>${ab_ring(v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null, '', 40)}</div>`; }).join('')}<div><small>Cards due</small><b class="ab-n">${ab_due().length}</b></div></div>
    <nav class="ab-tabs">${AB_TABS.map(([k, l]) => `<button type="button" class="${ab.tab === k ? 'on' : ''}" data-ab="tab" data-v="${k}">${l}</button>`).join('')}</nav>${body}`; };

document.addEventListener('click', (e) => {
  const o = e.target.closest('[data-abo]'); if (o) return ab_answer(Number(o.dataset.abo));
  const c = e.target.closest('[data-abc]'); if (c) return ab_grade(c.dataset.abc === '1');
  const b = e.target.closest('[data-ab]'); if (!b) return; const k = b.dataset.ab, t = b.dataset.t;
  if (k === 'tab') { ab.tab = b.dataset.v; if (ab.tab === 'learn') ab.topic = null; if (h3Active() !== 'apbio') go('hub', 'apbio'); else refresh(); window.scrollTo?.(0, 0); return; }
  if (k === 'lesson') { ab.tab = 'learn'; ab.topic = t; ab_tick(); if (h3Active() !== 'apbio') go('hub', 'apbio'); else refresh(); window.scrollTo?.(0, 0); return; }
  if (k === 'go') { ab.tab = 'learn'; ab.topic = t; ab_tick(); return h3Active() !== 'apbio' ? go('hub', 'apbio') : refresh(); }
  if (k === 'diag') { ab_start('diag'); return h3Active() !== 'apbio' && go('hub', 'apbio'); }
  if (k === 'mix') { ab_start('mix'); return h3Active() !== 'apbio' && go('hub', 'apbio'); }
  if (k === 'mornq') return ab_start('morning');
  if (k === 'topicq') return ab_start('topic', t);
  if (k === 'nextq') { ab.quiz.i++; ab.quiz.pick = null; return refresh(); }
  if (k === 'quitq') { ab.quiz = null; return refresh(); }
  if (k === 'flip') { if (ab.card) ab.card.flip = !ab.card.flip; ab_tick(); return refresh(); }
  if (k === 'cardreset') { abDoc().cards = {}; ab_save(); return refresh(); }
  if (k === 'putplan') return ab_putPlan();
  if (k === 'ask') { if (h3Active() !== 'apbio') go('hub', 'apbio'); return ab_chat(b.dataset.q); }
  if (k === 'explain') { ab.tab = 'tutor'; refresh(); setTimeout(() => { const f = document.querySelector('[data-abchat] textarea'); if (f) { f.value = `Grade my explanation of ${AB_T[t].n} like an AP reader: `; f.focus(); } }, 60); return; }
  if (k === 'clearchat') { abDoc().chat = []; ab_save(); return refresh(); }
  if (k === 'frq') { ab.frq = { i: Number(b.dataset.i) }; return refresh(); }
  if (k === 'frqback') { ab.frq = null; return refresh(); }
  if (k === 'selfgrade') { const a = document.querySelector('[data-abfrq] textarea')?.value || ''; ab.frq = { ...ab.frq, a, self: true }; return refresh(); }
  if (k === 'selfsave') { const f = AB_FRQ[ab.frq.i], n = document.querySelectorAll('[data-abself]:checked').length, D = abDoc(); D.frq = [...(D.frq || []), { i: ab.frq.i, score: n, at: Date.now(), self: 1 }]; D.att[f.t] = [...(D.att[f.t] || []), n / f.pts >= 0.75 ? 1 : 0].slice(-20); ab_save(); ab.frq.grade = { score: n, feedback: 'Self-graded with the rubric.', points: f.rubric.map((r, i) => ({ rubric: r, earned: !!document.querySelector(`[data-abself="${i}"]`)?.checked })) }; return refresh(); }
});
document.addEventListener('submit', (e) => { const f = e.target.closest('[data-abchat]'); if (f) { e.preventDefault(); const q = f.q.value; f.q.value = ''; return ab_chat(q); }
  const g = e.target.closest('[data-abfrq]'); if (g) { e.preventDefault(); const a = g.a.value.trim(); if (a.length < 20) return toast('Write a full answer first'); return ab_frqGrade(Number(g.dataset.abfrq), a); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && e.target.matches?.('[data-abchat] textarea')) { e.preventDefault(); e.target.form.requestSubmit(); } });

// ---------- registration: School group, Home card, JARVIS ----------
SUBS.hub.push(['apbio', 'AP Bio exam']); H3_I.apbio = APIC.student || APIC.home; HAPP_LBL.apbio = 'AP Bio exam';
hubSafe(() => { const g = HubApps.get('gschool'); if (g && !g.pages.includes('apbio')) { g.pages.push('apbio'); g.tabs.unshift('apbio'); } const P = HubApps.get('student'); if (P) P.__pages = [...new Set([...(P.__pages || []), 'apbio'])];
  GR_TREE.gschool = [{ id: 'apbio', n: 'AP Bio exam prep', ic: 'student', c: '#3fd69b', k: ['apbio'], s: () => { const l = ab_examLeft(), ms = AB_TOPICS.map(([k]) => ab_mast(k)).filter((v) => v != null); return `${l || 'Units 1–3'}${ms.length ? ` · ${Math.round(ms.reduce((a, b) => a + b, 0) / ms.length)}% mastery` : ' · start the diagnostic'}`; } }, ...(GR_TREE.gschool || []).filter((n) => n.id !== 'apbio')]; hubSyncApps(); });
function ab_homeCard() { const t = todayIso(); if (t > AB_EXAM) return ''; const D = abDoc(), P = ab_plan(), nx = (doc('gp-d-' + t)?.blocks || []).filter((b) => /^AP Bio/.test(b.title) && !b.done && toMinT(b.start) + b.mins > nowM()).sort((a, z) => a.start.localeCompare(z.start))[0], R = ab_rank(), left = ab_examLeft();
  const msg = !D.diag ? 'Start with the 10-minute diagnostic' : nx ? `Next block ${ab_clk(toMinT(nx.start))}: ${nx.title.replace('AP Bio: ', '')}` : P.out.length ? `${P.out.length} study blocks fit before bed` : t === AB_EXAM ? '15-minute morning review' : `Weakest: ${AB_T[R[0]].n}`;
  return `<article class="rn-c ab-rn" style="--c:#3fd69b"><div class="rn-top"><span class="rn-ic">${hubSafe(() => apIco('student'), '')}</span><div><b>${esc(left || 'AP Bio')} · AP Bio Units 1–3</b><small>${esc(msg)}</small></div></div>
    <div class="rn-ch"><button type="button" class="ql-b go" data-ab="${!D.diag ? 'diag' : t === AB_EXAM ? 'tab' : 'tab'}" data-v="${t === AB_EXAM ? 'morning' : 'plan'}">${!D.diag ? 'Start diagnostic' : t === AB_EXAM ? 'Morning review' : 'Open plan'}</button><button type="button" class="ql-b" data-ab="mix">10-Q weak mix</button><button type="button" class="ql-b" data-ab="tab" data-v="cards">Flashcards (${ab_due().length})</button></div></article>`; }
hubSafe(() => { const _h = HUB.home; HUB.home = (el) => { _h(el); hubSafe(() => { const c = ab_homeCard(); if (!c) return; const rn = el.querySelector('.rn'); if (rn) { const first = rn.querySelector('.rn-c'); if (first) first.insertAdjacentHTML('beforebegin', c); else rn.insertAdjacentHTML('beforeend', c); } else (el.querySelector('.aph-h') || el.firstElementChild)?.insertAdjacentHTML('afterend', `<section class="rn">${c}</section>`); }); }; });
const AB_KW = [['water', /\b(water|polar|hydrogen bond|cohesion|adhesion|specific heat)\b/i], ['macro', /\b(carb|carbohydrate|lipid|fat|polymer|monomer|dehydration|hydrolysis|starch|cellulose|phospholipid)s?\b/i], ['protein', /\b(protein|amino acid|peptide|denatur)\w*/i], ['nucleic', /\b(dna|rna|nucleic|nucleotide|base pair)\w*/i], ['tonicity', /\b(osmosis|tonicity|water potential|hypertonic|hypotonic|isotonic|solute potential)\b/i], ['membrane', /\b(membrane|transport|pump|diffusion|endocytosis|exocytosis|cotransport)\w*/i], ['sav', /\b(surface area|sa:v|sa to v)\b/i], ['cells', /\b(organelle|cell structure|endosymbio\w*|golgi|ribosome|prokaryot\w*|eukaryot\w*|lysosome|mitochondri\w* structure)\b/i], ['enzymes', /\b(enzyme|inhibit\w*|activation energy|active site)s?\b/i], ['atp', /\b(atp|energy coupling|endergonic|exergonic)\b/i], ['photo', /\b(photosynth\w*|calvin|chloroplast|light reaction)s?\b/i], ['resp', /\b(respiration|glycolysis|krebs|citric acid|fermentation|electron transport|oxidative)\b/i], ['skills', /\b(experiment|graph|cer|claim evidence|variable)s?\b/i]];
function ab_route(q) { const s = String(q || ''); if (!/\b(ap ?bio|bio(logy)?|quiz me|teach me|study|flashcard|cheat sheet)\b/i.test(s) && !AB_KW.some(([, re]) => re.test(s))) return false;
  const tp = AB_KW.find(([, re]) => re.test(s))?.[0], bio = /\b(ap ?bio|bio(logy)?)\b/i.test(s) || tp;
  if (!bio) return false; if (/\b(chat|tutor|explain (it|this) to me|walk me)\b/i.test(s) && !/quiz/i.test(s)) return false;
  go('hub', 'apbio');
  if (/\bquiz|test me|practice|questions?\b/i.test(s)) { tp ? ab_start('topic', tp) : ab_start('mix'); toast(`AP Bio quiz${tp ? ': ' + AB_T[tp].n : ': weak-topic mix'}`); }
  else if (/\bflash ?cards?\b/i.test(s)) { ab.tab = 'cards'; refresh(); }
  else if (/\bcheat ?sheet|formula/i.test(s)) { ab.tab = 'cheat'; refresh(); }
  else if (/\bmorning\b/i.test(s)) { ab.tab = 'morning'; refresh(); }
  else if (tp) { ab.tab = 'learn'; ab.topic = tp; refresh(); toast(`Lesson: ${AB_T[tp].n}`); }
  else { ab.tab = 'plan'; refresh(); }
  return true; }
hubSafe(() => { const _a = cchAsk; cchAsk = async function (q, ...r) { if (hubSafe(() => ab_route(q), false)) return; return _a(q, ...r); }; });
hubSafe(() => { const _c = cchCtx; cchCtx = function () { const o = _c(); hubSafe(() => { o.apBio = ab_ctx(); }); return o; }; });
