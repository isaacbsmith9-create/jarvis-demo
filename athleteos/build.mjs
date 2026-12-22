// Builds the Athlete suite artifact, one bundle with one shared database:
//   dist/index.html     Hub (the front door: every app in one place), dist/athlete.html Athlete OS (src/)
//   dist/macrolens.html MacroLens copy    (vendor/macrolens.html = macrolens/artifact.html from the MacroLens branch, unchanged)
//   dist/gameplan.html  Gameplan copy     (vendor/gameplan.html  = gameplan/artifact.html, restyled with the suite look)
//   dist/btc.html       Training Center (vendor/training-center = its published files under tc/, connected by src/suite/tc-bridge.js)
// Every page gets the same app switcher (src/suite/suite.js + suite.css) in place of its brand, and one theme setting.
// Usage: node athleteos/build.mjs
import { readFileSync, writeFileSync, mkdirSync, cpSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(join(here, 'src', f), 'utf8');
const srcX = (f) => { const t = src(f); return f === 'directors.js' ? t.replace('/*@@DX2@@*/', () => src('directors2.js') + '\n' + src('directors3.js')) : t; };
const vendor = (f) => readFileSync(join(here, 'vendor', f), 'utf8');
const SKELETON = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n';
const JS = ['icons.js', 'store.js', 'data.js', 'charts.js', 'shell.js', 'home.js', 'analytics.js', 'hoops.js', 'tests.js', 'coach.js', 'sheets.js', 'library.js', 'intel.js', 'train.js', 'calendar.js', 'routines.js', 'load.js', 'goals.js', 'mind.js', 'hoops2.js', 'analytics2.js', 'director.js', 'profile.js', 'hub.js', 'gameplan.js', 'intel2.js', 'labengine.js', 'lab.js', 'lab2.js', 'signals.js', 'visuals.js', 'today.js', 'command.js', 'patterns.js', 'school.js', 'dash2.js', 'events.js', 'ecohub.js', 'hubplus.js', 'unify.js', 'capture.js', 'round1.js', 'round2.js', 'phasea.js', 'engine.js', 'phasec.js', 'phased.js', 'phasee.js', 'syncstat.js', 'round3.js', 'weekplan.js', 'roundb.js', 'habits.js', 'roundc.js', 'roundd.js', 'rounde.js', 'cmdcenter.js', 'cmdplan.js', 'cmdfocus.js', 'apptabs.js', 'season.js', 'hubcal.js', 'recovery2.js', 'round4.js', 'savedfood.js', 'eod.js', 'workflows.js', 'busyday.js', 'inbox.js', 'workflows2.js', 'glance.js', 'tellhub.js', 'hub2.js', 'simple.js', 'hub3.js', 'hub4.js', 'look.js', 'directors.js', 'hub5.js', 'hub6.js', 'hub7.js', 'aos2.js', 'hub8.js', 'hub9.js', 'hub10.js', 'hub11.js', 'hub12.js', 'hub13.js', 'hub14.js', 'hub15.js', 'hub16.js', 'hub17.js', 'hub18.js', 'hub19.js', 'hub20.js', 'hub21.js', 'hub22.js', 'hub23.js', 'hub24.js', 'hub25.js', 'hub26.js', 'hub27.js', 'hub28.js', 'hub29.js', 'hub30.js', 'hub31.js', 'hub32.js', 'hub33.js', 'hub34.js', 'hub35.js', 'hub36.js', 'hub37.js', 'hub38.js', 'hub39.js', 'hub40.js', 'hub41.js', 'hub42.js', 'hub43.js', 'hub44.js', 'hub45.js', 'hub46.js', 'hub47.js', 'hub48.js', 'hub49.js', 'hub50.js', 'hub51.js', 'hub52.js', 'hub53.js', 'hub54.js', 'hub55.js', 'hub56.js', 'hub57.js', 'hub58.js', 'hub59.js', 'hub60.js', 'hub61.js', 'hub62.js', 'hub63.js', 'hub64.js', 'hub65.js', 'hub66.js', 'hub67.js', 'hub68.js', 'hub69.js', 'hub70.js', 'hub71.js', 'hub72.js', 'hub73.js', 'hub74.js', 'hub75.js', 'hub76.js', 'hub77.js', 'hub78.js', 'hub79.js', 'hub80.js', 'hub81.js', 'hub82.js', 'hub83.js', 'hub84.js', 'hub85.js', 'hub86.js', 'hub87.js', 'hub88.js', 'hub89.js', 'hub90.js', 'hub91.js', 'hub92.js', 'hub93.js', 'hub94.js', 'hub95.js', 'hub96.js', 'hub97.js', 'hub98.js', 'hub99.js', 'hub100.js', 'hub101.js', 'hub102.js', 'hub103.js', 'hub104.js', 'hub105.js', 'hub106.js', 'hub107.js', 'hub108.js', 'hub109.js', 'hub110.js', 'hub111.js', 'hub112.js', 'hub113.js', 'hub114.js', 'hub115.js', 'hub116.js', 'hub117.js', 'hub118.js', 'hub119.js', 'hub120.js', 'hub121.js', 'hub122.js', 'hub123.js', 'hub124.js', 'hub125.js', 'hub126.js', 'hub127.js', 'hub128.js', 'hub129.js', 'hub130.js', 'hub131.js', 'hub133.js', 'hub134.js', 'hub135.js', 'hub136.js', 'hub137.js', 'hub138.js', 'hub139.js', 'hub140.js', 'hub141.js', 'hub142.js', 'hub143.js', 'hub144.js', 'hub145.js', 'hub146.js', 'hub147.js', 'hub148.js', 'hub149.js', 'hub150.js', 'hub151.js', 'hub152.js', 'hub153.js', 'hub154.js', 'hub155.js', 'hub156.js', 'hub157.js', 'hub158.js', 'hub159.js', 'hub160.js', 'hub161.js', 'hub162.js', 'hub163.js', 'hub164.js', 'hub165.js', 'hub166.js', 'hub167.js', 'hub168.js', 'hub169.js', 'hub170.js', 'hub171.js', 'hub172.js', 'hub173.js', 'hub174.js', 'hub175.js', 'hub176.js', 'hub177.js', 'hub178.js', 'hub179.js', 'hub180.js', 'main.js'];
const SUITE_JS = src('suite/suite.js'), SUITE_CSS = src('suite/suite.css');
// The Hub skin (design system v3) for the suite apps: fonts + one stylesheet, added last so it wins.
const HUB_SKIN = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap">\n<style>\n' + src('suite/hub-skin.css') + '\n</style>\n';
// Life OS purple look for the Hub, on for one hour from first load (src/suite/lifeos.js). Hub page only.
const LIFEOS_HTML = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap">\n<style>\n' + src('suite/lifeos.css') + '\n</style>\n<script>\n' + src('suite/lifeos.js') + '\n</script>\n';
const skinned = (html) => { const i = html.lastIndexOf('</body>'); return i < 0 ? html + HUB_SKIN : html.slice(0, i) + HUB_SKIN + html.slice(i); };
const out = join(here, 'dist');
mkdirSync(out, { recursive: true });
const swap = (html, from, to, what) => { if (!html.includes(from)) throw new Error(`${what}: anchor not found`); return html.replace(from, () => to); };
const DAYMERGE = `<script>\n${src('suite/daymerge.js')}\n</script>\n`;
// Every page loads the day-record merge layer before any of its own scripts.
const firstScript = (html) => { const i = html.indexOf('<script'); if (i < 0) throw new Error('no script'); return html.slice(0, i) + DAYMERGE + html.slice(i); };
const beforeLastScript = (html, add) => { const i = html.lastIndexOf('</script>') + '</script>'.length; return html.slice(0, i) + '\n' + add + html.slice(i); };

// ---------- Athlete OS ----------
const page = src('index.html')
  .replace('/*CSS*/', () => src('os.css') + '\n' + SUITE_CSS + '\n' + src('look.css'))
  .replace('/*JS*/', () => `// ---- suite.js ----\n${SUITE_JS}\n` + JS.map((f) => `// ---- ${f} ----\n${srcX(f)}`).join('\n'));
const pageDm = firstScript(page);
writeFileSync(join(out, 'athlete.html'), SKELETON + pageDm + '\n</body></html>\n');
// School is Student Lens now (student.html); old links to school.html forward there.
writeFileSync(join(out, 'school.html'), '<!doctype html><html><head><meta charset="utf-8"><title>Student Lens</title><meta http-equiv="refresh" content="0;url=student.html"></head><body><script>location.replace(\'student.html\' + location.hash);</script><a href="student.html">Open Student Lens</a></body></html>\n');
// Hub: the ecosystem app (opens every app, one agenda, cross-app graphs), the same bundle in "hub" mode.
writeFileSync(join(out, 'index.html'), SKELETON + pageDm.replace('<title>Athlete OS</title>', '<title>Hub</title>').replace('<div class="top-actions">', '<div class="top-actions"><a class="fuel-link" href="iqlab.html">IQ Lab</a>').replace('<script>', '<script>window.APP_MODE = "hub";(function(){var m={gameplan:"gameplan.html",school:"student.html",student:"student.html",recovery:"recovery.html",macros:"macrolens.html",macrolens:"macrolens.html",training:"btc.html",athlete:"athlete.html"}[location.hash.slice(1).toLowerCase()];if(m)location.replace(m);var h={iq:"#hub-iqhub",today:"#hub-today",command:"#hub-command",week:"#hub-weekplan",habits:"#hub-habits",apps:"#hub-apps",season:"#hub-season",calendar:"#hub-calendar",report:"#hub-report",widget:"#hub-widget",body:"#hub-body",plan:"#hub-plan",game:"#hub-game",insights:"#hub-insights",life:"#hub-life",tasks:"#hub-tasks",projects:"#hub-projects",notes:"#hub-notes",review:"#hub-review",intelligence:"#hub-ask",activity:"#hub-activity",automations:"#hub-automations",ecosystem:"#hub-ecosystem",history:"#hub-history",directors:"#hub-directors",council:"#hub-meetings",jarvis:"#hub-directors",briefing:"#hub-jbrief",recommendations:"#hub-jrecs",jprojects:"#hub-jprojects",intel:"#hub-jintel",crossapp:"#hub-ecosystem",inbox:"#hub-inbox",capture:"#hub-inbox",planner:"#hub-planner",replan:"#hub-planner",weekly:"#hub-review",decisions:"#hub-decide",timeline:"#hub-lifeline"}[location.hash.slice(1).toLowerCase()];if(h)history.replaceState(null,"",h);})();</script>\n<script>') + '\n' + LIFEOS_HTML + '\n</body></html>\n');

// ---------- MacroLens (unchanged app; only its brand becomes the suite switcher) ----------
let ml = vendor('macrolens.html');
// Workouts logged by voice / the Hub's Log sheet have no kcal estimate: show 0 instead of crashing the day view.
ml = swap(ml, '${x.kcal.toLocaleString()} kcal', '${(x.kcal || 0).toLocaleString()} kcal', 'MacroLens kcal guard');
ml = swap(ml, 'const srv = e.servings === 1 ? e.serving : `${e.servings} × ${e.serving}`;', 'const srv = e.serving ? (e.servings === 1 ? e.serving : `${e.servings} × ${e.serving}`) : (e.servings && e.servings !== 1 ? `${e.servings}×` : \'\');', 'MacroLens missing serving');
ml = swap(ml, '<div class="entry-sub">${esc(srv)} · P ${n.protein}', '<div class="entry-sub">${srv ? esc(srv) + \' · \' : \'\'}P ${n.protein}', 'MacroLens serving dot');
ml = swap(ml, '<div class="brand">Macro<i>Lens</i></div>', '<div class="brand" id="suite-host"><span class="suite-fallback">Macro<i>Lens</i></span></div>', 'MacroLens brand');
ml = beforeLastScript(ml, `<style>${SUITE_CSS}
@media (max-width: 430px) { #suite-host .suite-mark { display: none; } #suite-host .suite-btn { gap: 4px; font-size: 17px; } }</style>
<script>
${SUITE_JS}
// Suite bridge: switcher (saves before leaving), and open a section from the link that brought you here (macrolens.html#coach-schedule).
Suite.mount(document.getElementById('suite-host'), 'ml', () => flush());
// Inside Claude the outside food database is blocked: search foods with Claude instead (same result format).
async function hubSampleNow() { if (typeof aiSample !== 'undefined' && aiSample) return aiSample; try { const s = await window.claude?.use?.('sample'); if (s) { aiSample = s; const l = await s.limits().catch(() => null); aiImages = !!(l && l.images); if (aiImages && typeof renderThumbs === 'function') renderThumbs(); } return s || null; } catch (e) { return null; } }
const _hubSearchDb = searchDb;
searchDb = async function (q) {
  if (!window.claude?.use) return _hubSearchDb(q);
  q = String(q || '').trim(); if (q.length < 2) return;
  const key = q.toLowerCase();
  if (dbCache.has(key)) { dbState = { q: key, foods: dbCache.get(key), loading: false, error: '' }; return renderSearch(); }
  dbState = { q: key, foods: [], loading: true, error: '' }; renderSearch();
  const s = await hubSampleNow();
  if (!s) { dbState = { q: key, foods: [], loading: false, error: 'Food search needs Claude, which is not available in this view.' }; return renderSearch(); }
  try {
    const r = await s.json('List up to 8 real US foods or packaged products matching "' + q.replace(/"/g, "'") + '" with nutrition for ONE typical serving (brand products: use the label). JSON only: {"foods":[{"name":"","brand":"","serving":"1 cup (240 g)","calories":0,"protein":0,"carbs":0,"fat":0,"fiber":0,"sugar":0,"sodium":0}]}', { modelTier: 'default' });
    const foods = ((r && r.foods) || []).filter((f) => f && f.name && Number(f.calories) > 0).slice(0, 8).map((f, i) => ({ id: 'ai' + Date.now() + i, source: 'AI search', brand: String(f.brand || '').slice(0, 40), name: ((f.brand && !String(f.name).toLowerCase().startsWith(String(f.brand).toLowerCase()) ? f.brand + ' ' : '') + f.name).slice(0, 80), serving: String(f.serving || '1 serving'), calories: Math.round(+f.calories), protein: Math.round(+f.protein * 10) / 10 || 0, carbs: Math.round(+f.carbs * 10) / 10 || 0, fat: Math.round(+f.fat * 10) / 10 || 0, ...(f.fiber != null ? { fiber: +f.fiber } : {}), ...(f.sugar != null ? { sugar: +f.sugar } : {}), ...(f.sodium != null ? { sodium: +f.sodium } : {}) }));
    dbCache.set(key, foods); if (dbState.q === key) dbState = { q: key, foods, loading: false, error: foods.length ? '' : 'Nothing found. Try another name.' };
  } catch (e) { if (dbState.q === key) dbState = { q: key, foods: [], loading: false, error: 'Claude search failed: ' + ((e && (e.code || e.message)) || 'unknown') + '. Tap Test AI connection on the Today tab.' }; }
  renderSearch();
};
// Unsaved food protection: if a save to the account fails, keep a copy for the Hub to recover (localStorage "mlpend:<id>")
// and show a banner with Retry.
(function hubPend() {
  const dirty = new Set(), _p = persist, _s = setSync;
  persist = function (k) { dirty.add(k); return _p(k); };
  function banner(on) {
    let b = document.getElementById('hub-unsynced'); if (!on) { if (b) b.remove(); return; } if (b) return;
    b = document.createElement('div'); b.id = 'hub-unsynced'; b.setAttribute('role', 'alert');
    b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9999;background:#b45309;color:#fff;padding:10px 12px;border-radius:12px;font:600 14px system-ui,sans-serif;display:flex;gap:8px;align-items:center;justify-content:space-between';
    const t = document.createElement('span'); t.textContent = '⚠️ Food not saved to your account yet'; b.appendChild(t);
    const r = document.createElement('button'); r.type = 'button'; r.textContent = 'Retry'; r.style.cssText = 'background:#fff;color:#b45309;border:0;border-radius:8px;padding:6px 12px;font-weight:700';
    r.addEventListener('click', () => { for (const k of dirty) pending.add(k); flush(); }); b.appendChild(r); document.body.appendChild(b);
  }
  setSync = function (st) {
    try {
      if (st === 'error') { for (const k of dirty) if (/^day-/.test(k) && cache[k]) localStorage.setItem('mlpend:' + k, JSON.stringify(cache[k])); banner(true); }
      if (st === 'synced') { for (const k of dirty) localStorage.removeItem('mlpend:' + k); dirty.clear(); banner(false); }
    } catch (e) {}
    return _s(st);
  };
})();
// "Test AI connection": shows exactly what this view allows, and switches AI on if it can.
(function hubAiCheck() {
  const host = document.getElementById('ai-status'); if (!host || !window.claude?.use) return;
  const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.style.cssText = 'margin-top:8px;font-size:13px;white-space:normal;text-align:left'; b.textContent = '🔧 Test AI connection';
  host.after(b);
  b.addEventListener('click', async () => {
    b.disabled = true; b.textContent = '🔧 Testing…'; const out = [];
    try {
      const s = await window.claude.use('sample'); out.push('Claude: ' + (s ? 'connected' : 'not available here'));
      if (s) {
        const l = await s.limits().catch((e) => ({ err: (e && e.code) || 'error' }));
        out.push('photos: ' + (l && l.images ? 'yes' : 'no') + (l && l.err ? ' (' + l.err + ')' : ''));
        try { const r = await s('Reply with the single word OK.'); out.push('test: ' + String((r && r.text) || '').trim().slice(0, 12)); aiSample = s; aiImages = !!(l && l.images); if (typeof renderThumbs === 'function') renderThumbs(); if (typeof syncDescribe === 'function') syncDescribe(); host.textContent = ''; }
        catch (e) { out.push('test failed: ' + ((e && e.code) || '') + ' ' + ((e && e.message) || '')); }
      }
    } catch (e) { out.push('error: ' + ((e && e.message) || e)); }
    b.textContent = '🔧 ' + out.join(' · '); b.disabled = false;
  });
})();
window.addEventListener('pagehide', () => { try { if (pending.size) flush(); } catch {} });
(function openFromHash() {
  const [v, g] = location.hash.slice(1).split('-');
  if (!['today', 'coach', 'progress', 'profile'].includes(v)) return;
  showView(v);
  if (v === 'coach' && g && typeof setCoachGroup === 'function') setCoachGroup(g);
})();
</script>`);
writeFileSync(join(out, 'macrolens.html'), SKELETON + firstScript(ml) + HUB_SKIN + '<style>\n' + src('suite/ml-plus.css') + '\n</style>\n<script>\n' + src('suite/ml-plus.js') + '\n</script>\n' + '\n</body></html>\n');

// ---------- Gameplan (shares this artifact's storage: keys "ml:gp-…", docs "gp-…"; restyled with the suite look) ----------
let gp = vendor('gameplan.html');
gp = swap(gp, '<div><h1>Game<span>plan</span></h1>', '<div><div id="suite-host" class="gp-suite"></div><h1 class="gp-sr">Gameplan</h1>', 'Gameplan brand');
gp = swap(gp, '</style>', `</style>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap">\n<style>${src('suite/gameplan-skin.css')}\n${SUITE_CSS}</style>`, 'Gameplan style');
gp = swap(gp, '\n<script>\n', `\n<script>\n${SUITE_JS}\nSuite.theme();\nwindow.GP_EMBED = { prefix: 'ml:gp-', docPrefix: 'gp-', aosKey: 'ml:aos-plan' };\n</script>\n<script>\n`, 'Gameplan script');
gp = beforeLastScript(gp, `<script>
// Suite bridge: the switcher finishes saving before leaving, and Gameplan publishes its weekly signals (doc "gp-sig").
async function gpSave() { const t0 = Date.now(); flush(); while ((pending.size || flushing) && Date.now() - t0 < 2500) { await new Promise((r) => setTimeout(r, 100)); if (pending.size && !flushing) flush(); } }
Suite.mount(document.getElementById('suite-host'), 'gp', gpSave);
function gpSignals() {
  try {
    const t = todayIso(), mon = mondayOf(t), days = Array.from({ length: 7 }, (_, i) => shiftIso(mon, i));
    const busy = Object.fromEntries(days.map((d) => [d, (day(d, false)?.blocks || []).filter((b) => b.type !== 'sleep').reduce((a, b) => a + (Number(b.mins) || 0), 0)]));
    const school = Object.fromEntries(days.map((d) => [d, (day(d, false)?.blocks || []).filter((b) => b.type === 'school' || b.type === 'focus').reduce((a, b) => a + (Number(b.mins) || 0), 0)]));
    const s = { v: 1, app: 'gp', week: mon, updated: t, busyMinsByDay: busy, schoolMinsByDay: school, openTasks: core().tasks.filter((x) => !x.done).length, top3Today: topFor(t).map((x) => x.title).slice(0, 3), bed: core().routine.bed, wake: core().routine.wake };
    const cur = doc('sig') || {}; if (JSON.stringify({ ...cur, updated: 0 }) === JSON.stringify({ ...s, updated: 0 })) return;
    cache.sig = s; persist('sig');
  } catch (e) { console.error(e); }
}
setTimeout(gpSignals, 1500);
window.addEventListener('pagehide', () => { try { gpSignals(); if (pending.size) flush(); } catch {} });
</script>`);
writeFileSync(join(out, 'bdc.html'), vendor('bdc.html').replace('/*__BDC_HUB__*/', src('suite/bdc-hub.js')));
writeFileSync(join(out, 'gameplan.html'), SKELETON + firstScript(gp) + HUB_SKIN + '\n</body></html>\n');
// ---------- Training Center (vendor/training-center = its published files; connected by src/suite/tc-bridge.js) ----------
// Multi-file: btc.html plus tc/*.css and tc/js/*.js (under tc/ because Student Lens owns js/app.js etc. at the root).
// Only its storage names change: account doc "tc-app", backups "tc-backup-*" (14 rotating daily slots), device key "tc:".
const TCD = join(here, 'vendor', 'training-center');
mkdirSync(join(out, 'tc', 'js'), { recursive: true });
// The Hub palette for Training Center: its orange / gold brand colors and condensed font are swapped at build time.
const TC_RECOLOR = [[/#ff913d/gi, '#8b5cf6'], [/#e9d98d/gi, '#a5b4fc'], [/#b8a75f/gi, '#818cf8'], [/#c9b46a/gi, '#818cf8'], [/#ffa25a/gi, '#7c5cff'], [/#ff7a1f/gi, '#3b82f6'], [/rgba\(233, ?217, ?141/g, 'rgba(165, 180, 252'], [/rgba\(255, ?145, ?61/g, 'rgba(139, 92, 246'], [/rgba\(255, ?122, ?31/g, 'rgba(59, 130, 246'], [/"Barlow Condensed"/g, '"Sora"'], [/"Figtree"/g, '"Inter"']];
for (const f of ['styles.css', 'pro.css']) writeFileSync(join(out, 'tc', f), TC_RECOLOR.reduce((t, [a, b]) => t.replace(a, b), readFileSync(join(TCD, f), 'utf8')));
for (const f of readdirSync(join(TCD, 'js'))) {
  let t = readFileSync(join(TCD, 'js', f), 'utf8');
  if (f === 'app.js') {
    t = swap(t, "var KEY = 'btc-training-center-v3';", "var KEY = 'tc:local-v3';", 'TC device key');
    t = swap(t, "var KEY_V2 = 'btc-training-center-v2';", "var KEY_V2 = 'tc:local-v2';", 'TC old device key');
    t = swap(t, "UI.dbDoc = ns.doc('data/users/' + id + '/app');", "UI.dbDoc = ns.doc('data/users/' + id + '/tc-app');", 'TC account doc');
    t = swap(t, "UI.dbNs.doc('data/users/' + UI.uid + '/backup-' + tag)", "UI.dbNs.doc('data/users/' + UI.uid + '/tc-backup-' + tcSlot(tag))", 'TC backup write');
    t = swap(t, "ns.doc('data/users/' + id + '/backup-' + tag)", "ns.doc('data/users/' + id + '/tc-backup-' + tcSlot(tag))", 'TC backup check');
  }
  if (f === 'backups.js') t = swap(t, "UI.dbNs.doc('data/users/' + UI.uid + '/backup-' + t)", "UI.dbNs.doc('data/users/' + UI.uid + '/tc-backup-' + tcSlot(t))", 'TC backup list');
  if (/[^\w]backup-'/.test(t.replace(/tc-backup-'/g, ''))) throw new Error('Training Center: unrenamed backup doc in ' + f);
  writeFileSync(join(out, 'tc', 'js', f), TC_RECOLOR.reduce((x, [a, b]) => x.replace(a, b), t));
}
let tc = readFileSync(join(TCD, 'index.html'), 'utf8');
const TC_BRAND = '<a class="brand" href="#home" aria-label="Training Center home">\n      <span class="mk" aria-hidden="true">TC</span>\n      <span class="nm">Training Center<small>Player development</small></span>\n    </a>';
tc = swap(tc, TC_BRAND, '<div class="brand" id="suite-host-side"></div>', 'Training Center side brand');
tc = swap(tc, TC_BRAND.replace(/\n {4}/g, '\n        ').replace('\n    </a>', '\n        </a>'), '<div id="suite-host"></div>', 'Training Center top brand');
tc = tc.replace(/(href|src)="(styles\.css|pro\.css|js\/[a-z0-9-]+\.js)"/g, '$1="tc/$2"');
tc = TC_RECOLOR.reduce((x, [a, b]) => x.replace(a, b), tc);
tc = swap(tc, '</head>', `<style>${SUITE_CSS}
.suite { --surface: var(--panel); --surface-2: var(--raised); --fg: var(--ink); }
#suite-host-side { padding: 4px 4px 16px; }</style>
<script>
// 14 rotating daily backup slots, so backups never pile up in the shared account collection.
function tcSlot(tag) { var m = /^day-(\\d{4})(\\d{2})(\\d{2})$/.exec(tag); if (!m) return tag; return 'day-' + (Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) % 14); }
${SUITE_JS}
</script>
</head>`, 'Training Center head');
tc = beforeLastScript(tc, `<script>\n${src('suite/tc-bridge.js')}\n</script>`);
writeFileSync(join(out, 'btc.html'), skinned(firstScript(tc)));
// ---------- Recovery Lens (vendor/recovery.html = its published page; built to be page 6 of this bundle) ----------
let rlp = vendor('recovery.html');
rlp = swap(rlp, "  { id: 'aos', plain: 'Athlete OS', href: 'index.html',", "  { id: 'hub', plain: 'Hub', href: 'index.html', desc: 'Every app in one place: your day, alerts and graphs', color: '#14b8a6' },\n  { id: 'aos', plain: 'Athlete OS', href: 'athlete.html',", 'Recovery Lens app list');
rlp = swap(rlp, 'data-nav href="index.html"', 'data-nav href="athlete.html"', 'Recovery Lens Athlete OS link');
rlp = swap(rlp, "{ id: 'school', plain: 'School', href: 'school.html', desc: 'Classes, assignments, tests and grades', color: '#0ea5e9' }", "{ id: 'school', plain: 'Student Lens', href: 'student.html', desc: 'Classes, assignments, grades, studying and exams', color: '#6d7cff' }", 'Recovery Lens Student Lens entry');
rlp = beforeLastScript(rlp, `<script>
// Opened from another app's check-in button (recovery.html#morning): go straight to the morning check-in.
if (location.hash === '#morning') { history.replaceState(null, '', location.pathname); setTimeout(() => { try { ACT.morning(); } catch (e) { console.error(e); } }, 800); }
</script>`);
{ const i = rlp.lastIndexOf('</body>'); rlp = rlp.slice(0, i) + `<script>\n${src('suite/rl-bridge.js')}\n</script>\n` + rlp.slice(i); }
writeFileSync(join(out, 'recovery.html'), skinned(firstScript(rlp)));
// ---------- Student Lens (vendor/student-lens = its published files, unchanged; connected by src/suite/sl-bridge.js) ----------
// Multi-file: student.html plus app.css, js/*.js and vendor/pdf*.js at the bundle root (published with the page's files).
const SLD = join(here, 'vendor', 'student-lens');
let sl = readFileSync(join(SLD, 'index.html'), 'utf8');
sl = swap(sl, '<a class="brand" href="#home" style="text-decoration:none;color:inherit"><span class="mark" id="brand-mark"></span><b>Student<span>Lens</span></b></a>', '<span id="brand-mark" hidden></span><div class="brand" id="suite-host-side"></div>', 'Student Lens brand');
sl = swap(sl, '<div class="crumb grow" id="crumb"></div>', '<div id="suite-host" class="sl-top-suite"></div><div class="crumb grow" id="crumb"></div>', 'Student Lens header');
sl = swap(sl, '</head>', `<style>${SUITE_CSS}
.suite { --surface: var(--panel); --surface-2: var(--raised); }
#suite-host-side { padding: 4px 4px 18px; }
.sl-top-suite { display: none; }
@media (max-width: 960px) { .sl-top-suite { display: flex; flex: none; } .sl-top-suite .suite-name { display: none; } }</style>
</head>`, 'Student Lens head');
sl = swap(sl, '<script src="js/app.js', `<script>\n${SUITE_JS}\n</script>\n<script>\n${src('suite/sl-bridge.js')}\n</script>\n<script src="js/app.js`, 'Student Lens boot');
writeFileSync(join(out, 'student.html'), skinned(sl));
for (const f of ['app.css', 'js', 'vendor']) cpSync(join(SLD, f), join(out, f), { recursive: true });
console.log('built', ['index.html', 'athlete.html', 'school.html', 'student.html', 'macrolens.html', 'gameplan.html', 'btc.html', 'recovery.html'].map((f) => join(out, f)).join(' '));
// Safety: every inline script in the built pages must compile (a duplicate name in one src file would blank the app).
{ const vm = await import('node:vm'); for (const f of ['index.html', 'athlete.html']) { const h = readFileSync(join(out, f), 'utf8'); for (const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) { try { new vm.Script(m[1], { filename: f }); } catch (e) { console.error(`BUILD CHECK FAILED in ${f}: ${e.message}`); process.exit(1); } } } console.log('script check ok'); }
// Basketball IQ Lab ships inside THE HUB as iqlab.html (same artifact → same account data; its docs are namespaced iq-*).
{ const iq = join(here, '..', 'iqlab', 'dist', 'index.html'); try { writeFileSync(join(out, 'iqlab.html'), readFileSync(iq, 'utf8')); console.log('copied iqlab.html'); } catch (e) { console.log('iqlab not built: run node iqlab/build.mjs'); } }
