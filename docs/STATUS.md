
# Mnarah | منارة — Project Status

> **Current status:** Development and verification stage.
>
> Automated tests: **57 passing, 0 failing** in the latest run. ESLint and `npm audit` are configured as project checks; run them after installing dependencies on Node.js 24+.
>
> Passing tests do not mean the application is fully production-ready.

---

## 1. Completed and Tested Work

### Phase 1 — Core Stability and Security

- Fixed the data-loss issue in authentication handling.
- Removed duplicate Adhan scheduling.
- Removed hotlinked audio dependencies.
- Prevented unreliable fake-time Adhan behavior.
- Added and tested service worker functionality.
- Improved security headers and Content Security Policy.
- Added Firestore security rules with per-user access, schema checks, and bounded backup maps.
- Added safe local-storage handling and bounded synchronized statistics history.
- Added request timeouts and fail-closed content/audio URL validation.
- Added ESLint flat configuration and a high-severity npm audit check.
- Upgraded the native toolchain to maintained Capacitor 9 packages and Firebase JS SDK 13.5.1.

### Phase 2 — Internationalization

Supported languages:

- Arabic (العربية)
- English
- French (Français)

Implemented:

- Full interface translations.
- RTL/LTR layout mirroring.
- Initial language selection based on device language.
- Language switching from the login screen and Settings.
- Automated translation-key consistency checks.

The test suite checks that required translation keys exist across all three languages.

### Phase 3 — Prayer Times and Adhan

Implemented:

- On-device prayer-time calculations.
- Algeria calculation method using 18° / 17°.
- Automatic calculation-method selection based on country.
- Manual city selection for users who do not want to share GPS.
- Manual prayer-time adjustments through `prayerAdjust`.
- Five daily prayer times, including high-latitude handling.
- Native scheduled notification integration through `js/native.js`.

Validation:

- Prayer times were compared against an independent astronomy library.
- Maximum observed difference: 1.6 minutes across three cities and three seasons.

Privacy design:

- No third-party prayer-time API is required.
- Coordinates are not intentionally transmitted to a server.

**Remaining validation:** Compare several days of calculated prayer times with official or local mosque timetables in Algeria.

### Phase 4 — Backend and API

Implemented:

- Static, versioned JSON API.
- API generation through `npm run build:data`.
- Generated API output under `api/v1/`.
- Same-origin API validation, checksums, offline snapshots and service-worker
  caching.
- Hisn al-Muslim candidate importer for chapters 27 and 25, retaining unverified provenance.
- Athkar API candidate importer for the combined morning/evening collection, preserving raw payloads, publication status, references, translations, and recording metadata without changing canonical reviewed data.
- Native audio controls and per-recording offline caching gated on explicit
  playback, redistribution and persistent-storage permission.
- Optional Google sign-in.
- Optional Firestore synchronization.
- Synchronization limited to favorites and statistics.
- Merge behavior designed to avoid losing existing data.

The static API does not require a continuously running application server.

### Phase 5 — Interface and Visual Design

Implemented:

- Locally bundled fonts.
- Offline font availability.
- RTL/LTR layout support.
- Kufic and Naskh typography in mosque display mode.
- Consistent interface styling.

No Google Fonts runtime requests are required.

### Phase 6 — Mosque Display and Native Integration

Implemented:

- Dedicated mosque display page: `display.html`.
- Mosque display documentation: `MOSQUE.md`.
- Capacitor 9 wrapper configuration and Local Notifications plugin registration.
- Native Google authentication through the Capacitor Firebase Authentication plugin, bridged into the Firebase JavaScript session for optional Firestore sync.
- Native asset synchronization for Android permissions, notification icon, and Adhan clip.
- Standard and maskable 512px PWA icons.
- Native integration documentation: `docs/NATIVE.md`.

**Important:** Native functionality still requires real-device validation.

### Phase 7 — Privacy and Store Preparation

Documentation prepared:

- `PRIVACY.md`
- `STORE.md`

These documents provide the basis for privacy review and application-store preparation.

---

## 2. Remaining Work — Human Action Required

The following tasks cannot be considered complete until the required human review, configuration, or device testing has actually happened.

| Task | Required action |
|---|---|
| Verified adhkar | Import content, compare independent sources, and obtain qualified review. |
| English and French translations | Confirm translator, source, and license information for every translation. |
| Hisn al-Muslim content | Establish text redistribution rights before importing; the French endpoint and sufficient citation/translator metadata are unavailable. |
| Athkar API content | Current morning/evening collection records are draft and have empty references/translations; verify each record and preserve combined time-of-day variants before publication. |
| Adhkar recordings | Confirm HTTPS availability, reciter attribution, license, duration and playback/redistribution rights before enabling recordings. |
| Religious content approval | Have a qualified reviewer verify Arabic wording, references, and translations. |
| Native application builds | Build Android and iOS applications using the required development environments. |
| Native Google authentication | Add platform Firebase config files, SHA fingerprints, and validate Google sign-in on real devices. |
| Real-device Adhan testing | Test notifications with the application closed and under different device states. |
| Developer accounts | Set up Google Play and Apple Developer accounts, complete identity checks, and signing. |
| Store screenshots | Prepare screenshots and required promotional assets. |
| Firebase configuration | Restrict API keys, enable App Check, configure authorized domains, and deploy security rules. |
| Adhan audio rights | Confirm permission to use `adhan.mp3` and its derived 28-second clip. |
| Interface language review | Ask native English and French speakers to review interface wording. |
| Algerian timetable validation | Compare calculated times against official or local mosque schedules. |
| Hijri date validation | Account for differences between Umm al-Qura and local Algerian moon sightings. |

---

## 3. Religious Data Integrity

The source data files are intentionally empty until authentic content is imported and reviewed. Both Hisn al-Muslim and Athkar API importers capture unverified candidates and refuse to overwrite the canonical source. The mosque display now reads the same verified versioned API and offline snapshot as the main app.

Required workflow:

1. Run the project's import process using `npm run import`.
2. Compare the imported adhkar against two independent sources.
3. Verify the Arabic wording and references.
4. Obtain qualified human approval.
5. Record translation sources, translators, and licenses.
6. Mark approved entries as verified.
7. Run the production data build.

Production command:

```bash
npm run build:data
```

Development command:

```bash
npm run build:data:dev
```

The development build does not replace human verification.

**No religious text should be presented as verified merely because it was generated or reviewed by AI.**

The Qur'an verse and reference shown on the login screen must also undergo human verification.

---

## 4. Native Application Validation

The Capacitor integration has been prepared, but configuration alone does not prove that native notifications work correctly.

Required tests:

- Android installation and launch.
- iOS installation and launch.
- Notification permissions.
- Adhan scheduling.
- Application closed.
- Device restart.
- Time-zone changes.
- Manual prayer-time adjustments.
- Notification cancellation and rescheduling.
- Battery optimization and background restrictions.

Native builds require Node.js 24+, Android Studio 2026.1.4+ and Xcode 27+ on macOS.

---

## 5. Prayer-Time Validation

Prayer-time calculations should be checked against reliable local timetables.

For Algeria:

- Verify several consecutive days.
- Compare multiple cities.
- Check seasonal differences.
- Confirm the selected calculation method.
- Check local mosque adjustments.

Adjustment mechanisms:

```text
prayerAdjust
?adjust=
```

The exact adjustment behavior should be checked against the implementation before release.

Hijri date:

- Current display uses Umm al-Qura.
- Algerian moon-sighting announcements may differ by one day.
- The `?hijri=-1` option provides a manual adjustment.

---

## 6. Honest Technical Limitations

### Maintenance

No application can be guaranteed to require no future maintenance.

Apple, Google, browsers, operating systems, and security requirements change over time.

Mnarah minimizes maintenance through:

- Static hosting.
- Bundled fonts and libraries.
- No required third-party runtime APIs.
- Automated regression tests.
- Offline-first architecture.

### Browser Adhan

Browser autoplay restrictions can prevent audio playback.

Reliable Adhan delivery while the application is closed requires native notification testing and platform-specific configuration.

### Native Support

The existence of `js/native.js` does not prove that all native behavior works on physical devices.

### Privacy

The intended design minimizes data collection and avoids sending prayer coordinates to a server.

Firebase authentication and synchronization still require a complete privacy and security review.

### Advertising

The application currently states that it contains no advertisements.

If advertising is introduced, update all relevant materials together:

- Application interface.
- Privacy policy.
- Store descriptions.
- Store privacy declarations.

See `STORE.md` and `PRIVACY.md`.

---

## 7. Release Checklist

Before public release, verify each item:

- [ ] All automated tests pass.
- [ ] Religious content is independently reviewed.
- [ ] Translation sources and licenses are documented.
- [ ] Production data build succeeds.
- [ ] Prayer times are validated against local timetables.
- [ ] Adhan notifications work on physical Android devices.
- [ ] Adhan notifications work on physical iOS devices.
- [ ] Offline functionality is tested.
- [ ] Firebase security configuration is reviewed.
- [ ] Privacy policy matches actual application behavior.
- [ ] Audio usage rights are confirmed.
- [ ] Icons and screenshots are ready.
- [ ] Store requirements are satisfied.
- [ ] Final release build is reviewed.

---

## 8. Current Development Commands

```bash
# Run all automated tests
npm test

# Development data build
npm run build:data:dev

# Verified production data build
npm run build:data

# Run locally
npx serve .

# Deploy
npm run deploy
```

---

## Final Status

Mnarah has a tested development foundation across its core application, prayer-time calculations, localization, data pipeline, API generation, and security checks.

However, it is **not yet confirmed production-ready**.

The most important remaining milestones are:

1. Authentic and independently verified religious content.
2. Qualified translation review.
3. Physical-device testing of native Adhan notifications.
4. Final privacy, security, and store compliance checks.

**The goal is not simply to make Mnarah work. It is to make it reliable, trustworthy, and maintainable.**
