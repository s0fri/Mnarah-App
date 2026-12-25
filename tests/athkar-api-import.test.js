'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  parseCollection,
  fetchCollection,
  writeCandidate,
  COLLECTION_URL
} = require('../tools/import-athkar-api');

function sample(overrides = {}) {
  const first = {
    position: 1,
    repeat_count: 3,
    dhikr: {
      id: 42,
      text_ar: 'نَصٌّ عَرَبِيٌّ مُشَكَّلٌ',
      time_of_day: 'both',
      virtue: '',
      status: 'draft',
      version: 2,
      references: [],
      translations: [],
      recordings: [{
        reader: 'sample-reader',
        duration_ms: 1000,
        files: [{
          format: 'aac',
          url: 'https://athkar-audio.thkeecdn.com/sample/42.hash.m4a',
          bytes: 1000
        }]
      }]
    }
  };
  return {
    slug: 'morning-evening',
    name: { ar: 'أذكار الصباح والمساء', en: 'Morning and evening' },
    section: 'daily',
    time_window: 'morning',
    adhkar_count: 1,
    items: [first],
    ...overrides
  };
}

test('Athkar API importer preserves Arabic, repeat count, publication state and recording provenance', () => {
  const result = parseCollection(sample());
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].arabicText, 'نَصٌّ عَرَبِيٌّ مُشَكَّلٌ');
  assert.equal(result.entries[0].repeatCount, 3);
  assert.equal(result.entries[0].status, 'draft');
  assert.equal(result.entries[0].reviewRequired, true);
  assert.equal(result.entries[0].recordings[0].files[0].format, 'aac');
  assert.equal(result.status, 'candidate-only');
});

test('Athkar API importer rejects duplicate IDs, invalid repeat counts and untrusted audio hosts', () => {
  const duplicate = sample({
    adhkar_count: 2,
    items: [sample().items[0], { ...sample().items[0], position: 2 }]
  });
  assert.throws(() => parseCollection(duplicate), /Duplicate Athkar API id/);

  const invalidCount = sample();
  invalidCount.items[0].repeat_count = 0;
  assert.throws(() => parseCollection(invalidCount), /Invalid Athkar API item/);

  const invalidAudio = sample();
  invalidAudio.items[0].dhikr.recordings[0].files[0].url = 'https://evil.example/audio.m4a';
  assert.throws(() => parseCollection(invalidAudio), /unexpected provider URL/);
});

test('Athkar API importer fetches only the fixed HTTPS endpoint and preserves the raw response', async () => {
  const raw = JSON.stringify(sample());
  let requestedUrl = '';
  const response = {
    ok: true,
    status: 200,
    url: COLLECTION_URL,
    text: async () => raw
  };
  const result = await fetchCollection(async (url, options) => {
    requestedUrl = url;
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Accept, 'application/json');
    return response;
  });
  assert.equal(requestedUrl, COLLECTION_URL);
  assert.equal(result.rawText, raw);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mnarah-athkar-'));
  try {
    writeCandidate({ ...result, root: dir });
    assert.equal(
      fs.readFileSync(path.join(dir, 'data/source/raw/athkar-api-morning-evening.json'), 'utf8'),
      raw
    );
    const candidate = JSON.parse(fs.readFileSync(
      path.join(dir, 'data/source/candidates-athkar-api.json'), 'utf8'
    ));
    assert.equal(candidate.entries[0].status, 'draft');
    assert.equal(candidate.entries[0].reviewRequired, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
