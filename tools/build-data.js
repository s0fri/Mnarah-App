
//#!/usr/bin/env node

// Builds application data and static API files.
// Release builds reject empty, unverified, or invalid source data.
// Development builds may skip verification using --dev.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { SECTIONS, validateEntry } = require('./lib');

const args = process.argv.slice(2);
const root = path.resolve(__dirname, '..');

const dev = args.includes('--dev');

function optionPath(name, fallback) {
  const indexes = [];

  args.forEach((arg, index) => {
    if (arg === name) indexes.push(index);
  });

  if (indexes.length > 1) {
    throw new Error(`Option ${name} may only be supplied once`);
  }

  if (indexes.length === 0) return fallback;

  const value = args[indexes[0] + 1];

  if (!value || value.startsWith('--')) {
    throw new Error(`Missing path after ${name}`);
  }

  return path.resolve(value);
}

// Validate command-line arguments.
for (let i = 0; i < args.length; i++) {
  if (['--src', '--out', '--api-out'].includes(args[i])) {
    if (!args[i + 1] || args[i + 1].startsWith('--')) {
      throw new Error(`Missing value after ${args[i]}`);
    }

    i++;
  } else if (args[i] !== '--dev') {
    throw new Error(`Unknown option: ${args[i]}`);
  }
}

const srcFile = optionPath(
  '--src',
  path.join(root, 'data/source/adhkar.json')
);

const outDir = optionPath(
  '--out',
  path.join(root, 'data')
);

const apiDir = optionPath(
  '--api-out',
  path.join(root, 'api/v1')
);

const TITLES = {
  morning: {
    ar: 'أذكار الصباح',
    en: 'Morning Adhkar',
    fr: 'Invocations du matin'
  },

  evening: {
    ar: 'أذكار المساء',
    en: 'Evening Adhkar',
    fr: 'Invocations du soir'
  },

  afterPrayer: {
    ar: 'أذكار بعد الصلاة',
    en: 'Adhkar after Prayer',
    fr: 'Invocations après la prière'
  }
};

const LANGUAGES = ['ar', 'en', 'fr'];

// Generate the static JSON API.
function buildApi(entries) {
  const manifest = {
    api: '1',
    generatedAt: new Date().toISOString(),
    languages: LANGUAGES,
    sections: {},
    attribution: []
  };

  const attribution = new Map();
  const all = crypto.createHash('sha256');

  for (const section of SECTIONS) {
    const list = entries
      .filter(entry => entry.section === section)
      .sort((a, b) => a.order - b.order);

    manifest.sections[section] = {
      count: list.length,
      title: TITLES[section],
      files: {}
    };

    for (const lang of LANGUAGES) {
      const body = {
        api: '1',
        lang,
        section,
        title: TITLES[section][lang],
        count: list.length,

        adhkar: list.map(entry => {
          const translation =
            lang === 'ar'
              ? null
              : entry.translations?.[lang] || null;

          if (translation) {
            const key = [
              lang,
              translation.translator,
              translation.source,
              translation.license
            ].join('|');

            attribution.set(key, {
              lang,
              translator: translation.translator,
              source: translation.source,
              license: translation.license
            });
          }

          return {
            id: entry.id,
            order: entry.order,
            category: entry.category,
            repeat: entry.repeat,

            arabic: {
              title: entry.ar.title || '',
              text: entry.ar.text
            },

            translation: translation
              ? {
                  text: translation.text,
                  title: translation.title || '',
                  translator: translation.translator,
                  source: translation.source,
                  license: translation.license
                }
              : null,

            reference: {
              ar: entry.reference?.ar || '',
              local:
                lang === 'ar'
                  ? ''
                  : entry.reference?.[lang] || ''
            },

            virtue: {
              ar: entry.virtue?.ar || '',
              local:
                lang === 'ar'
                  ? ''
                  : entry.virtue?.[lang] || ''
            },

            audio: entry.audio || null,
            sources: entry.sources,
            verification: {
              status: entry.verification?.status || 'unverified',
              by: entry.verification?.by || '',
              date: entry.verification?.date || '',
              hash: entry.verification?.hash || ''
            },
            verifiedBy: entry.verification?.by || null,
            verifiedOn: entry.verification?.date || null
          };
        })
      };

      const json = JSON.stringify(body, null, 2) + '\n';

      const sha = crypto
        .createHash('sha256')
        .update(json)
        .digest('hex');

      all.update(sha);

      fs.mkdirSync(path.join(apiDir, lang), {
        recursive: true
      });

      fs.writeFileSync(
        path.join(apiDir, lang, `${section}.json`),
        json
      );

      manifest.sections[section].files[lang] = {
        path: `${lang}/${section}.json`,
        sha256: sha
      };
    }
  }

  manifest.contentVersion = all.digest('hex').slice(0, 16);

  manifest.attribution = [...attribution.values()];

  fs.mkdirSync(apiDir, { recursive: true });

  fs.writeFileSync(
    path.join(apiDir, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n'
  );

  console.log(`API generated: ${apiDir}`);
  console.log(`Content version: ${manifest.contentVersion}`);
}

// Validate source data before generating any output.
function loadAndValidate() {
  if (!fs.existsSync(srcFile)) {
    throw new Error(`Source data file not found: ${srcFile}`);
  }

  let entries;

  try {
    entries = JSON.parse(
      fs.readFileSync(srcFile, 'utf8')
    );
  } catch (error) {
    throw new Error(
      `Invalid JSON in source data: ${error.message}`
    );
  }

  if (!Array.isArray(entries)) {
    throw new Error(
      'Source data must be a JSON array of entries.'
    );
  }

  if (entries.length === 0 && !dev) {
    throw new Error(
      'source data is empty; release builds require approved adhkar.'
    );
  }

  const errors = [];

  entries.forEach((entry, index) => {
    const validationErrors = validateEntry(entry, {
      requireVerified: !dev
    });

    validationErrors.forEach(error => {
      errors.push(`Entry ${index + 1}: ${error}`);
    });
  });

  // Check duplicate IDs.
  const ids = new Set();

  entries.forEach((entry, index) => {
    if (
      !entry ||
      typeof entry !== 'object' ||
      Array.isArray(entry) ||
      typeof entry.id !== 'string'
    ) {
      return;
    }

    if (ids.has(entry.id)) {
      errors.push(`${entry.id}: duplicate id`);
    }

    ids.add(entry.id);
  });

  if (errors.length > 0) {
    throw new Error(
      `BUILD FAILED (${errors.length} problem(s)):\n - ` +
      errors.slice(0, 40).join('\n - ') +
      (errors.length > 40
        ? `\n ... and ${errors.length - 40} more`
        : '')
    );
  }

  return entries;
}

// Generate application JSON files.
function buildApplicationData(entries) {
  fs.mkdirSync(outDir, { recursive: true });

  for (const section of SECTIONS) {
    const list = entries
      .filter(entry => entry.section === section)
      .sort((a, b) => a.order - b.order);

    const output = {
      title: TITLES[section].ar,
      titles: TITLES[section],

      athkar: list.map(entry => ({
        id: entry.id,
        title: entry.ar.title || '',
        text: entry.ar.text,

        reference: entry.reference?.ar || '',
        reward: entry.virtue?.ar || '',

        category: entry.category,
        repeatCount: entry.repeat,
        audio: entry.audio || null,

        translations: Object.fromEntries(
          Object.entries(entry.translations || {})
            .map(([language, translation]) => [
              language,
              {
                title: translation.title || '',
                text: translation.text,

                reference:
                  entry.reference?.[language] || '',

                virtue:
                  entry.virtue?.[language] || '',

                translator: translation.translator,
                source: translation.source,
                license: translation.license
              }
            ])
        )
      }))
    };

    fs.writeFileSync(
      path.join(outDir, `${section}.json`),
      JSON.stringify(output, null, 2) + '\n'
    );

    console.log(
      `${section}: ${list.length} entries` +
      (dev ? ' (DEV MODE)' : '')
    );
  }
}

function build() {
  console.log('Starting Mnarah data build...');
  console.log(`Mode: ${dev ? 'development' : 'production'}`);
  console.log(`Source: ${srcFile}`);

  // Crucial: validate everything before writing outputs.
  const entries = loadAndValidate();

  buildApplicationData(entries);
  buildApi(entries);

  console.log('Build completed successfully.');
}

try {
  build();
} catch (error) {
  console.error(`BUILD FAILED: ${error.message}`);
  process.exitCode = 1;
}
