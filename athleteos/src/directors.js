// ===================== DIRECTORS: Iron JARVIS Director Headquarters, inside the Hub =====================
// Logical agents (separate instructions, memory and permissions) on one shared model: Claude through the artifact
// "sample" capability (`ai`, the same one Coach uses). Everything saves in the Hub's own account storage ("aos-directors").
// Honest limits of an artifact: Directors work only while this page is open (meetings and assignments run when you start
// them, and resume where they stopped if the page was closed), and there is no live web: research is from the model's
// knowledge and is labeled that way.
(function () { try {
const KEY = 'aos-directors';
const SECTIONS = [['philosophy', 'Philosophy'], ['preferences', 'Preferences'], ['goals', 'Goals'], ['history', 'History'], ['constraints', 'Constraints'], ['principles', 'Director principles']];
const SEC_IDS = SECTIONS.map((s) => s[0]);
const PROV = { stated: 'Stated by you', confirmed: 'Confirmed', inferred: 'AI inference', recommendation: 'AI recommendation' };
const DEPTS = [['athletic', 'Athletic Department', 'Physical development and basketball performance.'], ['academic', 'Academic Department', 'School, learning and the road after it.'], ['personal', 'Personal Operations', 'Time, life logistics and money.'], ['strategy', 'Strategy & Research', 'Deep research and long-range strategy.']];
const CATS = [['training', 'Training, tests & PRs'], ['shooting', 'Shooting & games'], ['nutrition', 'Nutrition & water'], ['recovery', 'Sleep & recovery'], ['body', 'Body measurements'], ['profile', 'Athlete profile']];
// Permission engine. Levels can be made stricter, never looser than the table says.
const LEVELS = { 'plan.draft': 1, 'plan.activate': 2, 'plan.update': 2, 'schedule.change': 2, 'cross_department.commit': 2, 'data.delete': 3, 'message.send': 3, purchase: 3 };
const LEVEL_NAME = { 1: 'Automatic', 2: 'Needs your approval', 3: 'Explicit authorization' };
const levelOf = (k) => LEVELS[k] || 3;
const GENERIC = (x) => [`What does success in ${x} mean to you?`, `What are your most important priorities in ${x} right now?`, 'Where do you feel weakest or most stuck?', 'What approaches have worked well for you before?', 'What approaches do you dislike or want me to avoid?', 'What does your realistic schedule look like for this?', 'What resources and limits should I always keep in mind?', 'What does visible progress look like to you?', 'What should I always consider before making a recommendation?'];
const TPL = [
  { id: 'strength', name: 'Strength & Conditioning Director', dept: 'athletic', hue: 205, description: 'Builds basketball-specific strength, power and durability.', objective: 'Learn your strength philosophy and turn it into a plan.',
    resp: ['Basketball-specific strength and power', 'Explosiveness, acceleration and deceleration', 'Strength programming and progression', 'Mobility and injury-resistance work'], excl: ['Does not design basketball skill sessions', 'Does not manage nutrition', 'Does not change your schedule on its own'],
    tone: 'Coach-like. Explains the why behind every programming choice and pushes back on ego-driven training.', data: ['training', 'recovery', 'body', 'profile'], collab: ['basketball', 'recovery', 'nutrition'],
    questions: ['What does athletic development mean to you?', 'What physical qualities matter most for your sport?', 'What are your biggest physical weaknesses?', 'What are your current priorities?', 'What approaches to strength training do you prefer?', 'What approaches do you dislike?', 'How do you want strength and skill development balanced?', 'What training schedule is realistic?', 'What does successful progress look like?', 'What should I always consider before recommending a program?'] },
  { id: 'basketball', name: 'Basketball Development Director', dept: 'athletic', hue: 28, description: 'Owns skill development, game IQ and on-court priorities.', objective: 'Understand your game and set your development priorities.',
    resp: ['Skill priorities: handle, shooting, finishing', 'Skill session design and progression', 'Game IQ and film study', 'Role and position development'], excl: ['Does not prescribe strength or conditioning', 'Does not manage nutrition or recovery', 'Does not change your schedule on its own'],
    tone: 'A demanding skills coach: specific drills, measurable standards, no filler.', data: ['shooting', 'training', 'profile'], collab: ['strength', 'recovery', 'personal'],
    questions: ['How would you describe your game right now, strengths first?', 'What role do you want to play and at what level?', 'Which three skills would change your game most?', 'How are you practicing now, and how often?', 'Which shooting and handling approaches do you trust or distrust?', 'Which players or styles do you model your game after, and why?', 'How do you want to measure skill progress?', 'What does a realistic week look like around school and team?', 'What should I always consider before changing your skill work?'] },
  { id: 'nutrition', name: 'Nutrition Director', dept: 'athletic', hue: 140, description: 'Fuels training, games and recovery around your real routine.', objective: 'Learn how you eat and what you need to fuel performance.',
    resp: ['Fueling for training, practice and games', 'Hydration strategy', 'Meal structure around the school day', 'Nutrition habits and consistency'], excl: ['Does not diagnose medical conditions or eating disorders', 'Does not design training programs', 'Does not make purchases'],
    tone: 'Practical and non-judgmental. Works with what is actually available at home and school. Never encourages restriction or weight cutting for a growing athlete.', data: ['nutrition', 'body', 'training'], collab: ['strength', 'recovery', 'personal'], questions: GENERIC('nutrition and fueling') },
  { id: 'recovery', name: 'Recovery & Performance Director', dept: 'athletic', hue: 285, description: 'Guards total workload, sleep and recovery so training sticks.', objective: 'Learn your load, sleep and recovery habits.',
    resp: ['Total training-load review across Directors', 'Sleep and recovery routines', 'Overtraining and injury-risk flags', 'Deload and rest recommendations'], excl: ['Does not diagnose injuries', 'Does not write training programs', 'Does not change your schedule on its own'],
    tone: 'The voice of restraint. Flags conflicts between plans early and says so plainly.', data: ['recovery', 'training', 'body'], collab: ['strength', 'basketball', 'nutrition', 'personal'], questions: GENERIC('recovery and workload') },
  { id: 'academic', name: 'Academic Director', dept: 'academic', hue: 48, description: 'Manages coursework, deadlines and how you study.', objective: 'Learn how you study and what your workload looks like.',
    resp: ['Course workload and deadlines', 'Study systems and schedules', 'Math and subject learning support', 'Grade targets and progress'], excl: ['Does not do graded work for you', 'Does not plan athletic training', 'Does not change your schedule on its own'],
    tone: 'Teaches rather than answers. Shows each step and why it works.', data: ['profile'], collab: ['personal', 'college'], questions: GENERIC('school and studying') },
  { id: 'college', name: 'College & Future Director', dept: 'academic', hue: 170, description: 'Plans the path to college and what comes after.', objective: 'Learn where you want to go after high school.',
    resp: ['College and recruiting strategy', 'Application and testing timelines', 'Academic and athletic profile building', 'Long-range career exploration'], excl: ['Does not contact coaches or schools for you', 'Does not manage day-to-day coursework', 'Does not make commitments or purchases'],
    tone: 'Forward-looking and honest about trade-offs; separates what is verified from what is a guess. Tells you to verify NCAA and admissions rules with official sources.', data: ['profile', 'shooting'], collab: ['academic', 'basketball', 'personal'], questions: GENERIC('your future after high school') },
  { id: 'personal', name: 'Personal Life Director', dept: 'personal', hue: 330, description: 'Keeps your week realistic: time, commitments and balance.', objective: 'Learn your real schedule and what matters outside training.',
    resp: ['Weekly schedule and time allocation', 'Commitments and conflicts across departments', 'Routines and personal organization', 'Balance between work, rest and social life'], excl: ['Does not set training or academic content', 'Does not send messages for you', 'Does not change your schedule on its own'],
    tone: 'Organized and unflappable. Protects free time as a real priority.', data: ['recovery', 'training'], collab: ['academic', 'basketball', 'strength', 'recovery', 'college'], questions: GENERIC('your weekly life and time') },
];
const EXTRA_TPL = [
  { id: 'mental', name: 'Mental Performance Director', dept: 'athletic', hue: 255, description: 'Confidence, composure and focus under pressure.', objective: 'Learn how you handle pressure and mistakes.', resp: ['Confidence development', 'Pre-game routines', 'Focus and concentration', 'Handling mistakes and pressure'], excl: ['Does not provide therapy or clinical care', 'Does not create physical training programs'], tone: 'Demanding but steady. Challenges thinking and explains why. Points to a trusted adult or professional for anxiety or depression.', data: ['training', 'shooting'], collab: [], questions: GENERIC('mental performance') },
  { id: 'financial', name: 'Financial Director', dept: 'personal', hue: 95, description: 'Budgeting, saving and the money side of your projects.', objective: 'Learn your financial goals and constraints.', resp: ['Budgeting and saving goals', 'Side-project economics', 'Cost-benefit comparisons'], excl: ['Does not move money or make purchases', 'No legal or tax advice'], tone: 'Numbers first. Calls out wishful assumptions.', data: [], collab: [], questions: GENERIC('money') },
  { id: 'research', name: 'Research & Strategy Director', dept: 'strategy', hue: 215, description: 'Deep research and long-range strategy across your goals.', objective: 'Learn what you want researched and how you decide.', resp: ['Deep research on request', 'Comparing strategic options', 'Long-range goal strategy'], excl: ['Does not act on plans owned by other Directors', 'Does not present guesses as sourced fact'], tone: 'Separates evidence, inference and opinion every time. Cannot browse the live web here: says so.', data: [], collab: [], questions: GENERIC('strategy and research') },
];
const ID = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const nowIso = () => new Date().toISOString();
const agoTxt = (iso) => { if (!iso) return 'never'; const m = Math.round((Date.now() - new Date(iso)) / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; if (m < 1440) return Math.round(m / 60) + ' h ago'; return Math.round(m / 1440) + ' d ago'; };

function mk(t) { return { id: 'dir_' + t.id, tpl: t.id, name: t.name, dept: t.dept, hue: t.hue, description: t.description, objective: t.objective, resp: [...t.resp], excl: [...t.excl], tone: t.tone, data: [...t.data], collab: t.collab.map((c) => 'dir_' + c), questions: [...t.questions], status: 'active', onboarded: false, created: nowIso(), lastAt: null }; }
function seed() { return { v: 1, directors: TPL.map(mk), memory: [], sessions: [], plans: [], assignments: [], knowledge: [], meetings: [], approvals: [], activity: [], audit: [], jarvis: [] }; }
BLANK[KEY] = seed;
const D = () => { const d = doc(KEY); for (const k of Object.keys(seed())) if (d[k] === undefined) d[k] = seed()[k]; return d; };
const save = () => persist(KEY);
const dirs = () => D().directors;
const dir = (id) => dirs().find((x) => x.id === id);
const live = () => dirs().filter((d) => d.status !== 'archived');
const log = (actor, text) => { const a = D().activity; a.unshift({ at: nowIso(), actor, text }); a.length = Math.min(a.length, 80); };
const audit = (actor, action, detail) => { const a = D().audit; a.unshift({ at: nowIso(), actor, action, detail }); a.length = Math.min(a.length, 300); };

// ---------- memory (the Intelligence Profile) ----------
const mem = (id) => D().memory.filter((m) => m.dir === id);
const memLive = (id) => mem(id).filter((m) => m.status === 'confirmed' || m.status === 'proposed');
function addMem(dirId, section, text, prov, status, quote) {
  text = String(text || '').trim(); if (!text || !SEC_IDS.includes(section)) return null;
  const dup = mem(dirId).find((m) => ['confirmed', 'proposed'].includes(m.status) && norm(m.text) === norm(text));
  if (dup) { if (dup.status === 'proposed' && status === 'confirmed') { dup.status = 'confirmed'; dup.prov = prov; dup.quote = quote || dup.quote; } return null; }
  const m = { id: ID('m'), dir: dirId, section, text, prov, status, quote: quote || null, at: nowIso(), rev: [] };
  D().memory.push(m); return m;
}
function absorb(d, sess, items) {
  const said = sess.msgs.filter((m) => m.r === 'me').map((m) => norm(m.t)).join(' | ');
  let auto = 0, prop = 0;
  for (const it of (items || []).slice(0, 8)) {
    const q = norm(it.quote); const verbatim = q.length >= 8 && said.includes(q);
    if (it.kind === 'stated' && verbatim) { if (addMem(d.id, it.section, it.text, 'stated', 'confirmed', it.quote)) auto++; }
    else if (addMem(d.id, it.section, it.text, it.kind === 'recommendation' ? 'recommendation' : 'inferred', 'proposed', verbatim ? it.quote : null)) prop++;
  }
  return { auto, prop };
}

// ---------- Hub data, scoped per Director ----------
function dxData(cats) {
  if (!cats.length) return null; let s; try { s = snapshot(21); } catch { return null; }
  const o = { today: s.today, note: s.note }, days = (f) => (s.days || []).map((d) => ({ date: d.date, ...f(d) }));
  if (cats.includes('profile')) o.athlete = s.athlete;
  if (cats.includes('training')) { o.training = days((d) => ({ sessions: d.training })); o.testsAndPRs = s.testsAndPRs; o.streaks = s.streaks; o.thisWeek = s.thisWeek; o.lastWeek = s.lastWeek; }
  if (cats.includes('shooting')) { o.shooting = s.shooting; o.games = s.games; }
  if (cats.includes('nutrition')) o.nutrition = days((d) => ({ food: d.food, waterOz: d.waterOz, waterGoal: d.waterGoal }));
  if (cats.includes('recovery')) o.recovery = days((d) => ({ sleepH: d.sleepH, energy1to5: d.energy1to5, soreness1to5: d.soreness1to5, restingHR: d.restingHR, hrv: d.hrv, recoveryScore: d.recoveryScore }));
  if (cats.includes('body')) { o.bodyWeight = s.bodyWeight; o.bodyFat = s.bodyFat; }
  return o;
}
const RULES = `Rules: Use ONLY the data given. null or missing = "not recorded": say so, never treat it as zero, never invent numbers. No medical diagnoses; for pain or injury say see a trainer or doctor. Never encourage restrictive eating or weight cutting: the user is a growing teen athlete. Correlation is not causation. You cannot browse the live web; say so if asked and answer from general knowledge, labeled that way.`;
function sysPrompt(d, o = {}) {
  const ms = memLive(d.id), conf = ms.filter((m) => m.status === 'confirmed'), prop = ms.filter((m) => m.status === 'proposed');
  const fmt = (m) => `- [${m.section}] ${m.text}${m.prov === 'stated' ? ' (their own words)' : m.prov === 'confirmed' ? ' (they confirmed this)' : ''}`;
  const data = o.noData ? null : dxData(d.data);
  const roster = d.collab.map(dir).filter((x) => x && x.status === 'active');
  return `You are ${d.name}, a specialist Director in the user's personal network, reporting to JARVIS (the chief intelligence officer). The user is the decision-maker; you advise, plan and ask. You are one of several Directors with separate responsibilities.
YOUR RESPONSIBILITIES: ${d.resp.join('; ')}.
YOU DO NOT: ${d.excl.join('; ')}. Outside your scope, name the right Director instead of answering.
STYLE: ${d.tone}
${RULES}
WHAT YOU KNOW ABOUT THE USER (confirmed, treat as their views):\n${conf.map(fmt).join('\n') || '- Nothing confirmed yet.'}
UNCONFIRMED GUESSES (YOUR OWN inferences, NOT the user's beliefs; never state them as the user's views, ask if relevant):\n${prop.map(fmt).join('\n') || '- None.'}
${data ? `USER DATA FROM THE HUB (only the categories you are permitted: ${d.data.join(', ')}):\n${JSON.stringify(data)}` : 'You have no access to the user\'s Hub data.'}
${o.roster === false ? '' : `DIRECTORS YOU MAY CONSULT: ${roster.map((x) => x.name).join(', ') || 'none'}.`}`;
}

// ---------- AI plumbing ----------
const run = (prompt) => askAI(prompt, true);
const busy = new Set();
const errTxt = (e) => (typeof aiError === 'function' ? aiError(e) : e?.message || 'Something went wrong.');
function withBusy(key, fn) { return async (...a) => { if (busy.has(key)) return; busy.add(key); refresh(); try { return await fn(...a); } catch (e) { toast(errTxt(e)); console.error(e); } finally { busy.delete(key); refresh(); } }; }

// ---------- chat ----------
const transcript = (sess) => sess.msgs.slice(-26).map((m) => (m.r === 'me' ? `USER: ${m.t}` : m.r === 'sys' ? `[${m.t}${m.ans ? ': ' + m.ans : ''}]` : `YOU: ${m.t}`)).join('\n');
async function turn(d, sess, userText) {
  if (userText) sess.msgs.push({ r: 'me', t: userText, at: nowIso() });
  const q = d.questions, onb = sess.onboarding;
  const prompt = `TASK:chat
${sysPrompt(d)}
${onb ? `MODE: ONBOARDING INTERVIEW (about 15 minutes). Ask ONE question at a time, in this order, following up when an answer is vague or interesting. Do not give recommendations until you understand them. Questions: ${q.map((x, i) => `${i + 1}. ${x}`).join(' ')} When every topic has been covered, set "done": true and make "reply" a short summary of what you learned.` : 'MODE: normal conversation. Be useful and specific; use the data when it matters.'}
CONVERSATION SO FAR:\n${transcript(sess) || '(none yet)'}
${userText ? '' : 'Begin the conversation now: greet briefly and ask your first question.'}
Return JSON: {"reply": string, "consult": [{"to": string (exact Director name from your list), "question": string}] (0-2, only when truly needed), "memory": [{"section": one of ${SEC_IDS.join('|')}, "text": string (a short third-person statement about the user), "quote": string (the user's exact words that support it, copied verbatim, or ""), "kind": "stated"|"inferred"|"recommendation"}] (only things learned in the LAST user message; "stated" only if the user said it directly), "plan": null | {"title": string, "objective": string, "steps": [string]} (only if the user asked for a plan), "done": boolean}`;
  let r = await run(prompt);
  let reply = String(r.reply || '').trim();
  const cons = (r.consult || []).slice(0, 2).map((c) => ({ to: live().find((x) => norm(x.name) === norm(c.to) && d.collab.includes(x.id)), q: c.question })).filter((c) => c.to && c.q);
  if (cons.length) {
    const res = await Promise.all(cons.map(async (c) => { try { const a = await run(`TASK:consult\n${sysPrompt(c.to, { roster: false })}\n${d.name} asks you a question for the user's benefit. Answer within your own responsibilities only, in under 120 words, and say what you don't know.\nQUESTION: ${c.q}\nReturn JSON: {"answer": string}`); audit(d.id, 'collaboration', `${d.name} consulted ${c.to.name}`); return { c, a: String(a.answer || '').trim() }; } catch { return { c, a: '' }; } }));
    for (const x of res) sess.msgs.push({ r: 'sys', t: `Consulted ${x.c.to.name}`, ans: x.a || 'no answer' });
    const r2 = await run(`TASK:chat-final\n${sysPrompt(d)}\nCONVERSATION SO FAR:\n${transcript(sess)}\nYou consulted other Directors (above). Now give the user your final reply, crediting what each said and noting any disagreement. Return JSON: {"reply": string}`);
    reply = String(r2.reply || reply).trim();
  }
  if (reply) sess.msgs.push({ r: 'dir', t: reply, at: nowIso() });
  const got = absorb(d, sess, r.memory);
  if (got.auto || got.prop) log(d.name, `${got.auto ? got.auto + ' stated' : ''}${got.auto && got.prop ? ' · ' : ''}${got.prop ? got.prop + ' proposed' : ''} profile entr${got.auto + got.prop === 1 ? 'y' : 'ies'}`);
  if (r.plan && r.plan.title) { D().plans.push({ id: ID('p'), dir: d.id, title: r.plan.title, objective: r.plan.objective || '', steps: (r.plan.steps || []).map(String), status: 'draft', at: nowIso() }); audit(d.id, 'plan.draft', r.plan.title); log(d.name, `drafted plan "${r.plan.title}"`); }
  if (onb && r.done) { d.onboarded = true; sess.onboarding = false; sess.title = 'Onboarding'; log(d.name, 'finished onboarding'); toast(`${d.name} finished onboarding. Review its profile.`); }
  if (!sess.title || sess.title === 'New session') sess.title = (userText || 'Session').slice(0, 48);
  d.lastAt = nowIso(); save();
}

// ---------- approvals ----------
function requestApproval(d, kind, title, detail, payload, origin) {
  const lvl = levelOf(kind);
  const a = { id: ID('ap'), dir: d.id, kind, level: lvl, title, detail: detail || '', payload: payload || {}, origin: origin || 'direct', status: 'pending', at: nowIso() };
  D().approvals.push(a); audit(d.id, 'approval.requested', `L${lvl} ${kind}: ${title}`); save(); return a;
}
function decide(id, ok) {
  const a = D().approvals.find((x) => x.id === id); if (!a || a.status !== 'pending') return;
  a.status = ok ? 'approved' : 'declined'; a.decidedAt = nowIso(); audit('user', 'approval.' + a.status, a.title);
  if (ok) {
    if (a.kind === 'plan.activate') { const p = D().plans.find((x) => x.id === a.payload.planId); if (p) { p.status = 'active'; a.result = 'Plan activated.'; } }
    else if (a.kind === 'cross_department.commit') { D().plans.push({ id: ID('p'), dir: a.dir, title: a.payload.title || a.title, objective: a.payload.detail || a.detail, steps: [], status: 'active', at: nowIso(), from: 'meeting' }); a.result = 'Added as an active plan.'; }
    else a.result = 'Approved.';
  }
  log('You', `${ok ? 'approved' : 'declined'}: ${a.title}`); save();
}
const pending = () => D().approvals.filter((a) => a.status === 'pending');

// ---------- assignments & research ----------
async function runAssignment(a) {
  const d = dir(a.dir); if (!d) return; a.status = 'running'; save();
  try {
    const r = await run(`TASK:assign\n${sysPrompt(d)}\nASSIGNMENT${a.kind === 'research' ? ' (research)' : ''}: ${a.title}\n${a.detail || ''}\nProduce the deliverable. ${a.kind === 'research' ? 'You have NO live web access: write from general knowledge and mark anything the user should verify. ' : ''}Return JSON: {"result": string (the full deliverable, plain text, short paragraphs and dashes), "needsApproval": null | {"kind": "plan.activate"|"schedule.change", "title": string}}`);
    a.result = String(r.result || '').trim(); a.status = 'done'; a.doneAt = nowIso(); d.lastAt = nowIso();
    if (r.needsApproval?.title) requestApproval(d, levelOf(r.needsApproval.kind) === 2 ? r.needsApproval.kind : 'schedule.change', r.needsApproval.title, 'Raised by assignment: ' + a.title, {}, 'assignment');
    log(d.name, `completed "${a.title}"`);
  } catch (e) { a.status = 'failed'; a.error = errTxt(e); }
  save();
}

// ---------- meetings ----------
const runningMtg = new Set();
async function runMeeting(m) {
  if (runningMtg.has(m.id)) return; runningMtg.add(m.id); m.status = 'running'; save(); refresh();
  const parts = m.parts.map(dir).filter(Boolean), names = (id) => dir(id)?.name || 'Director';
  try {
    if (m.phase === 'positions') {
      await Promise.all(parts.filter((d) => !m.positions[d.id] || m.positions[d.id].error).map(async (d) => {
        try { m.positions[d.id] = await run(`TASK:position\n${sysPrompt(d, { roster: false })}\nYou are in a Director meeting. OBJECTIVE: ${m.objective}\nOther attendees: ${parts.filter((x) => x.id !== d.id).map((x) => x.name).join(', ')}. State your position from YOUR domain only. Return JSON: {"position": string (under 120 words), "recommendations": [string], "concerns": [string]}`); }
        catch (e) { m.positions[d.id] = { error: errTxt(e) }; }
      }));
      save(); m.phase = 'challenges'; save(); refresh();
    }
    if (m.phase === 'challenges') {
      const ok = parts.filter((d) => m.positions[d.id] && !m.positions[d.id].error);
      await Promise.all(ok.filter((d) => !m.challenges[d.id] || m.challenges[d.id].error).map(async (d) => {
        const others = ok.filter((x) => x.id !== d.id).map((x) => `${x.name}: ${m.positions[x.id].position} Recommends: ${(m.positions[x.id].recommendations || []).join('; ')}`).join('\n');
        try { m.challenges[d.id] = await run(`TASK:challenge\n${sysPrompt(d, { roster: false })}\nMeeting objective: ${m.objective}\nYour position: ${m.positions[d.id].position}\nThe others said:\n${others}\nChallenge them where they conflict with your responsibilities; agree where they are right. Return JSON: {"agrees": [{"director": string, "point": string}], "disagrees": [{"director": string, "point": string, "why": string}], "revised": string (your position after hearing them, or "" if unchanged)}`); }
        catch (e) { m.challenges[d.id] = { error: errTxt(e) }; }
      }));
      m.phase = 'synthesis'; save(); refresh();
    }
    if (m.phase === 'synthesis') {
      const dump = parts.filter((d) => m.positions[d.id] && !m.positions[d.id].error).map((d) => `${d.name}: ${m.positions[d.id].position}\n  Recommends: ${(m.positions[d.id].recommendations || []).join('; ')}\n  Concerns: ${(m.positions[d.id].concerns || []).join('; ')}\n  After discussion: ${m.challenges[d.id]?.revised || '(unchanged)'}\n  Disagrees: ${(m.challenges[d.id]?.disagrees || []).map((x) => `${x.director}: ${x.point}`).join(' / ') || 'none'}`).join('\n\n');
      const s = await run(`TASK:synthesis\nYou are JARVIS, the chief intelligence officer, reconciling a Director meeting for the user. Be honest about real disagreements; do not paper over them. Never commit anything: proposed actions only.\nOBJECTIVE: ${m.objective}\nPOSITIONS:\n${dump}\nReturn JSON: {"summary": string, "agreements": [string], "disagreements": [{"topic": string, "positions": string}], "tradeoffs": [string], "resolution": string, "actions": [{"director": string (exact Director name who would own it), "title": string, "detail": string}]}`);
      s.actions = (s.actions || []).slice(0, 5).map((a) => { const d = parts.find((x) => norm(x.name) === norm(a.director)) || parts[0]; const ap = requestApproval(d, 'cross_department.commit', a.title, a.detail, { title: a.title, detail: a.detail }, 'meeting'); return { id: ap.id, dir: d.id, title: a.title }; });
      m.synthesis = s; m.phase = 'done'; m.status = 'done'; log('JARVIS', `meeting finished: ${m.objective.slice(0, 60)}`); audit('jarvis', 'meeting.done', m.objective); save();
    }
  } catch (e) { m.status = 'failed'; m.error = errTxt(e); save(); }
  finally { runningMtg.delete(m.id); refresh(); }
}
function settleMeetings() { for (const m of D().meetings) if (m.status === 'running' && !runningMtg.has(m.id)) { m.status = 'paused'; } }

// ---------- oversight ----------
const STOP = new Set('with that this from your have will their about into more than other what when which while also does not only them they been being over such like make sure each both'.split(' '));
const toks = (d) => new Set(norm(d.resp.join(' ')).split(' ').filter((w) => w.length > 3 && !STOP.has(w)));
function overlaps() {
  const A = live().filter((d) => d.status === 'active'), out = [];
  for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = toks(A[i]), b = toks(A[j]), inter = [...a].filter((w) => b.has(w)); const u = new Set([...a, ...b]).size; if (inter.length >= 3 && inter.length / u >= 0.25) out.push({ a: A[i], b: A[j], words: inter.slice(0, 4) }); }
  return out;
}
function attention() {
  const out = [];
  for (const d of live()) {
    if (d.status !== 'active') continue;
    if (!d.onboarded && !D().sessions.some((s) => s.dir === d.id)) out.push(`${d.name}: not onboarded yet, so it knows nothing about you.`);
    else if (d.lastAt && Date.now() - new Date(d.lastAt) > 14 * 864e5) out.push(`${d.name}: no activity in ${Math.round((Date.now() - new Date(d.lastAt)) / 864e5)} days.`);
    const n = mem(d.id).filter((m) => m.status === 'proposed').length; if (n >= 3) out.push(`${d.name}: ${n} guesses waiting for you to confirm or dismiss.`);
  }
  return out;
}

// ---------- UI state ----------
let sel = null, tab = 'conversation', sessId = null, draft = '', mtgSel = null, mic = false, studio = null, histQ = '', apTab = 'pending';
const av = (d, n = 44) => `<span class="dx-av" style="--h:${d.hue};width:${n}px;height:${n}px;font-size:${Math.round(n * 0.38)}px">${esc(d.name.split(/[ &]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join(''))}</span>`;
const chipS = (s) => `<span class="dx-chip st-${s}">${s === 'active' ? 'Active' : s === 'paused' ? 'Paused' : 'Archived'}</span>`;
const provChip = (m) => `<span class="dx-prov p-${m.prov}${m.status === 'proposed' ? ' unconf' : ''}">${m.status === 'proposed' ? 'Unconfirmed · ' : ''}${PROV[m.prov]}</span>`;
const aiNote = () => (aiOn() ? '' : aiUnavailable());
const summary = (d) => { const m = mem(d.id), c = m.filter((x) => x.status === 'confirmed').length, p = m.filter((x) => x.status === 'proposed').length; return d.onboarded || c ? `${c} confirmed in profile${p ? ` · ${p} to review` : ''}` : 'Not onboarded yet. Start the conversation so it can learn how you think.'; };
const activePlans = (d) => D().plans.filter((p) => p.dir === d.id && p.status === 'active').length;

// ---------- HQ ----------
function card(d) {
  return `<article class="dx-card${d.status !== 'active' ? ' dim' : ''}" style="--h:${d.hue}"><div class="dx-top">${av(d, 46)}<div class="dx-id"><h3>${esc(d.name)}</h3><span class="muted tiny">${esc(DEPTS.find((x) => x[0] === d.dept)?.[1] || '')}</span></div>${chipS(d.status)}</div>
    <p class="small dx-desc">${esc(d.description)}</p>
    <div class="dx-meta"><span>${activePlans(d)} active plan${activePlans(d) === 1 ? '' : 's'}</span><span>Last: ${agoTxt(d.lastAt)}</span></div>
    <div class="dx-obj"><b>Objective</b> ${esc(d.objective || 'Not set')}</div>
    <div class="dx-intel small">🧠 ${esc(summary(d))}</div>
    <div class="row dx-acts"><button type="button" class="btn primary sm" data-dx="open" data-id="${d.id}" data-tab="conversation">🎙 Talk</button><button type="button" class="btn sm" data-dx="open" data-id="${d.id}" data-tab="plans">Workspace</button><button type="button" class="btn ghost sm" data-dx="open" data-id="${d.id}" data-tab="profile">Profile</button></div></article>`;
}
function hq(el) {
  const A = live(), act = A.filter((d) => d.status === 'active').length, P = pending(), ov = overlaps(), at = attention();
  const arch = dirs().filter((d) => d.status === 'archived'), q = D().assignments.filter((a) => a.status === 'queued').length;
  el.innerHTML = `<section class="hub-head"><h1>Director Headquarters</h1><p class="hub-sum">Your personal network of specialist Directors, coordinated by JARVIS. They read your Hub data (only what you grant each one) and propose; you decide.</p></section>${aiNote()}
  <section class="card dx-jv"><h3>JARVIS <span class="ai-badge">Chief Intelligence Officer</span></h3><p class="small muted" style="margin:2px 0 8px">Ask anything. JARVIS routes it to the right Director, or convenes a meeting when it crosses departments.</p>
    <div class="row"><input id="dx-jin" type="text" placeholder="Ask JARVIS anything…" aria-label="Ask JARVIS" value="${esc(draft)}" style="flex:1;min-width:180px"><button type="button" class="btn" data-dx="mic" data-target="dx-jin" aria-label="Dictate">🎙</button><button type="button" class="btn primary" data-dx="jarvis"${busy.has('jarvis') ? ' disabled' : ''}>${busy.has('jarvis') ? 'Thinking…' : 'Ask'}</button></div>
    ${D().jarvis.length ? (() => { const j = D().jarvis[0]; return `<div class="dx-jans"><p>${esc(j.answer)}</p><div class="row">${(j.route || []).map((n) => live().find((d) => norm(d.name) === norm(n))).filter(Boolean).map((d) => `<button type="button" class="btn sm" data-dx="open" data-id="${d.id}" data-tab="conversation">Talk to ${esc(d.name.replace(' Director', ''))}</button>`).join('')}${j.meeting && (j.route || []).length > 1 ? `<button type="button" class="btn sm primary" data-dx="jmeet">Convene a meeting</button>` : ''}</div></div>`; })() : ''}</section>
  <div class="dx-stats"><div><b>${act}</b><small>Active Directors</small></div><div><b>${D().plans.filter((p) => p.status === 'active').length}</b><small>Ongoing plans</small></div><div class="${P.length ? 'warn' : ''}"><b>${P.length}</b><small>Pending decisions</small></div><div><b>${D().meetings.length}</b><small>Meetings</small></div></div>
  <div class="row dx-top-acts"><button type="button" class="btn primary" data-dx="goto" data-sub="create">＋ Create Director</button><button type="button" class="btn" data-dx="goto" data-sub="meetings">Director Meetings</button>${q ? `<button type="button" class="btn" data-dx="runq">Run ${q} queued assignment${q > 1 ? 's' : ''}</button>` : ''}</div>
  ${P.length ? `<section class="card"><div class="card-head"><h3>Pending decisions</h3><button type="button" class="btn sm" data-dx="goto" data-sub="decisions">Review all</button></div>${P.slice(0, 3).map((a) => `<div class="li"><div><div class="t">${esc(a.title)}</div><div class="s">${esc(dir(a.dir)?.name || '')} · Level ${a.level} · ${LEVEL_NAME[a.level]}</div></div></div>`).join('')}</section>` : ''}
  ${DEPTS.map(([id, name, desc]) => { const L = A.filter((d) => d.dept === id && d.status !== 'archived'); return L.length ? `<section class="dx-dept"><div class="dx-dh"><h2>${name}</h2><span class="muted small">${desc}</span></div><div class="dx-grid">${L.map(card).join('')}</div></section>` : ''; }).join('')}
  <div class="grid two"><section class="card"><h3>JARVIS oversight</h3>${ov.length || at.length ? `<ul class="dx-ul">${ov.map((o) => `<li>${esc(o.a.name)} and ${esc(o.b.name)} may overlap (${esc(o.words.join(', '))}).</li>`).join('')}${at.slice(0, 6).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="small muted">No overlaps or stale Directors detected.</p>'}</section>
  <section class="card"><h3>Recent activity</h3>${D().activity.length ? `<ul class="dx-ul">${D().activity.slice(0, 7).map((a) => `<li><b>${esc(a.actor)}</b> ${esc(a.text)} <span class="muted tiny">${agoTxt(a.at)}</span></li>`).join('')}</ul>` : '<p class="small muted">Nothing yet. Activity appears as you work with your Directors.</p>'}</section></div>
  ${arch.length ? `<section class="card"><h3>Archived (${arch.length})</h3>${arch.map((d) => `<div class="li"><div class="row">${av(d, 30)}<span>${esc(d.name)}</span></div><button type="button" class="btn sm" data-dx="restore" data-id="${d.id}">Restore</button></div>`).join('')}</section>` : ''}
  <p class="tiny muted">Directors run only while the Hub is open. Research is from the model's knowledge, not the live web.</p>`;
}

// ---------- workspace ----------
const TABS = [['conversation', 'Conversation'], ['profile', 'Profile'], ['plans', 'Plans'], ['assignments', 'Assignments'], ['knowledge', 'Knowledge'], ['history', 'History']];
function workspace(el, d) {
  el.innerHTML = `<section class="dx-wh" style="--h:${d.hue}"><button type="button" class="icon-btn" data-dx="back" aria-label="Back to Headquarters">‹</button>${av(d, 44)}<div class="dx-id"><h2>${esc(d.name)}</h2><span class="muted small">${esc(d.objective)}</span></div>${chipS(d.status)}<button type="button" class="icon-btn" data-dx="settings" data-id="${d.id}" aria-label="Director settings">⚙</button></section>
  <nav class="dx-tabs" aria-label="Director sections">${TABS.map(([k, l]) => `<button type="button" data-dx="tab" data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</nav><div id="dx-body" class="view"></div>`;
  const b = el.querySelector('#dx-body'); ({ conversation: tabChat, profile: tabProfile, plans: tabPlans, assignments: tabAssign, knowledge: tabKnow, history: tabHist })[tab](b, d);
}
function tabChat(el, d) {
  const S = D().sessions.filter((s) => s.dir === d.id).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  let s = S.find((x) => x.id === sessId) || S[0]; if (s) sessId = s.id;
  const thinking = busy.has('chat:' + d.id);
  const msgs = s ? s.msgs.map((m) => m.r === 'sys' ? `<div class="dx-sys">↔ ${esc(m.t)}${m.ans ? `<details><summary>What they said</summary><p>${esc(m.ans)}</p></details>` : ''}</div>` : `<div class="msg ${m.r === 'me' ? 'me' : 'ai'}">${esc(m.t)}</div>`).join('') : '';
  const onb = !d.onboarded;
  el.innerHTML = `${aiNote()}${onb && !(s && s.onboarding) ? `<div class="card dx-onb"><b>Start onboarding (about 15 minutes)</b><p class="small muted">${esc(d.name)} will ask ${d.questions.length} questions, one at a time, and write what it learns into an editable profile. Anything it guesses is labeled as a guess until you confirm it.</p><button type="button" class="btn primary" data-dx="onboard" data-id="${d.id}"${aiOn() ? '' : ' disabled'}>Begin onboarding</button></div>` : ''}
  <div class="row-between"><div class="row"><select id="dx-sess" aria-label="Session" style="width:auto;max-width:60vw">${S.map((x) => `<option value="${x.id}"${x.id === sessId ? ' selected' : ''}>${esc(x.title || 'New session')}${x.onboarding && x.title !== 'Onboarding' ? ' (onboarding)' : ''}</option>`).join('') || '<option>No sessions yet</option>'}</select></div><button type="button" class="btn sm" data-dx="newsess" data-id="${d.id}">New session</button></div>
  ${s && s.onboarding ? `<div class="notice">Onboarding in progress. <button type="button" class="linkish" data-dx="finishonb" data-id="${d.id}">Finish early</button></div>` : ''}
  <div class="card"><div class="chat" id="dx-chat">${msgs || '<p class="muted small">Say hello, or ask something. This Director only sees its own memory and the Hub data you granted it.</p>'}${thinking ? '<div class="msg ai muted">Thinking…</div>' : ''}</div>
  <div class="dx-compose"><textarea id="dx-in" rows="2" placeholder="Message ${esc(d.name.replace(' Director', ''))}…" aria-label="Message">${esc(draft)}</textarea><div class="dx-cbtn"><button type="button" class="btn dx-mic${mic ? ' on' : ''}" data-dx="mic" data-target="dx-in" aria-label="Dictate">🎙</button><button type="button" class="btn primary" data-dx="send" data-id="${d.id}"${thinking || !aiOn() ? ' disabled' : ''}>Send</button></div></div></div>`;
  const c = el.querySelector('#dx-chat'); if (c) c.scrollTop = c.scrollHeight;
}
function tabProfile(el, d) {
  const all = mem(d.id), props = all.filter((m) => m.status === 'proposed');
  el.innerHTML = `<section class="card"><div class="card-head"><div><h3>Intelligence Profile</h3><span class="sub">What ${esc(d.name)} understands about you. Edit anything; your edits always win.</span></div><button type="button" class="btn sm" data-dx="addmem" data-id="${d.id}">＋ Add entry</button></div>
  <div class="dx-legend">${Object.entries(PROV).map(([k, v]) => `<span class="dx-prov p-${k}">${v}</span>`).join('')}</div>
  ${props.length ? `<div class="notice warn"><b>${props.length} AI guess${props.length > 1 ? 'es' : ''} waiting.</b> These are the Director's own interpretations. They do not count as your beliefs until you confirm them.</div>` : ''}</section>
  ${SECTIONS.map(([k, l]) => { const L = all.filter((m) => m.section === k && m.status !== 'rejected' && m.status !== 'retired'); return `<section class="card"><h3>${l}</h3>${L.length ? L.map((m) => `<div class="dx-mem${m.status === 'proposed' ? ' unconf' : ''}"><div><p>${esc(m.text)}</p><div class="row">${provChip(m)}${m.quote ? `<span class="tiny muted">“${esc(m.quote)}”</span>` : ''}</div></div><div class="dx-ma">${m.status === 'proposed' ? `<button type="button" class="btn sm primary" data-dx="memok" data-id="${m.id}">Confirm</button><button type="button" class="btn sm" data-dx="memno" data-id="${m.id}">Dismiss</button>` : ''}<button type="button" class="btn sm ghost" data-dx="memedit" data-id="${m.id}">Edit</button><button type="button" class="btn sm ghost" data-dx="memret" data-id="${m.id}">Retire</button></div></div>`).join('') : '<p class="small muted">Nothing here yet.</p>'}</section>`; }).join('')}
  <section class="card"><h3>Role & permissions</h3><p class="small"><b>Responsibilities:</b> ${esc(d.resp.join('; '))}</p><p class="small"><b>Does not:</b> ${esc(d.excl.join('; '))}</p><p class="small"><b>Hub data it can read:</b> ${d.data.length ? esc(d.data.map((c) => CATS.find((x) => x[0] === c)?.[1] || c).join(', ')) : 'none'}</p><p class="small"><b>May consult:</b> ${esc(d.collab.map((c) => dir(c)?.name).filter(Boolean).join(', ') || 'no one')}</p></section>`;
}
function tabPlans(el, d) {
  const L = D().plans.filter((p) => p.dir === d.id && p.status !== 'archived'), ap = pending().filter((a) => a.dir === d.id);
  el.innerHTML = `<section class="card"><div class="card-head"><div><h3>Plans</h3><span class="sub">Drafts are free. Activating or changing a plan needs your approval.</span></div><button type="button" class="btn sm" data-dx="askplan" data-id="${d.id}">Ask for a plan</button></div>
  ${L.length ? L.map((p) => { const pa = ap.find((a) => a.payload.planId === p.id); return `<div class="dx-plan"><div class="row-between"><b>${esc(p.title)}</b><span class="dx-chip ${p.status === 'active' ? 'st-active' : ''}">${p.status === 'active' ? 'Active' : pa ? 'Awaiting your approval' : 'Draft'}</span></div>${p.objective ? `<p class="small muted">${esc(p.objective)}</p>` : ''}${p.steps?.length ? `<ol class="dx-ol">${p.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}<div class="row">${p.status === 'draft' && !pa ? `<button type="button" class="btn sm primary" data-dx="planact" data-id="${p.id}">Request activation</button>` : ''}${pa ? `<button type="button" class="btn sm" data-dx="goto" data-sub="decisions">Review decision</button>` : ''}<button type="button" class="btn sm ghost" data-dx="planarch" data-id="${p.id}">Archive</button></div></div>`; }).join('') : '<div class="empty"><b>No plans yet</b><p>Ask the Director for a plan, or have a conversation and ask it to put one together.</p></div>'}</section>`;
}
function tabAssign(el, d) {
  const L = D().assignments.filter((a) => a.dir === d.id).sort((a, b) => b.at.localeCompare(a.at));
  el.innerHTML = `${aiNote()}<section class="card"><h3>Give an assignment</h3><p class="small muted">Directors only work while the Hub is open. Queue things and run them when you are ready. Research here is from the model's knowledge, not the live web, and says so.</p>
  <div class="stack"><label>What should ${esc(d.name.replace(' Director', ''))} do?<input id="dx-at" type="text" placeholder="e.g. Compare 3 ways to progress my squat for the next 6 weeks"></label><label>Details (optional)<textarea id="dx-ad" rows="2"></textarea></label><div class="row"><button type="button" class="btn primary" data-dx="addassign" data-id="${d.id}" data-kind="task">Run now</button><button type="button" class="btn" data-dx="addassign" data-id="${d.id}" data-kind="queue">Queue it</button><button type="button" class="btn" data-dx="addassign" data-id="${d.id}" data-kind="research">Research it</button></div></div></section>
  ${L.map((a) => `<section class="card"><div class="row-between"><b>${esc(a.title)}</b><span class="dx-chip">${a.status === 'queued' ? 'Queued' : a.status === 'running' ? 'Working…' : a.status === 'done' ? 'Done' : 'Failed'}${a.kind === 'research' ? ' · research' : ''}</span></div>${a.detail ? `<p class="small muted">${esc(a.detail)}</p>` : ''}${a.result ? `<div class="dx-result">${esc(a.result)}</div>${a.kind === 'research' ? '<p class="tiny muted">From the model\'s knowledge, not live web sources. Verify before relying on it.</p>' : ''}<div class="row"><button type="button" class="btn sm" data-dx="tokb" data-id="${a.id}">Save to Knowledge</button></div>` : ''}${a.error ? `<p class="small" style="color:var(--danger)">${esc(a.error)}</p>` : ''}${a.status === 'queued' || a.status === 'failed' ? `<button type="button" class="btn sm primary" data-dx="runone" data-id="${a.id}"${aiOn() ? '' : ' disabled'}>${a.status === 'failed' ? 'Retry' : 'Run now'}</button>` : ''}</section>`).join('')}`;
}
function tabKnow(el, d) {
  const L = D().knowledge.filter((k) => k.dir === d.id).sort((a, b) => b.at.localeCompare(a.at));
  el.innerHTML = `<section class="card"><div class="card-head"><div><h3>Knowledge</h3><span class="sub">Notes this Director can draw on. Only this Director sees them.</span></div><button type="button" class="btn sm" data-dx="addk" data-id="${d.id}">＋ Add note</button></div>${L.length ? L.map((k) => `<div class="dx-mem"><div><b>${esc(k.title)}</b><p class="small">${esc(k.text).slice(0, 500)}</p><span class="tiny muted">${esc(k.src || 'You')} · ${agoTxt(k.at)}</span></div><button type="button" class="btn sm ghost" data-dx="delk" data-id="${k.id}">Delete</button></div>`).join('') : '<div class="empty"><b>No notes yet</b><p>Save an assignment result here, or add your own notes.</p></div>'}</section>`;
}
function tabHist(el, d) {
  const S = D().sessions.filter((s) => s.dir === d.id).sort((a, b) => (b.at || '').localeCompare(a.at || '')), q = norm(histQ);
  const hit = (s) => !q || norm(s.title).includes(q) || s.msgs.some((m) => norm(m.t).includes(q));
  el.innerHTML = `<section class="card"><h3>History</h3><input id="dx-hq" type="search" placeholder="Search this Director's conversations" value="${esc(histQ)}" aria-label="Search history">${S.filter(hit).map((s) => `<button type="button" class="li-btn" data-dx="opensess" data-id="${s.id}"><div class="li" style="border:0;padding:0"><div><div class="t">${esc(s.title || 'Session')}</div><div class="s">${s.msgs.length} messages · ${agoTxt(s.at)}</div></div></div></button>`).join('') || '<p class="small muted">No matching sessions.</p>'}</section>
  <section class="card"><h3>Activity</h3>${D().audit.filter((a) => a.actor === d.id).slice(0, 12).map((a) => `<div class="li"><div><div class="t">${esc(a.action)}</div><div class="s">${esc(String(a.detail || ''))}</div></div><span class="tiny muted">${agoTxt(a.at)}</span></div>`).join('') || '<p class="small muted">Nothing logged yet.</p>'}</section>`;
}

// ---------- meetings view ----------
function meetings(el) {
  if (mtgSel) { const m = D().meetings.find((x) => x.id === mtgSel); if (m) return meetingView(el, m); mtgSel = null; }
  const A = live().filter((d) => d.status === 'active');
  el.innerHTML = `<section class="hub-head"><h1>Director Meetings</h1><p class="hub-sum">Directors state positions, challenge each other, and JARVIS reconciles them. Nothing is committed without your approval.</p></section>${aiNote()}
  <section class="card"><h3>Convene a meeting</h3><div class="stack"><label>What should they decide?<textarea id="dx-mo" rows="3" placeholder="How much time should I spend on physical development versus basketball skills?"></textarea></label><div><div class="small muted" style="margin-bottom:6px">Invite Directors</div><div class="chips" id="dx-mp">${A.map((d) => `<button type="button" class="chip" data-dx="mpick" data-id="${d.id}">${esc(d.name.replace(' Director', ''))}</button>`).join('')}</div></div><button type="button" class="btn primary" data-dx="startm"${aiOn() ? '' : ' disabled'}>Start meeting</button><p class="tiny muted">The meeting runs while this page is open. If you close it, it pauses and you can resume where it stopped.</p></div></section>
  <section><h3 style="margin:6px 2px">Previous meetings</h3>${D().meetings.length ? D().meetings.slice().reverse().map((m) => `<button type="button" class="card dx-mrow" data-dx="openm" data-id="${m.id}"><b>${esc(m.objective)}</b><span class="small muted">${m.parts.map((p) => dir(p)?.name.replace(' Director', '')).join(', ')} · ${m.status} · ${agoTxt(m.at)}</span></button>`).join('') : '<div class="empty"><b>No meetings yet</b><p>Convene one above, or ask JARVIS a cross-department question.</p></div>'}</section>`;
}
function meetingView(el, m) {
  const nm = (id) => dir(id)?.name || 'Director', P = { positions: 'Directors are stating their positions', challenges: 'Directors are challenging each other', synthesis: 'JARVIS is reconciling' };
  const ps = Object.entries(m.positions).map(([id, p]) => { const c = m.challenges[id]; return `<article class="dx-pos"><h4>${esc(nm(id))}</h4>${p.error ? `<p class="small" style="color:var(--danger)">Couldn't respond: ${esc(p.error)}</p>` : `<p>${esc(p.position)}</p>${(p.recommendations || []).length ? `<b class="small">Recommends</b><ul class="dx-ul">${p.recommendations.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${(p.concerns || []).length ? `<b class="small">Concerns</b><ul class="dx-ul">${p.concerns.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${c && !c.error ? `<div class="dx-ch">${(c.disagrees || []).map((x) => `<p><b>Disagrees with ${esc(x.director)}:</b> ${esc(x.point)}${x.why ? ` (${esc(x.why)})` : ''}</p>`).join('')}${(c.agrees || []).map((x) => `<p class="agree"><b>Agrees with ${esc(x.director)}:</b> ${esc(x.point)}</p>`).join('')}${c.revised ? `<p class="muted small">After discussion: ${esc(c.revised)}</p>` : ''}</div>` : ''}`}</article>`; }).join('');
  const s = m.synthesis;
  el.innerHTML = `<section class="hub-head"><button type="button" class="linkish" data-dx="mback">‹ All meetings</button><h1>Meeting</h1><p class="hub-sum">${esc(m.objective)}</p></section>
  <div class="dx-faces">${m.parts.map((p) => `<span class="dx-face">${dir(p) ? av(dir(p), 24) : ''}${esc(nm(p))}</span>`).join('')}</div>
  ${m.status === 'running' ? `<div class="notice">⏳ ${P[m.phase] || 'Working'}… keep this page open.</div>` : ''}
  ${m.status === 'paused' ? `<div class="notice warn"><b>Paused.</b> The page was closed or reloaded mid-meeting. What was gathered is kept. <button type="button" class="btn sm primary" data-dx="resumem" data-id="${m.id}"${aiOn() ? '' : ' disabled'}>Resume</button></div>` : ''}
  ${m.status === 'failed' ? `<div class="notice warn"><b>The meeting hit an error.</b> ${esc(m.error || '')} <button type="button" class="btn sm primary" data-dx="resumem" data-id="${m.id}">Retry</button></div>` : ''}
  ${ps ? `<section class="card"><h3>Each Director's position</h3>${ps}</section>` : ''}
  ${s ? `<section class="card dx-synth"><span class="ai-badge">JARVIS synthesis</span><p class="dx-sum">${esc(s.summary)}</p>${(s.agreements || []).length ? `<h4>Agreements</h4><ul class="dx-ul">${s.agreements.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${(s.disagreements || []).length ? `<h4>Disagreements</h4><ul class="dx-ul">${s.disagreements.map((x) => `<li><b>${esc(x.topic)}</b>${x.positions ? ': ' + esc(x.positions) : ''}</li>`).join('')}</ul>` : ''}${(s.tradeoffs || []).length ? `<h4>Trade-offs</h4><ul class="dx-ul">${s.tradeoffs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${s.resolution ? `<h4>Proposed resolution</h4><p>${esc(s.resolution)}</p>` : ''}${(s.actions || []).length ? `<h4>Needs your decision</h4><ul class="dx-ul">${s.actions.map((a) => { const ap = D().approvals.find((x) => x.id === a.id); return `<li>${esc(nm(a.dir))}: ${esc(a.title)} <em class="muted small">${ap?.status || ''}</em></li>`; }).join('')}</ul><button type="button" class="btn sm" data-dx="goto" data-sub="decisions">Review decisions</button>` : ''}</section>` : ''}`;
}

// ---------- decisions ----------
function decisions(el) {
  const P = pending(), H = D().approvals.filter((a) => a.status !== 'pending').slice().reverse();
  el.innerHTML = `<section class="hub-head"><h1>Decisions</h1><p class="hub-sum">Directors propose. You decide. Every request and decision is logged.</p></section>
  <div class="seg">${[['pending', `Pending (${P.length})`], ['decided', 'Decided'], ['audit', 'Audit log']].map(([k, l]) => `<button type="button" data-dx="aptab" data-tab="${k}" class="${apTab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  ${apTab === 'pending' ? (P.length ? P.map((a) => `<section class="card dx-ap l${a.level}"><div class="row-between"><b>${esc(a.title)}</b><span class="dx-lvl l${a.level}">Level ${a.level} · ${LEVEL_NAME[a.level]}</span></div><p class="small muted">${esc(dir(a.dir)?.name || '')}${a.origin === 'meeting' ? ' · from a meeting' : ''} · ${agoTxt(a.at)}</p>${a.detail ? `<p class="small">${esc(a.detail)}</p>` : ''}${a.level === 3 ? `<label class="check"><input type="checkbox" id="dx-auth-${a.id}"> I explicitly authorize this action.</label>` : ''}<div class="row"><button type="button" class="btn primary sm" data-dx="approve" data-id="${a.id}" data-l="${a.level}">Approve</button><button type="button" class="btn sm" data-dx="decline" data-id="${a.id}">Decline</button></div></section>`).join('') : '<div class="empty"><b>Nothing waiting</b><p>When a Director wants to activate a plan, commit across departments, or do anything consequential, it appears here first.</p></div>')
    : apTab === 'decided' ? (H.length ? H.map((a) => `<section class="card"><div class="row-between"><b>${esc(a.title)}</b><span class="dx-chip">${a.status}</span></div><p class="small muted">${esc(dir(a.dir)?.name || '')} · ${agoTxt(a.decidedAt)}</p>${a.result ? `<p class="small">${esc(a.result)}</p>` : ''}</section>`).join('') : '<div class="empty"><b>No decisions yet</b></div>')
    : `<section class="card">${D().audit.length ? D().audit.slice(0, 80).map((e) => `<div class="li"><div><div class="t">${esc(e.action)}</div><div class="s">${esc(e.actor.startsWith('dir_') ? dir(e.actor)?.name || e.actor : e.actor)} · ${esc(String(e.detail || '').slice(0, 140))}</div></div><span class="tiny muted">${agoTxt(e.at)}</span></div>`).join('') : '<p class="small muted">No entries yet.</p>'}</section>`}`;
}

// ---------- Creation Studio ----------
function create(el) {
  const T = [...TPL, ...EXTRA_TPL].filter((t) => !dirs().some((d) => d.tpl === t.id && d.status !== 'archived'));
  const f = studio;
  el.innerHTML = `<section class="hub-head"><h1>Director Creation Studio</h1><p class="hub-sum">Describe the Director you want. JARVIS drafts the role, boundaries and interview, you edit anything, then it is created. A Director is a proposal, never a persona you are stuck with.</p></section>${aiNote()}
  ${!f ? `<section class="card"><h3>1 · Describe it</h3><div class="stack"><textarea id="dx-sd" rows="3" placeholder="e.g. A director that helps me build my window-cleaning business without cold-calling people."></textarea><button type="button" class="btn primary" data-dx="propose"${aiOn() && !busy.has('propose') ? '' : ' disabled'}>${busy.has('propose') ? 'Drafting…' : 'Draft this Director'}</button></div></section>
  <section class="card"><h3>Or start from a template</h3><div class="dx-tpls">${T.map((t) => `<button type="button" class="dx-tpl" style="--h:${t.hue}" data-dx="tpl" data-id="${t.id}"><b>${esc(t.name)}</b><span class="small muted">${esc(t.description)}</span></button>`).join('') || '<p class="small muted">All templates are in use.</p>'}</div></section>
  <section class="card"><h3>Blank Director</h3><button type="button" class="btn" data-dx="blank">Start from scratch</button></section>`
  : `<section class="card"><h3>2 · Review and edit</h3><div class="stack">
    <label>Name<input id="dx-fn" value="${esc(f.name)}"></label>
    <label>Department<select id="dx-fd">${DEPTS.map((x) => `<option value="${x[0]}"${f.dept === x[0] ? ' selected' : ''}>${x[1]}</option>`).join('')}</select></label>
    <label>One-line description<input id="dx-fe" value="${esc(f.description)}"></label>
    <label>Objective<input id="dx-fo" value="${esc(f.objective)}"></label>
    <label>Responsibilities (one per line)<textarea id="dx-fr" rows="4">${esc(f.resp.join('\n'))}</textarea></label>
    <label>Boundaries: what it must NOT do (one per line)<textarea id="dx-fx" rows="3">${esc(f.excl.join('\n'))}</textarea></label>
    <label>Personality and style<textarea id="dx-ft" rows="2">${esc(f.tone)}</textarea></label>
    <label>Onboarding questions (one per line)<textarea id="dx-fq" rows="5">${esc(f.questions.join('\n'))}</textarea></label>
    <div><div class="small muted">Hub data it may read</div><div class="chips">${CATS.map(([k, l]) => `<label class="check"><input type="checkbox" data-fdata="${k}"${f.data.includes(k) ? ' checked' : ''}> ${l}</label>`).join('')}</div></div>
    <div><div class="small muted">Directors it may consult</div><div class="chips">${live().map((d) => `<label class="check"><input type="checkbox" data-fcollab="${d.id}"${f.collab.includes(d.id) ? ' checked' : ''}> ${esc(d.name.replace(' Director', ''))}</label>`).join('')}</div></div>
    ${f.warn ? `<div class="notice warn">${esc(f.warn)}</div>` : ''}
    <div class="row"><button type="button" class="btn primary" data-dx="mkdir">Create Director</button><button type="button" class="btn" data-dx="cancelstudio">Cancel</button></div></div></section>`}`;
}
function readStudio() {
  const g = (id) => document.getElementById(id)?.value || '', lines = (id) => g(id).split('\n').map((x) => x.trim()).filter(Boolean);
  return { ...studio, name: g('dx-fn').trim(), dept: g('dx-fd'), description: g('dx-fe').trim(), objective: g('dx-fo').trim(), resp: lines('dx-fr'), excl: lines('dx-fx'), tone: g('dx-ft').trim(), questions: lines('dx-fq'), data: [...document.querySelectorAll('[data-fdata]:checked')].map((x) => x.dataset.fdata), collab: [...document.querySelectorAll('[data-fcollab]:checked')].map((x) => x.dataset.fcollab) };
}

// ---------- sheets ----------
function settingsSheet(d) {
  openSheet('Director settings', `<div class="stack"><label>Name<input id="ds-n" value="${esc(d.name)}"></label><label>Objective<input id="ds-o" value="${esc(d.objective)}"></label><label>Responsibilities (one per line)<textarea id="ds-r" rows="4">${esc(d.resp.join('\n'))}</textarea></label><label>Must NOT do (one per line)<textarea id="ds-x" rows="3">${esc(d.excl.join('\n'))}</textarea></label><label>Personality and style<textarea id="ds-t" rows="2">${esc(d.tone)}</textarea></label>
  <div><div class="small muted">Hub data it may read</div><div class="chips">${CATS.map(([k, l]) => `<label class="check"><input type="checkbox" data-sdata="${k}"${d.data.includes(k) ? ' checked' : ''}> ${l}</label>`).join('')}</div></div>
  <div><div class="small muted">Directors it may consult</div><div class="chips">${live().filter((x) => x.id !== d.id).map((x) => `<label class="check"><input type="checkbox" data-scollab="${x.id}"${d.collab.includes(x.id) ? ' checked' : ''}> ${esc(x.name.replace(' Director', ''))}</label>`).join('')}</div></div>
  <div class="row"><button type="button" class="btn primary" data-dx="savesettings" data-id="${d.id}">Save</button><button type="button" class="btn" data-dx="${d.status === 'paused' ? 'resume' : 'pause'}" data-id="${d.id}" data-close>${d.status === 'paused' ? 'Resume' : 'Pause'}</button><button type="button" class="btn" data-dx="duplicate" data-id="${d.id}" data-close>Duplicate</button><button type="button" class="btn" data-dx="export" data-id="${d.id}">Export profile</button></div>
  <div class="row"><button type="button" class="btn" data-dx="archive" data-id="${d.id}" data-close>Archive (keeps everything)</button><button type="button" class="btn danger" data-dx="deldir" data-id="${d.id}">Delete and erase…</button></div></div>`);
}
function delSheet(d) {
  openSheet('Delete ' + d.name + '?', `<p class="small">This permanently erases ${esc(d.name)}'s profile, sessions, plans, assignments and notes. This is a Level 3 action. Archiving keeps everything and is reversible.</p><label>Type the Director's name to confirm<input id="dd-n" placeholder="${esc(d.name)}"></label><div class="row"><button type="button" class="btn" data-close style="flex:1">Cancel</button><button type="button" class="btn danger" data-dx="delconfirm" data-id="${d.id}" style="flex:1">Erase</button></div>`);
}
function memSheet(m, dId) {
  openSheet(m ? 'Edit entry' : 'Add to profile', `<div class="stack"><label>Section<select id="dm-s">${SECTIONS.map(([k, l]) => `<option value="${k}"${m?.section === k ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label>What should this Director understand?<textarea id="dm-t" rows="3">${esc(m?.text || '')}</textarea></label><button type="button" class="btn primary" data-dx="savemem" data-id="${m?.id || ''}" data-dir="${dId || m?.dir}">Save</button><p class="tiny muted">Entries you write or edit are recorded as stated by you.</p></div>`);
}
function noteSheet(dId) { openSheet('Add a note', `<div class="stack"><label>Title<input id="dk-t"></label><label>Note<textarea id="dk-x" rows="5"></textarea></label><button type="button" class="btn primary" data-dx="savek" data-dir="${dId}">Save</button></div>`); }

// ---------- voice ----------
let dict = null, micBase = '', micTarget = null;
async function toggleMic(targetId) {
  const set = (t) => { const i = document.getElementById(micTarget); if (i) { i.value = [micBase, t].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); draft = i.value; } };
  const stop = async () => { try { if (dict) await dict.stop(); else window.__dxsr?.stop(); } catch {} mic = false; refresh(); };
  if (mic) return stop();
  micTarget = targetId; micBase = document.getElementById(targetId)?.value.trim() || '';
  if (!dict && window.claude?.use) { try { dict = await claude.use('dictation'); } catch { dict = null; } if (dict) { dict.onPartial?.(({ text }) => { if (mic) set(text); }); dict.onFinal?.(({ text }) => { micBase = [micBase, text].filter(Boolean).join(' ').trim(); set(''); }); dict.onState?.(({ state }) => { if (state === 'idle' && mic) { mic = false; refresh(); } }); } }
  if (dict) { try { await dict.start(); mic = true; refresh(); return; } catch (e) { toast(e?.code === 'not_granted' ? 'Allow Dictation in this page\'s permissions to talk to Directors' : 'Voice isn\'t available here. Use your keyboard\'s 🎤.'); return; } }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return toast('Voice isn\'t available here. Tap the box, then your keyboard\'s 🎤.');
  const sr = window.__dxsr = new SR(); sr.lang = 'en-US'; sr.interimResults = true; sr.continuous = true;
  sr.onresult = (ev) => { let t = ''; for (const r of ev.results) t += r[0].transcript + ' '; set(t); }; sr.onend = () => { mic = false; refresh(); }; sr.onerror = () => { mic = false; refresh(); };
  try { sr.start(); mic = true; refresh(); } catch { mic = false; }
}

// ---------- routing ----------
SUBS.hub.push(['directors', 'Directors'], ['meetings', 'Meetings'], ['decisions', 'Decisions'], ['create', 'Create Director']);
let dxSub = 'hq';
HUB.directors = (el) => { settleMeetings(); const d = sel && dir(sel); if (d) workspace(el, d); else { sel = null; hq(el); } };
HUB.meetings = (el) => { settleMeetings(); meetings(el); };
HUB.decisions = (el) => decisions(el);
HUB.create = (el) => create(el);
try { H3_I.directors = '<circle cx="12" cy="7" r="3"/><circle cx="5.5" cy="17" r="2.5"/><circle cx="18.5" cy="17" r="2.5"/><path d="M12 10v3M12 13l-5 2.5M12 13l5 2.5"/>'; H3_I.meetings = H3_I.directors; H3_I.decisions = '<path d="M5 12.5 9.5 17 19 7.5"/>'; H3_I.create = '<path d="M12 5v14M5 12h14"/>';
  const g = H3_GROUPS.find((x) => x[0] === 'Assist'); if (g) g[1].splice(g[1].indexOf('apps') < 0 ? g[1].length : g[1].indexOf('apps'), 0, 'directors', 'meetings', 'decisions'); } catch {}
const goto = (sub) => { go('hub', sub); };
{ const _t = HUB.today; HUB.today = (el) => { _t(el); try { const P = pending().length, A = live().filter((d) => d.status === 'active').length; el.querySelector('.hub-head')?.insertAdjacentHTML('afterend', `<section class="card dx-today"><div class="row-between"><div><b>Directors</b><div class="small muted">${P ? `${P} decision${P > 1 ? 's' : ''} waiting for you` : `${A} Directors ready. Ask JARVIS or open a workspace.`}</div></div><button type="button" class="btn sm primary" data-dx="goto" data-sub="directors">Open</button></div></section>`); } catch {} }; }

// ---------- actions ----------
const val = (id) => document.getElementById(id)?.value || '';
function newSession(d, onboarding) { const s = { id: ID('s'), dir: d.id, title: onboarding ? 'Onboarding' : 'New session', at: nowIso(), onboarding: !!onboarding, msgs: [] }; D().sessions.push(s); sessId = s.id; save(); return s; }
const sendTurn = (d, s, t) => withBusy('chat:' + d.id, async () => { await turn(d, s, t); })();
const ACT = {
  open(b) { sel = b.dataset.id; tab = b.dataset.tab || 'conversation'; sessId = null; goto('directors'); },
  back() { sel = null; goto('directors'); },
  tab(b) { tab = b.dataset.tab; refresh(); },
  goto(b) { goto(b.dataset.sub); },
  async send(b) { const d = dir(b.dataset.id), t = val('dx-in').trim(); if (!t) return; let s = D().sessions.find((x) => x.id === sessId && x.dir === d.id) || newSession(d, false); draft = ''; await sendTurn(d, s, t); },
  newsess(b) { newSession(dir(b.dataset.id), false); refresh(); },
  async onboard(b) { const d = dir(b.dataset.id); const s = newSession(d, true); await sendTurn(d, s, null); },
  finishonb(b) { const d = dir(b.dataset.id); d.onboarded = true; D().sessions.forEach((s) => { if (s.dir === d.id) s.onboarding = false; }); log(d.name, 'onboarding marked finished'); save(); refresh(); },
  opensess(b) { sessId = b.dataset.id; tab = 'conversation'; refresh(); },
  mic(b) { toggleMic(b.dataset.target); },
  async jarvis() { const q = val('dx-jin').trim(); if (!q) return; draft = ''; await withBusy('jarvis', async () => { const r = await run(`TASK:jarvis\nYou are JARVIS, chief intelligence officer of the user's personal network of Directors. Route the request. ${RULES}\nDIRECTORS:\n${live().filter((d) => d.status === 'active').map((d) => `- ${d.name}: ${d.resp.join('; ')}`).join('\n')}\nREQUEST: ${q}\nReturn JSON: {"answer": string (2-4 sentences: who should handle it and why, plus any quick direct answer you are sure of), "route": [exact Director names, 1-3], "meeting": boolean (true only when it genuinely spans several Directors)}`); D().jarvis.unshift({ q, answer: String(r.answer || ''), route: r.route || [], meeting: !!r.meeting, at: nowIso() }); D().jarvis.length = Math.min(D().jarvis.length, 5); audit('jarvis', 'route', q.slice(0, 100)); save(); })(); },
  jmeet() { const j = D().jarvis[0]; if (!j) return; const ids = (j.route || []).map((n) => live().find((d) => norm(d.name) === norm(n))?.id).filter(Boolean); startMeeting(j.q, ids); },
  restore(b) { dir(b.dataset.id).status = 'active'; save(); refresh(); },
  async runq() { for (const a of D().assignments.filter((x) => x.status === 'queued')) await withBusy('a:' + a.id, () => runAssignment(a))(); },
  async runone(b) { const a = D().assignments.find((x) => x.id === b.dataset.id); await withBusy('a:' + a.id, () => runAssignment(a))(); },
  addassign(b) { const t = val('dx-at').trim(); if (!t) return toast('Describe the assignment first.'); const a = { id: ID('a'), dir: b.dataset.id, title: t, detail: val('dx-ad').trim(), kind: b.dataset.kind === 'research' ? 'research' : 'task', status: 'queued', at: nowIso() }; D().assignments.push(a); audit(a.dir, 'assignment.created', t); save(); if (b.dataset.kind !== 'queue') return withBusy('a:' + a.id, () => runAssignment(a))(); refresh(); },
  tokb(b) { const a = D().assignments.find((x) => x.id === b.dataset.id); D().knowledge.push({ id: ID('k'), dir: a.dir, title: a.title, text: a.result, src: a.kind === 'research' ? 'Research (model knowledge, not live web)' : 'Assignment', at: nowIso() }); save(); toast('Saved to Knowledge'); },
  addk(b) { noteSheet(b.dataset.id); },
  savek(b) { const t = val('dk-t').trim(), x = val('dk-x').trim(); if (!t || !x) return toast('Add a title and a note.'); D().knowledge.push({ id: ID('k'), dir: b.dataset.dir, title: t, text: x, src: 'You', at: nowIso() }); save(); closeSheet(); refresh(); },
  delk(b) { confirmSheet('Delete this note?', 'Delete', () => { D().knowledge = D().knowledge.filter((k) => k.id !== b.dataset.id); audit('user', 'data.delete', 'knowledge note'); save(); refresh(); }); },
  askplan(b) { tab = 'conversation'; draft = 'Please put together a plan for me based on what you know. Make it specific.'; refresh(); },
  planact(b) { const p = D().plans.find((x) => x.id === b.dataset.id), d = dir(p.dir); requestApproval(d, 'plan.activate', `Activate plan: ${p.title}`, p.objective, { planId: p.id }); toast('Sent to Decisions for your approval.'); refresh(); },
  planarch(b) { const p = D().plans.find((x) => x.id === b.dataset.id); p.status = 'archived'; save(); refresh(); },
  addmem(b) { memSheet(null, b.dataset.id); },
  memedit(b) { memSheet(D().memory.find((x) => x.id === b.dataset.id)); },
  savemem(b) { const t = val('dm-t').trim(), sec = val('dm-s'); if (!t) return; if (b.dataset.id) { const m = D().memory.find((x) => x.id === b.dataset.id); m.rev.push({ text: m.text, at: nowIso() }); m.text = t; m.section = sec; m.prov = 'stated'; m.status = 'confirmed'; } else addMem(b.dataset.dir, sec, t, 'stated', 'confirmed', null); save(); closeSheet(); refresh(); },
  memok(b) { const m = D().memory.find((x) => x.id === b.dataset.id); m.status = 'confirmed'; m.prov = 'confirmed'; audit('user', 'profile.confirm', m.text.slice(0, 80)); save(); refresh(); },
  memno(b) { D().memory.find((x) => x.id === b.dataset.id).status = 'rejected'; save(); refresh(); },
  memret(b) { D().memory.find((x) => x.id === b.dataset.id).status = 'retired'; save(); refresh(); },
  settings(b) { settingsSheet(dir(b.dataset.id)); },
  savesettings(b) { const d = dir(b.dataset.id), lines = (id) => val(id).split('\n').map((x) => x.trim()).filter(Boolean); d.name = val('ds-n').trim() || d.name; d.objective = val('ds-o').trim(); d.resp = lines('ds-r'); d.excl = lines('ds-x'); d.tone = val('ds-t').trim(); d.data = [...document.querySelectorAll('[data-sdata]:checked')].map((x) => x.dataset.sdata); d.collab = [...document.querySelectorAll('[data-scollab]:checked')].map((x) => x.dataset.scollab); audit('user', 'director.settings', d.name); save(); closeSheet(); refresh(); },
  pause(b) { dir(b.dataset.id).status = 'paused'; save(); refresh(); },
  resume(b) { dir(b.dataset.id).status = 'active'; save(); refresh(); },
  archive(b) { dir(b.dataset.id).status = 'archived'; sel = null; save(); goto('directors'); },
  duplicate(b) { const d = dir(b.dataset.id), c = JSON.parse(JSON.stringify(d)); c.id = 'dir_' + ID('x'); c.name = d.name + ' (copy)'; c.onboarded = false; c.lastAt = null; c.created = nowIso(); dirs().push(c); log('You', `duplicated ${d.name}`); save(); toast('Created ' + c.name); refresh(); },
  async export(b) { const d = dir(b.dataset.id), data = JSON.stringify({ director: d, profile: mem(d.id), plans: D().plans.filter((p) => p.dir === d.id), knowledge: D().knowledge.filter((k) => k.dir === d.id) }, null, 2), name = d.name.replace(/\W+/g, '-').toLowerCase() + '-profile.json'; try { const dl = window.claude?.use ? await claude.use('downloads') : null; if (!dl) throw 0; await dl.save({ filename: name, data }); toast('Saved ' + name); } catch { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; a.click(); } },
  deldir(b) { closeSheet(); delSheet(dir(b.dataset.id)); },
  delconfirm(b) { const d = dir(b.dataset.id); if (norm(val('dd-n')) !== norm(d.name)) return toast('Type the Director\'s exact name to confirm.'); for (const k of ['memory', 'sessions', 'plans', 'assignments', 'knowledge', 'approvals']) D()[k] = D()[k].filter((x) => x.dir !== d.id); D().directors = D().directors.filter((x) => x.id !== d.id); D().directors.forEach((x) => { x.collab = x.collab.filter((c) => c !== d.id); }); audit('user', 'data.delete', `Director ${d.name} erased`); sel = null; save(); closeSheet(); goto('directors'); },
  mpick(b) { b.classList.toggle('on'); },
  startm() { const ids = [...document.querySelectorAll('#dx-mp .chip.on')].map((x) => x.dataset.id), o = val('dx-mo').trim(); if (ids.length < 2) return toast('Invite at least two Directors.'); if (!o) return toast('What should they decide?'); startMeeting(o, ids); },
  openm(b) { mtgSel = b.dataset.id; refresh(); },
  mback() { mtgSel = null; refresh(); },
  resumem(b) { const m = D().meetings.find((x) => x.id === b.dataset.id); m.error = null; runMeeting(m); },
  aptab(b) { apTab = b.dataset.tab; refresh(); },
  approve(b) { if (b.dataset.l === '3' && !document.getElementById('dx-auth-' + b.dataset.id)?.checked) return toast('Tick the box to explicitly authorize a Level 3 action.'); decide(b.dataset.id, true); refresh(); },
  decline(b) { decide(b.dataset.id, false); refresh(); },
  async propose() { const t = val('dx-sd').trim(); if (!t) return toast('Describe the Director first.'); await withBusy('propose', async () => { const r = await run(`TASK:propose\nDesign a specialist Director for a personal network (high-school athlete user). Existing Directors: ${live().map((d) => `${d.name} (${d.resp.join('; ')})`).join(' | ')}. Give it a narrow, distinct responsibility; do not duplicate an existing one. User request: ${t}\nReturn JSON: {"name": string (ends with "Director"), "department": "athletic"|"academic"|"personal"|"strategy", "description": string, "objective": string, "responsibilities": [3-5 strings], "exclusions": [3 strings], "personality": string, "questions": [8-10 onboarding interview questions], "dataAccess": [subset of ${CATS.map((c) => c[0]).join(', ')}], "overlapNote": string ("" if none)}`); studio = { name: r.name || 'New Director', dept: DEPTS.some((x) => x[0] === r.department) ? r.department : 'personal', hue: Math.floor(Math.random() * 360), description: r.description || '', objective: r.objective || '', resp: r.responsibilities || [], excl: r.exclusions || [], tone: r.personality || '', questions: r.questions || GENERIC('this area'), data: (r.dataAccess || []).filter((c) => CATS.some((x) => x[0] === c)), collab: [], warn: r.overlapNote || '' }; })(); },
  tpl(b) { const t = [...TPL, ...EXTRA_TPL].find((x) => x.id === b.dataset.id); studio = { ...mk(t), warn: '', collab: t.collab.map((c) => 'dir_' + c).filter(dir) }; refresh(); },
  blank() { studio = { name: 'New Director', dept: 'personal', hue: Math.floor(Math.random() * 360), description: '', objective: '', resp: [], excl: ['Does not change your schedule on its own'], tone: 'Direct and concise.', questions: GENERIC('this area'), data: [], collab: [], warn: '' }; refresh(); },
  cancelstudio() { studio = null; refresh(); },
  mkdir() { const f = readStudio(); if (!f.name || f.resp.length < 1) return toast('A Director needs a name and at least one responsibility.'); const d = { id: 'dir_' + ID('x'), tpl: f.tpl || 'custom', name: f.name, dept: f.dept, hue: f.hue ?? 200, description: f.description, objective: f.objective, resp: f.resp, excl: f.excl, tone: f.tone, data: f.data, collab: f.collab, questions: f.questions.length ? f.questions : GENERIC('this area'), status: 'active', onboarded: false, created: nowIso(), lastAt: null }; dirs().push(d); const ov = overlaps().filter((o) => o.a.id === d.id || o.b.id === d.id); log('You', `created ${d.name}`); audit('user', 'director.created', d.name); save(); studio = null; sel = d.id; tab = 'conversation'; toast(ov.length ? `Created. Heads up: it overlaps ${ov.map((o) => (o.a.id === d.id ? o.b : o.a).name).join(', ')}.` : 'Created. Start its onboarding conversation.'); goto('directors'); },
};
function startMeeting(objective, ids) { const m = { id: ID('mt'), objective, parts: ids, at: nowIso(), status: 'running', phase: 'positions', positions: {}, challenges: {}, synthesis: null }; D().meetings.push(m); mtgSel = m.id; audit('jarvis', 'meeting.started', objective.slice(0, 100)); save(); runMeeting(m); goto('meetings'); }

document.addEventListener('click', (e) => { const b = e.target.closest('[data-dx]'); if (!b || state.view !== 'hub') return; const f = ACT[b.dataset.dx]; if (!f) return; if ('close' in b.dataset) closeSheet(); try { const r = f(b, e); if (r && r.catch) r.catch((x) => { console.error(x); toast(errTxt(x)); }); } catch (x) { console.error(x); toast('Something went wrong.'); } });
document.addEventListener('input', (e) => { const t = e.target; if (t.id === 'dx-in' || t.id === 'dx-jin') draft = t.value; else if (t.id === 'dx-hq') { histQ = t.value; const p = t.selectionStart; refresh(); const n = document.getElementById('dx-hq'); if (n) { n.focus(); n.setSelectionRange(p, p); } } });
document.addEventListener('change', (e) => { if (e.target.id === 'dx-sess') { sessId = e.target.value; refresh(); } });
document.addEventListener('keydown', (e) => { if (e.target.id === 'dx-in' && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) document.querySelector('[data-dx="send"]')?.click(); if (e.target.id === 'dx-jin' && e.key === 'Enter') document.querySelector('[data-dx="jarvis"]')?.click(); });

/*@@DX2@@*/
// ---------- styles ----------
const css = document.createElement('style'); css.textContent = `
.dx-av{display:inline-grid;place-items:center;flex:none;border-radius:30%;font:700 14px var(--f-display);color:#fff;background:linear-gradient(135deg,hsl(var(--h) 70% 48%),hsl(calc(var(--h) + 40) 65% 38%));letter-spacing:.02em}
.dx-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:12px;margin-top:8px}
.dx-dept{margin-top:16px}.dx-dh{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.dx-dh h2{font:700 13px var(--f-body);text-transform:uppercase;letter-spacing:.12em}
.dx-card{display:grid;gap:9px;padding:14px;border-radius:var(--card-r,18px);background:var(--surface);border:1px solid var(--hair,var(--line));border-top:3px solid hsl(var(--h) 70% 52%);min-width:0}.dx-card.dim{opacity:.6}
.dx-top{display:flex;align-items:center;gap:10px}.dx-id{flex:1;min-width:0}.dx-id h3,.dx-id h2{font-size:15.5px;line-height:1.2;overflow-wrap:anywhere}
.dx-desc{color:var(--muted);margin:0}.dx-meta{display:flex;gap:6px;flex-wrap:wrap}.dx-meta span,.dx-chip{font-size:11.5px;font-weight:600;padding:3px 9px;border-radius:99px;background:var(--surface-2);color:var(--muted);white-space:nowrap}
.dx-chip.st-active{color:var(--good);background:color-mix(in srgb,var(--good) 14%,transparent)}.dx-chip.st-paused{color:var(--warn)}
.dx-obj{font-size:13px}.dx-obj b{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}.dx-intel{background:var(--surface-2);border-radius:12px;padding:8px 10px}
.dx-acts .btn{flex:1;min-width:0}.dx-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.dx-stats div{background:var(--surface);border:1px solid var(--hair,var(--line));border-radius:14px;padding:10px 12px;display:grid}.dx-stats b{font:700 24px var(--f-display)}.dx-stats small{font-size:11.5px;color:var(--muted)}.dx-stats .warn b{color:var(--warn)}
@media(max-width:560px){.dx-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
.dx-jv{border-color:color-mix(in srgb,var(--purple) 45%,var(--line))}.dx-jans{margin-top:10px;background:var(--surface-2);border-radius:14px;padding:12px;display:grid;gap:8px}.dx-jans p{margin:0;font-size:14px}
.dx-top-acts{margin:2px 0}.dx-wh{display:flex;align-items:center;gap:10px;padding:2px 0}
.dx-tabs{display:flex;gap:6px;overflow-x:auto;padding:4px 0 10px;scrollbar-width:none}.dx-tabs::-webkit-scrollbar{display:none}.dx-tabs button{flex:none;border:1px solid var(--hair,var(--line));background:transparent;color:var(--muted);padding:7px 13px;border-radius:99px;font-weight:600;font-size:13px;cursor:pointer}.dx-tabs button.on{background:var(--accent-soft);color:var(--fg);border-color:color-mix(in srgb,var(--accent) 55%,transparent)}
.dx-ul{margin:6px 0 0;padding-left:18px;display:grid;gap:5px;font-size:13.5px}.dx-ol{padding-left:20px;margin:6px 0;display:grid;gap:4px;font-size:13.5px}
.dx-mem{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-top:1px solid var(--line);align-items:flex-start}.dx-mem:first-of-type{border-top:0}.dx-mem p{margin:0 0 4px;font-size:14px;overflow-wrap:anywhere}.dx-mem.unconf{background:color-mix(in srgb,var(--warn) 7%,transparent);border-radius:10px;padding-inline:8px}
.dx-ma{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;flex:none;max-width:48%}
.dx-prov{font-size:11px;font-weight:700;padding:2px 8px;border-radius:99px;white-space:nowrap}.dx-prov.p-stated{background:color-mix(in srgb,var(--good) 16%,transparent);color:var(--good)}.dx-prov.p-confirmed{background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent)}.dx-prov.p-inferred,.dx-prov.p-recommendation{background:color-mix(in srgb,var(--warn) 18%,transparent);color:var(--warn)}.dx-prov.unconf{border:1px dashed currentColor}
.dx-legend{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
.dx-compose{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;margin-top:10px;align-items:end}.dx-cbtn{display:grid;gap:6px}.dx-mic.on{background:var(--danger);color:#fff;animation:pulse 1s ease-in-out infinite alternate}
.dx-sys{font-size:12.5px;color:var(--muted);padding:2px 6px}.dx-sys details{margin-top:2px}
.dx-plan,.dx-result{padding:12px;border-radius:14px;background:var(--surface-2);margin-top:10px;display:grid;gap:6px}.dx-result{white-space:pre-wrap;font-size:14px}
.dx-mrow{display:grid;gap:3px;text-align:left;width:100%;margin-bottom:8px;cursor:pointer;color:var(--fg);font:inherit}
.dx-faces{display:flex;gap:8px;flex-wrap:wrap}.dx-face{display:inline-flex;gap:6px;align-items:center;padding:4px 10px 4px 4px;border-radius:99px;background:var(--surface);border:1px solid var(--hair,var(--line));font-size:13px;font-weight:600}
.dx-pos{padding:12px 0;border-top:1px solid var(--line)}.dx-pos:first-of-type{border-top:0}.dx-pos h4{margin-bottom:4px}.dx-ch{margin-top:8px;padding:8px 10px;border-left:3px solid var(--warn);background:var(--surface-2);border-radius:0 10px 10px 0;font-size:13px}.dx-ch p{margin:3px 0}.dx-ch .agree{border:0}
.dx-synth{border-color:color-mix(in srgb,var(--purple) 50%,var(--line))}.dx-sum{font-size:15.5px;margin:8px 0}.dx-synth h4{margin-top:12px}
.dx-lvl{font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:99px;white-space:nowrap;background:var(--surface-2)}.dx-lvl.l2{color:var(--warn)}.dx-lvl.l3{color:var(--danger)}
.dx-ap.l3{border-color:color-mix(in srgb,var(--danger) 45%,var(--line))}.dx-ap .row{margin-top:8px}
.dx-tpls{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:8px}.dx-tpl{text-align:left;display:grid;gap:3px;padding:12px;border-radius:14px;border:1px solid var(--line);border-left:4px solid hsl(var(--h) 70% 52%);background:var(--surface-2);color:var(--fg);cursor:pointer;font:inherit}
.dx-onb{border-color:var(--accent)}
`; document.head.appendChild(css);
} catch (err) { console.error('Directors module failed to load', err); } })();


