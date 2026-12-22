// ===================== AP Bio · tutor that knows what you know =====================
// Records every miss (which question, which wrong option you picked, why that option is wrong), flashcards you
// keep missing, FRQ rubric points you lost, and what the tutor learns in chat. Builds a knowledge map
// (strong / shaky / weak / not tested + open mistakes) that goes into every tutor message, and a "Fix my mistakes"
// mode that re-teaches each one and re-tests it. Doc "hub-apbio" gains: miss [], cmiss {}, fmiss [], learned [].
function ab_k() { const D = abDoc(); D.miss = D.miss || []; D.cmiss = D.cmiss || {}; D.fmiss = D.fmiss || []; D.learned = D.learned || []; return D; }
hubSafe(() => { const _a = ab_answer; ab_answer = function (k) { const Q = ab.quiz; const i = Q && Q.pick == null ? Q.list[Q.i] : null; _a(k); if (i == null) return; const q = AB_Q[i], D = ab_k();
  if (k === q[3]) { let n = 0; for (const m of D.miss) if (m.i === i && !m.fixed) { m.fixed = Date.now(); n++; } if (n) toast('Mistake fixed ✓'); }
  else { D.miss = [...D.miss.filter((m) => !(m.i === i && !m.fixed)), { i, pick: k, at: Date.now() }].slice(-80); }
  ab_save(); }; });
hubSafe(() => { const _g = ab_grade; ab_grade = function (ok) { const i = ab.card?.i; if (i != null) { const D = ab_k(), c = D.cmiss[i] || { n: 0, ok: 0 }; if (ok) c.ok++; else c.n++; D.cmiss[i] = c; } _g(ok); }; });
hubSafe(() => { const _f = ab_frqGrade; ab_frqGrade = async function (i, a) { await _f(i, a); const G = ab.frq?.grade; if (!G?.points) return; const D = ab_k(), f = AB_FRQ[i]; for (const p of G.points) if (p.earned === false) D.fmiss = [...D.fmiss, { t: f.t, line: String(p.rubric).slice(0, 200), at: Date.now() }].slice(-30); ab_save(); }; });

function ab_open() { const D = ab_k(); return D.miss.filter((m) => !m.fixed).sort((a, b) => b.at - a.at); }
function ab_know() { const D = ab_k(), by = { strong: [], shaky: [], weak: [], untested: [] };
  for (const [k] of AB_TOPICS) { const a = (D.att[k] || []).slice(-8), m = ab_mast(k); (a.length < 2 ? by.untested : m >= 80 ? by.strong : m >= 55 ? by.shaky : by.weak).push(k); }
  const mis = ab_open().slice(0, 14).map((m) => { const q = AB_Q[m.i]; return { topic: AB_T[q[0]].n, question: q[1], studentChose: q[2][m.pick], whyThatIsWrong: q[4][m.pick], correct: q[2][q[3]], whyCorrect: q[4][q[3]] }; });
  const cards = Object.entries(D.cmiss).filter(([, c]) => c.n > c.ok).sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([i]) => ({ topic: AB_T[AB_CARDS[i][0]].n, card: AB_CARDS[i][1], answer: AB_CARDS[i][2] }));
  return { by, mis, cards, frq: D.fmiss.slice(-6).map((x) => ({ topic: AB_T[x.t].n, missedRubricPoint: x.line })), learned: D.learned.slice(-12) }; }
// tutor context: exact mistakes + map + how to use them
hubSafe(() => { const _c = ab_ctx; ab_ctx = function () { const o = _c(), K = ab_know(), nm = (L) => L.map((k) => AB_T[k].n);
  o.knowledgeMap = { strong: nm(K.by.strong), shaky: nm(K.by.shaky), weak: nm(K.by.weak), notTestedYet: nm(K.by.untested) };
  o.openMistakes = K.mis; o.flashcardsHeKeepsMissing = K.cards; o.frqPointsHeMissed = K.frq; o.notesFromEarlierTutoring = K.learned;
  o.howToUseThis = 'Target openMistakes first: name the specific wrong idea behind each wrong choice (the misconception), fix it in plain steps, then ask a NEW question on the same idea (never repeat the exact quiz question). Do not re-teach strong topics unless asked; for notTestedYet topics, ask one quick probe question before teaching. When he answers in chat, judge it. At the very end of EVERY reply add one hidden line exactly like: [[KNOW topic="<one of the topic names>" result="got|missed|partial" note="<misconception or skill, under 12 words>"]] (omit only if no question was answered in this turn).';
  return o; }; });
// read the hidden tag the tutor adds, update mastery + notes, and strip it from what's shown
const AB_TAG = /\[\[KNOW\s+topic="([^"]*)"\s+result="(got|missed|partial)"(?:\s+note="([^"]*)")?\s*\]\]/gi;
function ab_learn(msg) { if (!msg || msg.r !== 'c') return; const D = ab_k(); let m, hit = 0; AB_TAG.lastIndex = 0;
  while ((m = AB_TAG.exec(msg.t))) { const t = AB_TOPICS.find(([k, , n]) => n.toLowerCase() === m[1].toLowerCase() || k === m[1].toLowerCase())?.[0] || AB_TOPICS.find(([, , n]) => n.toLowerCase().includes(m[1].toLowerCase().split(/[ &,]/)[0]))?.[0]; if (!t) continue;
    const v = m[2] === 'got' ? 1 : 0; D.att[t] = [...(D.att[t] || []), v].slice(-20); if (m[3]) D.learned = [...D.learned, { topic: AB_T[t].n, result: m[2], note: m[3].slice(0, 100), at: Date.now() }].slice(-30); hit++; }
  msg.t = msg.t.replace(AB_TAG, '').trim(); if (hit) ab_save(); }
hubSafe(() => { const _ch = ab_chat; ab_chat = async function (q) { await _ch(q); const D = abDoc(); const L = D.chat || []; const last = L[L.length - 1]; if (last && last.r === 'c' && /\[\[KNOW/i.test(last.t)) { ab_learn(last); ab_save(); refresh(); } }; });
hubSafe(() => { if (typeof cchFmt === 'function') { const _f = cchFmt; cchFmt = function (s) { return _f(String(s || '').replace(/\[\[KNOW[^\]]*\]?\]?/gi, '')); }; } });

// ---------- UI: knowledge map + mistakes in the Tutor tab, after quizzes, and a retry mode ----------
function ab_mapHtml() { const K = ab_know(), open = ab_open(), chip = (k, c) => `<button type="button" class="ab-kc ${c}" data-ab="lesson" data-t="${k}">${esc(AB_T[k].n)}${ab_mast(k) != null ? ` <em>${ab_mast(k)}%</em>` : ''}</button>`;
  return `<section class="card ab-card ab-map"><div class="ab-h"><div><small>What the tutor knows about you</small><h3>${open.length ? `${open.length} mistake${open.length > 1 ? 's' : ''} to fix` : 'No open mistakes'}</h3></div>${open.length ? `<button type="button" class="btn sm primary" data-ab9="fixall">Fix my mistakes</button>` : ''}</div>
    <div class="ab-kg">${[['strong', '✓ Got it', K.by.strong], ['shaky', '~ Shaky', K.by.shaky], ['weak', '✗ Weak', K.by.weak], ['new', '? Not tested', K.by.untested]].filter((g) => g[2].length).map(([c, l, L]) => `<div><b class="${c}">${l} · ${L.length}</b><span>${L.map((k) => chip(k, c)).join('')}</span></div>`).join('')}</div>
    ${open.length ? `<h4>Your mistakes</h4><ol class="ab-mis">${open.slice(0, 6).map((m) => { const q = AB_Q[m.i]; return `<li><small>${esc(AB_T[q[0]].n)}</small><b>${esc(q[1])}</b><p><span class="no">You picked: ${esc(q[2][m.pick])}</span><span class="why">${esc(q[4][m.pick])}</span><span class="ok">Answer: ${esc(q[2][q[3]])}</span></p><div class="ab-row"><button type="button" class="btn sm" data-ab9="teach" data-i="${m.i}">Teach me this</button><button type="button" class="btn sm" data-ab9="retry" data-i="${m.i}">Retry it</button></div></li>`; }).join('')}</ol>${open.length > 6 ? `<p class="tiny muted">+${open.length - 6} more. “Fix my mistakes” goes through all of them.</p>` : ''}` : '<p class="small muted">Miss a question anywhere and it shows up here with what you picked and why it was wrong. The tutor sees all of it.</p>'}
    ${K.cards.length ? `<h4>Flashcards you keep missing</h4><div class="ab-qs">${K.cards.map((c) => `<span class="chip sm">${esc(c.card)}</span>`).join('')}</div>` : ''}
    ${K.learned.length ? `<details class="ab-notes"><summary>Tutor notes (${K.learned.length})</summary>${K.learned.slice().reverse().map((n) => `<p><b class="${n.result === 'got' ? 'g' : 'r'}">${n.result === 'got' ? '✓' : n.result === 'partial' ? '~' : '✗'}</b> ${esc(n.topic)}: ${esc(n.note)}</p>`).join('')}</details>` : ''}</section>`; }
hubSafe(() => { const _t = ab_tutorHtml; ab_tutorHtml = function () { return ab_mapHtml() + _t(); }; });
hubSafe(() => { const _q = ab_quizHtml; ab_quizHtml = function () { let h = _q(); const Q = ab.quiz; if (Q && Q.i >= Q.list.length && Q.right < Q.list.length) h = h.replace('<div class="ab-row"><button type="button" class="btn primary" data-ab="mix">', '<div class="ab-row"><button type="button" class="btn primary" data-ab9="fixquiz">Tutor: fix these mistakes</button><button type="button" class="btn" data-ab="mix">'); if (Q && Q.mode === 'retry') h = h.replace('Weak-topic mix</small>', 'Retry a mistake</small>'); return h; }; });
function ab_fixPrompt(list) { return `Fix my mistakes. Here they are: ${list.map((m, n) => { const q = AB_Q[m.i]; return `(${n + 1}) ${AB_T[q[0]].n}: "${q[1]}" I picked "${q[2][m.pick]}" but the answer is "${q[2][q[3]]}".`; }).join(' ')} Go one at a time: tell me the wrong idea behind my pick, teach the right idea step by step with a basketball example, then give me a NEW question on it and wait for my answer before moving on.`; }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-ab9]'); if (!b) return; const k = b.dataset.ab9, i = Number(b.dataset.i);
  if (k === 'fixall') return ab_chat(ab_fixPrompt(ab_open().slice(0, 5)));
  if (k === 'fixquiz') { const Q = ab.quiz, L = Object.entries(Q.res).filter(([, v]) => !v).map(([j]) => ab_open().find((m) => m.i === Number(j))).filter(Boolean); ab.quiz = null; return ab_chat(ab_fixPrompt(L.slice(0, 5))); }
  if (k === 'teach') { const m = ab_open().find((x) => x.i === i); if (m) return ab_chat(ab_fixPrompt([m])); }
  if (k === 'retry') { ab.quiz = { mode: 'retry', list: [i], i: 0, pick: null, right: 0, res: {} }; ab.tab = 'practice'; refresh(); window.scrollTo?.(0, 0); } });
// smarter plan + home: open mistakes push their topics up
hubSafe(() => { const _p = ab_pri; ab_pri = function (t) { const n = ab_open().filter((m) => AB_Q[m.i][0] === t).length; return _p(t) + n * 0.12; }; });
