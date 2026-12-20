#!/usr/bin/env node
// Downloads morning / evening / after-prayer adhkar from the islamic.app API
// (https://docs.islamic.app/api-reference/dhikr) and saves:
//   data/source/raw/islamic-app-<section>.json   exact API response (never edited)
//   data/source/candidates-islamic-app.json      normalized, in compare.js format
// It does NOT write data/source/adhkar.json and does NOT mark anything verified.
//
// FIRST RUN: field names below are a best guess. If it prints "unmapped fields",
// send me that output (or the raw file) and I will fix the mapping.
const fs = require('fs');
const path = require('path');
const BASE = 'https://api.islamic.app/v1/dhikr';
const MAP = { morning: 'morning', evening: 'evening', 'after-prayer': 'afterPrayer' };
const pick = (o, keys) => { for (const k of keys) if (o && o[k] != null && o[k] !== '') return o[k]; return ''; };

(async () => {
  const raw = path.join(__dirname, '../data/source/raw');
  fs.mkdirSync(raw, { recursive: true });
  const candidates = [];
  const seenKeys = new Set();
  for (const [shortcut, section] of Object.entries(MAP)) {
    const res = await fetch(`${BASE}/${shortcut}`);
    if (!res.ok) throw new Error(`${shortcut}: HTTP ${res.status}`);
    const json = await res.json();
    fs.writeFileSync(path.join(raw, `islamic-app-${shortcut}.json`), JSON.stringify(json, null, 2));
    const duas = json?.data?.duas || [];
    duas.forEach((d, i) => {
      Object.keys(d).forEach((k) => seenKeys.add(k));
      candidates.push({
        section, order: i + 1,
        ar: { text: String(pick(d, ['arabic', 'arabic_text', 'text_ar', 'ar', 'text'])) },
        en: String(pick(d, ['translation', 'english', 'text_en', 'en'])),
        repeat: Number(pick(d, ['repeat', 'repeats', 'count', 'times'])) || 1,
        reference: String(pick(d, ['reference', 'source', 'ref'])),
        sourceNumber: String(pick(d, ['number', 'id'])),
        source: { name: 'islamic.app', url: `${BASE}/${shortcut}`, fetchedAt: new Date().toISOString() },
      });
    });
    console.log(`${shortcut}: ${duas.length} entries`);
  }
  fs.writeFileSync(path.join(__dirname, '../data/source/candidates-islamic-app.json'), JSON.stringify(candidates, null, 2));
  const empty = candidates.filter((c) => !c.ar.text).length;
  console.log('fields seen in API:', [...seenKeys].join(', '));
  if (empty) console.warn(`WARNING: ${empty} entries have no Arabic text: unmapped fields, see list above.`);
})().catch((e) => { console.error('import failed:', e.message); process.exit(1); });
