const test = require('node:test');
const assert = require('node:assert/strict');
const {
  CATALOGUE_URL,
  downloadCandidate,
  mergeChapter,
  parseChapter,
  validProviderUrl
} = require('../tools/import-hisnmuslim.js');

function chapter(rows, title = 'Chapter') {
  return { [title]: rows };
}

test('candidate importer preserves source order, exact Arabic, and repetition counts', () => {
  const arabic = chapter([
    { ID: 11, ARABIC_TEXT: 'بِسْمِ اللَّهِ', REPEAT: 3, AUDIO: 'http://hisnmuslim.com/audio/11.mp3' },
    { ID: 12, ARABIC_TEXT: 'ذِكْرٌ ثَانٍ', REPEAT: 1 }
  ], 'الأذكار');
  const english = chapter([
    { ID: 11, ARABIC_TEXT: 'بِسْمِ اللَّهِ', REPEAT: 3, TRANSLATED_TEXT: 'In the name of Allah' },
    { ID: 12, ARABIC_TEXT: 'ذِكْرٌ ثَانٍ', REPEAT: 1, TRANSLATED_TEXT: '' }
  ], 'Remembrance');

  const merged = mergeChapter(arabic, english, {
    id: 27,
    section: 'morningEvening',
    urls: { ar: { textUrl: 'https://hisnmuslim.com/api/ar/27.json' } }
  });
  assert.deepEqual(merged.entries.map((entry) => entry.sourceId), [11, 12]);
  assert.equal(merged.entries[0].arabic.text, 'بِسْمِ اللَّهِ');
  assert.equal(merged.entries[0].repeat, 3);
  assert.equal(merged.entries[0].audio.playbackAllowed, false);
  assert.equal(merged.entries[1].audio, null);
  assert.deepEqual(merged.missingEnglish, [12]);
});

test('candidate importer rejects mismatched IDs, duplicate entries and unsafe audio URLs', () => {
  const ar = chapter([{ ID: 11, ARABIC_TEXT: 'نص عربي', REPEAT: 1 }]);
  const en = chapter([{ ID: 12, ARABIC_TEXT: 'نص عربي', REPEAT: 1 }]);
  assert.throws(() => mergeChapter(ar, en, { id: 27 }), /ID mismatch/);
  assert.throws(() => parseChapter(chapter([
    { ID: 11, ARABIC_TEXT: 'نص', REPEAT: 1 },
    { ID: 11, ARABIC_TEXT: 'نص آخر', REPEAT: 1 }
  ])), /Duplicate source ID/);
  assert.equal(validProviderUrl('https://hisnmuslim.com/audio/11.mp3'), true);
  assert.equal(validProviderUrl('https://attacker.example/audio.mp3'), false);
  assert.equal(validProviderUrl('file:///etc/passwd'), false);
  assert.throws(() => parseChapter(chapter([
    { ID: 11, ARABIC_TEXT: 'نص', REPEAT: 1, AUDIO: 'javascript:alert(1)' }
  ])), /Invalid source row/);
});

test('candidate importer follows official catalogues and fails rather than omitting a chapter', async () => {
  const arIndex = 'https://hisnmuslim.com/api/ar/husn_ar.json';
  const enIndex = 'https://hisnmuslim.com/api/en/husn_en.json';
  const documents = {
    [CATALOGUE_URL]: {
      MAIN: [
        { ID: 1, LANGUAGE: 'العربية', LANGUAGE_URL: arIndex },
        { ID: 2, LANGUAGE: 'English', LANGUAGE_URL: enIndex }
      ]
    },
    [arIndex]: {
      العربية: [
        { ID: 27, TEXT: 'https://hisnmuslim.com/api/ar/chapter-27.json', AUDIO_URL: 'http://hisnmuslim.com/audio/27.mp3' },
        { ID: 25, TEXT: 'https://hisnmuslim.com/api/ar/chapter-25.json' }
      ]
    },
    [enIndex]: {
      English: [
        { ID: 27, TEXT: 'https://hisnmuslim.com/api/en/chapter-27.json' },
        { ID: 25, TEXT: 'https://hisnmuslim.com/api/en/chapter-25.json' }
      ]
    },
    'https://hisnmuslim.com/api/ar/chapter-27.json': chapter([
      { ID: 1, ARABIC_TEXT: 'أَذْكَارٌ', REPEAT: 3 }
    ], 'الصباح والمساء'),
    'https://hisnmuslim.com/api/en/chapter-27.json': chapter([
      { ID: 1, ARABIC_TEXT: 'أَذْكَارٌ', REPEAT: 3, TRANSLATED_TEXT: 'Remembrance' }
    ], 'Morning and Evening'),
    'https://hisnmuslim.com/api/ar/chapter-25.json': chapter([
      { ID: 2, ARABIC_TEXT: 'بَعْدَ الصَّلَاةِ', REPEAT: 1 }
    ], 'بعد الصلاة'),
    'https://hisnmuslim.com/api/en/chapter-25.json': chapter([
      { ID: 2, ARABIC_TEXT: 'بَعْدَ الصَّلَاةِ', REPEAT: 1, TRANSLATED_TEXT: 'After prayer' }
    ], 'After prayer')
  };
  const candidate = await downloadCandidate(async (url) => {
    if (!Object.hasOwn(documents, url)) throw new Error(`Unexpected URL: ${url}`);
    return documents[url];
  });

  assert.deepEqual(candidate.sections.map((section) => section.chapterId), [27, 25]);
  assert.deepEqual(candidate.sections.map((section) => section.count), [1, 1]);
  assert.equal(candidate.french.available, false);

  documents[arIndex].العربية.pop();
  await assert.rejects(
    downloadCandidate(async (url) => documents[url]),
    /Expected exactly one ar entry for chapter 25/
  );
});
