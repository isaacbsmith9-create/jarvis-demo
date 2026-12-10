// ShotCam service worker: cache-first so the app, AI library and model work offline at outdoor courts.
const C = 'shotcam-v11';
const CORE = ['./', 'index.html', 'style.css', 'tracker.js', 'app.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'vendor/tf.min.js', 'vendor/coco-ssd.min.js', 'vendor/model/model.json', ...[1, 2, 3, 4, 5].map((i) => `vendor/model/group1-shard${i}of5`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => { if (e.request.method !== 'GET') return; const u = new URL(e.request.url); if (u.origin !== location.origin) return;
  const code = /\.(js|css|html)$|\/$/.test(u.pathname) && !u.pathname.includes('/vendor/');
  if (code) { e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(C).then((ca) => ca.put(e.request, c)); return r; }).catch(() => caches.match(e.request))); return; } // app code: network first, so updates arrive
  e.respondWith(caches.match(e.request).then((r) => r || fetch(e.request).then((res) => { const c = res.clone(); caches.open(C).then((ca) => ca.put(e.request, c)); return res; }))); });
