/**
 * Loads, validates, and adapts API content to the legacy card/search model.
 * Only validated, non-empty snapshots are persisted for offline use.
 */
const MnarahAdhkarService = (() => {
  const LANGUAGES = ['ar', 'en', 'fr'];
  const SECTIONS = ['morning', 'evening', 'afterPrayer'];
  const CATEGORIES = ['quran', 'prophetic', 'dhikr'];
  const CACHE_PREFIX = 'adhkarContent:';

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function languageOrDefault(language) {
    return LANGUAGES.includes(language) ? language : 'ar';
  }

  function validateManifest(manifest) {
    if (!isObject(manifest) || manifest.api !== '1' ||
        typeof manifest.contentVersion !== 'string' || !manifest.contentVersion ||
        !Array.isArray(manifest.languages) || !isObject(manifest.sections)) {
      throw new Error('Invalid Adhkar API manifest.');
    }

    for (const language of LANGUAGES) {
      if (!manifest.languages.includes(language)) {
        throw new Error(`API manifest does not support ${language}.`);
      }
    }

    for (const section of SECTIONS) {
      const metadata = manifest.sections[section];
      if (!isObject(metadata) || !Number.isInteger(metadata.count) || metadata.count < 0 ||
          !isObject(metadata.files)) {
        throw new Error(`Invalid ${section} metadata in API manifest.`);
      }
      for (const language of LANGUAGES) {
        const file = metadata.files[language];
        if (!isObject(file) || file.path !== `${language}/${section}.json` ||
            typeof file.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(file.sha256)) {
          throw new Error(`Invalid ${language}/${section} API file metadata.`);
        }
      }
    }
  }

  function validateEntry(entry) {
    if (!isObject(entry) || typeof entry.id !== 'string' || !entry.id ||
        !Number.isInteger(entry.order) || entry.order < 1 ||
        !CATEGORIES.includes(entry.category) ||
        !Number.isInteger(entry.repeat) || entry.repeat < 1 ||
        !isObject(entry.arabic) ||
        (entry.arabic.title != null && typeof entry.arabic.title !== 'string') ||
        typeof entry.arabic.text !== 'string' ||
        !entry.arabic.text.trim() ||
        !isObject(entry.verification) || entry.verification.status !== 'verified' ||
        typeof entry.verification.by !== 'string' || !entry.verification.by.trim() ||
        typeof entry.verification.date !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(entry.verification.date) ||
        typeof entry.verification.hash !== 'string' ||
        !/^[a-f0-9]{64}$/i.test(entry.verification.hash) ||
        !Array.isArray(entry.sources) || entry.sources.length === 0 ||
        entry.sources.some((source) => !isObject(source) ||
          typeof source.name !== 'string' || !source.name.trim())) {
      return false;
    }

    for (const key of ['reference', 'virtue']) {
      const value = entry[key];
      if (!isObject(value) || typeof value.ar !== 'string' || typeof value.local !== 'string') {
        return false;
      }
    }

    if (entry.translation !== null &&
        (!isObject(entry.translation) ||
          typeof entry.translation.text !== 'string' || !entry.translation.text.trim() ||
          typeof entry.translation.translator !== 'string' || !entry.translation.translator.trim() ||
          typeof entry.translation.source !== 'string' || !entry.translation.source.trim() ||
          typeof entry.translation.license !== 'string' || !entry.translation.license.trim())) {
      return false;
    }
    if (entry.audio != null && !validateAudio(entry.audio)) return false;
    return true;
  }

  function validateAudio(audio) {
    if (!isObject(audio) ||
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

  function validateNormalizedEntry(entry) {
    if (!isObject(entry) || typeof entry.id !== 'string' ||
        typeof entry.title !== 'string' || typeof entry.text !== 'string' ||
        !entry.text.trim() || !CATEGORIES.includes(entry.category) ||
        !Number.isInteger(entry.repeatCount) || entry.repeatCount < 1 ||
        typeof entry.reference !== 'string' || typeof entry.reward !== 'string' ||
        !isObject(entry.verification) || entry.verification.status !== 'verified' ||
        typeof entry.verification.by !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(entry.verification.date) ||
        !/^[a-f0-9]{64}$/i.test(entry.verification.hash) ||
        !Array.isArray(entry.sources) || !entry.sources.length ||
        entry.sources.some((source) => !isObject(source) ||
          typeof source.name !== 'string' || !source.name.trim()) ||
        !isObject(entry.translations)) return false;

    if (entry.audio != null && !validateAudio(entry.audio)) return false;
    return Object.entries(entry.translations).every(([language, translation]) =>
      LANGUAGES.includes(language) && isObject(translation) &&
      typeof translation.text === 'string' && !!translation.text.trim() &&
      typeof translation.translator === 'string' && !!translation.translator.trim() &&
      typeof translation.source === 'string' && !!translation.source.trim() &&
      typeof translation.license === 'string' && !!translation.license.trim());
  }

  function normalizeEntry(entry, language) {
    const translation = entry.translation;
    const translations = {};
    if (language !== 'ar' && translation) {
      translations[language] = {
        title: translation.title || '',
        text: translation.text,
        translator: translation.translator,
        source: translation.source,
        license: translation.license
      };
    }

    return {
      id: entry.id,
      title: entry.arabic.title || '',
      text: entry.arabic.text,
      reference: entry.reference.local || entry.reference.ar || '',
      reward: entry.virtue.local || entry.virtue.ar || '',
      category: entry.category,
      repeatCount: entry.repeat,
      translations,
      audio: entry.audio || null,
      sources: entry.sources,
      verification: entry.verification
    };
  }

  function validateSection(document, language, section, expectedCount) {
    if (!isObject(document) || document.api !== '1' ||
        document.lang !== language || document.section !== section ||
        typeof document.title !== 'string' ||
        !Number.isInteger(document.count) || document.count < 0 ||
        document.count !== expectedCount ||
        !Array.isArray(document.adhkar) || document.adhkar.length !== document.count ||
        document.adhkar.some((entry) => !validateEntry(entry))) {
      throw new Error(`Invalid ${language}/${section} API response.`);
    }
    const ids = new Set();
    const orders = new Set();
    for (const entry of document.adhkar) {
      if (ids.has(entry.id) || orders.has(entry.order)) {
        throw new Error(`Duplicate id or order in ${language}/${section} API response.`);
      }
      ids.add(entry.id);
      orders.add(entry.order);
    }
    return {
      title: document.title,
      titles: { [language]: document.title },
      athkar: document.adhkar.map((entry) => normalizeEntry(entry, language))
    };
  }

  function readCache(language) {
    const cached = MnarahStorage.get(CACHE_PREFIX + language, null);
    if (!isObject(cached) || cached.lang !== language ||
        typeof cached.contentVersion !== 'string' || !cached.contentVersion ||
        !isObject(cached.sections)) return null;

    for (const section of SECTIONS) {
      const value = cached.sections[section];
      if (!isObject(value) || !Array.isArray(value.athkar) ||
          value.athkar.some((entry) => !validateNormalizedEntry(entry))) return null;
    }
    return cached;
  }

  function entryCount(sections) {
    return SECTIONS.reduce((total, section) => total + sections[section].athkar.length, 0);
  }

  async function load(language) {
    const lang = languageOrDefault(language);
    const cached = readCache(lang);

    try {
      const manifest = await MnarahApiClient.getJson('./api/v1/manifest.json');
      validateManifest(manifest);

      const pairs = await Promise.all(SECTIONS.map(async (section) => {
        const metadata = manifest.sections[section];
        const file = metadata.files[lang];
        const path = `./api/v1/${file.path}`;
        const response = await MnarahApiClient.getJson(path, file.sha256);
        return [section, validateSection(response, lang, section, metadata.count)];
      }));

      const sections = Object.fromEntries(pairs);
      const content = {
        lang,
        contentVersion: manifest.contentVersion,
        savedAt: new Date().toISOString(),
        sections
      };

      if (entryCount(sections) === 0 && cached && entryCount(cached.sections) > 0) {
        return cached;
      }
      if (entryCount(sections) > 0) {
        if (!MnarahStorage.set(CACHE_PREFIX + lang, content)) {
          console.warn(`Unable to persist the ${lang} Adhkar cache; offline access may be limited.`);
        }
      }
      return content;
    } catch (error) {
      if (cached) return cached;
      throw error;
    }
  }

  return {
    load,
    languageOrDefault,
    validateManifest,
    validateSection,
    validateEntry,
    validateAudio,
    validateNormalizedEntry,
    normalizeEntry
  };
})();

if (typeof module !== 'undefined') module.exports = MnarahAdhkarService;
