// ===== hub100: one-tap sleep ("Going to bed" at night, "I'm up" in the morning) and one-tap "eat again" in Quick log =====
// Sleep goes where the Recovery Lens sleep form puts it: hub-body days[wake day] {bed, wake, lat, awake, hours} and the day's feel.sleepH.
const sb_hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const sb_pend = () => { const P = rb_bdDoc().pendingBed; return P && Date.now() - P.at < 16 * 3600e3 ? P : null; };
function sb_bed() { const D = rb_bdDoc(); D.pendingBed = { at: Date.now(), hm: sb_hm(nowM()) }; persist('hub-body'); toast(`Good night. Bedtime ${dy_hm(nowM())} saved. Tap “I’m up” in the morning.`); refresh(); }
function sb_up() { const P = sb_pend(), t = todayIso(), D = rb_bdDoc(); if (!P) return toast('No bedtime saved last night'); const w = sb_hm(nowM());
  D.days[t] = { ...rb_bdDay(t), bed: P.hm, wake: w, lat: rb_bdDay(t).lat ?? 15, awake: rb_bdDay(t).awake ?? 0 }; delete D.pendingBed; const ib = rb_slInBed(t);
  if (ib) { const h = Math.round((ib - D.days[t].lat - D.days[t].awake) / 6) / 10; D.days[t].hours = h; const dd = dayDoc(t, true); dd.feel = { ...(dd.feel || {}), sleepH: h }; persist('day-' + t); toast(`${h} h of sleep logged`); }
  persist('hub-body'); refresh(); }
function sb_row() { const n = nowM(), P = sb_pend(), t = todayIso(), slept = hubSafe(() => rb_slOf(t), null) != null;
  if (P && n >= 240 && n < 900 && !slept) return `<div class="sb"><span>Bedtime ${esc(dy_hm(+P.hm.slice(0, 2) * 60 + +P.hm.slice(3)))} saved</span><button type="button" class="ql-b go" data-sbup>I’m up</button></div>`;
  if (!P && (n >= 20 * 60 || n < 180)) return `<div class="sb"><span>Heading to sleep?</span><button type="button" class="ql-b" data-sbbed>Going to bed</button></div>`;
  return ''; }
// eat again: the foods you log most, newest first, one tap to log the same portion now
function fa_list(t = todayIso()) { const seen = new Map(); for (let i = 0; i < 14; i++) { const d = shiftIso(t, -i); for (const e of hubSafe(() => entriesOf(d), []) || []) { const k = String(e.name || '').toLowerCase(); if (!k) continue; const x = seen.get(k); if (x) x.n++; else seen.set(k, { e, n: 1, i }); } }
  return [...seen.values()].sort((a, b) => b.n - a.n || a.i - b.i).slice(0, 6).map((x) => x.e); }
function fa_log(name) { const e = fa_list().find((x) => String(x.name).toLowerCase() === name); if (!e) return; const t = todayIso(), D = dayDoc(t, true), m = cm_mealNow(); D[m] = D[m] || [];
  const { id, addedAt, ...rest } = e; D[m].push({ ...rest, id: uid('fa'), addedAt: Date.now() }); persist('day-' + t); toast(`Logged ${e.name}: ${Math.round((+e.calories || 0) * (+e.servings || 1))} kcal`); refresh(); }
function fa_row() { const L = fa_list(); if (!L.length) return ''; return `<div class="fa"><small>Eat again</small><div class="fa-c">${L.map((e) => `<button type="button" class="ql-b" data-faname="${esc(String(e.name).toLowerCase())}">${esc(String(e.name).replace(/,.*$/, '').slice(0, 26))} <em>${Math.round((+e.calories || 0) * (+e.servings || 1))}</em></button>`).join('')}</div></div>`; }
document.addEventListener('click', (e) => { if (e.target.closest('[data-sbbed]')) return sb_bed(); if (e.target.closest('[data-sbup]')) return sb_up(); const f = e.target.closest('[data-faname]'); if (f) fa_log(f.dataset.faname); });
hubSafe(() => { const _q = ql_card; ql_card = function (...a) { const h = _q(...a), add = hubSafe(sb_row, '') + hubSafe(fa_row, ''); if (!add) return h; const i = h.lastIndexOf('</section>'); return i < 0 ? h + add : h.slice(0, i) + add + h.slice(i); }; });
