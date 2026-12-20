#!/usr/bin/env node
// Compares the Arabic text of two source dumps and reports every difference.
// It never edits anything: a human decides which wording is correct.
//   node tools/compare.js a.json b.json > report.md
// Each file: JSON array of { section, ar: { text } } (the importers write this format).
const fs = require('fs');
const { stripDiacritics, normalizeSkeleton } = require('./lib');

const tokens = (s) => new Set(normalizeSkeleton(s).split(' ').filter(Boolean));
function dice(a, b) {
  const A = tokens(a), B = tokens(b);
  if (!A.size || !B.size) return 0;
  let inter = 0; A.forEach((t) => B.has(t) && inter++);
  return (2 * inter) / (A.size + B.size);
}

function compare(listA, listB, threshold = 0.6) {
  const used = new Set();
  const result = { identical: [], diacriticsOnly: [], wordingDiffers: [], onlyInA: [], onlyInB: [] };
  listA.forEach((a, i) => {
    let best = -1, bestScore = 0;
    listB.forEach((b, j) => {
      if (used.has(j) || (a.section && b.section && a.section !== b.section)) return;
      const score = dice(a.ar.text, b.ar.text);
      if (score > bestScore) { bestScore = score; best = j; }
    });
    if (best === -1 || bestScore < threshold) { result.onlyInA.push({ i, a }); return; }
    used.add(best);
    const b = listB[best];
    const rec = { i, j: best, a, b, score: bestScore };
    if (a.ar.text.trim() === b.ar.text.trim()) result.identical.push(rec);
    else if (normalizeSkeleton(a.ar.text) === normalizeSkeleton(b.ar.text)) result.diacriticsOnly.push(rec);
    else result.wordingDiffers.push(rec);
  });
  listB.forEach((b, j) => { if (!used.has(j)) result.onlyInB.push({ j, b }); });
  return result;
}

function report(r) {
  const out = [];
  out.push('# Source comparison\n');
  out.push(`- identical: ${r.identical.length}`);
  out.push(`- same words, different vowel marks: ${r.diacriticsOnly.length}  (REVIEW)`);
  out.push(`- different wording: ${r.wordingDiffers.length}  (REVIEW)`);
  out.push(`- only in source A: ${r.onlyInA.length}  (REVIEW)`);
  out.push(`- only in source B: ${r.onlyInB.length}  (REVIEW)\n`);
  const show = (title, list, f) => { if (!list.length) return; out.push(`## ${title}\n`); list.forEach((x) => out.push(f(x))); };
  show('Vowel-mark differences', r.diacriticsOnly, (x) => `### A#${x.i} vs B#${x.j}\nA: ${x.a.ar.text}\nB: ${x.b.ar.text}\n`);
  show('Wording differences', r.wordingDiffers, (x) => `### A#${x.i} vs B#${x.j} (similarity ${x.score.toFixed(2)})\nA: ${x.a.ar.text}\nB: ${x.b.ar.text}\n`);
  show('Only in A', r.onlyInA, (x) => `- A#${x.i}: ${x.a.ar.text}`);
  show('Only in B', r.onlyInB, (x) => `- B#${x.j}: ${x.b.ar.text}`);
  return out.join('\n');
}

module.exports = { compare, report, dice };
if (require.main === module) {
  const [fa, fb] = process.argv.slice(2);
  if (!fa || !fb) { console.error('usage: compare.js a.json b.json'); process.exit(2); }
  console.log(report(compare(JSON.parse(fs.readFileSync(fa, 'utf8')), JSON.parse(fs.readFileSync(fb, 'utf8')))));
}
