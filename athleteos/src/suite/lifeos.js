// Life OS purple skin for one hour. The first time this build loads in a browser, the skin turns on and a timestamp
// is saved (per browser, nothing shared); when that hour passes, the skin is removed. All storage is in try/catch.
(function () {
  var KEY = 'aos-lifeos-until', HOUR = 60 * 60 * 1000, root = document.documentElement;
  var until = 0;
  try { until = Number(localStorage.getItem(KEY)) || 0; } catch (e) {}
  if (!until) {
    until = Date.now() + HOUR;
    try { localStorage.setItem(KEY, String(until)); } catch (e) {}
  }
  if (Date.now() < until) {
    root.classList.add('lifeos-on');
    setTimeout(function () { root.classList.remove('lifeos-on'); }, until - Date.now());
  }
})();
