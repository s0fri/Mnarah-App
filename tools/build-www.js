#!/usr/bin/env node
// Copies the web app into ./www for Capacitor (iOS / Android). Excludes dev-only files.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'www');
const SKIP = new Set(['node_modules', 'tools', 'tests', 'docs', 'native-assets', 'www', 'android', 'ios', 'api', '.git',
  'package.json', 'package-lock.json', 'firebase.json', 'firestore.rules', 'capacitor.config.json', 'README.md']);
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const name of fs.readdirSync(root)) {
  if (SKIP.has(name) || name.startsWith('.') || name.endsWith('.zip')) continue;
  fs.cpSync(path.join(root, name), path.join(out, name), {
    recursive: true,
    filter: (src) => !path.relative(root, src).startsWith(path.join('data', 'source')),
  });
}
console.log('www/ ready');
