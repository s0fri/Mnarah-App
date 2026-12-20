const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

function load(file, extra = {}) {
  const store = new Map();
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  Object.defineProperty(localStorage, 'length', { get: () => store.size });
  const ctx = vm.createContext({ localStorage, Object, JSON, Date, Math, Number, console, ...extra });
  vm.runInContext(read(file) + '\nthis.__m = ' + { 'js/storage.js': 'MnarahStorage', 'js/prayer.js': 'MnarahPrayer' }[file] + ';', ctx);
  return { m: ctx.__m, store };
}

test('REGRESSION: auth.js no longer wipes all data when signed out', () => {
  const code = read('js/auth.js').replace(/\/\/.*$/gm, '');
  assert.ok(!/clearAllData\s*\(/.test(code), 'auth.js must not call clearAllData()');
});

test('REGRESSION: prayer.js has no second Adhan scheduler or hotlinked audio', () => {
  const code = read('js/prayer.js');
  assert.ok(!/islamcan|new Audio|playAdhan|schedulePrayerTimers/.test(code));
});

test('REGRESSION: every script in index.html exists and is parsed from a real path', () => {
  const html = read('index.html');
  const srcs = [...html.matchAll(/<script src="\.?\/?([^"]+)"/g)].map((m) => m[1]);
  srcs.forEach((s) => assert.ok(fs.existsSync(path.join(__dirname, '..', s)), `missing ${s}`));
});

test('storage: counts cap at target and report completion once', () => {
  const { m } = load('js/storage.js');
  assert.deepStrictEqual(m.bumpCount('morning', 'x', 2).justCompleted, false);
  assert.deepStrictEqual(m.bumpCount('morning', 'x', 2).justCompleted, true);
  const again = m.bumpCount('morning', 'x', 2);
  assert.strictEqual(again.didIncrement, false);
  assert.strictEqual(again.justCompleted, false);
});

test('storage: corrupted progress is repaired instead of crashing', () => {
  const { m, store } = load('js/storage.js');
  store.set('mnarah:progress', 'null');
  assert.doesNotThrow(() => m.getProgress());
});

test('prayer: time parsing handles API suffixes and rejects junk', () => {
  const { m } = load('js/prayer.js', { MnarahStorage: {} });
  assert.strictEqual(m.hhmmToMinutes('05:30 (CET)'), 330);
  assert.strictEqual(m.hhmmToMinutes('25:00'), null);
  assert.strictEqual(m.hhmmToMinutes(''), null);
});
