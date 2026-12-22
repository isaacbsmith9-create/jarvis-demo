// ===== hub148: tidy the opening page. The old Today summary card repeats the day view, so it is removed. Cards whose only
// content is an empty message ("All clear", "nothing yet", "Nothing logged yet") are hidden until they have something.
// Nothing is deleted from the data; cards come back as soon as they have content.
(function () {
  const EMPTY = /nothing yet|all clear|nothing logged yet/i;
  const tidy = () => {
    const vb = document.querySelector('#view-hub #vbody'); if (!vb) return;
    vb.querySelectorAll('.hx-hero').forEach((n) => n.remove());
    vb.querySelectorAll('section.card, details.card').forEach((c) => {
      if (c.closest('.hm-hero')) return;
      const t = (c.innerText || '').replace(/\s+/g, ' ').trim();
      if (t.length < 260 && EMPTY.test(t)) c.style.display = 'none';
      else if (c.style.display === 'none' && !EMPTY.test(t)) c.style.display = '';
    });
  };
  hubSafe(() => {
    const _r = render;
    render = function () { _r(); hubSafe(tidy); };
  });
})();
