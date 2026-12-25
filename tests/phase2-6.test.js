const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

global.adhan = require('../js/vendor/adhan.umd.min.js');
const store = new Map();
global.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
global.MnarahStorage = { todayStr: (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
const I18n = require('../js/i18n.js');
global.MnarahI18n = I18n;
const Prayer = require('../js/prayer.js');
const Native = require('../js/native.js');
const Sync = require('../js/sync.js');
const Logic = require('../js/display-logic.js');
const Cities = require('../js/cities.js');

test('i18n: every key exists in ar, en and fr and has no leftover placeholders mismatch', () => {
  const ar = Object.keys(I18n.STR.ar);
  for (const l of ['en', 'fr']) {
    assert.deepStrictEqual(ar.filter((k) => !I18n.STR[l][k]), [], `${l} missing keys`);
    ar.forEach((k) => {
      const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
      assert.strictEqual(vars(I18n.STR[l][k]), vars(I18n.STR.ar[k]), `placeholder mismatch in ${k} (${l})`);
    });
  }
});

test('i18n: every data-i18n key used in index.html / display.html exists', () => {
  const html = read('index.html') + read('display.html');
  const keys = [...html.matchAll(/data-i18n="([^"]+)"/g)].map((m) => m[1]);
  [...html.matchAll(/data-i18n-attr="([^"]+)"/g)].forEach((m) => m[1].split(';').forEach((p) => keys.push(p.split(':')[1])));
  keys.forEach((k) => assert.ok(I18n.STR.ar[k], `unknown i18n key ${k}`));
  assert.ok(keys.length > 90);
});

test('i18n: every I18n.t(...) key used in JS exists', () => {
  const src = ['app', 'notifications', 'animations', 'display', 'native'].map((f) => read(`js/${f}.js`)).join('\n');
  const direct = [...src.matchAll(/I18n\.t\(\s*'([^']+)'/g)].map((m) => m[1]);
  const prefixed = [...src.matchAll(/I18n\.t\(\s*'([a-z]+\.)'\s*\+/g)].map((m) => m[1]);
  direct.filter((k) => !k.endsWith('.')).forEach((k) => assert.ok(I18n.STR.ar[k], `unknown key ${k}`));
  prefixed.forEach((p) => assert.ok(Object.keys(I18n.STR.ar).some((k) => k.startsWith(p)), `no keys for prefix ${p}`));
});

test('prayer: algeria method uses 18/17 and results are ordered and plausible', () => {
  const c = Cities.byId('algiers');
  const t = Prayer.computeTimes(c.lat, c.lon, new Date('2026-12-19T12:00:00Z'), 'algeria', null, 'Africa/Algiers');
  assert.strictEqual(t.Fajr, '06:22');
  assert.strictEqual(t.Maghrib, '17:34');
  const mins = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((k) => Prayer.hhmmToMinutes(t[k]));
  assert.deepStrictEqual(mins, [...mins].sort((a, b) => a - b));
});

test('prayer: auto method picks Algeria for Algerian cities and timezone', () => {
  assert.strictEqual(Prayer.resolveMethod({ calculationMethod: 'auto' }, null, Cities.byId('oran')), 'algeria');
  assert.strictEqual(Prayer.resolveMethod({ calculationMethod: 'auto' }, { timezone: 'Africa/Algiers' }, null), 'algeria');
  assert.strictEqual(Prayer.resolveMethod({ calculationMethod: 'egypt' }, null, null), 'egypt');
});

test('prayer: manual adjustments shift times', () => {
  const c = Cities.byId('algiers'); const d = new Date('2026-12-19T12:00:00Z');
  const base = Prayer.computeTimes(c.lat, c.lon, d, 'algeria', null, 'Africa/Algiers');
  const adj = Prayer.computeTimes(c.lat, c.lon, d, 'algeria', { Fajr: 5 }, 'Africa/Algiers');
  assert.strictEqual(Prayer.hhmmToMinutes(adj.Fajr) - Prayer.hhmmToMinutes(base.Fajr), 5);
});

test('prayer: high-latitude city still yields all five prayers', () => {
  const t = Prayer.computeTimes(51.5072, -0.1276, new Date('2026-06-21T12:00:00Z'), 'mwl', null, 'Europe/London');
  ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].forEach((k) => assert.match(t[k], /^\d\d:\d\d$/));
});

test('display logic: next prayer, iqama and silence phases', () => {
  const day = {}; const base = new Date('2026-12-19T00:00:00');
  const at = (h, m) => new Date(base.getTime() + (h * 60 + m) * 60000);
  Object.assign(day, { Fajr: at(6, 0), Sunrise: at(7, 30), Dhuhr: at(12, 0), Asr: at(15, 0), Maghrib: at(17, 30), Isha: at(19, 0) });
  const tomorrow = at(30, 0);
  const o = { iqama: Logic.parseIqama('Dhuhr:10'), silenceMin: 5 };
  let p = Logic.phaseAt(at(10, 0), day, tomorrow, o);
  assert.deepStrictEqual([p.current, p.next.name, p.phase], ['Fajr', 'Dhuhr', 'normal']);
  p = Logic.phaseAt(at(12, 3), day, tomorrow, o);
  assert.deepStrictEqual([p.phase, p.phaseName], ['iqama', 'Dhuhr']);
  p = Logic.phaseAt(at(12, 12), day, tomorrow, o);
  assert.strictEqual(p.phase, 'prayer');
  p = Logic.phaseAt(at(12, 20), day, tomorrow, o);
  assert.strictEqual(p.phase, 'normal');
  p = Logic.phaseAt(at(22, 0), day, tomorrow, o);
  assert.deepStrictEqual([p.next.name, p.next.tomorrow], ['Fajr', true]);
  p = Logic.phaseAt(at(3, 0), day, tomorrow, o);
  assert.deepStrictEqual([p.current, p.next.name], ['Isha', 'Fajr']);
  assert.strictEqual(Logic.formatCountdown(3725000), '01:02:05');
  assert.strictEqual(Logic.parseIqama('Fajr:999,Bad:5').Fajr, Logic.DEFAULT_IQAMA.Fajr);
});

test('native schedule: respects settings, limit, ordering and future-only', () => {
  const c = Cities.byId('algiers');
  const days = Prayer.computeRange(c.lat, c.lon, new Date('2026-12-19T00:00:00'), 7, 'algeria', null);
  const t = I18n.t;
  const all = Native.buildSchedule({ days, settings: { adhan: { enabled: true, prayers: { Fajr: false } }, notifications: { morning: true, evening: true, prayer: true } }, t, now: new Date('2026-12-19T00:00:00') });
  assert.ok(all.length <= Native.MAX_PENDING);
  assert.ok(all.every((x, i) => i === 0 || all[i - 1].at <= x.at));
  assert.ok(!all.some((x) => x.channel === 'adhan' && x.title === t('prayer.Fajr')), 'Fajr adhan disabled');
  assert.strictEqual(new Set(all.map((x) => x.id)).size, all.length, 'unique ids');
  const none = Native.buildSchedule({ days, settings: { adhan: { enabled: false }, notifications: {} }, t });
  assert.strictEqual(none.length, 0);
  const late = Native.buildSchedule({ days: days.slice(0, 1), settings: { adhan: { enabled: true }, notifications: {} }, t, now: new Date('2026-12-19T23:59:00') });
  assert.strictEqual(late.length, 0, 'past times are never scheduled');
});

test('Capacitor 9 native bridge registers LocalNotifications when the legacy global map is absent', async () => {
  const originalWindow = global.window;
  let registeredName = null;
  global.window = {
    Capacitor: {
      isNativePlatform: () => true,
      registerPlugin: (name) => {
        registeredName = name;
        return { checkPermissions: async () => ({ display: 'granted' }) };
      }
    }
  };
  try {
    assert.equal(await Native.refreshPermission(), 'granted');
    assert.equal(registeredName, 'LocalNotifications');
  } finally {
    if (originalWindow === undefined) delete global.window;
    else global.window = originalWindow;
  }
});

test('native Google authentication is configured and bridges native credentials into Firebase JS', () => {
  const packageJson = JSON.parse(read('package.json'));
  assert.ok(packageJson.dependencies['@capacitor-firebase/authentication'].startsWith('^9.'));
  const config = JSON.parse(read('capacitor.config.json'));
  assert.deepStrictEqual(config.plugins.FirebaseAuthentication.providers, ['google.com']);
  assert.deepStrictEqual(
    config.experimental.ios.spm.packageTraits['@capacitor-firebase/authentication'],
    ['Google']
  );
  const auth = read('js/auth.js');
  assert.match(auth, /registerPlugin\('FirebaseAuthentication'\)/);
  assert.match(auth, /signInWithCredential/);
  assert.match(auth, /signInWithGoogle/);
});

test('Android native asset sync inserts permissions idempotently', () => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const { ensureAndroidPermissions } = require('../tools/sync-native-assets');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mnarah-android-'));
  const manifest = path.join(dir, 'AndroidManifest.xml');
  try {
    fs.writeFileSync(manifest, '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n<application />\n</manifest>');
    ensureAndroidPermissions(manifest);
    ensureAndroidPermissions(manifest);
    const xml = fs.readFileSync(manifest, 'utf8');
    assert.equal((xml.match(/android.permission.POST_NOTIFICATIONS/g) || []).length, 1);
    assert.equal((xml.match(/android.permission.SCHEDULE_EXACT_ALARM/g) || []).length, 1);
    assert.equal((xml.match(/android.permission.ACCESS_COARSE_LOCATION/g) || []).length, 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('sync merge never loses data', () => {
  const a = { favorites: { x: true }, stats: { history: { '2026-12-19': { morning: true, evening: false, prayers: 1, reps: 10 } }, lifetimeReps: 50 } };
  const b = { favorites: { y: true }, stats: { history: { '2026-12-19': { morning: false, evening: true, prayers: 3, reps: 4 }, '2026-12-20': { morning: true, evening: false, prayers: 0, reps: 7 } }, lifetimeReps: 80 } };
  const m = Sync.mergeBackup(a, b);
  assert.deepStrictEqual(m.favorites, { x: true, y: true });
  assert.deepStrictEqual(m.stats.history['2026-12-19'], { morning: true, evening: true, prayers: 3, reps: 10 });
  assert.ok(m.stats.history['2026-12-20']);
  assert.strictEqual(m.stats.lifetimeReps, 80);
  assert.deepStrictEqual(Sync.mergeBackup(a, null).favorites, { x: true });
});

test('sync merge bounds history and sanitizes corrupted counters', () => {
  const history = {};
  for (let day = 1; day <= 405; day++) {
    const date = new Date(Date.UTC(2025, 0, day)).toISOString().slice(0, 10);
    history[date] = { morning: day % 2 === 0, evening: false, prayers: day, reps: day };
  }
  const merged = Sync.mergeBackup(
    { favorites: {}, stats: { history, lifetimeReps: 500 } },
    { favorites: {}, stats: { history: { '2026-12-20': { reps: -9, prayers: NaN } }, lifetimeReps: -1 } }
  );
  assert.equal(Object.keys(merged.stats.history).length, 400);
  assert.equal(merged.stats.history['2026-12-20'].reps, 0);
  assert.equal(merged.stats.history['2026-12-20'].prayers, 0);
  assert.equal(merged.stats.lifetimeReps, 500);
});

test('service worker precaches only files that exist', () => {
  const list = read('service-worker.js').match(/const SHELL = \[([\s\S]*?)\];/)[1];
  [...list.matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './').forEach((f) => assert.ok(fs.existsSync(path.join(root, f)), `SW lists missing ${f}`));
});

test('Capacitor web build includes the static content API', () => {
  const buildScript = read('tools/build-www.js');
  assert.doesNotMatch(buildScript, /'api'/);
  assert.match(buildScript, /'data'/);
  assert.match(buildScript, /'eslint.config.js'/);
  const shell = read('service-worker.js');
  assert.match(shell, /api\/v1\/manifest\.json/);
  for (const language of ['ar', 'en', 'fr']) {
    for (const section of ['morning', 'evening', 'afterPrayer']) {
      assert.ok(fs.existsSync(path.join(root, 'api/v1', language, `${section}.json`)));
    }
  }
});

test('PWA manifest references real standard and maskable icon assets', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.ok(manifest.icons.length >= 3);
  manifest.icons.forEach((icon) => {
    assert.ok(fs.existsSync(path.join(root, icon.src)), `missing PWA icon ${icon.src}`);
  });
  assert.deepStrictEqual(
    [...manifest.icons].map((icon) => icon.sizes).sort(),
    ['192x192', '512x512', '512x512']
  );
});

test('mosque display loads the same verified versioned API as the main app', () => {
  const html = read('display.html');
  assert.match(html, /js\/api-client\.js/);
  assert.match(html, /js\/adhkar-service\.js/);
  const display = read('js/display.js');
  assert.match(display, /MnarahAdhkarService\.load\(lang\)/);
  assert.doesNotMatch(display, /fetch\(`data\//);
});

test('hosting excludes local source archives and native app uses a valid starter identifier', () => {
  const hosting = JSON.parse(read('firebase.json'));
  assert.ok(hosting.hosting.ignore.includes('**/*.zip'));
  assert.ok(hosting.hosting.ignore.includes('**/*.rar'));
  const capacitor = JSON.parse(read('capacitor.config.json'));
  assert.match(capacitor.appId, /^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*)+$/);
});

test('Firestore rules enforce per-user access and bounded typed backup data', () => {
  const rules = read('firestore.rules');
  assert.match(rules, /request\.auth\.uid == uid/);
  assert.match(rules, /favorites\.size\(\) <= 1000/);
  assert.match(rules, /history\.size\(\) <= 400/);
  assert.doesNotMatch(rules, /request\.resource\.size\(\)/);
  const config = JSON.parse(read('firebase.json'));
  assert.equal(config.firestore.rules, 'firestore.rules');
});

test('security: no third-party fonts/APIs and CSP matches', () => {
  const all = ['index.html', 'display.html', 'css/main.css', 'css/display.css', 'css/fonts.css'].map(read).join('\n');
  assert.ok(!/googleapis|gstatic|aladhan/.test(all));
  const fb = read('firebase.json');
  assert.ok(!/aladhan/.test(fb));
  assert.match(fb, /frame-ancestors 'none'/);
  assert.match(read('firestore.rules'), /allow read, write: if false/);
});

test('api build produces manifest, per-language files and attribution', () => {
  const { execFileSync } = require('child_process');
  const os = require('os');
  const { contentHash } = require('../tools/lib');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'api-'));
  const src = path.join(root, 'data/source/adhkar.json');
  const backup = fs.readFileSync(src, 'utf8');
  try {
    const e = { id: 'morning-001', section: 'morning', order: 1, category: 'dhikr', repeat: 1, ar: { title: 'T', text: 'نص' },
      translations: { en: { text: 'x', translator: 'Tr', source: 'S', license: 'L' } }, sources: [{ name: 't' }] };
    e.verification = { status: 'verified', by: 'R', date: '2026-01-01', hash: contentHash(e) };
    fs.writeFileSync(src, JSON.stringify([e]));
    execFileSync('node', [path.join(root, 'tools/build-data.js'), '--out', path.join(dir, 'data'), '--api-out', path.join(dir, 'api')], { stdio: 'pipe' });
    const man = JSON.parse(fs.readFileSync(path.join(dir, 'api/manifest.json'), 'utf8'));
    assert.strictEqual(man.sections.morning.count, 1);
    assert.strictEqual(man.attribution[0].translator, 'Tr');
    const fr = JSON.parse(fs.readFileSync(path.join(dir, 'api/fr/morning.json'), 'utf8'));
    assert.strictEqual(fr.adhkar[0].translation, null, 'no French text is invented');
    assert.strictEqual(JSON.parse(fs.readFileSync(path.join(dir, 'api/en/morning.json'), 'utf8')).adhkar[0].translation.text, 'x');
  } finally { fs.writeFileSync(src, backup); }
});
