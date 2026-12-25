#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sourceAudio = path.join(root, 'native-assets/adhan_short.wav');
const sourceIcon = path.join(root, 'native-assets/ic_stat_icon.png');
const permissions = [
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.ACCESS_COARSE_LOCATION'
];

function copyRequired(source, destination) {
  if (!fs.existsSync(source)) {
    throw new Error(`Required native asset is missing: ${path.relative(root, source)}`);
  }
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
}

function ensureAndroidPermissions(manifestPath) {
  if (!fs.existsSync(manifestPath)) {
    console.warn('Android manifest not found; run `npx cap add android` first.');
    return;
  }
  let xml = fs.readFileSync(manifestPath, 'utf8');
  const missing = permissions.filter((permission) =>
    !new RegExp(`<uses-permission\\s+android:name=["']${permission}["']`).test(xml)
  );
  if (!missing.length) return;

  const manifestTag = xml.match(/<manifest\b[^>]*>/);
  if (!manifestTag) throw new Error('Could not find the opening manifest tag in AndroidManifest.xml.');
  const declarations = missing.map((permission) =>
    `    <uses-permission android:name="${permission}" />`
  ).join('\n');
  xml = xml.replace(manifestTag[0], `${manifestTag[0]}\n${declarations}`);
  fs.writeFileSync(manifestPath, xml, 'utf8');
}

function main() {
  const androidRoot = path.join(root, 'android');
  const iosRoot = path.join(root, 'ios');
  let changed = false;

  if (fs.existsSync(androidRoot)) {
    copyRequired(sourceAudio, path.join(androidRoot, 'app/src/main/res/raw/adhan_short.wav'));
    copyRequired(sourceIcon, path.join(androidRoot, 'app/src/main/res/drawable/ic_stat_icon.png'));
    ensureAndroidPermissions(path.join(androidRoot, 'app/src/main/AndroidManifest.xml'));
    console.log('Android notification audio, icon, and permissions synchronized.');
    changed = true;
  }

  if (fs.existsSync(iosRoot)) {
    const iosResources = path.join(iosRoot, 'App/App/Resources');
    copyRequired(sourceAudio, path.join(iosResources, 'adhan_short.wav'));
    console.log('iOS Adhan audio copied. Add it to the App target in Xcode (Build Phases → Copy Bundle Resources).');
    changed = true;
  }

  if (!changed) {
    console.log('No native platform folders found. Run `npm run cap:add:android` or `npm run cap:add:ios` first.');
  }
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`Native asset sync failed: ${error.message}`);
    process.exitCode = 1;
  }
}

module.exports = { ensureAndroidPermissions, copyRequired };
