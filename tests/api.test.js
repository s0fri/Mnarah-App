const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

function createService(apiResponses, initialCache = {}) {
  const values = new Map(Object.entries(initialCache));
  const storage = {
    get(key, fallback = null) {
      return values.has(key) ? values.get(key) : fallback;
    },
    set(key, value) {
      values.set(key, value);
      return true;
    }
  };
  const context = vm.createContext({ console, Date, TextEncoder, Uint8Array, URL });
  context.MnarahStorage = storage;
  context.MnarahApiClient = {
    getJson: async (url) => {
      if (!Object.hasOwn(apiResponses, url)) throw new Error(`Missing fixture: ${url}`);
      const response = apiResponses[url];
      if (response instanceof Error) throw response;
      return response;
    }
  };
  vm.runInContext(read('js/adhkar-service.js') + '\nthis.__service = MnarahAdhkarService;', context);
  return { service: context.__service, values };
}

function entry(overrides = {}) {
  return {
    id: 'morning-test-001',
    order: 1,
    category: 'dhikr',
    repeat: 3,
    arabic: { title: 'Sample title', text: 'Sample Arabic text' },
    translation: {
      title: 'Sample translation title',
      text: 'Sample English translation',
      translator: 'Reviewed translator',
      source: 'Translation source',
      license: 'CC BY'
    },
    reference: { ar: 'Arabic citation', local: 'Localized citation' },
    virtue: { ar: 'Arabic explanation', local: 'Localized explanation' },
    sources: [{ name: 'Reviewed source', url: 'https://example.test/source' }],
    verification: { status: 'verified', by: 'Human reviewer', date: '2026-01-01', hash: 'b'.repeat(64) },
    ...overrides
  };
}

function response(lang, section, entries) {
  return { api: '1', lang, section, title: `${section} title`, count: entries.length, adhkar: entries };
}

function manifest(counts = { morning: 1, evening: 0, afterPrayer: 0 }, version = 'fixture-v1') {
  return {
    api: '1',
    contentVersion: version,
    languages: ['ar', 'en', 'fr'],
    sections: Object.fromEntries(['morning', 'evening', 'afterPrayer'].map((section) => [
      section,
      {
        count: counts[section],
        files: Object.fromEntries(['ar', 'en', 'fr'].map((lang) => [
          lang,
          { path: `${lang}/${section}.json`, sha256: 'a'.repeat(64) }
        ]))
      }
    ]))
  };
}

function responsesFor(lang = 'en', doc = manifest()) {
  const responses = { './api/v1/manifest.json': doc };
  for (const section of ['morning', 'evening', 'afterPrayer']) {
    const items = section === 'morning' && doc.sections.morning.count ? [entry()] : [];
    responses[`./api/v1/${lang}/${section}.json`] = response(lang, section, items);
  }
  return responses;
}

function cachedEntry(id = 'retained') {
  return {
    id,
    title: 'Cached title',
    text: 'Cached Arabic text',
    reference: '',
    reward: '',
    category: 'dhikr',
    repeatCount: 1,
    translations: {},
    verification: { status: 'verified', by: 'Reviewer', date: '2026-01-01', hash: 'c'.repeat(64) },
    sources: [{ name: 'source' }]
  };
}

test('language selection normalizes unsupported values and preserves translations and attribution', async () => {
  const { service } = createService(responsesFor('fr'));
  assert.equal(service.languageOrDefault('de'), 'ar');

  const content = await service.load('fr');
  const normalized = JSON.parse(JSON.stringify(content.sections.morning.athkar[0]));
  assert.equal(normalized.text, 'Sample Arabic text');
  assert.equal(normalized.translations.fr.translator, 'Reviewed translator');
  assert.equal(normalized.translations.fr.source, 'Translation source');
  assert.equal(normalized.translations.fr.license, 'CC BY');
  assert.equal(normalized.reference, 'Localized citation');
  assert.equal(normalized.reward, 'Localized explanation');
  assert.equal(normalized.sources[0].name, 'Reviewed source');
});

test('invalid API entry is rejected instead of being normalized for display', async () => {
  const bad = entry({ verification: { status: 'unverified', by: '', date: '' } });
  const responses = responsesFor('en');
  responses['./api/v1/en/morning.json'] = response('en', 'morning', [bad]);
  const invalid = createService(responses);
  await assert.rejects(invalid.service.load('en'), /Invalid en\/morning API response/);
  assert.equal(invalid.values.has('adhkarContent:en'), false);
  assert.equal(invalid.service.validateEntry(bad), false);
});

test('network failures use the last valid offline content snapshot', async () => {
  const cached = {
    lang: 'ar',
    contentVersion: 'cached-v2',
    sections: {
      morning: { athkar: [cachedEntry('old')] },
      evening: { athkar: [] },
      afterPrayer: { athkar: [] }
    }
  };
  const { service } = createService({
    './api/v1/manifest.json': new Error('offline')
  }, { 'adhkarContent:ar': cached });

  const result = await service.load('ar');
  assert.equal(result.contentVersion, 'cached-v2');
  assert.equal(result.sections.morning.athkar[0].id, 'old');
});

test('empty responses do not replace a non-empty cached version', async () => {
  const oldCache = {
    lang: 'en',
    contentVersion: 'last-valid-version',
    sections: {
      morning: { athkar: [cachedEntry()] },
      evening: { athkar: [] },
      afterPrayer: { athkar: [] }
    }
  };
  const emptyManifest = manifest({ morning: 0, evening: 0, afterPrayer: 0 }, 'empty-new-version');
  const { service, values } = createService(responsesFor('en', emptyManifest), {
    'adhkarContent:en': oldCache
  });

  const result = await service.load('en');
  assert.equal(result.contentVersion, 'last-valid-version');
  assert.equal(result.sections.morning.athkar[0].id, 'retained');
  assert.equal(values.get('adhkarContent:en').contentVersion, 'last-valid-version');
});

test('valid non-empty content updates the stored version atomically', async () => {
  const nextManifest = manifest(undefined, 'new-version');
  const responses = responsesFor('en', nextManifest);
  const { service, values } = createService(responses);

  const result = await service.load('en');
  assert.equal(result.contentVersion, 'new-version');
  assert.equal(values.get('adhkarContent:en').contentVersion, 'new-version');
  assert.equal(result.sections.morning.athkar[0].id, 'morning-test-001');
});

test('validated audio metadata is retained and insecure audio URLs are rejected', async () => {
  const track = {
    url: 'https://audio.example.test/adhkar.mp3',
    source: 'Recorded source',
    reciter: null,
    license: 'CC BY 4.0',
    duration: 42,
    playbackAllowed: true,
    redistributionAllowed: false
  };
  const responses = responsesFor('en');
  responses['./api/v1/en/morning.json'] = response('en', 'morning', [entry({ audio: track })]);
  const { service } = createService(responses);
  const content = await service.load('en');
  assert.equal(content.sections.morning.athkar[0].audio.license, 'CC BY 4.0');
  assert.equal(service.validateAudio({ ...track, url: 'http://audio.example.test/a.mp3' }), false);
});

test('API client deduplicates requests and rejects checksum mismatches and unsafe paths', async () => {
  let calls = 0;
  const text = '{"api":"1"}';
  const hash = crypto.createHash('sha256').update(text).digest('hex');
  const context = vm.createContext({
    fetch: async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return { ok: true, text: async () => text };
    },
    crypto: crypto.webcrypto,
    TextEncoder,
    Uint8Array,
    URL
  });
  vm.runInContext(read('js/api-client.js') + '\nthis.__client = MnarahApiClient;', context);

  const [first, second] = await Promise.all([
    context.__client.getJson('./api/v1/manifest.json', hash),
    context.__client.getJson('./api/v1/manifest.json', hash)
  ]);
  assert.equal(calls, 1);
  assert.equal(first.api, '1');
  assert.equal(second.api, '1');
  await assert.rejects(
    context.__client.getJson('./api/v1/manifest.json', '0'.repeat(64)),
    /checksum mismatch/
  );
  await assert.rejects(
    context.__client.getJson('https://example.test/data.json'),
    /unsupported API path/
  );
});
