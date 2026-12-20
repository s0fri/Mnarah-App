/* Mnarah service worker: offline app shell + cached adhkar data.
   Bump VERSION on every release so old caches are dropped. */
const VERSION = 'mnarah-v2';
const SHELL = [
  './', 'index.html', 'display.html', 'manifest.json',
  'css/fonts.css', 'css/display.css', 'css/theme.css', 'css/main.css', 'css/responsive.css',
  'js/i18n.js', 'js/vendor/adhan.umd.min.js', 'js/cities.js', 'js/storage.js', 'js/firebase-config.js', 'js/auth.js', 'js/location.js', 'js/prayer.js', 'js/native.js', 'js/sync.js',
  'js/counter.js', 'js/animations.js', 'js/search.js', 'js/settings.js',
  'js/notifications.js', 'js/adhan.js', 'js/app.js', 'js/display-logic.js', 'js/display.js',
  'assets/icons/icon-192.png', 'assets/fonts/amiri-arabic-400-normal.woff2', 'assets/fonts/amiri-arabic-700-normal.woff2', 'assets/fonts/amiri-latin-400-normal.woff2', 'assets/fonts/cairo-arabic-wght-normal.woff2', 'assets/fonts/cairo-latin-wght-normal.woff2', 'assets/fonts/inter-latin-wght-normal.woff2',
  'data/morning.json', 'data/evening.json', 'data/afterPrayer.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // never touch Firebase / AlAdhan calls
  const isData = url.pathname.includes('/data/');
  if (isData) {
    // Adhkar text: try network first so corrections reach users, fall back to cache offline.
    e.respondWith(
      fetch(req).then((res) => { caches.open(VERSION).then((c) => c.put(req, res.clone())); return res; })
        .catch(() => caches.match(req))
    );
    return;
  }
  // Everything else: cache first, fill cache on first use (this also caches the large adhan.mp3).
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) caches.open(VERSION).then((c) => c.put(req, res.clone()));
      return res;
    }))
  );
});
