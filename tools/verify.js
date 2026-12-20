//#!/usr/bin/env node

// Marks entries as reviewed. Only the person who actually checked the text
// should run this command. Approval is invalidated when approved text changes.
//
// Examples:
//   node tools/verify.js --by "Reviewer Name" --ids morning-001,morning-002
//   node tools/verify.js --by "Reviewer Name" --section morning
//   node tools/verify.js --by "Reviewer Name" --ids morning-001 --src ./data/source/adhkar.json

const fs = require('fs');
const path = require('path');
const { SECTIONS, contentHash } = require('./lib');

function argument(name) {
  const index = process.argv.indexOf(name);

  if (index === -1) return null;

  const value = process.argv[index + 1];

  if (!value || value.startsWith('--')) {
    throw new Error(`Missing value after ${name}`);
  }

  return value;
}

function main() {
  const by = argument('--by');
  const idsArg = argument('--ids');
  const section = argument('--section');
  const source =
    argument('--src') ||
    path.join(__dirname, '../data/source/adhkar.json');

  if (!by || (!idsArg && !section) || (idsArg && section)) {
    throw new Error(
      'Usage: node tools/verify.js --by "Name" (--ids id1,id2 | --section morning) [--src file]'
    );
  }

  if (section && !SECTIONS.includes(section)) {
    throw new Error(
      `Unknown section "${section}". Expected one of: ${SECTIONS.join(', ')}`
    );
  }

  const file = path.resolve(source);

  if (!fs.existsSync(file)) {
    throw new Error(`Source data file not found: ${file}`);
  }

  let entries;

  try {
    entries = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`Invalid JSON in source data: ${error.message}`);
  }

  if (!Array.isArray(entries)) {
    throw new Error('Source data must be a JSON array.');
  }

  const wanted = idsArg
    ? new Set(idsArg.split(',').map((id) => id.trim()).filter(Boolean))
    : null;

  if (wanted && (!wanted.size || [...wanted].some((id) => !id))) {
    throw new Error('--ids must contain at least one comma-separated ID.');
  }

  const matches = entries.filter(
    (entry) =>
      entry &&
      typeof entry === 'object' &&
      (wanted ? wanted.has(entry.id) : entry.section === section)
  );

  if (wanted) {
    const found = new Set(matches.map((entry) => entry.id));
    const missing = [...wanted].filter((id) => !found.has(id));

    if (missing.length) {
      throw new Error(
        `Unknown ID(s): ${missing.join(', ')}. Nothing was verified or changed.`
      );
    }
  }

  if (!matches.length) {
    throw new Error('No entries matched. Nothing was verified or changed.');
  }

  const today = new Date().toISOString().slice(0, 10);

  for (const entry of matches) {
    entry.verification = {
      status: 'verified',
      by,
      date: today,
      hash: contentHash(entry),
    };
  }

  const temp = `${file}.tmp`;

  fs.writeFileSync(
    temp,
    `${JSON.stringify(entries, null, 2)}\n`,
    'utf8'
  );

  fs.renameSync(temp, file);

  console.log(
    `Verified ${matches.length} entr${matches.length === 1 ? 'y' : 'ies'} as "${by}".`
  );
}

try {
  main();
} catch (error) {
  console.error(`VERIFY FAILED: ${error.message}`);
  process.exitCode = 1;
}
