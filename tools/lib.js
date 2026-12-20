
// Shared helpers for the adhkar data pipeline. No dependencies.
const crypto = require('crypto');

const SECTIONS = ['morning', 'evening', 'afterPrayer'];
const LANGS = ['en', 'fr'];
const CATEGORIES = ['quran', 'prophetic', 'dhikr'];

const sha256 = (s) =>
  crypto.createHash('sha256').update(String(s), 'utf8').digest('hex');

// Remove Arabic diacritics (harakat), tatweel and Quranic marks
// so equivalent Arabic wording can be compared.
const stripDiacritics = (s) =>
  String(s || '').replace(
    /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,
    ''
  );

// Normalize Arabic text for comparison.
// This does not modify the original stored text.
const normalizeSkeleton = (s) =>
  stripDiacritics(s)
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\s+/g, ' ')
    .trim();

// Hash every field that is displayed or used to explain religious content.
// Any later content or attribution change invalidates verification.
function contentHash(entry) {
  const translations = Object.fromEntries(
    LANGS.map((lang) => [lang, entry.translations?.[lang] || null])
  );
  const approvedContent = {
    id: entry.id || '',
    section: entry.section || '',
    order: entry.order || 0,
    category: entry.category || '',
    repeat: entry.repeat || 0,
    ar: entry.ar || {},
    translations,
    reference: entry.reference || {},
    virtue: entry.virtue || {},
    sources: entry.sources || [],
    audio: entry.audio || null
  };
  return sha256(JSON.stringify(approvedContent));
}

function validateEntry(entry, { requireVerified = false } = {}) {
  const errors = [];

  if (
    !entry ||
    typeof entry !== 'object' ||
    Array.isArray(entry)
  ) {
    return ['(invalid entry): expected a JSON object'];
  }

  const where =
    typeof entry.id === 'string' && entry.id
      ? entry.id
      : '(no id)';

  // ID validation
  if (!entry.id || !/^[a-z]+-\d{3}$/i.test(entry.id)) {
    errors.push(`${where}: id must look like morning-001`);
  }

  // Section validation
  if (!SECTIONS.includes(entry.section)) {
    errors.push(`${where}: bad section "${entry.section}"`);
  }

  // Category validation
  if (!CATEGORIES.includes(entry.category)) {
    errors.push(`${where}: bad category "${entry.category}"`);
  }

  // Repeat count validation
  if (!Number.isInteger(entry.repeat) || entry.repeat < 1) {
    errors.push(`${where}: repeat must be an integer >= 1`);
  }

  // Arabic text validation
  if (
    !entry.ar ||
    typeof entry.ar !== 'object' ||
    typeof entry.ar.text !== 'string' ||
    !entry.ar.text.trim()
  ) {
    errors.push(`${where}: missing or invalid Arabic text`);
  }

  // Source validation
  if (
    !Array.isArray(entry.sources) ||
    !entry.sources.length ||
    entry.sources.some(
      (source) =>
        !source ||
        typeof source !== 'object' ||
        Array.isArray(source)
    )
  ) {
    errors.push(`${where}: needs at least one valid source object`);
  }

  // Translations validation
  if (
    entry.translations != null &&
    (
      typeof entry.translations !== 'object' ||
      Array.isArray(entry.translations)
    )
  ) {
    errors.push(`${where}: translations must be an object`);
  }

  for (const lang of LANGS) {
    const translation = entry.translations?.[lang];

    if (translation) {
      if (
        typeof translation !== 'object' ||
        Array.isArray(translation)
      ) {
        errors.push(`${where}: ${lang} translation must be an object`);
        continue;
      }

      if (entry.audio != null) {
        const audio = entry.audio;
        let audioUrl;
        try {
          audioUrl = new URL(audio.url);
        } catch {
          audioUrl = null;
        }
        if (
          !audio ||
          typeof audio !== 'object' ||
          Array.isArray(audio) ||
          !audioUrl ||
          audioUrl.protocol !== 'https:' ||
          audioUrl.username ||
          audioUrl.password ||
          typeof audio.source !== 'string' ||
          !audio.source.trim() ||
          typeof audio.license !== 'string' ||
          !audio.license.trim() ||
          (audio.reciter != null && typeof audio.reciter !== 'string') ||
          (audio.duration != null && (!Number.isFinite(audio.duration) || audio.duration < 0)) ||
          typeof audio.playbackAllowed !== 'boolean' ||
          typeof audio.redistributionAllowed !== 'boolean'
        ) {
          errors.push(`${where}: invalid audio metadata or insecure audio URL`);
        }
      }

      if (
        typeof translation.text !== 'string' ||
        !translation.text.trim()
      ) {
        errors.push(`${where}: ${lang} translation has no text`);
      }

      if (!translation.translator || !translation.source) {
        errors.push(
          `${where}: ${lang} translation needs translator + source`
        );
      }

      if (!translation.license) {
        errors.push(
          `${where}: ${lang} translation needs a license note`
        );
      }
    }
  }

  // Release verification
  if (requireVerified) {
    const verification = entry.verification;

    if (
      !verification ||
      verification.status !== 'verified' ||
      !verification.by
    ) {
      errors.push(`${where}: not verified`);
    } else if (verification.hash !== contentHash(entry)) {
      errors.push(
        `${where}: text changed after verification (hash mismatch)`
      );
    }
  }

  return errors;
}

module.exports = {
  SECTIONS,
  LANGS,
  CATEGORIES,
  sha256,
  stripDiacritics,
  normalizeSkeleton,
  contentHash,
  validateEntry
};
