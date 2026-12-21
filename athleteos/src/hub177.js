// ===== hub177: fill the hour map from records you already keep, so you do not mark them by hand. Sleep comes from the wake
// time you logged (the hours before you woke count as sleep). Practice, training and game blocks on the calendar count as
// training, and school blocks as school. The card shows what it would fill and fills it on one tap. It only fills hours that
// have no mark yet, so nothing you marked is overwritten. Hours without a record are left unmarked.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const L = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const hr = (h) => `${(h % 12) || 12}${h < 12 ? 'a' : 'p'}`;

  // the categories the records fill, and the hours each one covers on the given day
  const suggest = (t) => {
    const D = hrDoc(), row = D.days[t] || Array(24).fill(null), Q = (D.q && D.q[t]) || Array(96).fill(null);
    const free = (h) => !row[h] && !Q.slice(h * 4, h * 4 + 4).some(Boolean);
    const out = {};
    const bd = L(() => rb_bdDay(t), {}) || {};
    const wake = bd.wake ? rb_hm2m(bd.wake) : null;
    if (wake != null && wake >= 60) for (let h = 0; h < Math.floor(wake / 60); h++) if (free(h)) out[h] = 'sleep';
    for (const x of (L(() => wcEvents(t), []) || [])) {
      const label = String(L(() => wcCatOfEv(x.ev)[1], '') || ''), type = String(x.ev.type || ''), title = String(x.ev.title || '');
      let cat = null;
      if (/practice|game|train|scrimmage/i.test(type + ' ' + label + ' ' + title)) cat = 'training';
      else if (/school|study|class|homework|exam|quiz|test/i.test(type + ' ' + label + ' ' + title)) cat = 'school';
      if (!cat) continue;
      for (let h = Math.floor(x.st / 60); h < Math.ceil(x.en / 60); h++) if (h >= 0 && h < 24 && free(h) && out[h] == null) out[h] = cat;
    }
    return out;
  };
  // last night: from the logged bedtime to midnight, on the day before
  const prevNight = (t) => { const out = {}; const bd = L(() => rb_bdDay(t), {}) || {}; const bed = bd.bed ? rb_hm2m(bd.bed) : null; if (bed != null && bed >= 18 * 60) { const D = hrDoc(), y = shiftIso(t, -1), row = D.days[y] || [], Q = (D.q && D.q[y]) || []; for (let h = Math.floor(bed / 60); h < 24; h++) if (!row[h] && !Q.slice(h * 4, h * 4 + 4).some(Boolean)) out[h] = 'sleep'; } return out; };
  window.hfPrevNight = prevNight;
  const fill = (t, map) => {
    const D = hrDoc(), row = D.days[t] || (D.days[t] = Array(24).fill(null)), Q = (D.q = D.q || {})[t] || (D.q[t] = Array(96).fill(null));
    let n = 0;
    for (const [h, cat] of Object.entries(map)) { for (let i = 0; i < 4; i++) Q[h * 4 + i] = cat; row[h] = cat; n++; }
    persist('hub-hours');
    return n;
  };
  window.hfSuggest = suggest;

  const _r = render;
  render = function () {
    _r();
    hubSafe(() => {
      if (window.APP_MODE !== 'hub' || h3Active() !== 'home') return;
      const card = document.querySelector('#view-hub .hq-card'); if (!card) return;
      document.querySelectorAll('.hf-banner').forEach((n) => n.remove());
      const map = suggest(todayIso()), prev = prevNight(todayIso()), hours = Object.keys(map).map(Number).sort((a, b) => a - b), prevHours = Object.keys(prev).map(Number).sort((a, b) => a - b);
      if (!hours.length && !prevHours.length) return;
      const groups = {}; for (const h of hours) (groups[map[h]] = groups[map[h]] || []).push(h);
      const names = { sleep: 'Sleep', training: 'Training', school: 'School' };
      const parts = [];
      if (prevHours.length) parts.push(`Last night: sleep ${hr(prevHours[0])}–12a`);
      if (hours.length) parts.push(Object.entries(groups).map(([c, hs]) => `${names[c] || c} ${hr(hs[0])}–${hr(hs[hs.length - 1] + 1)}`).join(' · '));
      const text = parts.join(' · ');
      card.insertAdjacentHTML('afterend', `<section class="hf-banner"><div><span class="hf-k">From your records</span><p>${esc(text)}</p><small>Only empty hours are filled.</small></div><button type="button" data-hf-fill="1">Fill ${hours.length + prevHours.length} hour${hours.length + prevHours.length === 1 ? '' : 's'}</button></section>`);
    });
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-hf-fill]'); if (!b) return;
    e.preventDefault(); const t = todayIso(); fill(t, suggest(t)); fill(shiftIso(t, -1), prevNight(t)); if (typeof render === 'function') render();
  }, true);

  const st = document.createElement('style'); st.id = 'hf177-css';
  st.textContent = `.hf-banner{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:linear-gradient(165deg,rgba(127,178,255,.10),rgba(255,255,255,.012));border:1px solid rgba(127,178,255,.3);border-radius:14px;padding:12px 14px;margin:0 0 12px}.hf-k{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#7fb2ff;font-weight:650}.hf-banner p{margin:4px 0 2px;font-size:14px}.hf-banner small{color:var(--mute);font-size:12px}.hf-banner button{font:inherit;font-size:13px;color:#7fb2ff;background:transparent;border:1px solid rgba(127,178,255,.5);border-radius:99px;padding:7px 14px;cursor:pointer;white-space:nowrap}`;
  if (!document.getElementById('hf177-css')) document.head.appendChild(st);
})();
