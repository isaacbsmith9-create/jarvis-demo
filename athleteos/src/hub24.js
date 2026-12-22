// ===================== Vibrant Hub: color-coded sections, calendar types, bigger buttons =====================
// Colors carry meaning everywhere: each section has one color (bar, tiles, sub-row, bottom bar, page header), and every
// calendar/time-block type has its own bright color. Adds calendar types School and Social (personal was gray).
const VB_EV = { practice: '#ff7a1a', game: '#ff3d5a', shooting: '#22d3ee', skill: '#a855f7', workout: '#a855f7', lift: '#6366f1', conditioning: '#f59e0b', recovery: '#22c55e', film: '#c084fc', nutrition: '#84cc16', sleep: '#64748b', personal: '#14b8a6', testing: '#facc15', routine: '#f472b6', school: '#3b82f6', social: '#ec4899' };
hubSafe(() => {
  if (!EV_TYPES.some((x) => x[0] === 'school')) { const sc = ['school', 'School / class', VB_EV.school, null], so = ['social', 'Social / friends', VB_EV.social, null]; EV_TYPES.splice(EV_TYPES.findIndex((x) => x[0] === 'personal'), 0, sc, so); EV_PICK.splice(EV_PICK.findIndex((x) => x[0] === 'personal'), 0, sc, so); }
  for (const t of EV_TYPES) if (VB_EV[t[0]]) t[2] = VB_EV[t[0]];
});
hubSafe(() => Object.assign(GP_TYPES.school, { 1: '#3b82f6' }) && Object.entries({ practice: '#ff7a1a', train: '#a855f7', focus: '#facc15', meal: '#22c55e', work: '#14b8a6', life: '#ec4899', free: '#06b6d4' }).forEach(([k, c]) => { if (GP_TYPES[k]) GP_TYPES[k][1] = c; }));
const VB_SEC = { today: '#f59e0b', life: '#10b981', plan: '#3b82f6', habits: '#22c55e', jarvis: '#a855f7', insights: '#ec4899', more: '#64748b' };
const VB_QA = [['habits', '✅', 'Habits', '#22c55e', 'habits'], ['capture', '📥', 'Capture', '#3b82f6', null], ['planner', '🗓️', 'Day Planner', '#06b6d4', 'planner'], ['jbrief', '🧠', 'Briefing', '#a855f7', 'jbrief']];
function vbPaint() {
  const vb = document.querySelector('#view-hub #vbody'); if (!vb) return; const sec = hubSafe(() => nvSecOf(h3Active()), null) || 'today', c = VB_SEC[sec] || '#4f7dff';
  document.documentElement.style.setProperty('--sec', c);
  vb.querySelectorAll('.nv-sec [data-k]').forEach((b) => b.style.setProperty('--sc', VB_SEC[b.dataset.k] || '#4f7dff'));
  const op = vb.querySelector('.nv-sec .open')?.dataset.k; if (op) vb.querySelector('.nv-panel')?.style.setProperty('--sc', VB_SEC[op]);
  vb.querySelector('.nv-sub')?.style.setProperty('--sc', c);
  document.querySelectorAll('.h3-tab [data-h3go]').forEach((b) => b.style.setProperty('--sc', VB_SEC[hubSafe(() => nvSecOf(b.dataset.h3go), '')] || '#4f7dff'));
  document.querySelectorAll('.h3-side .h3-grp').forEach((g) => { const k = Object.keys(VB_SEC).find((s) => (NV_SEC.find((x) => x[0] === s) || [])[1] === g.querySelector('small')?.textContent); if (k) g.style.setProperty('--sc', VB_SEC[k]); });
  if (h3Active() === 'today' && !vb.querySelector('.vb-qa')) {
    const H = doc('hub-habits'), L = (H?.list || []).filter((h) => !h.auto), hd = L.filter((h) => H.log?.[todayIso()]?.[h.id]).length, inb = hubSafe(() => (doc('hub-capture')?.items || []).filter((x) => x.status === 'inbox').length, 0), iss = hubSafe(() => { const i = Ecosystem.planner.issues(todayIso()); return i.missed.length + i.conflicts.length; }, 0);
    const sub = { habits: L.length ? `${hd}/${L.length} done` : 'Set up', capture: inb ? `${inb} in inbox` : 'Add anything', planner: iss ? `${iss} to replan` : 'Your schedule', jbrief: hubSafe(() => nvInfo('jbrief'), '') };
    vb.querySelector('.nv')?.insertAdjacentHTML('afterend', `<div class="vb-qa">${VB_QA.map(([k, ic, l, col, go]) => `<button type="button" class="vb-q" style="--qc:${col}" ${go ? `data-h3go="${go}"` : 'data-cq="open"'}><span>${ic}</span><b>${l}</b><small>${esc(sub[k] || '')}</small></button>`).join('')}</div>`);
  }
}
{ const _r = render; render = function () { _r(); hubSafe(() => vbPaint()); }; }
document.addEventListener('click', (e) => { if (e.target.closest('[data-nv]')) setTimeout(() => hubSafe(() => vbPaint()), 0); });
