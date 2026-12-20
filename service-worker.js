/* Mnarah service worker: offline app shell + cached adhkar data.
   Bump VERSION on every release so old caches are dropped. */
const VERSION = 'mnarah-v4';
const SHELL = [
  './', 'index.html', 'display.html', 'manifest.json',
  'css/fonts.css', 'css/display.css', 'css/theme.css', 'css/main.css', 'css/responsive.css',
  'js/i18n.js', 'js/vendor/adhan.umd.min.js', 'js/cities.js', 'js/storage.js', 'js/api-client.js', 'js/adhkar-service.js', 'js/audio-player.js', 'js/firebase-config.js', 'js/auth.js', 'js/location.js', 'js/prayer.js', 'js/native.js', 'js/sync.js',
  'js/counter.js', 'js/animations.js', 'js/search.js', 'js/settings.js',
  'js/notifications.js', 'js/adhan.js', 'js/app.js', 'js/display-logic.js', 'js/display.js',
  'assets/icons/icon-192.png', 'assets/fonts/amiri-arabic-400-normal.woff2', 'assets/fonts/amiri-arabic-700-normal.woff2', 'assets/fonts/amiri-latin-400-normal.woff2', 'assets/fonts/cairo-arabic-wght-normal.woff2', 'assets/fonts/cairo-latin-wght-normal.woff2', 'assets/fonts/inter-latin-wght-normal.woff2',
  'data/morning.json', 'data/evening.json', 'data/afterPrayer.json',
  'api/v1/manifest.json',
  'api/v1/ar/morning.json', 'api/v1/ar/evening.json', 'api/v1/ar/afterPrayer.json',
  'api/v1/en/morning.json', 'api/v1/en/evening.json', 'api/v1/en/afterPrayer.json',
  'api/v1/fr/morning.json', 'api/v1/fr/evening.json', 'api/v1/fr/afterPrayer.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) =>
        k !== VERSION && k !== 'mnarah-audio-v1'
      ).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function cacheableApiResponse(response, pathname) {
  if (!response.ok) return false;
  try {
    const body = await response.clone().json();
    if (pathname.endsWith('/manifest.json')) {
      return body && body.api === '1' && typeof body.contentVersion === 'string' &&
        body.sections && typeof body.sections === 'object';
    }
    if (!body || body.api !== '1' || !Number.isInteger(body.count) ||
        body.count < 1 || !Array.isArray(body.adhkar) ||
        body.adhkar.length !== body.count ||
        !body.adhkar.every((entry) => entry && entry.verification &&
          entry.verification.status === 'verified' &&
          Array.isArray(entry.sources) && entry.sources.length > 0 &&
          entry.arabic && typeof entry.arabic.text === 'string' &&
          entry.arabic.text.trim() &&
          (entry.audio == null || validAudioMetadata(entry.audio)))) return false;

    const match = pathname.match(/\/api\/v1\/(ar|en|fr)\/(morning|evening|afterPrayer)\.json$/);
    if (!match || !self.crypto || !self.crypto.subtle) return false;
    const [, language, section] = match;
    const manifestRequest = new Request(new URL('./api/v1/manifest.json', self.registration.scope));
    const manifestResponse = await caches.match(manifestRequest);
    if (!manifestResponse) return false;
    const manifest = await manifestResponse.json();
    const checksum = manifest.sections?.[section]?.files?.[language]?.sha256;
    if (typeof checksum !== 'string') return false;

    const bytes = await response.clone().arrayBuffer();
    const digest = await self.crypto.subtle.digest('SHA-256', bytes);
    const actual = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
    return actual === checksum;
  } catch (error) {
    return false;
  }
}

function validAudioMetadata(audio) {
  if (!audio || typeof audio !== 'object' || Array.isArray(audio) ||
      typeof audio.url !== 'string' ||
      typeof audio.source !== 'string' || !audio.source.trim() ||
      typeof audio.license !== 'string' || !audio.license.trim() ||
      (audio.reciter != null && typeof audio.reciter !== 'string') ||
      (audio.duration != null && (!Number.isFinite(audio.duration) || audio.duration < 0)) ||
      typeof audio.playbackAllowed !== 'boolean' ||
      typeof audio.redistributionAllowed !== 'boolean') return false;
  try {
    const url = new URL(audio.url);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // never touch Firebase / AlAdhan calls
  if (url.pathname.includes('/api/audio/')) return; // audio is cached only after an explicit, licensed download
  const isApi = url.pathname.includes('/api/v1/');
  if (isApi) {
    e.respondWith(
      fetch(req).then(async (res) => {
        if (await cacheableApiResponse(res, url.pathname)) {
          const cache = await caches.open(VERSION);
          await cache.put(req, res.clone());
          return res;
        }
        return (await caches.match(req)) || res;
      }).catch(async () => (await caches.match(req)) || Response.error())
    );
    return;
  }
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
