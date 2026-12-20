#!/usr/bin/env node

// Captures source content as unverified candidates only. Run only after
// redistribution rights for the text have been confirmed.
const fs = require('fs');
const path = require('path');

const API_ROOT = 'https://hisnmuslim.com/api/';
const CATALOGUE_URL = `${API_ROOT}husn.json`;
const CHAPTERS = [
  { section: 'morningEvening', id: 27 },
  { section: 'afterPrayer', id: 25 }
];
const LANGUAGES = {
  ar: { label: 'العربية', path: 'ar' },
  en: { label: 'English', path: 'en' }
};

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function secureApiUrl(value, language) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid Hisn al-Muslim API URL: ${value}`);
  }
  if (!['http:', 'https:'].includes(url.protocol) ||
      !['hisnmuslim.com', 'www.hisnmuslim.com'].includes(url.hostname) ||
      !url.pathname.startsWith(`/api/${language}/`)) {
    throw new Error(`Refusing an unexpected Hisn al-Muslim API URL: ${value}`);
  }
  return new URL(url.pathname, API_ROOT).href;
}

function validProviderUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) &&
      ['hisnmuslim.com', 'www.hisnmuslim.com'].includes(url.hostname) &&
      !url.username && !url.password;
  } catch {
    return false;
  }
}

function parseCatalogue(catalogue, language) {
  if (!isObject(catalogue) || !Array.isArray(catalogue.MAIN)) {
    throw new Error('Invalid Hisn al-Muslim API catalogue.');
  }
  const definition = LANGUAGES[language];
  const matches = catalogue.MAIN.filter((item) =>
    isObject(item) && item.LANGUAGE === definition.label);
  if (matches.length !== 1) {
    throw new Error(`Expected exactly one ${language} catalogue entry.`);
  }
  return matches[0];
}

function parseChapter(document) {
  if (!isObject(document)) throw new Error('Chapter response must be an object.');
  const keys = Object.keys(document);
  if (keys.length !== 1 || !Array.isArray(document[keys[0]])) {
    throw new Error('Chapter response must contain one titled array.');
  }
  const rows = document[keys[0]];
  if (!rows.length) throw new Error(`Chapter "${keys[0]}" contains no entries.`);

  const ids = new Set();
  rows.forEach((row, index) => {
    if (!isObject(row) || !Number.isInteger(row.ID) || row.ID < 1 ||
        typeof row.ARABIC_TEXT !== 'string' || !row.ARABIC_TEXT.trim() ||
        !Number.isInteger(row.REPEAT) || row.REPEAT < 1 ||
        (row.AUDIO != null && row.AUDIO !== '' && !validProviderUrl(row.AUDIO))) {
      throw new Error(`Invalid source row ${index + 1} in chapter "${keys[0]}".`);
    }
    if (ids.has(row.ID)) throw new Error(`Duplicate source ID ${row.ID} in chapter "${keys[0]}".`);
    ids.add(row.ID);
  });
  return { title: keys[0], rows };
}

function mergeChapter(arDocument, enDocument, metadata) {
  const ar = parseChapter(arDocument);
  const en = parseChapter(enDocument);
  if (ar.rows.length !== en.rows.length) {
    throw new Error(`Arabic/English entry-count mismatch in chapter ${metadata.id}.`);
  }

  const missingEnglish = [];
  const entries = ar.rows.map((row, index) => {
    const translated = en.rows[index];
    if (row.ID !== translated.ID) {
      throw new Error(`Arabic/English order or ID mismatch at row ${index + 1} in chapter ${metadata.id}.`);
    }
    if (row.ARABIC_TEXT !== translated.ARABIC_TEXT) {
      throw new Error(`Arabic text differs between API languages for source ID ${row.ID}.`);
    }

    const englishText = typeof translated.TRANSLATED_TEXT === 'string'
      ? translated.TRANSLATED_TEXT
      : '';
    if (!englishText.trim()) missingEnglish.push(row.ID);

    const audioUrl = row.AUDIO || null;
    return {
      sourceId: row.ID,
      order: index + 1,
      arabic: { text: row.ARABIC_TEXT },
      english: englishText.trim()
        ? {
            text: translated.TRANSLATED_TEXT,
            caption: translated.LANGUAGE_ARABIC_TRANSLATED_TEXT || '',
            translator: null,
            source: 'Hisn al-Muslim English API',
            license: null,
            verification: { status: 'unverified' }
          }
        : null,
      repeat: row.REPEAT,
      reference: null,
      audio: audioUrl ? {
          url: audioUrl,
          format: /\.mp3(?:$|\?)/i.test(audioUrl) ? 'audio/mpeg' : null,
          source: 'Hisn al-Muslim website',
          reciter: null,
          license: null,
          duration: null,
          playbackAllowed: false,
          redistributionAllowed: false
        } : null,
      verification: { status: 'unverified', reason: 'Requires qualified human review.' }
    };
  });

  return {
    section: metadata.section,
    chapterId: metadata.id,
    title: { ar: ar.title, en: en.title },
    sourceUrls: metadata.urls,
    count: entries.length,
    missingEnglish,
    entries
  };
}

async function getJson(url) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error(`Hisn al-Muslim API request failed (${response.status}): ${url}`);
  try {
    return await response.json();
  } catch (error) {
    throw new Error(`Hisn al-Muslim API returned invalid JSON: ${url}`, { cause: error });
  }
}

async function downloadCandidate(fetchJson = getJson) {
  const catalogue = await fetchJson(CATALOGUE_URL);
  const languages = {};
  for (const language of Object.keys(LANGUAGES)) {
    const entry = parseCatalogue(catalogue, language);
    if (entry.ID !== (language === 'ar' ? 1 : 2)) {
      throw new Error(`Unexpected ${language} catalogue ID.`);
    }
    languages[language] = {
      catalogueUrl: secureApiUrl(entry.LANGUAGE_URL, language),
      catalogue: await fetchJson(secureApiUrl(entry.LANGUAGE_URL, language))
    };
  }

  const sections = [];
  for (const chapter of CHAPTERS) {
    const links = {};
    for (const language of Object.keys(LANGUAGES)) {
      const { catalogue } = languages[language];
      if (!isObject(catalogue) || !Array.isArray(catalogue[LANGUAGES[language].label])) {
        throw new Error(`Invalid ${language} chapter catalogue.`);
      }
      const matches = catalogue[LANGUAGES[language].label].filter((item) =>
        isObject(item) && item.ID === chapter.id);
      if (matches.length !== 1) {
        throw new Error(`Expected exactly one ${language} entry for chapter ${chapter.id}.`);
      }
      links[language] = {
        textUrl: secureApiUrl(matches[0].TEXT, language),
        audioUrl: matches[0].AUDIO_URL || null
      };
      if (links[language].audioUrl && !validProviderUrl(links[language].audioUrl)) {
        throw new Error(`Invalid ${language} chapter audio URL for chapter ${chapter.id}.`);
      }
    }
    const [arabic, english] = await Promise.all([
      fetchJson(links.ar.textUrl),
      fetchJson(links.en.textUrl)
    ]);
    sections.push(mergeChapter(arabic, english, { ...chapter, urls: links }));
  }

  return {
    provider: 'Hisn al-Muslim',
    providerUrl: 'https://hisnmuslim.com/',
    apiCatalogueUrl: CATALOGUE_URL,
    fetchedAt: new Date().toISOString(),
    contentStatus: 'candidate-unreviewed',
    languages: ['ar', 'en'],
    french: { available: false, note: 'No French catalogue entry was listed by the provider.' },
    sections
  };
}

function argumentValue(args, name) {
  const index = args.indexOf(name);
  if (index === -1) return null;
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`Missing value after ${name}.`);
  return value;
}

async function main(args = process.argv.slice(2)) {
  if (!args.includes('--confirm-content-rights')) {
    throw new Error(
      'Refusing to copy provider text. Obtain redistribution permission, then pass --confirm-content-rights.'
    );
  }
  if (args.filter((arg) => arg === '--out').length > 1 ||
      args.filter((arg) => arg === '--confirm-content-rights').length > 1) {
    throw new Error('Duplicate import option.');
  }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--confirm-content-rights') continue;
    if (arg === '--out') {
      if (!args[index + 1] || args[index + 1].startsWith('--')) {
        throw new Error('Missing value after --out.');
      }
      index += 1;
      continue;
    }
    throw new Error(`Unknown option: ${arg}`);
  }

  const output = path.resolve(argumentValue(args, '--out') ||
    path.join(__dirname, '../data/source/candidates-hisnmuslim.json'));
  const canonicalSource = path.resolve(__dirname, '../data/source/adhkar.json');
  if (output === canonicalSource) {
    throw new Error('Candidate import may not overwrite the canonical reviewed source.');
  }

  const candidate = await downloadCandidate();
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, `${JSON.stringify(candidate, null, 2)}\n`, 'utf8');
  console.log(`Unverified candidate data written to ${output}`);
  for (const section of candidate.sections) {
    console.log(`${section.section}: ${section.count} entries; ${section.missingEnglish.length} without English text`);
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Hisn al-Muslim import failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = {
  CATALOGUE_URL,
  CHAPTERS,
  secureApiUrl,
  validProviderUrl,
  parseCatalogue,
  parseChapter,
  mergeChapter,
  downloadCandidate,
  main
};
