// ===== hub125: Sunday letter — a short weekly note from Claude on what you nailed, what slipped and one focus.
// It uses only the week's real Hub data (training, shots, sleep, meals, habits, hour map). A missing value is "not logged",
// never zero. Written on demand; on Sundays the Flow home offers it. Saved to doc hub-letters { v, list: [{ id, from, to, text, at }] }.
const LT = { busy: false, err: '', draft: null };
const ltrDoc = () => doc('hub-letters') || (cache['hub-letters'] = { v: 1, list: [] });

// The week's facts: last 7 days ending today. Each value is a number, or null when nothing was logged for it.
function ltrFacts(t) {
  const days = Array.from({ length: 7 }, (_, i) => shiftIso(t, -6 + i));
  const trainDays = days.filter((d) => (dayDoc(d)?.exercise || []).length).length;
  const meals = days.filter((d) => ['breakfast', 'lunch', 'dinner'].some((k) => (dayDoc(d)?.[k] || []).length)).length;
  const sleep = days.map((d) => sc_hours(d)).filter((h) => h != null);
  const W = shWeek(t);
  const H = hbDoc().list || [];
  let habitDone = 0, habitSlots = 0;
  for (const d of days) { for (const h of H) { habitSlots++; if (deDone(h, d)) habitDone++; } }
  const hm = hrDoc().days || {}, hmCount = {};
  for (const d of days) for (const v of hm[d] || []) if (v) hmCount[v] = (hmCount[v] || 0) + 1;
  const hmTotal = Object.values(hmCount).reduce((a, b) => a + b, 0);
  return {
    week: `${days[0]} to ${days[6]}`,
    training_days: days.some((d) => dayDoc(d)) ? trainDays : null,
    shots_made: W.makes || null,
    shots_taken: W.shots || null,
    shot_goal_per_week: shDoc().goal || null,
    sleep_avg_hours: sleep.length ? Math.round(sleep.reduce((a, b) => a + b, 0) / sleep.length * 10) / 10 : null,
    nights_logged: sleep.length,
    days_with_a_meal_logged: meals || null,
    habits_text: habitSlots ? `${habitDone} of ${habitSlots} check-offs` : 'not logged',
    hour_map_hours_logged: hmTotal || null,
    hour_map_hours_by_category: hmTotal ? hmCount : null,
  };
}

const ltrCss = () => { if (document.getElementById('ltr-css')) return; const s = document.createElement('style'); s.id = 'ltr-css'; s.textContent = `
.ltr{display:grid;gap:14px}
.ltr h1{margin:0;font-size:26px;font-weight:600}
.ltr p{margin:0;color:var(--muted);font-size:14px;line-height:1.45}
.ltr-card{background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:16px;display:grid;gap:10px}
.ltr-card h2{margin:0;font-size:13px;font-weight:600;color:var(--muted);letter-spacing:.02em;text-transform:uppercase}
.ltr-letter{font-size:16px;line-height:1.55;color:var(--fg);white-space:pre-wrap;margin:0}
.ltr-sec{display:grid;gap:4px}
.ltr-sec b{font-size:14px;font-weight:600}
.ltr-sec span{font-size:15px;line-height:1.5}
.ltr-facts{display:grid;gap:6px;font-size:14px}
.ltr-facts div{display:flex;justify-content:space-between;gap:10px;border-top:1px solid var(--line);padding-top:6px}
.ltr-facts span{color:var(--muted);font-variant-numeric:tabular-nums}
`; document.head.appendChild(s); };

const ltrFact = (v, unit = '') => (v == null ? 'not logged' : `${v}${unit}`);
function ltrFactsHtml(F) {
  const rows = [['Training days', ltrFact(F.training_days)], ['Shots made / taken', F.shots_made == null && F.shots_taken == null ? 'not logged' : `${ltrFact(F.shots_made)} / ${ltrFact(F.shots_taken)}`], ['Sleep average', F.sleep_avg_hours == null ? 'not logged' : `${F.sleep_avg_hours} h over ${F.nights_logged} night${F.nights_logged === 1 ? '' : 's'}`], ['Days with a meal logged', ltrFact(F.days_with_a_meal_logged)], ['Habit check-offs', F.habits_text], ['Hours on the hour map', ltrFact(F.hour_map_hours_logged)]];
  return `<div class="ltr-facts">${rows.map(([k, v]) => `<div><b style="font-weight:500">${k}</b><span>${esc(String(v))}</span></div>`).join('')}</div>`;
}

async function ltrWrite(el) {
  LT.busy = true; LT.err = ''; ltrRender(el);
  const t = todayIso(), F = ltrFacts(t);
  const prompt = `Write a short Sunday letter for a high-school basketball player, in second person, warm and direct, 120 words at most. Return JSON only: {"nailed":"what went well this week, 1 to 2 sentences","slipped":"what slipped, 1 to 2 sentences","focus":"one focus for next week, 1 sentence"}.\nUse ONLY these facts from the Hub. A value of null means it was not logged: say it was not logged, never treat it as zero, and never invent a number or a result.\n${JSON.stringify(F)}`;
  try {
    const r = await askAI(prompt, true);
    const ok = r && ['nailed', 'slipped', 'focus'].every((k) => typeof r[k] === 'string' && r[k].trim());
    if (!ok) throw Object.assign(new Error('bad'), { code: 'bad' });
    const L = ltrDoc();
    const entry = { id: uid('ltr'), from: F.week.split(' to ')[0], to: F.week.split(' to ')[1], nailed: r.nailed.trim().slice(0, 400), slipped: r.slipped.trim().slice(0, 400), focus: r.focus.trim().slice(0, 300), facts: F, at: Date.now() };
    L.list.unshift(entry); L.list = L.list.slice(0, 60); persist('hub-letters');
    LT.draft = entry;
  } catch (e) {
    LT.err = e && e.code === 'unavailable' ? 'Claude is not available in this view, so the letter can’t be written. The facts for this week are below.' : 'Claude could not write the letter. Try again in a minute.';
  }
  LT.busy = false; ltrRender(el);
}

function ltrRender(el) {
  ltrCss(); g27Css(); f27Css();
  const t = todayIso(), F = ltrFacts(t), sunday = new Date().getDay() === 0, cur = LT.draft || ltrDoc().list[0] || null;
  const head = `<header><h1>Sunday letter</h1><p>${sunday ? 'It’s Sunday. Your letter for this week is ready to write.' : 'Write a letter any time. It covers the last 7 days.'}</p></header>`;
  const btn = `<button type="button" class="g27-btn pri" data-ltrw="1" ${LT.busy ? 'disabled' : ''}>${LT.busy ? 'Writing…' : cur ? 'Write a new letter' : 'Write this week’s letter'}</button>`;
  const letter = cur ? `<section class="ltr-card"><h2>${esc(cur.from)} to ${esc(cur.to)}</h2>
      <div class="ltr-sec"><b>What you nailed</b><span>${esc(cur.nailed)}</span></div>
      <div class="ltr-sec"><b>What slipped</b><span>${esc(cur.slipped)}</span></div>
      <div class="ltr-sec"><b>One focus for next week</b><span>${esc(cur.focus)}</span></div></section>` : '';
  el.innerHTML = `<div class="f27 ltr">${head}
    ${LT.err ? `<p class="ltr-card" style="color:var(--fg)">${esc(LT.err)}</p>` : ''}
    ${letter}
    <section class="ltr-card"><h2>This week’s facts</h2><p>Only what the Hub recorded. “Not logged” means nothing was entered, not zero.</p>${ltrFactsHtml(F)}</section>
    <div class="g27-row">${btn}</div>
    ${ltrDoc().list.length > 1 ? `<section class="ltr-card"><h2>Earlier letters</h2>${ltrDoc().list.slice(1, 8).map((x) => `<div class="ltr-sec"><b>${esc(x.from)} to ${esc(x.to)}</b><span>${esc(x.focus)}</span></div>`).join('')}</section>` : ''}
  </div>`;
  el.querySelectorAll('[data-ltrw]').forEach((b) => b.onclick = () => { if (!LT.busy) ltrWrite(el); });
}

HUB.letter = (el) => ltrRender(el);
SUBS.hub.push(['letter', 'Sunday letter']);
H3_I.letter = APIC.review || APIC.today;
{ const g = H3_GROUPS.find((x) => x[0] === 'Assist'); if (g && !g[1].includes('letter')) g[1].unshift('letter'); }
