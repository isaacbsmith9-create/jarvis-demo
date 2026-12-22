// ===== hub130: one menu entry per area. A page that belongs to an app (Body, Life, Plan, School, Growth, JARVIS, Money...)
// is reached from that app's tab strip, not as its own menu line. Pages, data and app homes are unchanged; the menu is shorter.
// Also: a page id listed twice in the menu shows once.
(function () {
  const innerPages = () => {
    const inner = new Set();
    for (const k of Object.keys(HAPPS || {})) { const A = HAPPS[k]; for (const p of (A.pages?.() || [])) if (p !== A.home) inner.add(p); }
    return inner;
  };
  const _nvTree = nvTree;
  nvTree = function () {
    const inner = innerPages(), seen = new Set();
    return _nvTree().map(([k, l, ic, ps]) => [k, l, ic, ps.filter((p) => {
      if (inner.has(p) || seen.has(p)) return false;
      seen.add(p); return true;
    })]).filter((s) => s[3].length);
  };
  queueMicrotask(() => hubSafe(() => { const T = nvTree(); H3_GROUPS.length = 0; for (const [, l, , ps] of T) H3_GROUPS.push([l, ps]); }));
})();

// ===== Phone / Computer toggle, next to the "Synced" status in the top bar. Saves the same 'hub-device' setting the
// new home and calendar already read, then redraws the page.
(function () {
  const KEY = 'hub-device';
  const current = () => { try { const v = localStorage.getItem(KEY); if (v === 'phone' || v === 'computer') return v; } catch {} return matchMedia('(pointer: coarse)').matches ? 'phone' : 'computer'; };
  const ensure = () => {
    const sync = document.getElementById('sync'); if (!sync) return;
    let box = document.getElementById('dv-tog');
    if (!box) {
      box = document.createElement('span'); box.id = 'dv-tog'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Layout');
      box.style.cssText = 'display:inline-flex;gap:2px;padding:2px;margin-left:6px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);vertical-align:middle';
      box.innerHTML = ['phone', 'computer'].map((d) => `<button type="button" data-dv="${d}" style="border:0;border-radius:999px;padding:3px 9px;font:inherit;font-size:11px;font-weight:600;cursor:pointer;background:none;color:#a7a4c4"></button>`).join('');
      box.querySelectorAll('button').forEach((b) => b.textContent = b.dataset.dv === 'phone' ? 'Phone' : 'Computer');
      box.addEventListener('click', (e) => {
        const b = e.target.closest('[data-dv]'); if (!b) return;
        e.stopPropagation();
        try { localStorage.setItem(KEY, b.dataset.dv); } catch {}
        refresh();
      }, true);
      sync.insertAdjacentElement('afterend', box);
    }
    const on = current();
    box.querySelectorAll('button').forEach((b) => {
      const sel = b.dataset.dv === on;
      b.setAttribute('aria-pressed', String(sel));
      b.style.background = sel ? 'linear-gradient(135deg,rgba(139,123,255,.45),rgba(90,169,255,.25))' : 'none';
      b.style.color = sel ? '#fff' : '#a7a4c4';
    });
  };
  const _r = render;
  render = function () { _r(); try { ensure(); } catch {} };
})();

// ===== "Right now" card: once tonight's check-in is saved, it stops asking you to do the night check-in.
(function () {
  const doneTonight = () => !!hubSafe(() => rfDoc().days[todayIso()], null);
  const _now = r3Now;
  r3Now = function () { const L = _now(); return doneTonight() ? L.filter((x) => x.act !== 'night' && !/lights out|get ready for/i.test(x.title || '')) : L; };
  const _card = r3NowCard;
  r3NowCard = function () {
    if (!r3Now().length) return '';
    const html = _card();
    return doneTonight() ? html.replace(/<button type="button" class="btn sm ghost" data-r3="night">[^<]*<\/button>/, '') : html;
  };
})();

// ===== Flow view look: the same dark cards, purple accents and readable text as the new home. Layout and logic unchanged.
(function () {
  const css = `
.f27{--f27-card:linear-gradient(180deg,rgba(255,255,255,.055),rgba(255,255,255,.02));--f27-line:rgba(139,123,255,.22);--f27-acc:#8b7bff;--f27-acc2:#5aa9ff;--f27-ink:#f4f3ff;--f27-mute:#b9b5d6}
.f27 .f27-top{color:var(--f27-ink)}
.f27 .f27-c,.f27 .f27-yw,.f27 .f27-yh,.f27 .f27-apps section,.f27 section.f27-c{background:var(--f27-card)!important;border:1px solid var(--f27-line)!important;border-radius:18px!important;box-shadow:none!important}
.f27 .f27-c{padding:14px 16px!important;gap:8px!important}
.f27 .f27-c:has(> .f27-e),.f27 .f27-c:has(> .f27-s:only-of-type):not(:has(> .f27-b)){padding:10px 14px!important}
.f27 .f27-c h3,.f27 .f27-yw h3,.f27 .f27-yh h3{color:var(--f27-acc)!important;font-size:12px!important;letter-spacing:.08em!important;text-transform:uppercase!important;font-weight:700!important}
.f27 .f27-s,.f27 .f27-e,.f27 .f27-why,.f27 .f27-foot,.f27 .f27-k{color:var(--f27-mute)!important}
.f27 .f27-big{color:var(--f27-ink)!important}
.f27 .f27-chip.on,.f27 .f27-pill.on,.f27 .f27-b.pri{background:linear-gradient(135deg,rgba(139,123,255,.42),rgba(90,169,255,.22))!important;border-color:rgba(139,123,255,.6)!important;color:#fff!important}
.f27 .f27-chip,.f27 .f27-pill{border-color:rgba(255,255,255,.12)!important}
.f27 .f27-b{background:linear-gradient(135deg,rgba(139,123,255,.26),rgba(90,169,255,.14))!important;border:1px solid var(--f27-line)!important;color:var(--f27-ink)!important;border-radius:12px!important}
.f27 .f27-top{padding-bottom:6px}`;
  const inject = () => {
    if (document.getElementById('f27-look-css')) return;
    const st = document.createElement('style'); st.id = 'f27-look-css'; st.textContent = css; document.head.appendChild(st);
  };
  const _r = render;
  render = function () { _r(); inject(); };
})();
