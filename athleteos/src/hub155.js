// ===== hub155: time insights and knowledge search. (1) The Time page gets a week card: planned against recorded time,
// and the open stretches that could take a mission. Recorded time is only what was logged; nothing unlogged is called wasted.
// (2) The assistant can search your Knowledge notes: "find ...", "search ...", "what do I have on ...".
(function () {
  const dayList = (from, n) => Array.from({ length: n }, (_, i) => shiftIso(from, i));
  const hm = (m) => { const h = Math.floor(m / 60), mm = m % 60; return `${Math.floor(h)}h${mm ? ' ' + mm + 'm' : ''}`; };

  const weekCard = (el) => {
    const t = todayIso(), mon = mondayOf(t), D = dayList(mon, 7);
    const planned = D.reduce((a, d) => a + (hubSafe(() => wcEvents(d), []) || []).reduce((x, e) => x + (e.en - e.st), 0), 0);
    const plannedBlocks = D.reduce((a, d) => a + (hubSafe(() => wcEvents(d), []) || []).length, 0);
    const rec = D.flatMap((d) => (hubSafe(() => tiActual(d), []) || []));
    const recorded = rec.reduce((a, x) => a + (x.mins || 0), 0);
    const byDom = {}; for (const x of rec) byDom[x.dom] = (byDom[x.dom] || 0) + (x.mins || 0);
    const domRows = Object.entries(byDom).sort((a, b) => b[1] - a[1]).map(([k, m]) => `<li><span>${wcEsc((typeof TI_L !== 'undefined' && TI_L[k]) || k)}</span><b>${hm(m)}</b></li>`).join('');
    // open stretches of 45 minutes or more from now to 10 PM, this week
    let open = 0;
    for (const d of D.filter((x) => x >= t)) {
      const busy = (hubSafe(() => wcEvents(d), []) || []).map((e) => [e.st, e.en]).sort((a, b) => a[0] - b[0]);
      let cur = d === t ? Math.max(7 * 60, new Date().getHours() * 60 + new Date().getMinutes()) : 7 * 60;
      for (const [s, e] of busy) { if (s - cur >= 45) open++; cur = Math.max(cur, e); }
      if (22 * 60 - cur >= 45) open++;
    }
    const lines = [];
    if (!plannedBlocks && !rec.length) lines.push('Nothing planned or recorded this week yet.');
    else {
      lines.push(`Planned: ${hm(planned)} in ${plannedBlocks} block${plannedBlocks === 1 ? '' : 's'}. Recorded: ${recorded ? hm(recorded) : 'not logged'}.`);
      if (planned - recorded >= 120) lines.push(`You planned ${hm(planned)} and recorded ${hm(recorded)}. Logging a session when it ends keeps this accurate.`);
      if (recorded > planned && planned) lines.push('More time was recorded than planned this week.');
    }
    lines.push(`${open} open stretch${open === 1 ? '' : 'es'} of 45 minutes or more left this week.`);
    const card = document.createElement('section');
    card.className = 'card tI-week';
    card.innerHTML = `<h3>Time this week</h3><p class="tI-s">Counts only what is logged. Time that is not logged is not counted as wasted.</p>
      <ul class="tI-l">${lines.map((x) => `<li>${wcEsc(x)}</li>`).join('')}</ul>
      ${domRows ? `<p class="tI-s">Recorded by area</p><ul class="tI-rows">${domRows}</ul>` : ''}`;
    el.prepend(card);
  };
  hubSafe(() => {
    const _td = HUB.tdash;
    HUB.tdash = (el) => { _td(el); hubSafe(() => weekCard(el)); };
  });

  // the assistant: search Knowledge notes
  const words = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 2);
  const STOP = new Set(['the', 'and', 'for', 'about', 'with', 'what', 'have', 'find', 'search', 'look', 'notes', 'note', 'my']);
  JXI.unshift({
    id: 'findnote',
    test: /^(?:find|search|search for|look up|what do i have (?:on|about)|notes? (?:on|about))\s+.+$/,
    run: (s) => {
      const q = s.replace(/^(?:find|search|search for|look up|what do i have (?:on|about)|notes? (?:on|about))\s+/, '');
      const terms = words(q).filter((w) => !STOP.has(w));
      if (!terms.length) return jx_ans('Tell me what to look for, for example “find free throw notes”.');
      const hits = (ntDoc().list || []).map((n) => {
        const hay = words(`${n.title || ''} ${n.body || ''} ${(n.tags || []).join(' ')}`);
        const score = terms.filter((w) => hay.some((h) => h.startsWith(w))).length;
        return { n, score };
      }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || String(b.n.upd || '').localeCompare(String(a.n.upd || ''))).slice(0, 5);
      if (!hits.length) return jx_ans(`No notes match “${q}”. Try another word, or add a note in Knowledge.`);
      return jx_ans(`${hits.length} note${hits.length === 1 ? '' : 's'} about “${q}”:\n` + hits.map((x) => `• ${x.n.title || 'Untitled'}${x.n.cat ? ' (' + x.n.cat + ')' : ''}`).join('\n'));
    },
  });

  const st = document.createElement('style'); st.id = 'tI-css';
  st.textContent = `.tI-week{margin:0 0 12px}.tI-week h3{margin:0 0 4px}.tI-s{color:var(--mute);font-size:13px;margin:2px 0 8px}.tI-l{margin:0;padding-left:18px;display:grid;gap:4px;font-size:14px}.tI-rows{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:4px;font-size:14px}.tI-rows li{display:flex;justify-content:space-between;border-bottom:1px solid var(--line);padding:4px 0}`;
  if (!document.getElementById('tI-css')) document.head.appendChild(st);
})();
