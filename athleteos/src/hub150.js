// ===== hub150: goal execution, first slice. Every 2027 goal shows its next action. "Needs attention" lists goals that
// need a step or a decision. These are plain rules on data that already exists (goal steps and the Sunday review snapshots),
// not AI analysis, and nothing is changed until you do it yourself.
(function () {
  const goals = () => (hubSafe(() => g27Doc().goals, []) || []);
  // the next thing to do for a goal, or what is missing
  const nextAction = (g) => {
    const S = g.steps || [];
    if (!S.length) return { kind: 'missing', text: 'Add the first step' };
    const open = S.find((x) => !x.done);
    if (!open) return { kind: 'done', text: 'All steps done. Mark the goal complete or add the next step' };
    return { kind: 'next', text: open.text };
  };
  // area stalled: its average did not move across the last three saved reviews
  const areaStalled = (area) => {
    const snaps = (hubSafe(() => doc('plan27'), null) || {}).goalSnaps || {};
    const keys = Object.keys(snaps).sort().slice(-3);
    if (keys.length < 3) return false;
    const vals = keys.map((k) => snaps[k][area]);
    return vals.every((v) => v != null) && vals.every((v) => v === vals[0]);
  };
  const AREA = { basketball: 'Basketball', body: 'Body', school: 'School', life: 'Life' };
  const attention = () => {
    const out = [];
    for (const g of goals()) {
      const n = nextAction(g);
      if (n.kind === 'missing') out.push(`${g.title || 'A goal'}: add steps so it has a next action.`);
      if (n.kind === 'done') out.push(`${g.title || 'A goal'}: all steps are done. Close it or set the next step.`);
    }
    for (const [k, label] of Object.entries(AREA)) if (goals().some((g) => g.area === k) && areaStalled(k)) out.push(`${label} has not moved in the last three reviews.`);
    return out;
  };

  // opening page: the card, after the other extras
  const _extra = window.DayExtra;
  window.DayExtra = (t) => {
    const base = _extra ? _extra(t) : '';
    if (t !== todayIso()) return base;
    const items = attention();
    const body = items.length ? items.slice(0, 4).map((x) => `<li>${wcEsc(x)}</li>`).join('') : '';
    return base + (items.length ? `<section class="card dx-card"><span class="dx-k">Needs attention · rules, not AI</span><ul class="wc-openl">${body}</ul><button type="button" class="btn sm" data-goto="g27">Open 2027 Goals</button></section>` : '');
  };

  // planner: each goal's next action, under the goals card
  hubSafe(() => {
    const _p = HUB.plan27;
    HUB.plan27 = (el) => {
      _p(el);
      const rows = goals().map((g) => { const n = nextAction(g); return `<li><b>${wcEsc(g.title || 'Goal')}</b><small>${wcEsc(AREA[g.area] || g.area || '')} · next: ${wcEsc(n.text)}</small></li>`; }).join('');
      if (!rows) return;
      const card = document.createElement('section');
      card.className = 'card dx-card';
      card.innerHTML = `<span class="dx-k">Next actions</span><ul class="wc-openl">${rows}</ul>`;
      const goalsCard = [...el.querySelectorAll('.card')].find((c) => /2027 goals/.test(c.querySelector('h3')?.textContent || ''));
      if (goalsCard) goalsCard.after(card); else el.appendChild(card);
    };
  });
})();
