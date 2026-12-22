// ===== hub179: the same four-destination layout as Body and Plan, for Training and Life. Nothing is deleted: every page that
// was a tab is still there, inside a destination. Training: Overview (Athlete OS), Strength & Plyos (lifting, plyos, overload),
// Basketball (Basketball Development Center and Basketball IQ Lab), Training Center. Life: Overview (Life OS today and the
// nightly check-in), Money, Mind & growth (MIND OS, Personal Growth, 365), Learning (Knowledge, Second Brain, Life
// Intelligence, Life Systems). Duplicate tabs (today, nightly and the lifehub/trainhub wrappers) are replaced by these.
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lbl = (k) => { const s = (SUBS.hub || []).find((x) => x[0] === k); return s ? s[1] : k; };
  const appHome = (id) => { const a = HubApps.get(id); return a ? { key: a.home, label: a.name } : null; };
  const segHost = (el, key, list, def) => {
    const cur = (window.plSeg = window.plSeg || {})[key] || def;
    el.innerHTML = `<div class="cl-dest"><nav class="pl-seg" aria-label="${esc(key)}">${list.map((x) => `<button type="button" class="${x.key === cur ? 'on' : ''}" data-plseg="${esc(key)}:${esc(x.key)}">${esc(x.label)}</button>`).join('')}</nav><div class="cl-host"></div></div>`;
    const pick = list.find((x) => x.key === cur) || list[0];
    const h = el.querySelector('.cl-host');
    if (pick && HUB[pick.key]) hubSafe(() => HUB[pick.key](h)); else h.innerHTML = '<p class="cl-q">This page is not available yet.</p>';
  };
  // a destination made of apps and pages: one page shows directly, several show with a switch
  const dest = (el, key, parts) => { const list = parts.filter((x) => x && x.key && HUB[x.key]); if (!list.length) { el.innerHTML = '<p class="cl-q">Nothing here yet.</p>'; return; } if (list.length === 1) { hubSafe(() => HUB[list[0].key](el)); return; } segHost(el, key, list, list[0].key); };
  const A = (id) => appHome(id);
  const P = (k) => ({ key: k, label: lbl(k) });

  // Training
  HUB.trainov = (el) => dest(el, 'trainov', [A('athlete')]);
  HUB.strengthdst = (el) => dest(el, 'strengthdst', [A('strength'), P('po'), P('lift'), P('plyo'), P('sload')]);
  HUB.basketball = (el) => dest(el, 'basketball', [A('bdc'), A('iq')]);
  HUB.trainctr = (el) => dest(el, 'trainctr', [A('btc')]);
  // Life
  HUB.lifeov = (el) => dest(el, 'lifeov', [A('life'), P('nightly')]);
  HUB.lifemoney = (el) => dest(el, 'lifemoney', [A('money')]);
  HUB.lifemind = (el) => dest(el, 'lifemind', [A('mind'), A('growth'), A('y365')]);
  HUB.lifelearn = (el) => dest(el, 'lifelearn', [A('learn'), A('brain'), A('intel'), A('lifesys')]);

  for (const [k, l] of [['trainov', 'Overview'], ['strengthdst', 'Strength & Plyos'], ['basketball', 'Basketball'], ['trainctr', 'Training Center'], ['lifeov', 'Overview'], ['lifemoney', 'Money'], ['lifemind', 'Mind & growth'], ['lifelearn', 'Learning']]) { if (!SUBS.hub.some((x) => x[0] === k)) SUBS.hub.push([k, l]); HAPP_LBL[k] = l; }
  hubSafe(() => {
    const G = (typeof GR_DEF !== 'undefined') ? GR_DEF : [];
    const gs = G.find((g) => g.id === 'gstr'); if (gs) gs.tabs = ['trainov', 'strengthdst', 'basketball', 'trainctr'];
    const gl = G.find((g) => g.id === 'glife'); if (gl) gl.tabs = ['lifeov', 'lifemoney', 'lifemind', 'lifelearn'];
  });

  const st = document.createElement('style'); st.id = 'cl179-css';
  st.textContent = `.cl-dest{display:grid;gap:12px;max-width:1040px;margin:0 auto}.cl-q{margin:0;color:var(--mute);font-size:13px}`;
  if (!document.getElementById('cl179-css')) document.head.appendChild(st);
})();
