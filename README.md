
# Mnarah | منارة

**A complete digital companion for daily adhkar, prayer times, and mosque displays.**

Mnarah provides morning and evening adhkar, after-prayer remembrance, offline prayer-time calculations, Adhan notifications, and a dedicated mosque display mode.

The canonical adhkar source is currently empty pending source-rights checks and
qualified review; the app displays an explicit unavailable state rather than
unreviewed placeholder text.

Available as a Web App / PWA, with Capacitor support for iOS and Android.

## Features

- Morning and evening adhkar.
- After-prayer adhkar.
- Arabic, English, and French interfaces.
- Adhkar audio playback controls; offline downloads require explicit
  redistribution permission.
- Offline prayer-time calculations.
- Adhan notifications and prayer scheduling.
- Dedicated mosque display mode.
- Local data storage and progress tracking.
- Progressive Web App support.
- Capacitor integration for iOS and Android.

## Requirements

- Node.js 24 or later (required by the current Capacitor 9 toolchain).
- npm.
- Firebase CLI for deployment.
- Capacitor tooling for native application builds.

## Getting Started

Clone the repository and install dependencies:

```bash
npm install
```

Run the application locally:

```bash
npm run dev
```

Open the application using the local URL provided by the server.

- `index.html` — Main application.
- `display.html` — Mosque display mode.

## Development Commands

### Quality Checks

```bash
npm run lint
npm test
npm run audit
npm run check
```

ESLint checks application, tooling, and tests; Node’s test runner executes the automated regression suite; `npm audit` checks the installed dependency tree for high-severity advisories.

### Import Athkar API candidates

```bash
npm run import:athkar-api
```

Captures the Athkar API morning/evening collection into `data/source/raw/` and `data/source/candidates-athkar-api.json`. It does not modify the canonical reviewed source, split the combined collection into guessed morning/evening lists, or mark any entry as verified. Review each entry’s publication status, references, translations, audio metadata, and exact text before adopting it.

### Development Data Build

```bash
npm run build:data:dev
```

Builds application data without requiring verification.

Useful during development. Empty source data is permitted.

### Production Data Build

```bash
npm run build:data
```

Builds release-ready application data.

The release build:
- Rejects unverified entries.
- Rejects content or attribution modified after verification.
- Validates source and translation metadata.
- Generates application data under `data/`.
- Generates versioned API files under `api/v1/`.

**Never use the development build as a substitute for production verification.**
The app loads the same-origin API through a validating client and retains the
last valid non-empty content snapshot per language for offline use. Provider
evaluation, schemas, attribution and the human-review workflow are documented
in [`docs/API.md`](docs/API.md).

Hisn al-Muslim is supported as a candidate-import source only. Its text,
translation and recording rights must be verified before content can be
published; see the provider-specific limits and import instructions in
[`docs/API.md`](docs/API.md).

### Native Applications (Capacitor 9)

After installing dependencies on Node.js 24 and configuring Firebase native files, create a platform project:

```bash
npm run cap:add:android
npm run cap:add:ios
```

Run only the command for the platform you are creating. iOS builds require macOS and Xcode. During development use `npm run cap:sync:dev`; the production `npm run cap:sync` intentionally refuses to build until the adhkar source is reviewed and approved. See [`docs/NATIVE.md`](docs/NATIVE.md) for Google sign-in, native permissions, audio assets, and device testing.

### Deployment

```bash
npm run deploy
```

Runs the configured deployment workflow, including tests, data generation, and Firebase deployment.

Ensure Firebase is configured and authenticated before deployment.

## Data Verification

Mnarah uses a verification process to protect the integrity of its religious content.

Only content that has been genuinely reviewed should be marked as verified.

Example:

```bash
node tools/verify.js --by "Reviewer Name" --ids morning-001,morning-002
```

Or verify an entire section:

```bash
node tools/verify.js --by "Reviewer Name" --section morning
```

Verification records include:
- Reviewer identity.
- Verification date.
- Content hash.

Changing approved text invalidates its verification hash. Modified content must be reviewed again.

## Project Documentation

Start with the project status document:

| Document | Purpose |
|---|---|
| `docs/STATUS.md` | Current project status, completed work, and remaining tasks |
| `MOSQUE.md` | Mosque display mode documentation |
| `docs/API.md` | API structure and usage |
| `docs/NATIVE.md` | Capacitor and native application setup |
| `docs/PRIVACY.md` | Privacy and data handling |
| `docs/STORE.md` | App store preparation and release requirements |

## Project Principles

Mnarah is developed around the following principles:

1. **Content integrity** — Religious content must be reviewed and traceable.
2. **Offline-first** — Essential functionality should remain available without an internet connection.
3. **Privacy** — Minimize unnecessary collection and transmission of personal data.
4. **Accessibility** — Support Arabic, English, and French interfaces.
5. **Reliability** — Automated tests protect existing functionality against regressions.
6. **Maintainability** — Keep application, data, API, and native components organized.

## Technology

- HTML, CSS, and JavaScript.
- Node.js build and verification tools.
- Progressive Web App technologies.
- Firebase deployment.
- Capacitor for iOS and Android.

## Development Status

Mnarah is an actively developed project.

Passing automated tests does not automatically mean every feature is production-ready. Consult `docs/STATUS.md` before deploying or preparing a public release.

## License

See the repository's license file for the applicable terms.
