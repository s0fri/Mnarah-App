
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const {
  contentHash,
  validateEntry,
  normalizeSkeleton
} = require('../tools/lib');

const { compare } = require('../tools/compare');

// NOTE: all text below is obvious placeholder text, NOT real adhkar.
const entry = (over = {}) => ({
  id: 'morning-001',
  section: 'morning',
  order: 1,
  category: 'dhikr',
  repeat: 3,
  ar: {
    title: 'T',
    text: 'نص تجريبي'
  },
  translations: {
    en: {
      text: 'test text',
      translator: 'X',
      source: 'Y',
      license: 'Z'
    }
  },
  sources: [
    { name: 'test' }
  ],
  ...over
});

const verified = (e, by = 'Tester') => ({
  ...e,
  verification: {
    status: 'verified',
    by,
    date: '2026-01-01',
    hash: contentHash(e)
  }
});

test('unverified entry fails the release check but passes in dev', () => {
  assert.ok(
    validateEntry(entry(), { requireVerified: true })
      .some((message) => /not verified/.test(message))
  );

  assert.deepStrictEqual(
    validateEntry(entry(), { requireVerified: false }),
    []
  );
});

test('verified entry passes', () => {
  assert.deepStrictEqual(
    validateEntry(verified(entry()), { requireVerified: true }),
    []
  );
});

test('malformed entries are reported instead of crashing validation', () => {
  assert.match(
    validateEntry(null, { requireVerified: true })[0],
    /expected a JSON object/i
  );

  assert.ok(
    validateEntry(
      { ...entry(), ar: null },
      { requireVerified: false }
    ).some((message) => /Arabic text/i.test(message))
  );
});

test('editing text after verification invalidates it (Arabic or translation)', () => {
  const v = verified(entry());

  const changedAr = {
    ...v,
    ar: {
      ...v.ar,
      text: v.ar.text + ' '
    }
  };

  const changedEn = {
    ...v,
    translations: {
      en: {
        ...v.translations.en,
        text: 'edited'
      }
    }
  };

  assert.ok(
    validateEntry(changedAr, { requireVerified: true })
      .some((message) => /hash mismatch/.test(message))
  );

  assert.ok(
    validateEntry(changedEn, { requireVerified: true })
      .some((message) => /hash mismatch/.test(message))
  );
});

test('translation without translator/source/license is rejected', () => {
  const e = entry({
    translations: {
      fr: {
        text: 'texte'
      }
    }
  });

  test('audio metadata is validated and included in the review hash', () => {
    const track = {
      url: 'https://audio.example.test/adhkar.mp3',
      source: 'Recording source',
      reciter: 'Named reciter',
      license: 'CC BY 4.0',
      duration: 20,
      playbackAllowed: true,
      redistributionAllowed: false
    };
    const withAudio = entry({ audio: track });
    assert.deepStrictEqual(validateEntry(withAudio, { requireVerified: false }), []);
    assert.ok(validateEntry(entry({
      audio: { ...track, url: 'http://audio.example.test/adhkar.mp3' }
    }), { requireVerified: false }).some((message) => /invalid audio metadata/i.test(message)));
    assert.notEqual(
      contentHash(withAudio),
      contentHash(entry({ audio: { ...track, license: 'CC BY-SA 4.0' } }))
    );
  });

  assert.ok(
    validateEntry(e, { requireVerified: false }).length >= 2
  );
});

test('audio metadata is validated even when no translations exist', () => {
  const track = {
    url: 'https://audio.example.test/adhkar.mp3',
    source: 'Recording source',
    license: 'CC BY 4.0',
    playbackAllowed: true,
    redistributionAllowed: false
  };
  const noTranslations = entry({ translations: {}, audio: track });
  assert.deepStrictEqual(validateEntry(noTranslations), []);
  assert.ok(validateEntry(entry({
    translations: {},
    audio: { ...track, url: 'http://audio.example.test/adhkar.mp3' }
  })).some((message) => /invalid audio metadata/i.test(message)));
});

test('compare separates vowel-mark-only differences from wording differences', () => {
  const A = [
    {
      section: 'morning',
      ar: {
        text: 'بِسْمِ اللَّهِ الرَّحْمَنِ'
      }
    },
    {
      section: 'morning',
      ar: {
        text: 'الحمد لله رب العالمين'
      }
    }
  ];

  const B = [
    {
      section: 'morning',
      ar: {
        text: 'بسم الله الرحمن'
      }
    },
    {
      section: 'morning',
      ar: {
        text: 'الحمد لله رب السماوات'
      }
    }
  ];

  const result = compare(A, B, 0.5);

  assert.strictEqual(result.diacriticsOnly.length, 1);
  assert.strictEqual(result.wordingDiffers.length, 1);
});

test('skeleton normalization ignores vowel marks and alef variants', () => {
  assert.strictEqual(
    normalizeSkeleton('أَعُوذُ'),
    normalizeSkeleton('اعوذ')
  );
});

test('verification tool refuses unknown IDs without changing the source', () => {
  const dir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'mn-verify-')
  );

  const src = path.join(dir, 'adhkar.json');
  const tool = path.join(__dirname, '../tools/verify.js');

  const original = JSON.stringify([entry()], null, 2);

  try {
    fs.writeFileSync(src, original);

    assert.throws(
      () => execFileSync(
        process.execPath,
        [
          tool,
          '--by',
          'Reviewer',
          '--ids',
          'morning-999',
          '--src',
          src
        ],
        { stdio: 'pipe' }
      ),
      /Unknown ID/i
    );

    assert.strictEqual(
      fs.readFileSync(src, 'utf8'),
      original
    );
  } finally {
    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
  }
});

test('release build rejects an empty source while development build allows it', () => {
  const dir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'mn-empty-')
  );

  const src = path.join(dir, 'adhkar.json');
  const outDir = path.join(dir, 'data');
  const apiDir = path.join(dir, 'api');

  const tool = path.join(__dirname, '../tools/build-data.js');

  try {
    fs.writeFileSync(src, '[]');

    const args = [
      tool,
      '--src',
      src,
      '--out',
      outDir,
      '--api-out',
      apiDir
    ];

    assert.throws(
      () => execFileSync(
        process.execPath,
        args,
        { stdio: 'pipe' }
      ),
      /empty|release builds require approved adhkar/i
    );

    assert.doesNotThrow(() =>
      execFileSync(
        process.execPath,
        [...args, '--dev'],
        { stdio: 'pipe' }
      )
    );
  } finally {
    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
  }
});

test('build refuses unverified data and builds verified data', () => {
  const dir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'mn-')
  );

  const src = path.join(dir, 'adhkar.json');
  const outDir = path.join(dir, 'data');
  const apiDir = path.join(dir, 'api');

  const tool = path.join(__dirname, '../tools/build-data.js');

  const run = () => {
    try {
      execFileSync(
        process.execPath,
        [
          tool,
          '--src',
          src,
          '--out',
          outDir,
          '--api-out',
          apiDir
        ],
        {
          encoding: 'utf8',
          stdio: 'pipe'
        }
      );

      return {
        ok: true,
        err: ''
      };
    } catch (error) {
      return {
        ok: false,
        err: String(
          error.stderr ||
          error.stdout ||
          error.message
        )
      };
    }
  };

  try {
    // Release builds must reject unverified data.
    fs.writeFileSync(
      src,
      JSON.stringify([entry()], null, 2)
    );

    const refused = run();

    assert.strictEqual(
      refused.ok,
      false,
      'unverified data must be refused'
    );

    assert.match(refused.err, /not verified/i);

    // The same isolated build must accept correctly verified data.
    fs.writeFileSync(
      src,
      JSON.stringify([verified(entry())], null, 2)
    );

    const built = run();

    assert.strictEqual(
      built.ok,
      true,
      `verified build failed: ${built.err}`
    );

    const outputFile = path.join(
      outDir,
      'morning.json'
    );

    assert.ok(
      fs.existsSync(outputFile),
      'morning.json should be generated'
    );

    const output = JSON.parse(
      fs.readFileSync(outputFile, 'utf8')
    );

    assert.strictEqual(output.athkar.length, 1);
    assert.strictEqual(output.athkar[0].repeatCount, 3);

    assert.strictEqual(
      output.athkar[0].translations.en.translator,
      'X'
    );

    assert.ok(
      fs.existsSync(path.join(apiDir, 'manifest.json'))
    );
  } finally {
    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
  }
});
