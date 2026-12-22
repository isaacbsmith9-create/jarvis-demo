// ===== hub123: 2027 Goals — four areas only (Basketball, Body, School, Life), a short Claude interview, checkable steps,
// a progress ring per goal, and links to Hub data (makes, sleep, training days) so progress fills in by itself.
// Own doc: hub-g27 { v, goals: [{ id, area, title, steps: [{ id, text, done }], link, target }] }. Nothing else is changed.
const G27_AREAS = [['basketball', 'Basketball'], ['body', 'Body'], ['school', 'School'], ['life', 'Life']];
const G27_LINKS = [['', 'None: steps only'], ['makes', 'Makes per week (shooting)'], ['sleep', 'Sleep, average hours per night (7 nights)'], ['train', 'Training days this year']];
const G27 = { edit: null, adding: false, iv: null, draft: null };
const g27Doc = () => doc('hub-g27') || (cache['hub-g27'] = { v: 1, goals: [] });
const g27Save = () => persist('hub-g27');
const g27Pct = (g) => { const S = g.steps || []; return S.length ? Math.round(S.filter((x) => x.done).length / S.length * 100) : 0; };

// Linked value from real logs. Returns null when nothing is recorded (never zero by default).
const g27Link = (g) => {
  if (!g.link || !g.target) return null;
  const t = todayIso();
  if (g.link === 'makes') { const W = shWeek(t); if (!W.makes && !W.shots) return null; return { v: W.makes, pct: Math.min(100, Math.round(W.makes / g.target * 100)), txt: `${W.makes} made this week` }; }
  if (g.link === 'sleep') { const H = []; for (let i = 0; i < 7; i++) { const h = sc_hours(shiftIso(t, -i)); if (h != null) H.push(h); } if (!H.length) return null; const avg = H.reduce((a, b) => a + b, 0) / H.length; return { v: avg, pct: Math.min(100, Math.round(avg / g.target * 100)), txt: `${(Math.round(avg * 10) / 10)} h average over ${H.length} night${H.length === 1 ? '' : 's'}` }; }
  if (g.link === 'train') { const y = new Date().getFullYear(); let n = 0; for (let d = `${y}-01-01`; d <= t; d = shiftIso(d, 1)) if ((dayDoc(d)?.exercise || []).length) n++; if (!n) return null; return { v: n, pct: Math.min(100, Math.round(n / g.target * 100)), txt: `${n} training day${n === 1 ? '' : 's'} this year` }; }
  return null;
};
const g27Prog = (g) => { const L = g27Link(g); return L ? { pct: L.pct, txt: L.txt, src: 'From your logs' } : { pct: g27Pct(g), txt: (g.steps || []).length ? `${(g.steps || []).filter((x) => x.done).length} of ${g.steps.length} steps` : 'Add steps', src: 'Steps' }; };

const g27Css = () => { if (document.getElementById('g27-css')) return; const s = document.createElement('style'); s.id = 'g27-css'; s.textContent = `
.g27{display:grid;gap:16px}
.g27-h h1{margin:0;font-size:26px;font-weight:600}
.g27-h p{margin:4px 0 0;color:var(--muted);font-size:14px}
.g27-acts{display:flex;gap:8px;flex-wrap:wrap}
.g27-area{display:grid;gap:10px}
.g27-area>h2{margin:6px 0 0;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.g27-goal{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px;display:grid;grid-template-columns:auto 1fr;gap:14px;align-items:start}
@media (max-width:360px){.g27-goal{grid-template-columns:1fr}}
.g27-ring{width:64px;height:64px;border-radius:50%;background:conic-gradient(var(--accent) calc(var(--p) * 1%), var(--line) 0);display:grid;place-items:center;position:relative}
.g27-ring b{position:absolute;inset:7px;border-radius:50%;background:var(--surface);display:grid;place-items:center;font-size:14px;font-variant-numeric:tabular-nums}
.g27-body{display:grid;gap:6px;min-width:0}
.g27-body h3{margin:0;font-size:16px;font-weight:600;overflow-wrap:anywhere}
.g27-src{margin:0;color:var(--muted);font-size:13px}
.g27-steps{display:grid;gap:4px;margin-top:4px}
.g27-st{display:flex;gap:10px;align-items:flex-start;font-size:14px;cursor:pointer;min-height:32px;padding:2px 0}
.g27-st input{margin-top:3px;width:18px;height:18px;flex:none;accent-color:var(--accent)}
.g27-st.dn span{color:var(--muted);text-decoration:line-through}
.g27-form{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:14px;display:grid;gap:10px}
.g27-form label{display:grid;gap:4px;font-size:13px;color:var(--muted)}
.g27-form input,.g27-form select,.g27-form textarea{font:inherit;font-size:15px;padding:9px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);color:var(--fg);width:100%;min-width:0}
.g27-form textarea{min-height:110px;resize:vertical}
.g27-btn{border:1px solid var(--line);background:var(--surface-2);color:var(--fg);border-radius:12px;padding:9px 14px;font:inherit;font-size:14px;cursor:pointer;min-height:36px}
.g27-btn.pri{background:var(--accent);color:#1b1708;border-color:var(--accent)}
.g27-btn.warn{color:#e5484d}
.g27-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.g27-pick{display:flex;gap:10px;align-items:flex-start;font-size:14px;padding:8px 0;border-top:1px solid var(--line)}
.g27-pick input{margin-top:3px;width:18px;height:18px;accent-color:var(--accent)}
.g27-note{margin:0;color:var(--muted);font-size:13px;line-height:1.45}
`; document.head.appendChild(s); };

const g27Form = (g, area) => {
  const isNew = !g;
  const steps = g ? (g.steps || []).map((x) => x.text).join('\n') : '';
  return `<section class="g27-form" data-g27form="${g ? g.id : 'new'}"><b>${isNew ? 'New goal' : 'Edit goal'}</b>
   <label>Area<select data-g27f="area">${G27_AREAS.map(([k, n]) => `<option value="${k}" ${(g ? g.area : area) === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
   <label>Goal<input type="text" data-g27f="title" maxlength="80" value="${esc(g ? g.title : '')}" placeholder="e.g. Make varsity"></label>
   <label>Link to your data<select data-g27f="link">${G27_LINKS.map(([k, n]) => `<option value="${k}" ${(g ? g.link || '' : '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
   <label>Target (for linked goals)<input type="number" min="0" step="any" data-g27f="target" value="${g && g.target != null ? g.target : ''}" placeholder="Only if you have a number"></label>
   <label>Steps, one per line<textarea data-g27f="steps" maxlength="1200" placeholder="Shoot 70% at practice&#10;Strength target: …&#10;Meet the coach">${esc(steps)}</textarea></label>
   <div class="g27-row"><button type="button" class="g27-btn pri" data-g27save="${g ? g.id : 'new'}">Save</button><button type="button" class="g27-btn" data-g27cancel="1">Cancel</button>${g ? `<button type="button" class="g27-btn warn" data-g27del="${g.id}">Delete goal</button>` : ''}</div></section>`;
};

const g27Goal = (g) => {
  const P = g27Prog(g);
  return `<article class="g27-goal"><div class="g27-ring" style="--p:${P.pct}" role="img" aria-label="${esc(g.title)} ${P.pct}%"><b>${P.pct}%</b></div>
    <div class="g27-body"><h3>${esc(g.title)}</h3><p class="g27-src">${esc(P.txt)} · ${P.src}</p>
    <div class="g27-steps">${(g.steps || []).map((s) => `<label class="g27-st ${s.done ? 'dn' : ''}"><input type="checkbox" data-g27step="${g.id}:${s.id}" ${s.done ? 'checked' : ''}><span>${esc(s.text)}</span></label>`).join('') || '<p class="g27-note">No steps yet.</p>'}</div>
    <div class="g27-row"><button type="button" class="g27-btn" data-g27edit="${g.id}">Edit</button></div></div></article>`;
};

// ----- the interview (Claude sample capability; without it the page says so and the form still works) -----
const G27_Q = [
  ['basketball', 'Basketball: what has to be true by December 2027 for you to feel the season went right?'],
  ['body', 'Body: what should be different physically? Strength, speed, sleep, weight, anything.'],
  ['school', 'School: which class, grade or test matters most next year?'],
  ['life', 'Life: one thing outside basketball and school you want to protect or build.'],
];
const g27Iv = () => {
  const iv = G27.iv;
  if (iv.err) return `<section class="g27-form"><p class="g27-note">${esc(iv.err)}</p><div class="g27-row"><button type="button" class="g27-btn" data-g27ivcancel="1">Close</button></div></section>`;
  if (iv.step < G27_Q.length) return `<section class="g27-form"><b>Question ${iv.step + 1} of ${G27_Q.length}</b><p class="g27-note">${G27_Q[iv.step][1]}</p>
    <label>Your answer<textarea data-g27iv maxlength="400">${esc(iv.a[iv.step] || '')}</textarea></label>
    <div class="g27-row"><button type="button" class="g27-btn pri" data-g27ivnext="1">${iv.step === G27_Q.length - 1 ? 'Done' : 'Next'}</button><button type="button" class="g27-btn" data-g27ivcancel="1">Stop</button></div></section>`;
  if (iv.busy) return `<section class="g27-form"><p class="g27-note">Claude is writing your goals…</p></section>`;
  if (iv.err) return `<section class="g27-form"><p class="g27-note">${esc(iv.err)}</p><div class="g27-row"><button type="button" class="g27-btn" data-g27ivcancel="1">Close</button></div></section>`;
  if (iv.list) return `<section class="g27-form"><b>Review the goals Claude suggested</b><p class="g27-note">Untick anything you don't want. You can edit everything afterwards.</p>
    ${iv.list.map((g, i) => `<label class="g27-pick"><input type="checkbox" data-g27pick="${i}" checked><span><b>${esc(G27_AREAS.find((a) => a[0] === g.area)?.[1] || g.area)}: ${esc(g.title)}</b><br><span class="g27-note">${g.steps.map(esc).join(' · ')}</span></span></label>`).join('')}
    <div class="g27-row"><button type="button" class="g27-btn pri" data-g27ivadd="1">Add selected</button><button type="button" class="g27-btn" data-g27ivcancel="1">Discard</button></div></section>`;
  return '';
};

async function g27RunInterview(el) {
  const iv = G27.iv; iv.busy = true; g27Render(el);
  const answers = G27_Q.map(([k, q], i) => `${k}: ${q}\nAnswer: ${(iv.a[i] || '').trim() || '(no answer)'}`).join('\n\n');
  const prompt = `You help a high-school basketball player set goals for 2027. Their answers:\n\n${answers}\n\nCreate goals ONLY in these areas: basketball, body, school, life. Never create business or content goals.\nReturn JSON only: {"goals":[{"area":"basketball|body|school|life","title":"max 60 characters","link":"" | "makes" | "sleep" | "train","target":number or null,"steps":["3 to 5 concrete, checkable steps"]}]}\nRules: 2 to 3 goals per area, at most 8 in total. Steps must be specific actions or checkpoints (for example "Shoot 70% from the free-throw line at practice" or "Meet the coach about the rotation"). Use "makes" only for shooting goals, "sleep" only for sleep, "train" only for training consistency. target is a number ONLY if the answer gave one, else null. Never invent numbers or results.`;
  try {
    const r = await askAI(prompt, true);
    const G = (r && Array.isArray(r.goals) ? r.goals : []).filter((g) => g && G27_AREAS.some(([k]) => k === g.area) && txtOk(g.title)).slice(0, 8)
      .map((g) => ({ area: g.area, title: String(g.title).slice(0, 80), link: ['makes', 'sleep', 'train'].includes(g.link) ? g.link : '', target: Number.isFinite(+g.target) && +g.target > 0 ? +g.target : null, steps: (Array.isArray(g.steps) ? g.steps : []).map((x) => String(x).slice(0, 140)).filter(Boolean).slice(0, 5) }));
    iv.busy = false; iv.list = G.length ? G : null; if (!G.length) iv.err = 'Claude did not return goals. Try again, or add goals by hand.';
  } catch (e) { iv.busy = false; iv.err = e && e.code === 'unavailable' ? 'Claude is not available in this view, so the interview is off. Add goals with + Add goal.' : 'Claude could not write the goals: ' + ((e && (e.code || e.message)) || 'unknown') + '.'; }
  g27Render(el);
}
const txtOk = (s) => typeof s === 'string' && s.trim().length > 1;

function g27Render(el) {
  g27Css();
  const D = g27Doc(), aiNow = hubSafe(() => !!ai, false);
  const areaHtml = G27_AREAS.map(([k, name]) => {
    const L = D.goals.filter((g) => g.area === k);
    return `<section class="g27-area"><h2>${name}</h2>${L.length ? L.map((g) => G27.edit === g.id ? g27Form(g) : g27Goal(g)).join('') : `<p class="g27-note">No ${name.toLowerCase()} goals yet.</p>`}</section>`;
  }).join('');
  el.innerHTML = `<div class="f27 g27">
    <header class="g27-h"><h1>2027 Goals</h1><p>Four areas: Basketball, Body, School, Life. Ticked steps and linked data move each ring.</p></header>
    ${f27Year(2027)}
    <div class="g27-acts"><button type="button" class="g27-btn pri" data-g27new="1">＋ Add goal</button>${G27.iv ? '' : `<button type="button" class="g27-btn" data-g27iv="1" ${aiNow ? '' : 'title="Needs Claude"'}>Interview me with Claude</button>`}</div>
    ${G27.iv ? g27Iv() : ''}
    ${G27.adding ? g27Form(null, 'basketball') : ''}
    ${g27Checkin(D)}
    ${areaHtml}
    ${D.goals.length ? '' : `<p class="g27-note">No goals yet. ${aiNow ? 'Use the interview, or add one by hand.' : 'Add one by hand. The Claude interview needs Claude.'}</p>`}
  </div>`;
  g27Bind(el);
}

// Weekly check-in (about 10 minutes): what got in the way, which one habit to change, one small win. Saved with the date.
function g27Checkin(D) {
  const C = D.checkins || [];
  const last = C.slice(-3).reverse().map((c) => `<li class="g27-note"><b>${esc(c.week)}</b> · Stuck: ${esc(c.stuck || '—')} · Change: ${esc(c.change || '—')} · Win: ${esc(c.win || '—')}</li>`).join('');
  return `<section class="g27-form" aria-label="Weekly check-in"><b>Weekly check-in</b>
    <p class="g27-note">About 10 minutes, once a week. Pick a fixed time (Sunday evening works for most people).</p>
    <label>What got in the way this week?<textarea data-g27c="stuck" maxlength="300"></textarea></label>
    <label>Which one habit will you change?<textarea data-g27c="change" maxlength="300"></textarea></label>
    <label>One small win<textarea data-g27c="win" maxlength="300"></textarea></label>
    <div class="g27-row"><button type="button" class="g27-btn pri" data-g27checkin="1">Save check-in</button></div>
    ${last ? `<ul class="g27-steps" style="list-style:none;padding:0;margin:0">${last}</ul>` : '<p class="g27-note">No check-ins yet.</p>'}</section>`;
}

function g27Bind(el) {
  const D = g27Doc();
  el.querySelectorAll('[data-g27checkin]').forEach((b) => b.onclick = () => {
    const v = (k) => (el.querySelector(`[data-g27c="${k}"]`)?.value || '').trim();
    if (!v('stuck') && !v('change') && !v('win')) return;
    D.checkins = [...(D.checkins || []), { at: Date.now(), week: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), stuck: v('stuck').slice(0, 300), change: v('change').slice(0, 300), win: v('win').slice(0, 300) }].slice(-60);
    g27Save(); g27Render(el);
  });
  el.querySelectorAll('[data-g27new]').forEach((b) => b.onclick = () => { G27.adding = true; G27.edit = null; g27Render(el); });
  el.querySelectorAll('[data-g27iv]').forEach((b) => b.onclick = () => { if (!hubSafe(() => !!ai, false)) { G27.iv = { step: 0, a: [], err: 'Claude is not available in this view, so the interview is off. Add goals with + Add goal.' }; } else G27.iv = { step: 0, a: [] }; g27Render(el); });
  el.querySelectorAll('[data-g27cancel]').forEach((b) => b.onclick = () => { G27.adding = false; G27.edit = null; g27Render(el); });
  el.querySelectorAll('[data-g27edit]').forEach((b) => b.onclick = () => { G27.edit = b.dataset.g27edit; G27.adding = false; g27Render(el); });
  el.querySelectorAll('[data-g27step]').forEach((c) => c.onchange = () => { const [gid, sid] = c.dataset.g27step.split(':'); const g = D.goals.find((x) => x.id === gid), s = g && (g.steps || []).find((x) => x.id === sid); if (s) { s.done = c.checked; g27Save(); } g27Render(el); });
  el.querySelectorAll('[data-g27save]').forEach((b) => b.onclick = () => g27SaveForm(el, b.closest('[data-g27form]'), b.dataset.g27save));
  el.querySelectorAll('[data-g27del]').forEach((b) => b.onclick = () => { if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = 'Tap again to delete'; return; } D.goals = D.goals.filter((x) => x.id !== b.dataset.g27del); g27Save(); G27.edit = null; g27Render(el); });
  el.querySelectorAll('[data-g27ivnext]').forEach((b) => b.onclick = () => { const iv = G27.iv, ta = el.querySelector('[data-g27iv]'); iv.a[iv.step] = ta ? ta.value : ''; iv.step++; if (iv.step >= G27_Q.length) { g27RunInterview(el); return; } g27Render(el); });
  el.querySelectorAll('[data-g27ivadd]').forEach((b) => b.onclick = () => { const iv = G27.iv; el.querySelectorAll('[data-g27pick]').forEach((c) => { if (!c.checked) return; const g = iv.list[+c.dataset.g27pick]; D.goals.push({ id: uid('g'), area: g.area, title: g.title, link: g.link, target: g.target, steps: g.steps.map((x) => ({ id: uid('s'), text: x, done: false })) }); }); g27Save(); G27.iv = null; g27Render(el); });
  el.querySelectorAll('[data-g27ivcancel]').forEach((b) => b.onclick = () => { G27.iv = null; g27Render(el); });
}

function g27SaveForm(el, form, id) {
  const D = g27Doc(), v = (k) => (form.querySelector(`[data-g27f="${k}"]`)?.value || '').trim();
  const title = v('title'); if (!title) { form.querySelector('[data-g27f="title"]')?.focus(); return; }
  const steps = v('steps').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 20);
  const tgt = +v('target'), prev = id !== 'new' ? D.goals.find((x) => x.id === id) : null;
  const rec = { area: v('area') || 'basketball', title: title.slice(0, 80), link: v('link'), target: tgt > 0 ? tgt : null, steps: steps.map((t) => { const old = prev && (prev.steps || []).find((s) => s.text === t); return { id: old ? old.id : uid('s'), text: t.slice(0, 140), done: old ? !!old.done : false }; }) };
  if (prev) Object.assign(prev, rec); else D.goals.push({ id: uid('g'), ...rec });
  g27Save(); G27.adding = false; G27.edit = null; g27Render(el);
}

HUB.g27 = (el) => g27Render(el);
SUBS.hub.push(['g27', '2027 Goals']);
H3_I.g27 = APIC.goals || APIC.today;
{ const g = H3_GROUPS.find((x) => x[0] === 'Plan'); if (g && !g[1].includes('g27')) g[1].splice(g[1].indexOf('goals') + 1, 0, 'g27'); }
