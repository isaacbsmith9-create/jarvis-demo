// ===== hub168: 2027 stage 3, goals and milestones by life area. It reads the existing goals (hub-g27) and their steps, and
// shows the existing goal page on click. The stored areas are not changed: Basketball, Body (Health and recovery), School
// (Academics), and Life (Personal development and organization). Progress is from completed steps. Step dates are not kept,
// so "recent progress" says so instead of guessing.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const GROUPS = [['basketball', 'Basketball', '#a78bfa', ['basketball']], ['school', 'Academics', '#60a5fa', ['school']], ['body', 'Health and recovery', '#3fd69b', ['body']], ['life', 'Personal development and organization', '#9b7fe0', ['life']]];
  const yearStart = '2027-01-01', yearEnd = '2027-12-31';

  const goalsHtml = (t) => {
    const G = L(() => g27Doc().goals, []) || [];
    const elapsed = t < yearStart ? 0 : Math.min(100, Math.round((parseIso(t) - parseIso(yearStart)) / 86400000 / 365 * 100));
    const rows = G.map((g) => { const steps = g.steps || [], done = steps.filter((s) => s.done).length, pct = L(() => g27Prog(g).pct, 0) || 0; const next = steps.find((s) => !s.done); const status = pct >= 100 ? 'done' : (elapsed && pct < elapsed - 10 ? 'behind' : 'track'); return { g, steps: steps.length, done, pct, next, status }; });
    if (!G.length) return '<p class="g168-q">No goals yet. Add them in 2027 Goals and they will be grouped here.</p>';
    const onTrack = rows.filter((r) => r.status === 'track' && r.pct < 100).length, behind = rows.filter((r) => r.status === 'behind').length, complete = rows.filter((r) => r.status === 'done').length;
    const summary = `<div class="g168-sum"><div><b>${onTrack}</b><span>on track</span></div><div><b class="g168-b">${behind}</b><span>falling behind</span></div><div><b class="g168-d">${complete}</b><span>complete</span></div></div>`;
    const card = (r) => `<button type="button" class="g168-goal" data-goto="g27" aria-label="Open ${esc(r.g.title || 'goal')}"><div class="g168-top"><b>${esc(r.g.title || 'Goal')}</b><span class="g168-st g168-${r.status}">${r.status === 'done' ? 'Complete' : r.status === 'behind' ? 'Behind' : 'On track'}</span></div><div class="g168-bar"><i style="width:${Math.min(100, r.pct)}%"></i></div><small>${r.done} of ${r.steps} milestones · ${r.pct}%${r.next ? ' · next: ' + esc(r.next.text || 'step') : ''}</small><small class="g168-t">${r.g.target ? 'Target ' + esc(r.g.target) : 'No target date set'}</small></button>`;
    const groups = GROUPS.map(([key, name, col, areas]) => { const items = rows.filter((r) => areas.includes(r.g.area)); return `<section class="g168-grp" style="--c:${col}"><h3>${esc(name)} <span>${items.length}</span></h3>${items.length ? items.map(card).join('') : '<p class="g168-q">No goals in this area yet.</p>'}</section>`; }).join('');
    const other = rows.filter((r) => !GROUPS.some(([, , , a]) => a.includes(r.g.area)));
    return `<section class="g168-wrap"><div class="g168-head"><span class="y27-k">Goals and milestones</span><h2>By life area</h2></div>${summary}<div class="g168-grid">${groups}${other.length ? `<section class="g168-grp" style="--c:#8e8aa8"><h3>Other <span>${other.length}</span></h3>${other.map(card).join('')}</section>` : ''}</div><p class="g168-q">Recent progress: step completion dates are not recorded, so progress is shown as totals, not as this week's change.</p></section>`;
  };

  const _p = HUB.y27;
  HUB.y27 = (el) => { if (_p) _p(el); hubSafe(() => el.insertAdjacentHTML('beforeend', goalsHtml(todayIso()))); };

  const st = document.createElement('style'); st.id = 'g168-css';
  st.textContent = `.g168-wrap{display:grid;gap:12px;max-width:1040px;margin:16px auto 0}.g168-head h2{margin:2px 0 0;font-size:20px;font-weight:650}.g168-q{margin:0;color:var(--mute);font-size:13px}
.g168-sum{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.g168-sum div{display:grid;gap:2px;background:linear-gradient(165deg,rgba(167,139,250,.09),rgba(255,255,255,.012));border:1px solid rgba(167,139,250,.2);border-radius:16px;padding:12px}.g168-sum b{font-size:22px;font-variant-numeric:tabular-nums;color:#c9c2ff}.g168-sum .g168-b{color:#e0766f}.g168-sum .g168-d{color:#3fd69b}.g168-sum span{font-size:12px;color:var(--mute)}
.g168-grid{display:grid;gap:12px}@media (min-width:900px){.g168-grid{grid-template-columns:1fr 1fr}}
.g168-grp{background:linear-gradient(165deg,color-mix(in srgb,var(--c) 9%,transparent),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid color-mix(in srgb,var(--c) 26%,transparent);border-radius:18px;padding:14px;display:grid;gap:8px;align-content:start;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 18px 40px -26px rgba(0,0,0,.85)}
.g168-grp h3{margin:0 0 2px;font-size:12px;text-transform:uppercase;letter-spacing:.1em;color:var(--c);font-weight:700}.g168-grp h3 span{color:var(--mute);margin-left:6px;font-weight:500}
.g168-goal{all:unset;cursor:pointer;display:grid;gap:5px;padding:10px 12px;border-radius:14px;border:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.02);transition:border-color .2s ease,background .2s ease}.g168-goal:hover{border-color:color-mix(in srgb,var(--c) 50%,transparent);background:rgba(255,255,255,.04)}.g168-goal:focus-visible{outline:2px solid var(--c);outline-offset:2px}
.g168-top{display:flex;justify-content:space-between;gap:8px;align-items:center}.g168-top b{font-size:15px;font-weight:600}.g168-st{font-size:10px;letter-spacing:.08em;text-transform:uppercase;border-radius:99px;padding:2px 8px;border:1px solid;white-space:nowrap}.g168-track{color:#3fd69b;border-color:rgba(63,214,155,.4)}.g168-behind{color:#e0766f;border-color:rgba(224,118,111,.45)}.g168-done{color:#60a5fa;border-color:rgba(96,165,250,.45)}
.g168-bar{height:7px;border-radius:99px;background:rgba(255,255,255,.07);overflow:hidden}.g168-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 60%,#fff));transition:width .7s cubic-bezier(.2,.7,.2,1)}.g168-goal small{font-size:12px;color:var(--mute)}.g168-t{font-size:11px}`;
  if (!document.getElementById('g168-css')) document.head.appendChild(st);
})();
