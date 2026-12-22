// ===== hub96: GRAPHICS PASS — weekly charts on every app, line art in each app's header, progress on Home tiles, count-up numbers, card entrance =====
// Every value comes from data the apps already keep. A week with nothing logged draws dots on the base line, never made-up bars.
const gx_days = () => { const t = todayIso(); return Array.from({ length: 7 }, (_, i) => shiftIso(t, i - 6)); };
const gx_tasksDone = (d, cat) => (hubSafe(() => tkCore().tasks, []) || []).filter((x) => x.done && x.doneAt && (!cat || x.cat === cat) && new Date(x.doneAt).toLocaleDateString('en-CA') === d).length;
const GX_WEEK = {
  gbb: { t: 'Makes, last 7 days', u: 'makes', v: (d) => hubSafe(() => mkDay(d), 0) || 0 },
  gbody: { t: 'Recovery, last 7 days', u: '%', avg: true, v: (d) => { const s = hubSafe(() => doc('rl-ready')?.days?.[d]?.score, null); return s == null ? null : Math.round(s); } },
  gstr: { t: 'Sets lifted, last 7 days', u: 'sets', v: (d) => (hubSafe(() => ltDoc().sessions, []) || []).filter((s) => s.date === d).reduce((a, s) => a + (s.sets?.length || 0), 0) },
  gschool: { t: 'School tasks done, last 7 days', u: 'tasks', v: (d) => gx_tasksDone(d, 'school') },
  glife: { t: 'Water, last 7 days', u: 'oz', v: (d) => +(dayDoc(d)?.water || 0) },
  gplan: { t: 'Tasks done, last 7 days', u: 'tasks', v: (d) => gx_tasksDone(d) },
  ggrow: { t: 'Habits checked, last 7 days', u: 'habits', v: (d) => { const L = hubSafe(() => hbDoc().log?.[d], null) || {}; return Object.values(L).filter((x) => x === true || +x > 0).length; } },
};
function gx_week(id, color) { const S = GX_WEEK[id]; if (!S) return ''; const D = gx_days(), V = D.map((d) => hubSafe(() => S.v(d), null)), nums = V.filter((x) => x != null && x > 0), max = Math.max(1, ...nums), t = todayIso();
  const head = S.avg ? (nums.length ? `<b>${Math.round(nums.reduce((a, b) => a + b, 0) / nums.length)}${S.u}</b> avg` : 'No check-ins yet') : `<b>${gr_n(nums.reduce((a, b) => a + b, 0))}</b> ${esc(S.u)}`;
  const W = 300, H = 120, bw = 26, gap = (W - bw * 7) / 6;
  const bars = V.map((v, i) => { const x = i * (bw + gap), h = v > 0 ? Math.max(bw * 0.5, v / max * (H - 30)) : 0, y = H - 16 - h, today = D[i] === t;
    return `<g class="${today ? 'gx-today' : ''}">${v > 0 ? `<rect class="gx-b" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" rx="${bw / 2}" style="animation-delay:${i * 45}ms"/><text class="gx-v" x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}">${gr_n(v)}</text>` : `<circle class="gx-z" cx="${(x + bw / 2).toFixed(1)}" cy="${H - 16 - 4}" r="4"/>`}<text class="gx-d" x="${(x + bw / 2).toFixed(1)}" y="${H - 2}">${today ? 'Today' : new Date(D[i] + 'T12:00').toLocaleDateString('en-US', { weekday: 'narrow' })}</text></g>`; }).join('');
  return `<section class="gx-week" style="--c:${color}"><div class="dy-h"><h3>${esc(S.t)}</h3><span class="gx-tot">${head}</span></div><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(S.t)}">${bars}</svg></section>`; }
// line art for each app's header: drawn in the app's own color, quiet behind the words
const GX_ART = {
  gbb: '<circle cx="150" cy="60" r="34"/><path d="M150 0v120M60 60h180M116 0a90 90 0 0 0 0 120M184 0a90 90 0 0 1 0 120"/><rect x="250" y="26" width="70" height="68" rx="2"/><circle cx="250" cy="60" r="16"/>',
  gbody: '<path d="M0 70h70l14-30 18 60 16-80 16 70 12-20h154"/><path d="M0 96h300" opacity=".4"/>',
  gstr: '<path d="M40 60h220"/><rect x="58" y="24" width="18" height="72" rx="4"/><rect x="80" y="34" width="12" height="52" rx="3"/><rect x="224" y="24" width="18" height="72" rx="4"/><rect x="208" y="34" width="12" height="52" rx="3"/>',
  gschool: '<ellipse cx="150" cy="60" rx="70" ry="24"/><ellipse cx="150" cy="60" rx="70" ry="24" transform="rotate(60 150 60)"/><ellipse cx="150" cy="60" rx="70" ry="24" transform="rotate(-60 150 60)"/><circle cx="150" cy="60" r="7"/>',
  glife: '<circle cx="150" cy="70" r="26"/><path d="M150 26v-16M150 130v-16M106 70H90M210 70h-16M119 39l-11-11M192 112l-11-11M181 39l11-11M108 112l11-11"/>',
  gplan: '<rect x="70" y="20" width="160" height="96" rx="12"/><path d="M70 46h160M110 20v-10M190 20v-10M110 46v70M150 46v70M190 46v70M70 70h160M70 94h160"/>',
  ggrow: '<path d="M40 104h44V80h44V56h44V32h44V12"/><path d="M226 30l-10-18 22 2"/>',
  gmoney: '<circle cx="120" cy="64" r="34"/><circle cx="168" cy="52" r="34"/><path d="M168 36v32M158 42h14a6 6 0 0 1 0 10h-8a6 6 0 0 0 0 10h14"/>',
  bdc: '<circle cx="150" cy="60" r="40"/><path d="M110 60h80M150 20v80M122 32a50 50 0 0 1 0 56M178 32a50 50 0 0 0 0 56"/>',
};
const gx_art = (id) => (GX_ART[id] ? `<svg class="gx-art" viewBox="0 0 320 120" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">${GX_ART[id]}</svg>` : '');
// group overviews: art in the header, the week right under it, a glow when the goal is hit
{ const _g = gr_dash; gr_dash = function (el, g, D) { _g(el, g, D); hubSafe(() => { const h = el.querySelector('.gr-hero'); if (!h) return; h.insertAdjacentHTML('afterbegin', gx_art(g.id)); if (D && +D.pct >= 100) h.classList.add('gx-done'); h.insertAdjacentHTML('afterend', gx_week(g.id, g.color)); }); }; }
// Home tiles: a thin progress bar where the app has a goal for today or this week
function gx_tiles() { document.querySelectorAll('.gr-hb[data-app-open]:not([data-gx])').forEach((b) => { b.dataset.gx = '1'; const D = hubSafe(() => GR_D[b.dataset.appOpen]?.(), null); const p = D && isFinite(+D.pct) ? Math.max(0, Math.min(100, +D.pct)) : null; if (p != null) b.insertAdjacentHTML('beforeend', `<i class="gx-bar"><i style="width:${p.toFixed(0)}%"></i></i>`); }); }
// numbers count up the first time a page shows
let gx_page = '';
function gx_count(root) { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; root.querySelectorAll('.gr-ring b, .sp-num, .mv-n, .gx-tot b, .gr-hb small, .rg-t b, .dy-k b').forEach((n) => { const node = [...n.childNodes].find((c) => c.nodeType === 3 && /\d/.test(c.textContent)); if (!node) return; const m = node.textContent.match(/^(\D*)(\d[\d,]*)(.*)$/s); if (!m) return; const to = +m[2].replace(/,/g, ''); if (!(to > 1) || to > 1e6) return;
  const t0 = performance.now(), dur = 650, fmt = (v) => (m[2].includes(',') ? v.toLocaleString('en-US') : String(v)); const step = (now) => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3); node.textContent = m[1] + fmt(Math.round(to * e)) + m[3]; if (k < 1) requestAnimationFrame(step); }; node.textContent = m[1] + '0' + m[3]; requestAnimationFrame(step); }); }
{ const _r = render; render = function () { _r(); hubSafe(() => { gx_tiles(); const key = (window.APP_MODE || '') + '|' + (state?.view || '') + '|' + (hubSafe(h3Active, '') || ''); const body = document.querySelector('#view-hub #vbody') || document.body; if (key !== gx_page) { gx_page = key; body.classList.remove('gx-in'); void body.offsetWidth; body.classList.add('gx-in'); gx_count(body); } }); }; }
