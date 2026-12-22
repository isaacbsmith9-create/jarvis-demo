// ===== hub166: 2027, the year at a glance (stage 1 of the Life Command Center). A cross-app page: it reads the goals and
// milestones (g27), habits, training (exList), and focus sessions (hub-focus). It creates no new store. Missing data reads
// "not logged". Time is shown as logged time only; an empty day is never counted as zero activity.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const LAV = '#a78bfa', BLUE = '#60a5fa', EMER = '#3fd69b', AMB = '#e0a94a';
  APIC.y27 = '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>';
  SUBS.hub.push(['y27', '2027']); HAPP_LBL.y27 = '2027';

  const yearStart = '2027-01-01', yearEnd = '2027-12-31';
  const isoWeek = (iso) => { const d = new Date(parseIso(iso)); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const wk1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - wk1) / 86400000 - 3 + ((wk1.getDay() + 6) % 7)) / 7); };
  const ring = (p, col, big, small) => { const C = 2 * Math.PI * 40, f = p == null ? 0 : Math.max(0, Math.min(1, p / 100)); return `<div class="y27-ring"><svg viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="40" fill="none" stroke="currentColor" opacity=".12" stroke-width="8"/>${p == null ? '' : `<circle cx="48" cy="48" r="40" fill="none" stroke="${col}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 48 48)"/>`}</svg><div><b>${big}</b><small>${small}</small></div></div>`; };

  const dayRange = (from, to) => { const out = []; for (let d = from; d <= to; d = shiftIso(d, 1)) out.push(d); return out; };

  const page = (el) => {
    const t = todayIso(), yr = t >= yearStart && t <= yearEnd ? t : yearStart;
    const elapsedDays = Math.round((parseIso(yr) - parseIso(yearStart)) / 86400000) + 1;
    const elapsedPct = Math.round(elapsedDays / 365 * 100);
    const G = L(() => g27Doc().goals, []) || [];
    const prog = G.map((g) => ({ g, pct: L(() => g27Prog(g).pct, 0) || 0, steps: g.steps || [], area: g.area || 'Other' }));
    const avg = prog.length ? Math.round(prog.reduce((a, x) => a + x.pct, 0) / prog.length) : null;
    const onTrack = prog.filter((x) => x.pct >= 100 || x.pct >= elapsedPct - 10), behind = prog.filter((x) => x.pct < 100 && x.pct < elapsedPct - 10), done = prog.filter((x) => x.pct >= 100);
    const stepsAll = prog.reduce((a, x) => a + x.steps.length, 0), stepsDone = prog.reduce((a, x) => a + x.steps.filter((s) => s.done).length, 0);
    // weekly consistency: habit-days done this week over habit-days that have passed (a missing log counts as not done, shown as such)
    const H = L(() => hbDoc().list, []) || [];
    const wk = dayRange(mondayOf(yr) > yearStart ? mondayOf(yr) : yearStart, yr).slice(-7);
    const possible = H.length * wk.length, doneH = H.length ? wk.reduce((a, d) => a + H.reduce((b, h) => b + (L(() => hbDone(h, d), false) ? 1 : 0), 0), 0) : 0;
    const consistency = possible ? Math.round(doneH / possible * 100) : null;
    // hours: logged training minutes plus logged focus minutes this year. Days with no log are not counted as zero.
    const days = dayRange(yearStart, yr);
    const trainMin = days.reduce((a, d) => a + (L(() => exList(d), []) || []).reduce((b, x) => b + (+x.mins || 0), 0), 0);
    const focusMin = (L(() => cfDoc().log, []) || []).filter((x) => x.date >= yearStart && x.date <= yr).reduce((a, x) => a + (+x.mins || 0), 0);
    const loggedMin = trainMin + focusMin;
    const hoursTxt = loggedMin ? (Math.round(loggedMin / 6) / 10) + ' h' : 'not logged';
    const weekNo = isoWeek(t); const before = t < yearStart, toStart = before ? Math.round((parseIso(yearStart) - parseIso(t)) / 86400000) : 0;
    const row = (x) => `<li><span>${esc(x.g.title || 'Goal')}</span><b>${x.pct}%</b></li>`;
    el.innerHTML = `<div class="y27">
      <header class="y27-h"><p class="y27-k">${esc(parseIso(t).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }))} · Week ${weekNo}</p><h1>2027</h1><p class="y27-s">${before ? `2027 starts in ${toStart} day${toStart === 1 ? '' : 's'}. Until then, the goals and logs below are the ones you already have.` : `${elapsedPct}% of the year has passed. Progress below comes from your goals and logs, not from the calendar.`}</p></header>
      <div class="y27-grid">
        <section class="y27-c y27-hero">${ring(avg, LAV, avg == null ? 'not set' : avg + '%', 'goal progress, average')}<div class="y27-hv"><span>Year progress</span><p>${prog.length ? `${done.length} of ${prog.length} goals complete.` : 'No goals yet. Add them in 2027 Goals.'}</p></div></section>
        <section class="y27-c"><span class="y27-k2">On track</span><b class="y27-big">${prog.length ? onTrack.length + ' of ' + prog.length : 'not set'}</b><small>${behind.length ? behind.length + ' behind the year’s pace' : prog.length ? 'nothing behind the year’s pace' : 'add goals to track them'}</small></section>
        <section class="y27-c"><span class="y27-k2">Milestones</span><b class="y27-big">${stepsAll ? stepsDone + ' of ' + stepsAll : 'not set'}</b><small>goal steps completed</small></section>
        <section class="y27-c">${ring(consistency, EMER, consistency == null ? 'not logged' : consistency + '%', 'habits, last 7 days')}</section>
        <section class="y27-c"><span class="y27-k2">Hours logged</span><b class="y27-big">${hoursTxt}</b><small>training and focus only, this year</small></section>
        <section class="y27-c y27-wide"><span class="y27-k2">Goals</span>${prog.length ? `<ul class="y27-l">${prog.slice(0, 8).map(row).join('')}</ul>` : '<p class="y27-q">Set goals in 2027 Goals and they appear here.</p>'}<button type="button" class="y27-btn" data-goto="g27">Open 2027 Goals</button></section>
      </div></div>`;
  };
  hubSafe(() => { HUB.y27 = page; });

  // desktop side menu: 2027 directly after Home, before Apps (the side menu has its own list, separate from the tab bar)
  const _rr = render;
  render = function () { _rr(); hubSafe(() => { const rail = document.querySelector('.h3-side .ap-rail'); if (!rail || rail.querySelector('[data-y27-rail]')) return; const home = rail.querySelector('.ap-rl'); const html = '<button type="button" class="ap-rl" data-y27-rail="1" data-goto="y27" style="--c:#a78bfa"><i>' + apIco('y27') + '</i><span>2027</span></button>'; if (home) home.insertAdjacentHTML('afterend', html); else rail.insertAdjacentHTML('afterbegin', html); }); };

  const style = document.createElement('style'); style.id = 'y27-css';
  style.textContent = `.y27{display:grid;gap:14px;max-width:1040px;margin:0 auto}
.y27-h h1{margin:2px 0 4px;font-size:34px;font-weight:700;letter-spacing:-.02em;background:linear-gradient(90deg,#f4f1ff,${LAV});-webkit-background-clip:text;background-clip:text;color:transparent}
.y27-k{margin:0;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:${LAV};font-weight:650}.y27-s{margin:0;color:var(--mute);font-size:13px}
.y27-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}@media (min-width:900px){.y27-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.y27-hero{grid-column:span 2}.y27-wide{grid-column:1/-1}}
.y27-c{background:linear-gradient(165deg,rgba(167,139,250,.10),rgba(255,255,255,.012) 60%,rgba(0,0,0,.2));border:1px solid rgba(167,139,250,.22);border-radius:18px;padding:16px;box-shadow:inset 0 1px 0 rgba(255,255,255,.05),0 18px 40px -26px rgba(0,0,0,.85);display:grid;gap:6px;align-content:start;min-width:0}
.y27-k2{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--mute);font-weight:650}.y27-big{font-size:26px;font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:-.01em}.y27-c small{font-size:12px;color:var(--mute)}
.y27-hero{display:flex;gap:18px;align-items:center}.y27-hv span{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:${LAV};font-weight:650}.y27-hv p{margin:4px 0 0;font-size:16px}
.y27-ring{position:relative;width:104px;height:104px;flex:none;display:grid;place-items:center;color:${LAV}}.y27-ring svg{position:absolute;inset:0;width:104px;height:104px}.y27-ring circle+circle{transition:stroke-dasharray .8s cubic-bezier(.2,.7,.2,1)}.y27-ring div{display:grid;justify-items:center;text-align:center}.y27-ring b{font-size:18px;font-variant-numeric:tabular-nums;color:var(--fg)}.y27-ring small{font-size:10px;color:var(--mute);max-width:70px;line-height:1.2}
.y27-l{list-style:none;margin:6px 0;padding:0;display:grid;gap:2px}.y27-l li{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid rgba(255,255,255,.06);padding:7px 0;font-size:14px}.y27-l b{font-variant-numeric:tabular-nums;color:${LAV}}
.y27-q{margin:0;color:var(--mute);font-size:13px}.y27-btn{justify-self:start;font:inherit;font-size:13px;color:${LAV};background:rgba(167,139,250,.1);border:1px solid rgba(167,139,250,.35);border-radius:99px;padding:6px 14px;cursor:pointer}.y27-btn:hover{border-color:${LAV}}`;
  if (!document.getElementById('y27-css')) document.head.appendChild(style);
})();
