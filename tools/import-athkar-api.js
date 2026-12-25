#!/usr/bin/env node
'use strict';

/**
 * Capture the Athkar API morning/evening collection as an auditable candidate.
 * This deliberately does not write the canonical reviewed data file or mark
 * provider content as verified. The API exposes a per-dhikr publication state.
 */
const fs = require('node:fs');
const path = require('node:path');

const API_ROOT = 'https://athkar-api.thkeecdn.com';
const COLLECTION_SLUG = 'morning-evening';
const COLLECTION_URL = `${API_ROOT}/v1/collections/${COLLECTION_SLUG}`;
const PROVIDER_URL = 'https://athkar.thkee.com/en/';
const AUDIO_HOST = 'athkar-audio.thkeecdn.com';
const ALLOWED_STATUSES = new Set(['draft', 'in_review', 'published']);
const ALLOWED_TIMES = new Set(['morning', 'evening', 'both', 'any']);

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function secureProviderUrl(value, allowedHost) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid provider URL: ${String(value)}`);
  }
  if (url.protocol !== 'https:' || url.hostname !== allowedHost ||
      url.username || url.password || url.port) {
    throw new Error(`Refusing an unexpected provider URL: ${String(value)}`);
  }
  return url.href;
}

function normalizeRecordings(recordings, dhikrId) {
  if (recordings == null) return [];
  if (!Array.isArray(recordings)) {
    throw new Error(`Dhikr ${dhikrId}: recordings must be an array.`);
  }
  return recordings.map((recording, recordingIndex) => {
    if (!isObject(recording) || typeof recording.reader !== 'string' ||
        !recording.reader.trim() || !Array.isArray(recording.files)) {
      throw new Error(`Dhikr ${dhikrId}: invalid recording ${recordingIndex + 1}.`);
    }
    const files = recording.files.map((file, fileIndex) => {
      if (!isObject(file) || typeof file.format !== 'string' ||
          !Number.isInteger(file.bytes) || file.bytes < 0) {
        throw new Error(`Dhikr ${dhikrId}: invalid audio file ${fileIndex + 1}.`);
      }
      return {
        format: file.format,
        url: secureProviderUrl(file.url, AUDIO_HOST),
        bytes: file.bytes
      };
    });
    return {
      reader: recording.reader,
      durationMs: Number.isFinite(recording.duration_ms) && recording.duration_ms >= 0
        ? recording.duration_ms
        : null,
      files
    };
  });
}

function normalizeTranslations(translations, dhikrId) {
  if (translations == null) return [];
  if (!Array.isArray(translations)) {
    throw new Error(`Dhikr ${dhikrId}: translations must be an array.`);
  }
  return translations.map((translation, index) => {
    if (!isObject(translation)) {
      throw new Error(`Dhikr ${dhikrId}: invalid translation ${index + 1}.`);
    }
    return { ...translation };
  });
}

function normalizeReferences(references, dhikrId) {
  if (references == null) return [];
  if (!Array.isArray(references)) {
    throw new Error(`Dhikr ${dhikrId}: references must be an array.`);
  }
  return references.map((reference, index) => {
    if (!isObject(reference)) {
      throw new Error(`Dhikr ${dhikrId}: invalid reference ${index + 1}.`);
    }
    return { ...reference };
  });
}

function parseCollection(document) {
  if (!isObject(document) || document.slug !== COLLECTION_SLUG ||
      !isObject(document.name) || typeof document.name.ar !== 'string' ||
      !Array.isArray(document.items) || document.items.length === 0 ||
      document.adhkar_count !== document.items.length) {
    throw new Error('Invalid Athkar API morning/evening collection response.');
  }

  const ids = new Set();
  const positions = new Set();
  const entries = document.items.map((item, index) => {
    if (!isObject(item) || !Number.isInteger(item.position) || item.position < 1 ||
        !Number.isInteger(item.repeat_count) || item.repeat_count < 1 ||
        !isObject(item.dhikr) || !Number.isInteger(item.dhikr.id) ||
        item.dhikr.id < 1 || typeof item.dhikr.text_ar !== 'string' ||
        !item.dhikr.text_ar.trim()) {
      throw new Error(`Invalid Athkar API item at index ${index + 1}.`);
    }

    const dhikr = item.dhikr;
    if (ids.has(dhikr.id) || positions.has(item.position)) {
      throw new Error(`Duplicate Athkar API id or position at item ${index + 1}.`);
    }
    ids.add(dhikr.id);
    positions.add(item.position);

    const status = dhikr.status || item.status || 'draft';
    const timeOfDay = dhikr.time_of_day || item.time_of_day || 'both';
    if (!ALLOWED_STATUSES.has(status)) {
      throw new Error(`Dhikr ${dhikr.id}: unsupported publication status.`);
    }
    if (!ALLOWED_TIMES.has(timeOfDay)) {
      throw new Error(`Dhikr ${dhikr.id}: unsupported time_of_day value.`);
    }

    return {
      providerId: dhikr.id,
      position: item.position,
      repeatCount: item.repeat_count,
      timeOfDay,
      arabicText: dhikr.text_ar,
      virtue: typeof dhikr.virtue === 'string' ? dhikr.virtue : '',
      status,
      version: Number.isInteger(dhikr.version) ? dhikr.version : null,
      references: normalizeReferences(dhikr.references, dhikr.id),
      translations: normalizeTranslations(dhikr.translations, dhikr.id),
      recordings: normalizeRecordings(dhikr.recordings, dhikr.id),
      reviewRequired: status !== 'published' || !Array.isArray(dhikr.references) ||
        dhikr.references.length === 0
    };
  }).sort((a, b) => a.position - b.position);

  return {
    provider: 'Athkar API',
    providerUrl: PROVIDER_URL,
    endpoint: COLLECTION_URL,
    licenseStatement: 'Provider website states that its content and audio are free for any use.',
    licenseStatementUrl: PROVIDER_URL,
    collection: {
      slug: document.slug,
      name: document.name,
      section: document.section || null,
      timeWindow: document.time_window || null,
      count: entries.length
    },
    status: 'candidate-only',
    entries
  };
}

async function fetchCollection(fetchImpl = fetch) {
  const response = await fetchImpl(COLLECTION_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) {
    throw new Error(`Athkar API request failed: HTTP ${response.status}.`);
  }
  if (response.url) {
    const finalUrl = new URL(response.url);
    if (finalUrl.origin !== API_ROOT) {
      throw new Error('Athkar API redirected to an unexpected origin.');
    }
  }
  const declaredLength = Number(response.headers?.get('content-length'));
  const maxBytes = 5 * 1024 * 1024;
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new Error('Athkar API response exceeds the 5 MB import limit.');
  }
  const rawText = await response.text();
  if (Buffer.byteLength(rawText, 'utf8') > maxBytes) {
    throw new Error('Athkar API response exceeds the 5 MB import limit.');
  }
  let document;
  try {
    document = JSON.parse(rawText);
  } catch (error) {
    throw new Error('Athkar API returned invalid JSON.', { cause: error });
  }
  return { rawText, candidate: parseCollection(document) };
}

function writeCandidate({ rawText, candidate, root = path.resolve(__dirname, '..') }) {
  const rawDirectory = path.join(root, 'data/source/raw');
  fs.mkdirSync(rawDirectory, { recursive: true });
  fs.writeFileSync(
    path.join(rawDirectory, 'athkar-api-morning-evening.json'),
    rawText,
    'utf8'
  );
  fs.writeFileSync(
    path.join(root, 'data/source/candidates-athkar-api.json'),
    `${JSON.stringify({ ...candidate, retrievedAt: new Date().toISOString() }, null, 2)}\n`,
    'utf8'
  );
}

async function main() {
  const { rawText, candidate } = await fetchCollection();
  writeCandidate({ rawText, candidate });
  const needsReview = candidate.entries.filter((entry) => entry.reviewRequired).length;
  console.log(`Captured ${candidate.entries.length} Athkar API candidates.`);
  console.log(`${needsReview} entries require publication/reference review.`);
  console.log('Saved raw provider response and candidate data under data/source/.');
  console.log('No canonical data was changed and no entry was marked verified.');
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`Athkar API import failed: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = {
  API_ROOT,
  COLLECTION_URL,
  PROVIDER_URL,
  parseCollection,
  fetchCollection,
  writeCandidate,
  secureProviderUrl
};
